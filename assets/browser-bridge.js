/* Doivo Browser bridge (web chat side): pair with the user's own browser
   extension, per-site/action permission, stop button, screenshot in chat.
   No server browser, no VPS — everything runs on the user's device. */
(function(){
'use strict';
const esc=s=>String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let seq=0;const pending=new Map();let extReady=false,paired=false;
function code(){let c=localStorage.getItem('doivo_browser_code');
  if(!c){c=Array.from(crypto.getRandomValues(new Uint8Array(4))).map(b=>'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[b%31]).join('').slice(0,6);
    localStorage.setItem('doivo_browser_code',c);}return c;}
window.addEventListener('message',e=>{
  if(e.source!==window||!e.data||e.data.source!=='doivo-extension')return;
  if(e.data.type==='ready'){extReady=true;refreshChip();return;}
  const p=pending.get(e.data.id);if(p){pending.delete(e.data.id);p(e.data.resp);}});
function command(action,args,timeoutMs){
  return new Promise(resolve=>{
    const id='b'+(++seq);
    const timer=setTimeout(()=>{pending.delete(id);
      resolve({ok:false,error:'extension not responding — is Doivo Browser installed and paired?'});},timeoutMs||90000);
    pending.set(id,r=>{clearTimeout(timer);resolve(r||{ok:false,error:'empty response'});});
    window.postMessage({source:'doivo-chat',id,code:code(),action,args:args||{}},location.origin);});}
async function status(){const r=await command('ping',{},2500);
  if(r&&r.ok){extReady=true;paired=!!r.paired;}refreshChip();return r;}
const sessionAllow=new Set();
function askAction(container,label,origin){
  return new Promise(resolve=>{
    if(origin&&sessionAllow.has(origin))return resolve(true);
    container.innerHTML='<p>Doivo wants to <b>'+esc(label)+'</b>'+(origin?' on <b>'+esc(origin)+'</b>':'')+
      ' in <b>your browser</b>. The extension will also ask you there. Allow?</p>'+
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">'+
      '<button class="btn v" type="button" data-b="once">Allow once</button>'+
      '<button class="btn ghost" type="button" data-b="session">Allow this site (session)</button>'+
      '<button class="btn ghost" type="button" data-b="deny">Deny</button></div>';
    container.querySelectorAll('[data-b]').forEach(b=>b.onclick=()=>{
      if(b.dataset.b==='session'&&origin)sessionAllow.add(origin);
      resolve(b.dataset.b!=='deny');});});}
function connectCard(container){
  container.innerHTML='<p><b>Connect your browser</b> — Doivo can open, read, click and type in your own browser tabs, with your permission for every site and action. No server browser. It never touches passwords; you log in yourself.</p>'+
   '<p>1. Install the free <b>Doivo Browser</b> extension (Chrome/Edge/Firefox) from the <a href="https://github.com/visualfizzagency/doivo/tree/main/browser-extension" target="_blank" rel="noopener">Doivo GitHub</a> (load-unpacked until store listings are live).<br>'+
   '2. Open the extension popup and type this pairing code:</p>'+
   '<p style="font-size:26px;letter-spacing:6px;font-weight:700">'+esc(code())+'</p>'+
   '<p class="meta" data-bstatus>Checking extension…</p>'+
   '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn v" type="button" data-bcheck>Check connection</button>'+
   '<button class="btn ghost" type="button" data-bstop>Stop browser access</button></div>';
  const st=container.querySelector('[data-bstatus]');
  const check=async()=>{const r=await status();
    st.textContent=r&&r.ok?(r.paired?'Connected and paired. Ask me to open a site in your browser.':'Extension found — now type the code in its popup.')
      :'Extension not detected yet. Install it, reload this page, then check again.';};
  container.querySelector('[data-bcheck]').onclick=check;
  container.querySelector('[data-bstop]').onclick=async()=>{
    const r=await command('stop',{});st.textContent=r&&r.ok?'Stopped. Doivo cannot use your browser until you resume.':'Stop failed: '+esc(r&&r.error);};
  check();}
async function openAndRead(container,url){
  const origin=new URL(url).origin;
  if(!(await askAction(container,'open and read '+url,origin)))
    return{denied:true};
  container.innerHTML='<p>Opening <b>'+esc(url)+'</b> in your browser… approve it in the extension popup if asked.</p>';
  const opened=await command('open',{url});
  if(!opened.ok)return{error:opened.error};
  const read=await command('read',{tabId:opened.tabId});
  const shot=await command('screenshot',{tabId:opened.tabId});
  if(shot&&shot.ok&&shot.screenshot)
    container.innerHTML='<p>Opened in your browser:</p><img alt="Screenshot from your browser" style="max-width:100%;border-radius:12px;border:1px solid #e7e2d8" src="'+shot.screenshot+'">';
  return{opened,read};}
function isBrowserIntent(t){
  return /\b(my browser|amar browser|browser e|browser-e|in my tab|amar tab)\b/i.test(t)
    &&/\b(open|kholo|dekho|read|poro|click|type|likho|go to|jao|visit|screenshot)\b/i.test(t);}
let chip=null;
function refreshChip(){if(chip)chip.textContent=extReady?(paired?'Browser connected':'Connect Browser'):'Connect Browser';}
function mount(){
  const row=document.querySelector('.comp-row');if(!row||chip)return;
  chip=document.createElement('button');chip.type='button';chip.className='chip';
  chip.style.cssText='padding:5px 11px;font-size:12px';chip.textContent='Connect Browser';
  chip.onclick=()=>{const msgs=document.getElementById('msgs');if(!msgs)return;
    const d=document.createElement('div');d.className='msg ai';
    const b=document.createElement('div');b.className='md';d.appendChild(b);msgs.appendChild(d);
    connectCard(b);msgs.scrollTop=msgs.scrollHeight;};
  row.appendChild(chip);status();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
window.__doivoBrowser={command,status,connectCard,openAndRead,isBrowserIntent,askAction,
  stop:()=>command('stop',{}),resume:()=>command('resume',{})};
})();
