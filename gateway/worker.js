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

// --- Auth: register/login/logout, email verification, PBKDF2 + HS256 JWT.
// Storage: KV binding AUTH_KV (bind it; else in-memory = demo only, resets).
// Email: Resend when RESEND_API_KEY + AUTH_FROM_EMAIL secrets exist; until
// then verification email is PENDING SETUP (reported honestly, never faked).
const authMem=new Map();
async function kvGet(env,k){ return env.AUTH_KV?await env.AUTH_KV.get(k):(authMem.get(k)??null); }
async function kvPut(env,k,v){ if(env.AUTH_KV)await env.AUTH_KV.put(k,v); else authMem.set(k,v); }
const enc=new TextEncoder(), b64u=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64u=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
async function sha256hex(s){const h=await crypto.subtle.digest('SHA-256',enc.encode(s));
  return [...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,'0')).join('');}
async function pbkdf2(pw,saltHex){const key=await crypto.subtle.importKey('raw',enc.encode(pw),'PBKDF2',false,['deriveBits']);
  const salt=Uint8Array.from(saltHex.match(/../g).map(h=>parseInt(h,16)));
  const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations:100000,hash:'SHA-256'},key,256);
  return [...new Uint8Array(bits)].map(x=>x.toString(16).padStart(2,'0')).join('');}
const randHex=n=>[...crypto.getRandomValues(new Uint8Array(n))].map(x=>x.toString(16).padStart(2,'0')).join('');
async function jwtSign(env,payload){const secret=env.AUTH_JWT_SECRET||'dev-ephemeral-set-AUTH_JWT_SECRET';
  const head=b64u(enc.encode(JSON.stringify({alg:'HS256',typ:'JWT'})));
  const body=b64u(enc.encode(JSON.stringify({...payload,iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+7*86400})));
  const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const sig=await crypto.subtle.sign('HMAC',key,enc.encode(head+'.'+body));
  return head+'.'+body+'.'+b64u(sig);}
async function jwtVerify(env,token){try{const[h,b,s]=token.split('.');if(!h||!b||!s)return null;
  const secret=env.AUTH_JWT_SECRET||'dev-ephemeral-set-AUTH_JWT_SECRET';
  const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
  const ok=await crypto.subtle.verify('HMAC',key,unb64u(s),enc.encode(h+'.'+b));if(!ok)return null;
  const payload=JSON.parse(new TextDecoder().decode(unb64u(b)));
  return payload.exp>Math.floor(Date.now()/1000)?payload:null;}catch(e){return null;}}
async function sendVerifyEmail(env,email,token,origin){
  if(!env.RESEND_API_KEY||!env.AUTH_FROM_EMAIL) return {sent:false,pendingSetup:true};
  const link=(env.SITE_URL||origin||'https://visualfizzagency.github.io/doivo/')+'?verify='+token;
  const r=await fetch('https://api.resend.com/emails',{method:'POST',
    headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json'},
    body:JSON.stringify({from:env.AUTH_FROM_EMAIL,to:[email],subject:'Verify your Doivo account',
      html:`<p>Welcome to Doivo. Verify your email:</p><p><a href="${link}">Verify account</a></p><p>Link expires in 24 hours.</p>`})});
  return {sent:r.ok,pendingSetup:false};}
async function handleAuth(req,env,u){
  const body=req.method==='POST'?await req.json().catch(()=>null):null;
  if(u.pathname==='/auth/register'&&req.method==='POST'){
    const email=String(body?.email||'').trim().toLowerCase(),pw=String(body?.password||''),name=String(body?.name||'').slice(0,80);
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)||pw.length<8)
      return json({error:'valid email + password (8+ chars) required'},400);
    if(await kvGet(env,'user:'+email)) return json({error:'account already exists — log in'},409);
    const salt=randHex(16),hash=await pbkdf2(pw,salt),token=randHex(32);
    const user={email,name,salt,hash,verified:false,createdAt:new Date().toISOString(),
      verifyHash:await sha256hex(token),verifyExp:Date.now()+86400000};
    await kvPut(env,'user:'+email,JSON.stringify(user));
    const mail=await sendVerifyEmail(env,email,token,req.headers.get('Origin'));
    return json({ok:true,email,verified:false,emailSent:mail.sent,
      verificationPendingSetup:mail.pendingSetup,
      note:mail.sent?'Verification email sent.':(mail.pendingSetup?'Account created. Verification email pending setup (owner must add Resend key) — not sent yet.':'Verification email failed to send.'),
      ...(env.AUTH_DEV_RETURN_TOKEN==='1'?{devVerifyToken:token}:{})},201);}
  if(u.pathname==='/auth/verify'&&req.method==='POST'){
    const email=String(body?.email||'').trim().toLowerCase(),token=String(body?.token||'');
    const raw=await kvGet(env,'user:'+email);if(!raw)return json({error:'account not found'},404);
    const user=JSON.parse(raw);
    if(user.verified)return json({ok:true,verified:true});
    if(!token||await sha256hex(token)!==user.verifyHash||Date.now()>user.verifyExp)
      return json({error:'verification link invalid or expired'},400);
    user.verified=true;delete user.verifyHash;delete user.verifyExp;
    await kvPut(env,'user:'+email,JSON.stringify(user));
    return json({ok:true,verified:true});}
  if(u.pathname==='/auth/login'&&req.method==='POST'){
    const email=String(body?.email||'').trim().toLowerCase(),pw=String(body?.password||'');
    const raw=await kvGet(env,'user:'+email);if(!raw)return json({error:'invalid email or password'},401);
    const user=JSON.parse(raw);
    if(await pbkdf2(pw,user.salt)!==user.hash)return json({error:'invalid email or password'},401);
    if(!user.verified)return json({error:'email not verified yet',verified:false},403);
    return json({ok:true,token:await jwtSign(env,{sub:email,name:user.name||''}),
      user:{email,name:user.name||'',verified:true}});}
  if(u.pathname==='/auth/me'&&req.method==='GET'){
    const payload=await jwtVerify(env,(req.headers.get('Authorization')||'').replace(/^Bearer\s+/i,''));
    if(!payload)return json({error:'not logged in'},401);
    return json({ok:true,user:{email:payload.sub,name:payload.name||'',verified:true}});}
  if(u.pathname==='/auth/logout'&&req.method==='POST')
    return json({ok:true,note:'client discards session token'});
  // Per-account saved data: chat history, settings, custom assistant name,
  // language. Stored in AUTH_KV under data:<email>; JWT required.
  if(u.pathname==='/me/data'&&(req.method==='GET'||req.method==='PUT')){
    const payload=await jwtVerify(env,(req.headers.get('Authorization')||'').replace(/^Bearer\s+/i,''));
    if(!payload)return json({error:'not logged in'},401);
    const key='data:'+payload.sub;
    if(req.method==='GET'){
      const raw=await kvGet(env,key);
      return json({ok:true,data:raw?JSON.parse(raw):{history:[],settings:{assistantName:'Doivo',language:'auto'}}});}
    const data=await req.json().catch(()=>null);
    if(!data||typeof data!=='object')return json({error:'JSON body required'},400);
    const clean={history:Array.isArray(data.history)?data.history.slice(-200)
        .filter(m=>m&&['user','assistant'].includes(m.role)&&typeof m.content==='string')
        .map(m=>({role:m.role,content:m.content.slice(0,8000)})):[],
      settings:{assistantName:String(data.settings?.assistantName||'Doivo').slice(0,40),
        language:String(data.settings?.language||'auto').slice(0,20)},
      updatedAt:new Date().toISOString()};
    if(JSON.stringify(clean).length>500000)return json({error:'data too large'},413);
    await kvPut(env,key,JSON.stringify(clean));
    return json({ok:true,saved:true,updatedAt:clean.updatedAt});}
  return json({error:'not found'},404);}

// --- Advertiser prepaid credit wallet (USD). Top-up -> admin approves ->
// balance credited ($1 = $1 ad credit). Each click deducts CPC; impressions
// free. Balance $0 = ads auto-pause. Ledger: topups/deductions/refunds.
async function walletGet(env,adv){const raw=await kvGet(env,'wallet:'+adv);
  return raw?JSON.parse(raw):{advertiser:adv,balanceUsd:0,ledger:[]};}
async function walletSave(env,w){w.ledger=w.ledger.slice(-500);
  await kvPut(env,'wallet:'+w.advertiser,JSON.stringify(w));}
function ledgerAdd(w,type,amountUsd,note){w.ledger.push({at:new Date().toISOString(),type,
  amountUsd:+amountUsd.toFixed(4),balanceAfter:+w.balanceUsd.toFixed(4),note:note||''});}
async function handleAdsWallet(req,env,u){
  const body=req.method==='POST'?await req.json().catch(()=>null):null;
  const isAdmin=env.ADMIN_TOKEN&&req.headers.get('X-Admin-Token')===env.ADMIN_TOKEN;
  if(u.pathname==='/ads/topup-request'&&req.method==='POST'){
    const adv=String(body?.advertiser||'').slice(0,64),amount=+body?.amountUsd;
    if(!adv||!(amount>0))return json({error:'advertiser + amountUsd required'},400);
    const id='topup-'+Date.now().toString(36)+randHex(3);
    const rec={id,advertiser:adv,email:String(body.email||'').slice(0,120),amountUsd:amount,
      method:String(body.method||'manual invoice').slice(0,60),
      ref:String(body.ref||'').slice(0,120),status:'pending',at:new Date().toISOString()};
    await kvPut(env,'topup:'+id,JSON.stringify(rec));
    return json({ok:true,id,status:'pending',note:'Top-up pending admin approval after payment confirmation.'},201);}
  if(u.pathname==='/admin/ads/approve-topup'&&req.method==='POST'){
    if(!isAdmin)return json({error:'admin token required'},401);
    const raw=await kvGet(env,'topup:'+String(body?.id||''));if(!raw)return json({error:'top-up not found'},404);
    const rec=JSON.parse(raw);if(rec.status!=='pending')return json({error:'already '+rec.status},409);
    rec.status='approved';await kvPut(env,'topup:'+rec.id,JSON.stringify(rec));
    const w=await walletGet(env,rec.advertiser);w.balanceUsd=+(w.balanceUsd+rec.amountUsd).toFixed(4);
    ledgerAdd(w,'topup',rec.amountUsd,rec.method+' ref '+rec.ref);await walletSave(env,w);
    return json({ok:true,advertiser:rec.advertiser,balanceUsd:w.balanceUsd});}
  if(u.pathname==='/admin/ads/refund'&&req.method==='POST'){
    if(!isAdmin)return json({error:'admin token required'},401);
    const w=await walletGet(env,String(body?.advertiser||''));const amt=+body?.amountUsd;
    if(!(amt>0))return json({error:'amountUsd required'},400);
    w.balanceUsd=+(w.balanceUsd-amt).toFixed(4);ledgerAdd(w,'refund',-amt,String(body.note||''));
    await walletSave(env,w);return json({ok:true,balanceUsd:w.balanceUsd});}
  if(u.pathname==='/admin/ads/set-campaign'&&req.method==='POST'){
    if(!isAdmin)return json({error:'admin token required'},401);
    const campaign=String(body?.campaign||'').slice(0,64);
    if(!campaign||!body?.advertiser)return json({error:'campaign + advertiser required'},400);
    await kvPut(env,'campaign:'+campaign,JSON.stringify({campaign,
      advertiser:String(body.advertiser).slice(0,64),cpcUsd:+body.cpcUsd||0.5}));
    return json({ok:true,campaign});}
  if(u.pathname==='/ads/wallet'&&req.method==='GET'){
    if(env.ADS_STATS_TOKEN&&req.headers.get('X-Doivo-Token')!==env.ADS_STATS_TOKEN&&!isAdmin)
      return json({error:'advertiser access code required'},401);
    const adv=(u.searchParams.get('advertiser')||'').slice(0,64);
    if(!adv)return json({error:'advertiser required'},400);
    const w=await walletGet(env,adv);
    return json({advertiser:adv,balanceUsd:w.balanceUsd,lowBalance:w.balanceUsd>0&&w.balanceUsd<5,
      adsPaused:w.balanceUsd<=0,ledger:w.ledger.slice(-100).reverse()});}
  if(u.pathname==='/ads/active'&&req.method==='GET'){
    const campaign=(u.searchParams.get('campaign')||'').slice(0,64);
    const raw=await kvGet(env,'campaign:'+campaign);
    if(!raw)return json({campaign,active:true,note:'house/unmapped campaign'});
    const c=JSON.parse(raw),w=await walletGet(env,c.advertiser);
    return json({campaign,active:w.balanceUsd>0,balanceUsd:w.balanceUsd});}
  return null;}
async function chargeClick(env,campaign){
  const raw=await kvGet(env,'campaign:'+campaign);if(!raw)return; // house ad: free
  const c=JSON.parse(raw),w=await walletGet(env,c.advertiser);
  if(w.balanceUsd<=0)return; // already paused
  w.balanceUsd=+Math.max(0,w.balanceUsd-(c.cpcUsd||0.5)).toFixed(4);
  ledgerAdd(w,'click',-(c.cpcUsd||0.5),'campaign '+campaign);await walletSave(env,w);}

// --- Auto crypto top-up (NOWPayments-style IPN). Owner sets secrets
// NOWPAYMENTS_API_KEY + NOWPAYMENTS_IPN_SECRET + wallet address in the
// NOWPayments account. Until then invoice endpoint returns 503 honestly.
async function hmacSha512Hex(secret,msg){
  const key=await crypto.subtle.importKey('raw',enc.encode(secret),
    {name:'HMAC',hash:'SHA-512'},false,['sign']);
  const sig=await crypto.subtle.sign('HMAC',key,enc.encode(msg));
  return [...new Uint8Array(sig)].map(x=>x.toString(16).padStart(2,'0')).join('');}
function sortKeysDeep(o){ if(Array.isArray(o))return o.map(sortKeysDeep);
  if(o&&typeof o==='object')return Object.fromEntries(Object.keys(o).sort().map(k=>[k,sortKeysDeep(o[k])]));
  return o; }
async function handleAutoTopup(req,env,u){
  if(u.pathname==='/ads/topup/invoice'&&req.method==='POST'){
    if(!env.NOWPAYMENTS_API_KEY)
      return json({error:'auto crypto payment setup pending (owner NOWPayments account + API key required)',
        autoConfigured:false},503);
    const body=await req.json().catch(()=>null);
    const adv=String(body?.advertiser||'').slice(0,64),amount=+body?.amountUsd;
    if(!adv||!(amount>0))return json({error:'advertiser + amountUsd required'},400);
    const orderId='doivo-'+adv+'-'+Date.now().toString(36);
    const r=await fetch('https://api.nowpayments.io/v1/invoice',{method:'POST',
      headers:{'x-api-key':env.NOWPAYMENTS_API_KEY,'Content-Type':'application/json'},
      body:JSON.stringify({price_amount:amount,price_currency:'usd',order_id:orderId,
        order_description:'Doivo ad credit top-up for '+adv,
        ipn_callback_url:new URL(req.url).origin+'/ads/topup/webhook',
        success_url:env.SITE_URL||'https://visualfizzagency.github.io/doivo/advertise.html',
        cancel_url:env.SITE_URL||'https://visualfizzagency.github.io/doivo/advertise.html'})});
    const j=await r.json().catch(()=>null);
    if(!r.ok||!j?.invoice_url)return json({error:'invoice creation failed',detail:j?.message||r.status},502);
    await kvPut(env,'invoice:'+orderId,JSON.stringify({orderId,advertiser:adv,amountUsd:amount,status:'created'}));
    return json({ok:true,invoiceUrl:j.invoice_url,orderId});}
  if(u.pathname==='/ads/topup/webhook'&&req.method==='POST'){
    if(!env.NOWPAYMENTS_IPN_SECRET)return json({error:'IPN secret not configured'},503);
    const raw=await req.text();let body;try{body=JSON.parse(raw)}catch(e){return json({error:'bad json'},400)}
    // NOWPayments IPN: HMAC-SHA512 of key-sorted JSON, header x-nowpayments-sig
    const expected=await hmacSha512Hex(env.NOWPAYMENTS_IPN_SECRET,JSON.stringify(sortKeysDeep(body)));
    const given=(req.headers.get('x-nowpayments-sig')||'').toLowerCase();
    if(!given||given!==expected)return json({error:'invalid IPN signature'},401);
    const status=String(body.payment_status||'');
    if(!['finished','confirmed'].includes(status))
      return json({ok:true,ignored:status}); // waiting/confirming/failed: no credit yet
    const paymentId=String(body.payment_id||'');
    if(!paymentId)return json({error:'payment_id required'},400);
    if(await kvGet(env,'ipn:'+paymentId))return json({ok:true,idempotent:true}); // already credited
    const orderId=String(body.order_id||'');
    const invRaw=await kvGet(env,'invoice:'+orderId);
    const adv=invRaw?JSON.parse(invRaw).advertiser:orderId.replace(/^doivo-/,'').replace(/-[a-z0-9]+$/,'');
    const amountUsd=+(body.price_amount||body.actually_paid_at_fiat||0);
    if(!adv||!(amountUsd>0))return json({error:'cannot resolve advertiser/amount'},400);
    await kvPut(env,'ipn:'+paymentId,JSON.stringify({at:new Date().toISOString(),orderId,amountUsd}));
    const w=await walletGet(env,adv);w.balanceUsd=+(w.balanceUsd+amountUsd).toFixed(4);
    ledgerAdd(w,'topup',amountUsd,'auto crypto (NOWPayments) payment '+paymentId);
    await walletSave(env,w);
    return json({ok:true,advertiser:adv,creditedUsd:amountUsd,balanceUsd:w.balanceUsd});}
  return null;}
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
  if(u.pathname.startsWith("/auth/")||u.pathname.startsWith("/me/")) return handleAuth(req,env,u);
  if(u.pathname==="/ads/topup/invoice"||u.pathname==="/ads/topup/webhook"){
    const out=await handleAutoTopup(req,env,u); if(out) return out; }
  if(u.pathname.startsWith("/admin/ads/")||u.pathname==="/ads/topup-request"||u.pathname==="/ads/wallet"||u.pathname==="/ads/active"){
    const out=await handleAdsWallet(req,env,u); if(out) return out; }
  if(u.pathname==="/ads/event"&&req.method==="POST"){ // aggregate counts only, no user tracking/pixels
    const b=await req.json().catch(()=>null);
    if(!b?.campaign||!["impression","click"].includes(b.type)) return json({error:"campaign + type impression|click required"},400);
    const ip=req.headers.get("cf-connecting-ip")||"unknown", now=Date.now();
    const h=(hits.get("ad:"+ip)||[]).filter(x=>now-x<60000);
    if(h.length>=60) return json({error:"rate limit"},429); h.push(now); hits.set("ad:"+ip,h);
    await adBump(env,String(b.campaign).slice(0,64),b.type);
    if(b.type==='click') await chargeClick(env,String(b.campaign).slice(0,64));
    return json({ok:true}); }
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
      accessTokensConfigured:!!(env.DOIVO_ACCESS_TOKENS||"").trim(),adsStorage:env.ADS_KV?"kv":"memory",authStorage:env.AUTH_KV?"kv":"memory (bind AUTH_KV)",verificationEmail:(env.RESEND_API_KEY&&env.AUTH_FROM_EMAIL)?"resend":"pending setup",providersReady:ready,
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
