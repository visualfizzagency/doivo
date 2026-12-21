// Sponsored placement (owner rule Dec 21 14:03):
// - NO ad below the chat box/composer, never inside reply text.
// - A labelled sponsored card may appear AFTER an answer, only
//   sometimes: after the 1st answer, then every 5 answers,
//   max 3 per session, dismissible (dismiss = none again this session).
// - Side rail 300x250 only on very wide screens (>=1680px).
// First-party from ads.json; house ads rotate until paid advertisers.
(function(){
  var cfg=null,answers=0,shown=0,idx=Math.floor(Math.random()*99);
  try{shown=+sessionStorage.getItem('doivo_ad_shown')||0;}catch(e){}
  function dismissed(){try{return !!sessionStorage.getItem('doivo_ad_dismissed');}catch(e){return false;}}
  function beacon(type,id,slot){var gw=cfg&&cfg.settings&&cfg.settings.gatewayUrl;if(!gw)return;
    try{fetch(gw.replace(/\/$/,'')+'/events/note',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({campaign:id,type:type,slot:slot}),keepalive:true}).catch(function(){});}catch(e){}}
  function live(){if(!cfg||!cfg.campaigns)return[];var today=new Date().toISOString().slice(0,10);
    return cfg.campaigns.filter(function(c){return c.active&&c.url&&c.url!=='#'&&(!c.start||c.start<=today)&&(!c.end||c.end>=today);});}
  function pick(){var l=live();if(!l.length)return null;return l[(idx++)%l.length];}
  function safe(s){var d=document.createElement('div');d.textContent=s||'';return d.innerHTML;}
  function cardHTML(c,kind){
    var icon=/^assets\//.test(c.icon||'')?c.icon:'assets/doivo-icon.svg';
    var img=/^assets\//.test(c.image||'')?c.image:'';
    return '<div class="ad-top"><span class="ad-label">Sponsored</span>'+
      '<a class="ad-why" href="https://ads.doivoai.com" target="_blank" rel="noopener">Why this ad?</a>'+
      '<button type="button" class="ad-x" aria-label="Dismiss ad">✕</button></div>'+
      '<a class="ad-main" href="'+safe(c.url)+'" target="_blank" rel="noopener sponsored">'+
      (kind!=='answer'&&img?'<img class="ad-img" src="'+img+'" alt="">':'<img class="ad-icon" src="'+icon+'" alt="">')+
      '<span class="ad-body"><b>'+safe(c.title)+'</b><span>'+safe(c.text)+'</span>'+
      '<small>'+safe(c.domain||'')+'</small></span>'+
      '<span class="ad-cta">'+safe(c.cta||'Learn more')+'</span></a>';
  }
  function wire(el,c,kind){
    el.querySelector('.ad-x').onclick=function(){
      document.querySelectorAll('.ad-slot,.ad-answer').forEach(function(s){s.remove();});
      try{sessionStorage.setItem('doivo_ad_dismissed','1');}catch(e){}};
    el.querySelector('.ad-main').addEventListener('click',function(){beacon('click',c.id,kind);});
    beacon('impression',c.id,kind);
  }
  function renderSide(){
    if(dismissed())return;
    if(!window.matchMedia('(min-width:1680px)').matches)return;
    document.querySelectorAll('.ad-rail .ad-slot').forEach(function(s){
      var c=pick();if(!c)return;var kind=s.getAttribute('data-ad-slot');
      s.innerHTML=cardHTML(c,kind);wire(s,c,kind);});
  }
  fetch('ads.json').then(function(r){return r.json()}).then(function(c){cfg=c;renderSide();}).catch(function(){});
  // Called with the finished answer element; card goes after it,
  // outside the reply text. Cap: answers 1, 6, 11 — max 3/session.
  window.__doivoAnswerDone=function(answerEl){
    answers++;
    if(dismissed()||shown>=3||!cfg)return;
    if(!(answers===1||answers%5===1))return;
    var c=pick();if(!c||!answerEl||!answerEl.parentNode)return;
    var card=document.createElement('div');
    card.className='ad-slot ad-answer';card.setAttribute('role','complementary');
    card.setAttribute('aria-label','Sponsored');
    card.innerHTML=cardHTML(c,'answer');
    answerEl.parentNode.insertBefore(card,answerEl.nextSibling);
    wire(card,c,'answer');
    shown++;try{sessionStorage.setItem('doivo_ad_shown',String(shown));}catch(e){}
  };
})();
