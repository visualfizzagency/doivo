/* Doivo chat tools — all browser-side, nothing stored on a server:
   copy / regenerate / edit-resend per message, export & copy whole chat,
   clear, search-in-chat, draft autosave, scroll-to-bottom. */
(function(){
const msgs=document.getElementById('msgs'),input=document.getElementById('input'),
 form=document.getElementById('form');
if(!msgs||!input||!form)return;
const css=`
.msg{position:relative}
.msg-tools{display:flex;gap:6px;margin-top:6px;opacity:0;transition:opacity .18s}
.msg:hover .msg-tools,.msg:focus-within .msg-tools{opacity:1}
@media(hover:none){.msg-tools{opacity:.75}}
.msg-tools button{font:600 11.5px Inter,system-ui,sans-serif;padding:4px 10px;border-radius:999px;
 border:1px solid var(--line,#e5e0d5);background:#fff;color:#374151;cursor:pointer}
.msg-tools button:hover{border-color:#6D28D9;color:#6D28D9}
.msg.user .msg-tools{justify-content:flex-end}
.side-tools{display:grid;gap:6px;padding:4px 0}
.side-tools button{text-align:left;font:600 12.5px Inter,system-ui,sans-serif;padding:7px 10px;
 border-radius:10px;border:1px solid var(--line,#e5e0d5);background:transparent;color:inherit;cursor:pointer}
.side-tools button:hover{border-color:#6D28D9;color:#6D28D9}
#chatSearch{width:100%;box-sizing:border-box;padding:8px 10px;border-radius:10px;
 border:1px solid var(--line,#e5e0d5);background:#fff;font:inherit;font-size:13px}
.msg.search-hit{outline:2px solid #6D28D9;outline-offset:3px;border-radius:12px}
#scrollBottom{position:sticky;bottom:10px;float:right;z-index:5;width:38px;height:38px;border-radius:50%;
 border:1px solid var(--line,#e5e0d5);background:#fff;box-shadow:0 8px 24px rgba(17,24,39,.16);
 cursor:pointer;font-size:16px;display:none}
#draftNote{font-size:11px;color:#9ca3af}`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
const textOf=m=>{const b=m.querySelector('.md');return (b?b.innerText:m.innerText).trim();};
async function copyText(t,btn){try{await navigator.clipboard.writeText(t);}
 catch(_){const ta=document.createElement('textarea');ta.value=t;document.body.appendChild(ta);
  ta.select();document.execCommand('copy');ta.remove();}
 if(btn){const o=btn.textContent;btn.textContent='Copied ✓';
  setTimeout(()=>btn.textContent=o,1400);}}
function toolsFor(m){
 if(m.querySelector('.msg-tools')||m.querySelector('.thinking'))return;
 const bar=document.createElement('div');bar.className='msg-tools';
 const mk=(label,fn)=>{const b=document.createElement('button');b.type='button';
  b.textContent=label;b.onclick=()=>fn(b);bar.appendChild(b);};
 mk('Copy',b=>copyText(textOf(m),b));
 if(m.classList.contains('ai')){
  mk('Regenerate',()=>{
   const users=[...msgs.querySelectorAll('.msg.user')];
   const last=users[users.length-1];if(!last)return;
   input.value=textOf(last);input.focus();form.requestSubmit();});
  mk('Read aloud',b=>{
   if(!('speechSynthesis' in window)){b.textContent='No voice here';return;}
   if(speechSynthesis.speaking){speechSynthesis.cancel();b.textContent='Read aloud';return;}
   const u=new SpeechSynthesisUtterance(textOf(m).slice(0,1200));
   u.onend=()=>b.textContent='Read aloud';b.textContent='Stop voice';
   speechSynthesis.speak(u);});
 }else{
  mk('Edit',()=>{input.value=textOf(m);input.focus();
   input.dispatchEvent(new Event('input',{bubbles:true}));});
  mk('Resend',()=>{input.value=textOf(m);form.requestSubmit();});
 }
 m.appendChild(bar);
}
function scan(){msgs.querySelectorAll('.msg').forEach(toolsFor);}
new MutationObserver(()=>setTimeout(scan,60)).observe(msgs,{childList:true,subtree:true});
scan();
/* Sidebar: export / copy all / clear / search-in-chat */
const side=document.querySelector('.side');
function chatMarkdown(){
 const lines=['# Doivo chat',''];
 msgs.querySelectorAll('.msg').forEach(m=>{
  lines.push(m.classList.contains('user')?'**You:**':'**Doivo:**','',textOf(m),'');});
 return lines.join('\n');}
if(side){
 const h=document.createElement('h5');h.textContent='Chat tools';
 const box=document.createElement('div');box.className='side-tools';
 const search=document.createElement('input');search.id='chatSearch';
 search.type='search';search.placeholder='Search in this chat…';
 search.setAttribute('aria-label','Search in this chat');
 search.addEventListener('input',()=>{
  const q=search.value.trim().toLowerCase();let first=null;
  msgs.querySelectorAll('.msg').forEach(m=>{
   const hit=q&&textOf(m).toLowerCase().includes(q);
   m.classList.toggle('search-hit',!!hit);if(hit&&!first)first=m;});
  if(first)first.scrollIntoView({behavior:'smooth',block:'center'});});
 const mk=(label,fn)=>{const b=document.createElement('button');b.type='button';
  b.textContent=label;b.onclick=()=>fn(b);box.appendChild(b);};
 mk('Export chat (.md)',()=>{
  const blob=new Blob([chatMarkdown()],{type:'text/markdown'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);
  a.download='doivo-chat-'+new Date().toISOString().slice(0,10)+'.md';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),4000);});
 mk('Copy whole chat',b=>copyText(chatMarkdown(),b));
 mk('Clear chat',()=>{
  if(!confirm('Clear this chat on this device?'))return;
  document.getElementById('clearChat')?.click();
  msgs.querySelectorAll('.msg').forEach((m,i)=>{if(i>0)m.remove();});
  localStorage.removeItem('doivo_draft');});
 box.prepend(search);
 const auth=document.getElementById('authArea');
 side.insertBefore(h,auth);side.insertBefore(box,auth);
}
/* Draft autosave (this browser only) */
const note=document.createElement('span');note.id='draftNote';
document.querySelector('.comp-hint')?.after(note);
const saved=localStorage.getItem('doivo_draft');
if(saved&&!input.value){input.value=saved;note.textContent=' · draft restored';
 input.dispatchEvent(new Event('input',{bubbles:true}));}
input.addEventListener('input',()=>{
 if(input.value.trim()){localStorage.setItem('doivo_draft',input.value);
  note.textContent=' · draft saved';}
 else{localStorage.removeItem('doivo_draft');note.textContent='';}});
form.addEventListener('submit',()=>{localStorage.removeItem('doivo_draft');
 note.textContent='';});
/* Scroll-to-bottom */
const sb=document.createElement('button');sb.id='scrollBottom';sb.type='button';
sb.textContent='↓';sb.setAttribute('aria-label','Scroll to latest');
sb.onclick=()=>msgs.scrollTo({top:msgs.scrollHeight,behavior:'smooth'});
msgs.appendChild(sb);
msgs.addEventListener('scroll',()=>{
 sb.style.display=(msgs.scrollHeight-msgs.scrollTop-msgs.clientHeight>320)?'block':'none';});
/* Ctrl/Cmd+K focuses search-in-chat */
addEventListener('keydown',e=>{
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
  const s=document.getElementById('chatSearch');
  if(s){e.preventDefault();s.focus();}}});
})();
