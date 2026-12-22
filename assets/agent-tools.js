/* Doivo agent tools: MCP tool connections + built-in tools.
   Image generation is NOT built in (we have no image-generation API):
   it only works through an MCP image tool the user connects
   (e.g. a ChatGPT/Gemini image MCP server). Everything else here is
   built in: web search (gateway), reminders, memory, email drafts.
   MCP servers/tokens stay in this browser (localStorage); calls go
   through the gateway proxy with the user's permission each time. */
(function(){
const esc=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const css=`.tool-card{margin-top:12px;border:1px solid var(--line,#e5e0d5);border-radius:16px;background:#fff;max-width:560px;padding:14px}
.tool-card h4{margin:0 0 6px;font-size:14px}.tool-card p{font-size:13px;color:#4b463d;line-height:1.55}
#toolPanel{position:fixed;inset:0;background:rgba(17,24,39,.55);display:none;align-items:center;justify-content:center;z-index:70;padding:16px}
#toolPanel.open{display:flex}.tool-sheet{background:#fff;border-radius:20px;max-width:560px;width:100%;max-height:88vh;overflow:auto;padding:22px}
.tool-sheet h3{margin:0 0 4px}.tool-sheet .meta{font-size:12.5px;color:#6b7280}
.tool-sheet input,.tool-sheet textarea{width:100%;box-sizing:border-box;margin:6px 0;padding:10px 12px;border:1px solid var(--line,#e5e0d5);border-radius:10px;font:inherit;font-size:14px}
.tool-row{display:flex;align-items:center;gap:8px;border:1px solid var(--line,#e5e0d5);border-radius:12px;padding:10px 12px;margin:8px 0}
.tool-row b{font-size:13.5px}.tool-row .meta{flex:1}.tool-sec{margin-top:18px;border-top:1px solid var(--line,#e5e0d5);padding-top:14px}`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
const GW=()=>{try{return (window.__doivoGW||'').replace(/\/$/,'')}catch(e){return ''}};
async function gwBase(){if(GW())return GW();try{const c=await(await fetch('ads.json')).json();window.__doivoGW=(c.settings.gatewayUrl||'').replace(/\/$/,'');}catch(e){}return GW();}
const tok=()=>localStorage.getItem('doivo_session')||'';

/* ---------- MCP store ---------- */
const KEY='doivo_mcp_servers';
const load=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'[]')}catch(e){return[]}};
const save=s=>{try{localStorage.setItem(KEY,JSON.stringify(s))}catch(e){}};
let servers=load();
const enabledServers=()=>servers.filter(s=>s.enabled);
const allTools=()=>enabledServers().flatMap(s=>(s.tools||[]).map(t=>({...t,serverId:s.id,serverName:s.name})));
const isImageTool=t=>/image|picture|poster|logo|illustration/i.test((t.name||'')+' '+(t.description||''));
const imageTool=()=>allTools().find(isImageTool)||null;
const isVideoTool=t=>/video|veo|kling|runway|sora|pika|luma/i.test((t.name||'')+' '+(t.description||''));
const videoTool=()=>allTools().find(isVideoTool)||null;
const isMailTool=t=>/mail|email|gmail|smtp|send.*message/i.test((t.name||'')+' '+(t.description||''));
const mailTool=()=>allTools().find(isMailTool)||null;

async function mcpRpc(server,payload){
 const base=await gwBase();if(!base)throw new Error('gateway unavailable');
 const r=await fetch(base+'/mcp',{method:'POST',
  headers:{'Content-Type':'application/json',...(tok()?{Authorization:'Bearer '+tok()}:{})},
  body:JSON.stringify({url:server.url,token:server.token||'',sessionId:server.sessionId||'',payload})});
 const j=await r.json().catch(()=>null);
 if(!r.ok||!j)throw new Error((j&&j.error)||('MCP proxy '+r.status));
 if(j.sessionId){server.sessionId=j.sessionId;save(servers);}
 return j.result;}
let rpcId=1;
async function connect(server){
 const init=await mcpRpc(server,{jsonrpc:'2.0',id:rpcId++,method:'initialize',
  params:{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'Doivo',version:'1.0'}}});
 try{await mcpRpc(server,{jsonrpc:'2.0',method:'notifications/initialized'});}catch(e){}
 const list=await mcpRpc(server,{jsonrpc:'2.0',id:rpcId++,method:'tools/list',params:{}});
 const tools=(list&&list.result&&list.result.tools)||(list&&list.tools)||[];
 server.tools=tools.map(t=>({name:t.name,description:String(t.description||'').slice(0,200),
  inputSchema:t.inputSchema||{type:'object',properties:{}}}));
 server.enabled=true;server.connectedAt=new Date().toISOString();save(servers);
 return server.tools;}
/* Permission gate: every MCP tool call asks first (once / session / deny). */
function askToolPermission(container,label){
 return new Promise(resolve=>{
  const saved=sessionStorage.getItem('doivo_mcp_perm');
  if(saved==='always')return resolve(true);
  if(saved==='never')return resolve(false);
  const card=document.createElement('div');card.className='tool-card';
  card.innerHTML='<h4>Allow tool call?</h4><p>Doivo wants to use <b>'+esc(label)+'</b> — a tool you connected via MCP. Allow?</p>'
   +'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">'
   +'<button class="btn v" type="button" data-p="once">Allow once</button>'
   +'<button class="btn ghost" type="button" data-p="always">Always this session</button>'
   +'<button class="btn ghost" type="button" data-p="deny">Deny</button></div>';
  (container||document.getElementById('msgs')).appendChild(card);
  card.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{
   if(b.dataset.p==='always')sessionStorage.setItem('doivo_mcp_perm','always');
   if(b.dataset.p==='deny')sessionStorage.setItem('doivo_mcp_perm','never');
   card.remove();resolve(b.dataset.p!=='deny');});});}
async function callTool(tool,args,container){
 const server=servers.find(s=>s.id===tool.serverId);
 if(!server||!server.enabled)throw new Error('tool server not connected/enabled');
 const ok=await askToolPermission(container,tool.serverName+' · '+tool.name);
 if(!ok)throw new Error('user denied tool permission');
 const res=await mcpRpc(server,{jsonrpc:'2.0',id:rpcId++,method:'tools/call',
  params:{name:tool.name,arguments:args||{}}});
 return (res&&res.result)||res;}

/* ---------- image: MCP only, honest when not connected ---------- */
async function generateImage(container,prompt){
 const tool=imageTool();
 if(!tool)return false;
 const card=document.createElement('div');card.className='tool-card';
 card.innerHTML='<h4>Image via '+esc(tool.serverName)+'</h4><p>Generating with your connected MCP image tool…</p>';
 container.appendChild(card);
 try{
  const schema=tool.inputSchema||{};const props=schema.properties||{};
  const argKey=['prompt','text','description','input'].find(k=>props[k])||'prompt';
  const res=await callTool(tool,{[argKey]:prompt},container);
  const parts=(res&&res.content)||[];
  let shown=false;
  for(const p of parts){
   if(p.type==='image'&&p.data){const img=new Image();
    img.src='data:'+(p.mimeType||'image/png')+';base64,'+p.data;
    img.style.maxWidth='100%';img.style.borderRadius='12px';
    card.querySelector('p').replaceWith(img);shown=true;}
   else if(p.type==='text'&&/^https?:\/\//.test(p.text||'')){const img=new Image();
    img.src=p.text.trim();img.style.maxWidth='100%';img.style.borderRadius='12px';
    card.querySelector('p').replaceWith(img);shown=true;}}
  if(!shown)card.querySelector('p').textContent=
   'The image tool replied without an image: '+JSON.stringify(res).slice(0,300);
  return true;
 }catch(e){card.querySelector('p').textContent='Image tool failed: '+e.message+
   '. Check the MCP connection in Tools, or try again.';return true;}}
function imageConnectCard(container,prompt){
 const card=document.createElement('div');card.className='tool-card';
 card.innerHTML='<h4>Image generation needs a connected tool</h4>'
  +'<p>Doivo has no built-in image-generation API, so images are made through an '
  +'MCP image tool you connect — for example a ChatGPT or Gemini image MCP server. '
  +'Connect one in <b>Tools (MCP)</b> and I will generate “'+esc(prompt)+'” with it. '
  +'Everything else — websites, files, charts, search, code — I do built-in.</p>'
  +'<div style="margin-top:10px"><button class="btn v" type="button" data-open-tools>Connect MCP image tool</button></div>';
 container.appendChild(card);
 card.querySelector('[data-open-tools]').onclick=()=>openPanel();}


/* ---------- video director: plan/script first, approve, then MCP ---------- */
function directorCard(container,topic,plan){
 return new Promise(resolve=>{
  const card=document.createElement('div');card.className='tool-card';
  card.innerHTML='<h4>Director plan — approve before I generate</h4>'
   +'<p><b>'+esc(plan.title||topic)+'</b></p>'
   +(plan.logline?'<p>'+esc(plan.logline)+'</p>':'')
   +'<p>'+(plan.scenes||[]).map((sc,i)=>'<b>Scene '+(i+1)+':</b> '+esc(sc)).join('<br>')+'</p>'
   +(plan.voiceover?'<p><b>Voiceover:</b> '+esc(plan.voiceover)+'</p>':'')
   +(plan.style?'<p><b>Style:</b> '+esc(plan.style)+'</p>':'')
   +'<p class="meta">Video is generated by your connected MCP video tool — Doivo has no built-in video API. Nothing is generated until you approve this plan and allow the tool call.</p>'
   +'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">'
   +'<button class="btn v" type="button" data-d="approve">Approve — generate video</button>'
   +'<button class="btn ghost" type="button" data-d="cancel">Cancel</button></div>';
  container.appendChild(card);
  card.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{
   card.querySelectorAll('button').forEach(x=>x.disabled=true);
   resolve(b.dataset.d==='approve');});});}
async function makeVideo(container,topic,plan){
 const tool=videoTool();
 if(!tool){
  const card=document.createElement('div');card.className='tool-card';
  card.innerHTML='<h4>Director plan ready — video tool needed</h4>'
   +'<p><b>'+esc(plan.title||topic)+'</b></p>'
   +'<p>'+(plan.scenes||[]).map((sc,i)=>'<b>Scene '+(i+1)+':</b> '+esc(sc)).join('<br>')+'</p>'
   +'<p>Doivo has no built-in video API. Connect an MCP video tool in <b>Tools (MCP)</b>, '
   +'give it permission, and I will direct and generate this video with it.</p>'
   +'<div style="margin-top:10px"><button class="btn v" type="button" data-open-tools>Connect MCP video tool</button></div>';
  container.appendChild(card);
  card.querySelector('[data-open-tools]').onclick=()=>openPanel();
  return false;}
 const approved=await directorCard(container,topic,plan);
 if(!approved)return false;
 const card=document.createElement('div');card.className='tool-card';
 card.innerHTML='<h4>Generating video via '+esc(tool.serverName)+'</h4><p>Director plan approved — calling your MCP video tool…</p>';
 container.appendChild(card);
 try{
  const props=(tool.inputSchema||{}).properties||{};
  const promptText=(plan.title||topic)+'. '+(plan.scenes||[]).join(' ')
   +(plan.style?(' Style: '+plan.style):'');
  const argKey=['prompt','text','description','input'].find(k=>props[k])||'prompt';
  const args={[argKey]:promptText};
  if(props.script)args.script=plan;
  const res=await callTool(tool,args,container);
  const parts=(res&&res.content)||[];let shown=false;
  for(const p of parts){
   const url=p.type==='text'&&/^https?:\/\//.test((p.text||'').trim())?p.text.trim():null;
   if(url){const v=document.createElement('video');v.controls=true;v.src=url;
    v.style.maxWidth='100%';v.style.borderRadius='12px';
    card.querySelector('p').replaceWith(v);
    const a=document.createElement('a');a.href=url;a.textContent='Download video';
    a.target='_blank';a.rel='noopener';card.appendChild(a);shown=true;}
   else if(p.type==='video'&&p.data){const v=document.createElement('video');
    v.controls=true;v.src='data:'+(p.mimeType||'video/mp4')+';base64,'+p.data;
    v.style.maxWidth='100%';card.querySelector('p').replaceWith(v);shown=true;}}
  if(!shown)card.querySelector('p').textContent=
   'Video tool replied: '+JSON.stringify(res).slice(0,400);
  return true;
 }catch(e){card.querySelector('p').textContent='Video tool failed: '+e.message;return true;}}


/* ---------- email: draft always; send only via MCP + preview + permission ---------- */
async function sendEmail(container,{to,subject,body}){
 const tool=mailTool();
 if(!tool){
  const card=document.createElement('div');card.className='tool-card';
  card.innerHTML='<h4>Email draft ready — sending needs a connected mail tool</h4>'
   +'<p><b>To:</b> '+esc(to)+'<br><b>Subject:</b> '+esc(subject)+'</p><p>'+esc(body)+'</p>'
   +'<p>Doivo drafts mail built-in, but sending works only through an MCP mail tool you connect '
   +'(with your permission, after preview). Connect one in <b>Tools (MCP)</b>, or open this draft in your mail app and send yourself.</p>'
   +'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">'
   +'<button class="btn v" type="button" data-open-tools>Connect MCP mail tool</button>'
   +'<a class="btn ghost" href="mailto:'+encodeURIComponent(to)+'?subject='+encodeURIComponent(subject)
   +'&body='+encodeURIComponent(body)+'">Open draft in mail app</a></div>';
  container.appendChild(card);
  card.querySelector('[data-open-tools]').onclick=()=>openPanel();
  return false;}
 /* Exact preview + explicit approval before any send. Never auto-send. */
 const approved=await new Promise(resolve=>{
  const card=document.createElement('div');card.className='tool-card';
  card.innerHTML='<h4>Preview exact email before sending</h4>'
   +'<p><b>To:</b> '+esc(to)+'<br><b>Subject:</b> '+esc(subject)+'</p><p>'+esc(body)+'</p>'
   +'<p class="meta">Sending via your connected MCP mail tool ('+esc(tool.serverName)+' · '+esc(tool.name)+'). Nothing sends until you approve.</p>'
   +'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">'
   +'<button class="btn v" type="button" data-e="send">Approve — send this email</button>'
   +'<button class="btn ghost" type="button" data-e="cancel">Cancel</button></div>';
  container.appendChild(card);
  card.querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>{
   card.querySelectorAll('button').forEach(x=>x.disabled=true);
   resolve(b.dataset.e==='send');});});
 if(!approved)return false;
 const props=(tool.inputSchema||{}).properties||{};
 const args={};
 const pick=(keys,val)=>{const k=keys.find(x=>props[x]);if(k)args[k]=val;};
 pick(['to','recipient','email','to_email'],to);
 pick(['subject','title'],subject);
 pick(['body','text','content','message','html'],body);
 if(!Object.keys(args).length)Object.assign(args,{to,subject,body});
 const res=await callTool(tool,args,container); /* permission gate inside */
 const card=document.createElement('div');card.className='tool-card';
 card.innerHTML='<h4>Email sent via '+esc(tool.serverName)+'</h4><p>To '+esc(to)+' — “'+esc(subject)+'”</p>';
 container.appendChild(card);
 return true;}

/* ---------- built-in: web search via gateway ---------- */
async function search(q){
 const base=await gwBase();if(!base)return null;
 try{const r=await fetch(base+'/search?q='+encodeURIComponent(q),
   {headers:tok()?{Authorization:'Bearer '+tok()}:{}});
  if(!r.ok)return null;const j=await r.json();
  return (j&&j.results&&j.results.length)?j.results:null;}catch(e){return null;}}

/* ---------- built-in: reminders (browser) ---------- */
const RKEY='doivo_reminders';
const loadRem=()=>{try{return JSON.parse(localStorage.getItem(RKEY)||'[]')}catch(e){return[]}};
function armReminder(r){
 const ms=r.at-Date.now();if(ms<0)return;
 setTimeout(()=>{
  const msg='Reminder: '+r.text;
  if(window.Notification&&Notification.permission==='granted')
   try{new Notification('Doivo reminder',{body:r.text})}catch(e){}
  const msgs=document.getElementById('msgs');
  if(msgs){const d=document.createElement('div');d.className='msg ai';
   d.innerHTML='<div class="md"><p><b>'+esc(msg)+'</b></p></div>';msgs.appendChild(d);
   msgs.scrollTop=msgs.scrollHeight;}
  saveRem(loadRem().filter(x=>x.id!==r.id));
 },Math.min(ms,2147483647));}
const saveRem=list=>{try{localStorage.setItem(RKEY,JSON.stringify(list))}catch(e){}};
function addReminder(text,at){
 const r={id:Date.now().toString(36),text:String(text).slice(0,200),at};
 const list=loadRem();list.push(r);saveRem(list);armReminder(r);
 if(window.Notification&&Notification.permission==='default')
  Notification.requestPermission().catch(()=>{});
 return r;}
loadRem().forEach(armReminder);

/* ---------- built-in: memory of preferences ---------- */
const MKEY='doivo_memory';
const getMemory=()=>{try{return localStorage.getItem(MKEY)||''}catch(e){return ''}};
const setMemory=v=>{try{localStorage.setItem(MKEY,String(v||'').slice(0,2000))}catch(e){}};

/* ---------- panel UI ---------- */
let panel=null;
function openPanel(){
 if(!panel)buildPanel();
 panel.classList.add('open');renderPanel();}
function buildPanel(){
 panel=document.createElement('div');panel.id='toolPanel';
 panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Agent tools');
 panel.innerHTML='<div class="tool-sheet"><h3>Agent tools</h3>'
  +'<p class="meta">Built-in: web search, website reading, files, charts, code run, reminders, memory, email drafts. '
  +'Image/video generation is not built in (no image/video API) — connect an MCP image tool (ChatGPT/Gemini) or video tool below; Doivo directs (plan/script first, your approval) and uses it with your permission per call.</p>'
  +'<div class="tool-sec"><h4>Connect MCP server</h4>'
  +'<input id="mcpName" placeholder="Name (e.g. Gemini image)">'
  +'<input id="mcpUrl" placeholder="MCP server URL (https://…)">'
  +'<input id="mcpToken" type="password" placeholder="Token / API key (optional, stays in this browser)">'
  +'<button class="btn v" type="button" id="mcpAdd">Connect</button> <span class="meta" id="mcpMsg"></span>'
  +'<div id="mcpList"></div></div>'
  +'<div class="tool-sec"><h4>Memory</h4><p class="meta">Preferences Doivo remembers in this browser and uses in chat.</p>'
  +'<textarea id="memText" rows="3" placeholder="e.g. Reply in Bangla, short. My shop name is …"></textarea>'
  +'<button class="btn ghost" type="button" id="memSave">Save memory</button></div>'
  +'<div class="tool-sec"><h4>Reminders</h4><div id="remList"></div>'
  +'<input id="remText" placeholder="Reminder text"><input id="remMin" type="number" min="1" placeholder="In how many minutes">'
  +'<button class="btn ghost" type="button" id="remAdd">Add reminder</button></div>'
  +'<div class="tool-sec"><h4>Email draft</h4>'
  +'<input id="emTo" placeholder="To (email)"><input id="emSub" placeholder="Subject">'
  +'<textarea id="emBody" rows="3" placeholder="Body"></textarea>'
  +'<button class="btn ghost" type="button" id="emOpen">Open draft in mail app</button> '
  +'<button class="btn v" type="button" id="emSend">Send via MCP mail tool</button>'
  +'<p class="meta">Draft always built-in. Sending only via a connected MCP mail tool, after exact preview + your permission. Never auto-send.</p>'
  +'<div id="emSlot"></div></div>'
  +'<div style="margin-top:16px"><button class="btn ghost" type="button" id="toolClose">Close</button></div></div>';
 document.body.appendChild(panel);
 panel.addEventListener('click',e=>{if(e.target===panel)panel.classList.remove('open')});
 panel.querySelector('#toolClose').onclick=()=>panel.classList.remove('open');
 panel.querySelector('#mcpAdd').onclick=async()=>{
  const name=panel.querySelector('#mcpName').value.trim()||'MCP server';
  const url=panel.querySelector('#mcpUrl').value.trim();
  const token=panel.querySelector('#mcpToken').value.trim();
  const msg=panel.querySelector('#mcpMsg');
  if(!/^https?:\/\//i.test(url)){msg.textContent='Enter a valid MCP server URL.';return;}
  const server={id:Date.now().toString(36),name,url,token,enabled:false,tools:[]};
  msg.textContent='Connecting…';
  try{const tools=await connect(server);servers.push(server);save(servers);
   msg.textContent='Connected — '+tools.length+' tool(s) found.';}
  catch(e){msg.textContent='Connect failed: '+e.message;}
  renderPanel();};
 panel.querySelector('#memSave').onclick=()=>{
  setMemory(panel.querySelector('#memText').value);renderPanel();};
 panel.querySelector('#remAdd').onclick=()=>{
  const text=panel.querySelector('#remText').value.trim();
  const min=+panel.querySelector('#remMin').value;
  if(text&&min>0){addReminder(text,Date.now()+min*60000);renderPanel();}};
 panel.querySelector('#emOpen').onclick=()=>{
  const to=panel.querySelector('#emTo').value.trim();
  const sub=encodeURIComponent(panel.querySelector('#emSub').value);
  const body=encodeURIComponent(panel.querySelector('#emBody').value);
  location.href='mailto:'+encodeURIComponent(to)+'?subject='+sub+'&body='+body;};
 panel.querySelector('#emSend').onclick=()=>{
  sendEmail(panel.querySelector('#emSlot'),{
   to:panel.querySelector('#emTo').value.trim(),
   subject:panel.querySelector('#emSub').value,
   body:panel.querySelector('#emBody').value});};}
function renderPanel(){
 if(!panel)return;
 panel.querySelector('#memText').value=getMemory();
 const list=panel.querySelector('#mcpList');list.innerHTML='';
 if(!servers.length)list.innerHTML='<p class="meta">No MCP server connected yet.</p>';
 servers.forEach(s=>{
  const row=document.createElement('div');row.className='tool-row';
  row.innerHTML='<b>'+esc(s.name)+'</b><span class="meta">'+esc(s.url)+'<br>'
   +(s.tools||[]).length+' tool(s): '+esc((s.tools||[]).map(t=>t.name).join(', ')||'—')+'</span>';
  const tg=document.createElement('button');tg.type='button';tg.className='btn ghost';
  tg.textContent=s.enabled?'Disable':'Enable';
  tg.onclick=()=>{s.enabled=!s.enabled;save(servers);renderPanel();};
  const del=document.createElement('button');del.type='button';del.className='btn ghost';
  del.textContent='Remove';
  del.onclick=()=>{servers=servers.filter(x=>x.id!==s.id);save(servers);renderPanel();};
  row.append(tg,del);list.appendChild(row);});
 const rl=panel.querySelector('#remList');rl.innerHTML='';
 const rems=loadRem();
 rl.innerHTML=rems.length?rems.map(r=>'<p class="meta">'+esc(r.text)+' — '
  +new Date(r.at).toLocaleString()+'</p>').join('')
  :'<p class="meta">No reminders set. You can also say “remind me … in 30 minutes” in chat.</p>';}
/* sidebar + composer entry points */
function mountButtons(){
 const side=document.querySelector('.side-nav')||document.querySelector('.side');
 if(side&&!document.getElementById('toolsBtn')){
  const a=document.createElement('a');a.href='#chat';a.id='toolsBtn';
  a.innerHTML='Tools (MCP) <span class="tag">agent</span>';
  a.onclick=e=>{e.preventDefault();openPanel();};
  side.appendChild(a);}
 document.querySelectorAll('[data-open-tools]').forEach(b=>{
  if(!b.dataset.toolsBound){b.dataset.toolsBound='1';
   b.addEventListener('click',()=>openPanel());}});}
if(document.readyState==='loading')
 document.addEventListener('DOMContentLoaded',mountButtons);else mountButtons();

window.__doivoTools={openPanel,servers:()=>servers,allTools,imageTool,videoTool,makeVideo,generateImage,
 imageConnectCard,search,addReminder,loadRem,getMemory,setMemory,callTool,mailTool,sendEmail};
})();
