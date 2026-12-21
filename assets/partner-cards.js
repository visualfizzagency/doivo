// Sponsored placement (owner rule Dec 21 14:03):
// - NO ad below the chat box/composer, never inside reply text.
// - A labelled sponsored card may appear AFTER an answer, only
//   sometimes: after the 1st answer, then every 5 answers,
//   max 3 per session, dismissible (dismiss = none again this session).
// - Side rail 300x250 only on very wide screens (>=1680px).
// First-party from ads.json; house ads rotate until paid advertisers.
(function(){
  var cfg=null,answers=0,shown=0,idx=Math.floor(Math.random()*99);
  var HOUSE={settings:{gatewayUrl:'https://doivo-gateway.loomreply.workers.dev'},campaigns:[
   {active:true,id:'house-llmpool',title:'LLMPool',text:'Every free model, one pool — for your editor and apps.',cta:'Try it free',url:'https://visualfizzagency.github.io/llmpool/',domain:'LLMPool',icon:'assets/house/llmpool-icon.png'},
   {active:true,id:'house-loomreply',title:'LoomReply',text:'Discover prompts and render in seconds.',cta:'Explore prompts',url:'https://loomreply.com',domain:'loomreply.com',icon:'assets/house/loomreply-icon.png'},
   {active:true,id:'house-visualfizz',title:'VisualFizz',text:'Brand identity, AI video and design.',cta:'See work',url:'https://visualfizzagency.github.io/visualfizz/',domain:'VisualFizz',icon:'assets/house/visualfizz-icon.png'},
   {active:true,id:'house-deen',title:'Deen Er Pothe',text:'Prayer times, Quran and daily reminders — free.',cta:'Open free',url:'https://deenerpothe.org',domain:'deenerpothe.org',icon:'assets/house/deen-er-pothe-icon.png'}]};
  cfg=HOUSE;
  function dismissed(){try{return !!sessionStorage.getItem('doivo_ad_dismissed');}catch(e){return false;}}
  function beacon(type,id,slot){var gw=cfg&&cfg.settings&&cfg.settings.gatewayUrl;if(!gw)return;
    try{fetch(gw.replace(/\/$/,'')+'/events/note',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({campaign:id,type:type,slot:slot}),keepalive:true}).catch(function(){renderSide();});}catch(e){}}
  function live(){if(!cfg||!cfg.campaigns)return[];var today=new Date().toISOString().slice(0,10);
    return cfg.campaigns.filter(function(c){return c.active&&c.url&&c.url!=='#'&&(!c.start||c.start<=today)&&(!c.end||c.end>=today);});}
  function pick(){var l=live();if(!l.length)return null;return l[(idx++)%l.length];}
  function safe(s){var d=document.createElement('div');d.textContent=s||'';return d.innerHTML;}
  function cardHTML(c,kind){
    var icon=/^assets\//.test(c.icon||'')?c.icon:'assets/doivo-icon.svg';
    var img=/^assets\//.test(c.image||'')?c.image:'';
    return '<div class="dvp-top"><span class="dvp-label">Sponsored</span>'+
      '<a class="dvp-why" href="https://ads.doivoai.com" target="_blank" rel="noopener">Why this ad?</a>'+
      '<button type="button" class="dvp-x" aria-label="Dismiss ad">✕</button></div>'+
      '<a class="dvp-main" href="'+safe(c.url)+'" target="_blank" rel="noopener sponsored">'+
      (kind!=='answer'&&img?'<img class="dvp-img" src="'+img+'" alt="">':'<img class="dvp-icon" src="'+icon+'" alt="">')+
      '<span class="dvp-body"><b>'+safe(c.title)+'</b><span>'+safe(c.text)+'</span>'+
      '<small>'+safe(c.domain||'')+'</small></span>'+
      '<span class="dvp-cta">'+safe(c.cta||'Learn more')+'</span></a>';
  }
  function wire(el,c,kind){
    el.querySelector('.dvp-x').onclick=function(){
      document.querySelectorAll('.dvp-slot,.dvp-answer').forEach(function(s){s.remove();});
      try{sessionStorage.setItem('doivo_ad_dismissed','1');}catch(e){}};
    el.querySelector('.dvp-main').addEventListener('click',function(){beacon('click',c.id,kind);});
    beacon('impression',c.id,kind);
  }
  function renderSide(){
    if(dismissed())return;
    if(!window.matchMedia('(min-width:1680px)').matches)return;
    document.querySelectorAll('.dvp-rail .dvp-slot').forEach(function(s){
      var c=pick();if(!c)return;var kind=s.getAttribute('data-dvp-slot');
      s.innerHTML=cardHTML(c,kind);wire(s,c,kind);});
  }
  fetch('ads.json?v=2').then(function(r){return r.json()}).then(function(c){cfg=c;renderSide();}).catch(function(){renderSide();});
  // Called with the finished answer element; card goes after it,
  // outside the reply text. Cap: answers 1, 6, 11 — max 3/session.
  window.__doivoAnswerDone=function(answerEl){
    answers++;
    if(dismissed()||shown>=3||!cfg)return;
    if(!(answers===1||answers%5===1))return;
    var c=pick();if(!c||!answerEl||!answerEl.parentNode)return;
    var card=document.createElement('div');
    card.className='dvp-slot dvp-answer';card.setAttribute('role','complementary');
    card.setAttribute('aria-label','Sponsored');
    card.innerHTML=cardHTML(c,'answer');
    answerEl.parentNode.insertBefore(card,answerEl.nextSibling);
    wire(card,c,'answer');
    shown++;
    var toCard=function(){var box=card.closest('.msgs');
      if(box)box.scrollTo({top:box.scrollHeight,behavior:'instant'});};
    requestAnimationFrame(toCard);
    setTimeout(toCard,400); /* actbar/icon may grow layout after insert */
  };
})();
