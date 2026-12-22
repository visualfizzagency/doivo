
// Doivo Browser background: pairing + per-site permission + actions in the
// USER's own browser. No server, no VPS: commands come from the doivoai.com
// chat tab through the content bridge, gated by a pairing code the user
// typed into this extension, per-site approval here, and a stop switch.
// Passwords/OTP/card fields are never read or typed into.
const api=globalThis.chrome;
const store={
  async get(k,d){const o=await api.storage.local.get(k);return o[k]===undefined?d:o[k];},
  async set(k,v){await api.storage.local.set({[k]:v});}
};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function originOf(u){try{return new URL(u).origin;}catch(e){return '';}}
async function waitApproval(origin,action,force){
  const allowed=await store.get('allowedSites',[]);
  if(!force&&allowed.includes(origin))return true;
  await store.set('pendingApproval',{origin,action,at:Date.now(),decision:null});
  try{await api.action.setBadgeText({text:'?'});await api.action.setBadgeBackgroundColor({color:'#6D28D9'});}catch(e){}
  for(let i=0;i<120;i++){await sleep(500);
    const p=await store.get('pendingApproval',null);
    if(!p)return false;
    if(p.decision==='allow-once'){await store.set('pendingApproval',null);return true;}
    if(p.decision==='allow-always'){
      const a=await store.get('allowedSites',[]);if(!a.includes(origin))a.push(origin);
      await store.set('allowedSites',a);await store.set('pendingApproval',null);return true;}
    if(p.decision==='deny'){await store.set('pendingApproval',null);return false;}
    if(await store.get('stopped',false))return false;
  }
  await store.set('pendingApproval',null);return false;
}
async function ensureHostPermission(origin){
  // Optional host permission is requested from the popup (user gesture);
  // here we only check. activeTab/scripting may still cover the tab.
  try{return await api.permissions.contains({origins:[origin+'/*']});}catch(e){return false;}
}
// Page-side functions (serialized into the tab). Self-contained.
function pageRead(){
  const clean=s=>(s||'').replace(/\s+/g,' ').trim();
  document.querySelectorAll('input[type=password]').forEach(i=>{i.value='';});
  return {url:location.href,title:document.title,
    headings:[...document.querySelectorAll('h1,h2,h3')].slice(0,12).map(n=>clean(n.textContent)).filter(Boolean),
    text:clean(document.body?document.body.innerText:'').slice(0,8000),
    links:[...document.querySelectorAll('a[href]')].slice(0,40).map(a=>({text:clean(a.textContent).slice(0,80),href:a.href})).filter(l=>l.text)};
}
function pageClick(sel,text){
  const els=[...document.querySelectorAll(sel||'a,button,[role=button],input[type=submit],input[type=button]')];
  const el=text?els.find(e=>(e.innerText||e.value||'').trim().toLowerCase().includes(String(text).toLowerCase())):els[0];
  if(!el)return{ok:false,error:'element not found'};
  el.scrollIntoView({block:'center'});el.click();
  return{ok:true,clicked:(el.innerText||el.value||sel||'').trim().slice(0,80),url:location.href};
}
function pageType(sel,text,submit){
  const el=document.querySelector(sel||'input:not([type=hidden]),textarea,[contenteditable=true]');
  if(!el)return{ok:false,error:'field not found'};
  const type=(el.getAttribute('type')||'').toLowerCase();
  const ac=(el.getAttribute('autocomplete')||'').toLowerCase();
  const nm=((el.name||'')+' '+(el.id||'')).toLowerCase();
  if(type==='password'||/cc-|card|otp|one-time|pin|cvv|password/.test(ac+' '+nm))
    return{ok:false,error:'refused: password/OTP/card fields are never typed into — type it yourself'};
  el.focus();
  if(el.isContentEditable){document.execCommand('selectAll',false,null);document.execCommand('insertText',false,String(text));}
  else{const setter=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value')?.set;
    if(setter)setter.call(el,String(text));else el.value=String(text);
    el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));}
  if(submit&&el.form)el.form.requestSubmit?el.form.requestSubmit():el.form.submit();
  return{ok:true,typed:String(text).length,url:location.href};
}
function pageScroll(y){window.scrollBy(0,Number(y)||600);return{ok:true,y:window.scrollY,url:location.href};}
async function runInTab(tabId,func,args){
  const [r]=await api.scripting.executeScript({target:{tabId},func,args:args||[]});
  return r?r.result:null;
}
async function handle(msg,sender){
  const {action,args}=msg;
  if(action==='ping')return{ok:true,paired:!!(await store.get('pairingCode','')),stopped:await store.get('stopped',false),version:'0.1.0'};
  const code=await store.get('pairingCode','');
  if(!code||msg.code!==code)return{ok:false,error:'not paired — enter the pairing code from Doivo chat into the extension popup'};
  if(action==='stop'){await store.set('stopped',true);return{ok:true,stopped:true};}
  if(action==='resume'){await store.set('stopped',false);return{ok:true,stopped:false};}
  if(await store.get('stopped',false))return{ok:false,error:'stopped by user — resume in the extension popup or chat'};
  if(action==='listTabs'){
    const tabs=await api.tabs.query({});
    return{ok:true,tabs:tabs.map(t=>({id:t.id,title:(t.title||'').slice(0,80),url:t.url,active:t.active}))};}
  if(action==='open'){
    const url=String(args.url||'');const origin=originOf(url);
    if(!/^https?:$/.test(new URL(url).protocol))return{ok:false,error:'only http/https pages'};
    if(!(await waitApproval(origin,'open')))return{ok:false,error:'user denied this site in the extension'};
    const tab=await api.tabs.create({url,active:args.active!==false});
    await sleep(1200);
    return{ok:true,tabId:tab.id,url,hostPermission:await ensureHostPermission(origin)};}
  // Actions on a tab: resolve tab, check its site approval.
  let tab=null;
  if(args.tabId)tab=await api.tabs.get(args.tabId).catch(()=>null);
  if(!tab){const act=await api.tabs.query({active:true,currentWindow:true});tab=act[0];}
  if(!tab)return{ok:false,error:'no tab'};
  const origin=originOf(tab.url||'');
  // captureVisibleTab needs <all_urls> (or an activeTab click); a per-site
  // host grant is not enough, so screenshots always go through the popup
  // approval card until that optional permission is granted.
  let force=false;
  if(action==='screenshot'){
    try{force=!(await api.permissions.contains({origins:['<all_urls>']}));}catch(e){force=true;}
  }
  if(!(await waitApproval(origin,action,force)))return{ok:false,error:'user denied this site in the extension'};
  if(action==='read')return{ok:true,...(await runInTab(tab.id,pageRead))};
  if(action==='click')return await runInTab(tab.id,pageClick,[args.selector||'',args.text||'']);
  if(action==='type')return await runInTab(tab.id,pageType,[args.selector||'',args.text||'',!!args.submit]);
  if(action==='scroll')return await runInTab(tab.id,pageScroll,[args.y||600]);
  if(action==='screenshot'){
    await api.tabs.update(tab.id,{active:true});await sleep(350);
    const dataUrl=await api.tabs.captureVisibleTab(tab.windowId,{format:'jpeg',quality:70});
    return{ok:true,screenshot:dataUrl,url:tab.url,title:tab.title};}
  if(action==='closeTab'){await api.tabs.remove(tab.id);return{ok:true,closed:tab.id};}
  return{ok:false,error:'unknown action '+action};
}
api.runtime.onMessage.addListener((msg,sender,sendResponse)=>{
  if(!msg||msg.kind!=='doivo-command')return;
  handle(msg,sender).then(sendResponse).catch(e=>sendResponse({ok:false,error:String(e&&e.message||e)}));
  return true; // async response
});
