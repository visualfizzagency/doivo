// Doivo retention layer — local-first, no tracking beyond aggregate ad counts.
(function(){
  // PWA
  if('serviceWorker' in navigator){navigator.serviceWorker.register('sw.js').catch(()=>{});}
  let deferred=null;addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;
    document.querySelectorAll('[data-install]').forEach(b=>{b.style.display='inline-block';
      b.onclick=async()=>{deferred.prompt();await deferred.userChoice;deferred=null;b.style.display='none';};});});
  // Daily streak (local only)
  try{const today=new Date().toISOString().slice(0,10);let s=JSON.parse(localStorage.getItem('doivo-streak')||'{}');
    if(s.last!==today){const y=new Date(Date.now()-864e5).toISOString().slice(0,10);
      s={days:(s.last===y?(s.days||0)+1:1),last:today};localStorage.setItem('doivo-streak',JSON.stringify(s));}
    document.querySelectorAll('[data-streak]').forEach(el=>el.textContent=s.days>1?('🔥 '+s.days+'-day streak — free, no credits to lose'):'Free · $0 · no credits, no daily cap to fear');
  }catch(e){}
  // Sponsored note dismiss (first-party, labelled)
  document.querySelectorAll('.partner-note button').forEach(b=>b.onclick=()=>b.closest('.partner-note').remove());
  // Keyboard shortcuts: / focus chat/search, g then key navigation
  addEventListener('keydown',e=>{if(/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))return;
    if(e.key==='/'){const t=document.querySelector('#input,#q,input[type=search]');if(t){e.preventDefault();t.focus();}}
    if(e.key==='?'){const h=document.querySelector('#shortcuts');if(h)h.scrollIntoView({behavior:'smooth'});}});
  // Template / prompt copy buttons
  document.querySelectorAll('[data-copy]').forEach(b=>b.onclick=()=>{navigator.clipboard&&navigator.clipboard.writeText(b.dataset.copy);
    const old=b.textContent;b.textContent='Copied ✓';setTimeout(()=>b.textContent=old,1400);});
  // Export / share conversation
  const ex=document.querySelector('#exportChat');
  if(ex)ex.onclick=async()=>{const text=[...document.querySelectorAll('#msgs .msg')].map(m=>m.innerText).join('\n\n');
    if(navigator.share){try{await navigator.share({title:'Doivo chat',text});return;}catch(e){}}
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/plain'}));
    a.download='doivo-chat.txt';a.click();};
  // Onboarding: first visit hint
  try{if(!localStorage.getItem('doivo-onboarded')){const el=document.querySelector('[data-onboard]');
    if(el){el.style.display='block';el.querySelector('button').onclick=()=>{el.remove();localStorage.setItem('doivo-onboarded','1');};}}}catch(e){}
})();
