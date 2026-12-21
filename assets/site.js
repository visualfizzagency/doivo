(function(){var p=location.pathname;if(p.endsWith('/index.html'))p=p.slice(0,-10)||'/';else if(p.endsWith('.html'))p=p.slice(0,-5);if(p!==location.pathname){try{history.replaceState(null,'',p+location.search+location.hash);}catch(e){}}})();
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
    document.querySelectorAll('[data-streak]').forEach(el=>el.textContent=s.days>1?(''+s.days+'-day streak — free, no credits to lose'):'Free · $0 · no credits, no daily cap to fear');
  }catch(e){}
  // Sponsored note dismiss (first-party, labelled)
  document.querySelectorAll('.partner-note button').forEach(b=>b.onclick=()=>b.closest('.partner-note').remove());
  // Keyboard shortcuts: / focus chat/search, g then key navigation
  addEventListener('keydown',e=>{if(/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))return;
    if(e.key==='/'){const t=document.querySelector('#input,#q,input[type=search]');if(t){e.preventDefault();t.focus();}}
    if(e.key==='?'){const h=document.querySelector('#shortcuts');if(h)h.scrollIntoView({behavior:'smooth'});}});
  // Template / prompt copy buttons
  document.querySelectorAll('[data-copy]').forEach(b=>b.onclick=()=>{navigator.clipboard&&navigator.clipboard.writeText(b.dataset.copy);
    const old=b.textContent;b.textContent='Copied';setTimeout(()=>b.textContent=old,1400);});
  // Export / share conversation
  const ex=document.querySelector('#exportChat');
  if(ex)ex.onclick=async()=>{const text=[...document.querySelectorAll('#msgs .msg')].map(m=>m.innerText).join('\n\n');
    if(navigator.share){try{await navigator.share({title:'Doivo chat',text});return;}catch(e){}}
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/plain'}));
    a.download='doivo-chat.txt';a.click();};
  // Onboarding: first visit hint
  try{if(!localStorage.getItem('doivo-onboarded')){const el=document.querySelector('[data-onboard]');
    if(el){el.classList.add('show');el.querySelector('button').onclick=()=>{el.remove();localStorage.setItem('doivo-onboarded','1');};}}}catch(e){}
})();

// ---- UI v3 motion: reveal, count-up, house-ad rotation (reduced-motion safe) ----
(function(){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const io=('IntersectionObserver' in window)&&!reduced?new IntersectionObserver(es=>{
    es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);
      e.target.querySelectorAll('[data-count]').forEach(countUp);
      if(e.target.hasAttribute('data-count'))countUp(e.target);}});
  },{threshold:.01,rootMargin:'0px 0px -40px'}):null;
  function countUp(el){if(el.dataset.done)return;el.dataset.done=1;
    const end=parseFloat(el.dataset.count),suf=el.dataset.suffix||'',pre=el.dataset.prefix||'';
    if(reduced||isNaN(end)){el.textContent=pre+end+suf;return;}
    const t0=performance.now(),dur=1300;
    (function tick(t){const p=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-p,3);
      el.textContent=pre+Math.round(end*e)+suf;if(p<1)requestAnimationFrame(tick);})(t0);}
  document.querySelectorAll('.rv').forEach(el=>io?io.observe(el):el.classList.add('in'));setTimeout(()=>{document.querySelectorAll('.rv:not(.in)').forEach(el=>{const r=el.getBoundingClientRect();if(r.top<innerHeight*1.2)el.classList.add('in')})},1600);/*rv-fallback*/
  document.querySelectorAll('[data-count]').forEach(el=>{if(!io)countUp(el);});
  // House sponsored rotation (banner card, first-party)
  const slot=document.getElementById('houseAd'),dots=document.getElementById('houseDots');
  if(slot&&window.HOUSE_ADS&&window.HOUSE_ADS.length>1&&!reduced){
    let i=0;setInterval(()=>{if(document.hidden||slot.dataset.dismissed)return;
      i=(i+1)%window.HOUSE_ADS.length;slot.style.opacity=0;
      setTimeout(()=>{slot.innerHTML=window.HOUSE_ADS[i];slot.style.opacity=1;
        if(dots)[...dots.children].forEach((d,j)=>d.className=j===i?'on':'');},260);
    },8000);slot.style.transition='opacity .26s';}
  document.addEventListener('click',e=>{const x=e.target.closest('.ad-x');
    if(x){const c=x.closest('.adcard');const host=c&&c.parentElement;
      if(host&&host.id==='houseAd')host.dataset.dismissed='1';if(c)c.remove();
      if(dots&&slot&&!slot.children.length)dots.remove();}});
})();

// Global auth header: persist OAuth return on any page + reflect signed-in state everywhere.
(function(){
 try{const h=new URLSearchParams(location.hash.slice(1));
  if(h.get('token')&&h.get('email')){localStorage.setItem('doivo_session',h.get('token'));
   localStorage.setItem('doivo_user',JSON.stringify({email:h.get('email'),name:h.get('name')||'',verified:true}));
   history.replaceState(null,'',location.pathname+location.search);}}catch(e){}
 function user(){try{return JSON.parse(localStorage.getItem('doivo_user')||'null')}catch(e){return null}}
 function render(){
  const u=user(),tok=localStorage.getItem('doivo_session');
  const area=document.getElementById('authArea')||document.querySelector('nav .nav>span:last-child');
  if(!area)return;
  if(u||tok){const label=(u&&(u.name||u.email))||'Account';
   area.innerHTML='<a class="btn g" href="/settings"></a> <a class="btn" href="/chat">Open chat</a> <button class="btn g" type="button" data-logout>Log out</button>';
   area.querySelector('a').textContent=label;
   area.querySelector('[data-logout]').onclick=()=>{localStorage.removeItem('doivo_session');localStorage.removeItem('doivo_user');location.href='/';};
   document.querySelectorAll('footer a[href="/login"]').forEach(a=>{a.textContent='Settings';a.href='/settings';});
  }
 }
 render();addEventListener('pageshow',render);
 addEventListener('storage',e=>{if(['doivo_user','doivo_session'].includes(e.key))render();});
})();
