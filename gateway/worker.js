// Doivo gateway — OpenAI-compatible, free-provider pool. Cloudflare Worker (free tier).
// Keys live ONLY in host secrets (env). Each env var may hold comma-separated
// multiple keys: round-robin rotation + per-key cooldown on 429/quota errors.
// NOTE: pool across many PROVIDERS first — some providers ban multi-account
// quota evasion; extra keys are for legitimately-owned accounts only.
const PROVIDERS = [
 // [id, baseUrl, defaultModel, envVar]  — tried in order; no-key lanes last-resort + first when no keys set
 ["openrouter","https://openrouter.ai/api/v1","openrouter/free","OPENROUTER_API_KEY"],
 ["gemini","https://generativelanguage.googleapis.com/v1beta/openai","gemini-3.5-flash-lite","GEMINI_API_KEY"],
 ["groq","https://api.groq.com/openai/v1","openai/gpt-oss-120b","GROQ_API_KEY"],
 ["nvidia-nim","https://integrate.api.nvidia.com/v1","nvidia/nemotron-3-ultra-550b-a55b","NVIDIA_API_KEY"],
 ["z-ai-glm","https://api.z.ai/api/paas/v4","glm-4.7-flash","ZAI_API_KEY"],
 ["sambanova","https://api.sambanova.ai/v1","gpt-oss-120b","SAMBANOVA_API_KEY"],
 ["cohere","https://api.cohere.ai/compatibility/v1","command-a-03-2025","COHERE_API_KEY"],
 ["requesty","https://router.requesty.ai/v1","nvidia/nemotron-3.5-lightning-30b-a3b","REQUESTY_API_KEY"],
 ["novita","https://api.novita.ai/openai/v1","inclusionai/ling-3.0-flash","NOVITA_API_KEY"],
 ["siliconflow","https://api.siliconflow.com/v1","THUDM/GLM-4-9B-0414","SILICONFLOW_API_KEY"],
 ["vercel-ai-gateway","https://ai-gateway.vercel.sh/v1","openai/gpt-oss-120b","VERCEL_AI_GATEWAY_KEY"],
 ["sensenova","https://token.sensenova.cn/v1","sensenova-6.8-flash-lite","SENSENOVA_API_KEY"],
 ["gitee-ai","https://api.moark.com/v1","deepseek-v4-flash-0731","GITEE_AI_API_KEY"],
 ["dashscope-qwen","https://dashscope-intl.aliyuncs.com/compatible-mode/v1","qwen3.7-plus","DASHSCOPE_API_KEY"],
 ["ollama-cloud","https://ollama.com/v1","gpt-oss:120b","OLLAMA_API_KEY"],
 ["llm7","https://api.llm7.io/v1","turbo","LLM7_API_KEY"], // ToS: no pooling w/o approval — leave unset unless approved
 ["ai21","https://api.ai21.com/studio/v1","jamba-mini","AI21_API_KEY"],
 ["inference-net","https://api.inference.net/v1","deepseek-v4.1-flash-1017","INFERENCE_NET_API_KEY"],
 ["fireworks","https://api.fireworks.ai/inference/v1","accounts/fireworks/models/gpt-oss-120b","FIREWORKS_API_KEY"],
 ["baseten","https://inference.baseten.co/v1","openai/gpt-oss-120b","BASETEN_API_KEY"],
 ["cerebras","https://api.cerebras.ai/v1","gpt-oss-120b","CEREBRAS_API_KEY"], // trial credit, card req.
 ["scaleway","https://api.scaleway.ai/v1","gpt-oss-120b","SCALEWAY_API_KEY"],
 ["arcee","https://api.arcee.ai/api/v1","trinity-large-thinking","ARCEE_API_KEY"],
 ["longcat","https://api.longcat.chat/openai/v1","LongCat-2.5","LONGCAT_API_KEY"],
 ["nebius","https://api.tokenfactory.nebius.com/v1","openai/gpt-oss-120b","NEBIUS_API_KEY"],
 ["hunyuan","https://api.hunyuan.cloud.tencent.com/v1","hunyuan-hy4-flash","HUNYUAN_API_KEY"],
 ["byteplus","https://ark.ap-southeast.bytepluses.com/api/v3","seed-2-0-pro-260328","BYTEPLUS_API_KEY"],
 ["baidu-qianfan","https://qianfan.baidubce.com/v2","ERNIE-4.5-Turbo-128K","BAIDU_QIANFAN_API_KEY"],
 ["modelscope","https://api-inference.modelscope.cn/v1","Qwen/Qwen3.5-397B-A17B","MODELSCOPE_API_KEY"],
 ["xai-grok","https://api.x.ai/v1","grok-4.3","XAI_API_KEY"], // NOT free: prepaid credits only
 // no-key lanes (verified live 20 Dec 2026)
 ["kilo-gateway","https://ai-gateway.kilo.ai/api/v1","kilo-auto/free",null],
 ["pollinations","https://text.pollinations.ai","openai-fast",null], // POST /openai
];
const rr = {}, cooldown = {}, hits = new Map(); // isolate-local state
const adMem = new Map(); // fallback ad counters if no KV binding (resets on isolate recycle)
const ALLOWED_ORIGINS = ["https://visualfizzagency.github.io","http://localhost:8000","http://127.0.0.1:8000"];
function corsFor(req){ const o=req.headers.get("Origin")||"";
  return {"Access-Control-Allow-Origin":ALLOWED_ORIGINS.includes(o)?o:ALLOWED_ORIGINS[0],
  "Access-Control-Allow-Headers":"Content-Type,Authorization,X-Doivo-Token","Access-Control-Allow-Methods":"GET,POST,OPTIONS","Vary":"Origin"}; }
let CORS={};
const json = (o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{...CORS,"Content-Type":"application/json"}});
function hasValidToken(req,env){ const toks=(env.DOIVO_ACCESS_TOKENS||"").split(",").map(s=>s.trim()).filter(Boolean);
  if(!toks.length) return false; // safe default: keyed pool OFF until owner sets tokens
  const given=(req.headers.get("X-Doivo-Token")||(req.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"")).trim();
  return given.length>0 && toks.includes(given); }
async function adBump(env,campaign,type){ const day=new Date().toISOString().slice(0,10);
  const k=`ad:${campaign}:${day}:${type}`;
  if(env.ADS_KV){ const cur=parseInt(await env.ADS_KV.get(k)||"0",10); await env.ADS_KV.put(k,String(cur+1)); }
  else adMem.set(k,(adMem.get(k)||0)+1); }
async function adStats(env,campaign,from,to){ const days=[]; let d=new Date(from+"T00:00:00Z"); const end=new Date(to+"T00:00:00Z");
  while(d<=end && days.length<=92){ const day=d.toISOString().slice(0,10); let imp=0,clk=0;
    if(env.ADS_KV){ imp=parseInt(await env.ADS_KV.get(`ad:${campaign}:${day}:impression`)||"0",10);
      clk=parseInt(await env.ADS_KV.get(`ad:${campaign}:${day}:click`)||"0",10); }
    else { imp=adMem.get(`ad:${campaign}:${day}:impression`)||0; clk=adMem.get(`ad:${campaign}:${day}:click`)||0; }
    days.push({date:day,impressions:imp,clicks:clk,ctr:imp?+(100*clk/imp).toFixed(2):0});
    d=new Date(d.getTime()+86400000); }
  const ti=days.reduce((a,x)=>a+x.impressions,0), tc=days.reduce((a,x)=>a+x.clicks,0);
  return {campaign,from,to,storage:env.ADS_KV?"kv":"memory (bind ADS_KV for persistence)",
    totals:{impressions:ti,clicks:tc,ctr:ti?+(100*tc/ti).toFixed(2):0},days}; }
function keys(env,name){return name&&env[name]?env[name].split(",").map(s=>s.trim()).filter(Boolean):[]}
function pickKey(env,name){
  const ks=keys(env,name); if(!ks.length) return null;
  const now=Date.now();
  for(let i=0;i<ks.length;i++){ rr[name]=((rr[name]||0)+1)%ks.length; const k=ks[rr[name]];
    if((cooldown[name+":"+rr[name]]||0)<now) return {k,idx:rr[name]}; }
  return null; // all cooling down
}
async function tryProvider(env,p,body){
  const [id,base,model,envVar]=p;
  const attempts = envVar ? Math.max(1,keys(env,envVar).length) : 1;
  for(let a=0;a<attempts;a++){
    let auth={};
    if(envVar){ const pk=pickKey(env,envVar); if(!pk) return null;
      auth={Authorization:"Bearer "+pk.k}; var keyIdx=pk.idx; }
    const url = id==="pollinations" ? base+"/openai" : base+"/chat/completions";
    const payload={...body,model:body.model&&body.model!=="auto"&&body.model!=="auto:free"?body.model:model,stream:false};
    if(!payload.max_tokens||payload.max_tokens<500) payload.max_tokens=1500;
    let r; try{ r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json",...auth},body:JSON.stringify(payload)}); }
    catch(e){ continue; }
    if(r.status===429||r.status===402||r.status===403){
      if(envVar) cooldown[envVar+":"+keyIdx]=Date.now()+10*60*1000; // 10-min per-key cooldown
      continue; // next key, then next provider
    }
    if(!r.ok) continue;
    const j=await r.json().catch(()=>null);
    const content=j?.choices?.[0]?.message?.content;
    if(content){ j.provider=id; j.model=j.model||model; j.cost=0; j.note="Answered by "+j.model+" via "+id+" · $0"; return j; }
  }
  return null;
}
export default { async fetch(req,env){
  CORS=corsFor(req);
  if(req.method==="OPTIONS") return new Response(null,{headers:CORS});
  const u=new URL(req.url);
  if(u.pathname==="/ads/event"&&req.method==="POST"){ // aggregate counts only, no user tracking/pixels
    const b=await req.json().catch(()=>null);
    if(!b?.campaign||!["impression","click"].includes(b.type)) return json({error:"campaign + type impression|click required"},400);
    const ip=req.headers.get("cf-connecting-ip")||"unknown", now=Date.now();
    const h=(hits.get("ad:"+ip)||[]).filter(x=>now-x<60000);
    if(h.length>=60) return json({error:"rate limit"},429); h.push(now); hits.set("ad:"+ip,h);
    await adBump(env,String(b.campaign).slice(0,64),b.type); return json({ok:true}); }
  if(u.pathname==="/ads/stats"&&req.method==="GET"){
    if(env.ADS_STATS_TOKEN && req.headers.get("X-Doivo-Token")!==env.ADS_STATS_TOKEN)
      return json({error:"advertiser access code required"},401);
    const campaign=(u.searchParams.get("campaign")||"").slice(0,64);
    if(!campaign) return json({error:"campaign required"},400);
    const to=u.searchParams.get("to")||new Date().toISOString().slice(0,10);
    const from=u.searchParams.get("from")||new Date(Date.now()-13*86400000).toISOString().slice(0,10);
    return json(await adStats(env,campaign,from,to)); }
  if(u.pathname==="/"||u.pathname==="/health"){
    const ready=PROVIDERS.filter(p=>!p[3]||keys(env,p[3]).length).map(p=>p[0]);
    return json({ok:true,service:"doivo-gateway",keyedPool:hasValidToken(req,env)?"unlocked for this request":"locked (access token required)",
      accessTokensConfigured:!!(env.DOIVO_ACCESS_TOKENS||"").trim(),adsStorage:env.ADS_KV?"kv":"memory",providersReady:ready,
      keyPools:Object.fromEntries(PROVIDERS.filter(p=>p[3]&&keys(env,p[3]).length).map(p=>[p[0],keys(env,p[3]).length]))});
  }
  if(u.pathname==="/v1/models") return json({object:"list",data:[{id:"auto:free",object:"model",owned_by:"doivo"},
    ...PROVIDERS.map(p=>({id:p[0]+"/"+p[2],object:"model",owned_by:p[0]}))]});
  if(u.pathname!=="/v1/chat/completions"||req.method!=="POST") return json({error:"not found"},404);
  const ip=req.headers.get("cf-connecting-ip")||"unknown", now=Date.now();
  const h=(hits.get(ip)||[]).filter(t=>now-t<60000); 
  const authed=hasValidToken(req,env), limit=authed?60:15;
  if(h.length>=limit) return json({error:`rate limit: ${limit}/min per IP (fair use)`},429);
  h.push(now); hits.set(ip,h);
  const body=await req.json().catch(()=>null);
  if(!body?.messages?.length) return json({error:"messages required"},400);
  // Keyed providers ONLY with a valid access token (protects owner quota from
  // public burn). Public/no-token traffic uses no-key lanes only, rate-limited.
  const order=authed
    ? [...PROVIDERS.filter(p=>p[3]&&keys(env,p[3]).length),...PROVIDERS.filter(p=>!p[3])]
    : PROVIDERS.filter(p=>!p[3]);
  for(const p of order){ const out=await tryProvider(env,p,body); if(out) return json(out); }
  return json({error:"all free providers busy — try again shortly"},503);
}};
