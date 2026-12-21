// First-party sponsored banners OUTSIDE the chat box (owner rule Dec 21):
// never inside the message stream or replies. Placements use standard
// Google Ads sizes that fit the layout:
//   below chat : 728x90 leaderboard / 468x60 / 360x60 / 320x50 (responsive)
//   side rail  : 300x250 medium rectangles (desktop wide screens)
// Labelled Sponsored, dismissible, frequency-capped, house ads rotate
// until paid advertisers. Served same-origin from ads.json.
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
  function render(slot){
    if(dismissed()||shown>=6)return;
    var c=pick();if(!c)return;
    var kind=slot.getAttribute('data-ad-slot');
    var icon=/^assets\//.test(c.icon||'')?c.icon:'assets/doivo-icon.svg';
    var img=/^assets\//.test(c.image||'')?c.image:'';
    slot.innerHTML='<div class="ad-top"><span class="ad-label">Sponsored</span>'+
      '<a class="ad-why" href="https://ads.doivoai.com" target="_blank" rel="noopener">Why this ad?</a>'+
      '<button type="button" class="ad-x" aria-label="Dismiss ad">✕</button></div>'+
      '<a class="ad-main" href="'+safe(c.url)+'" target="_blank" rel="noopener sponsored">'+
      (kind!=='below'&&img?'<img class="ad-img" src="'+img+'" alt="">':'<img class="ad-icon" src="'+icon+'" alt="">')+
      '<span class="ad-body"><b>'+safe(c.title)+'</b><span>'+safe(c.text)+'</span>'+
      '<small>'+safe(c.domain||'')+'</small></span>'+
      '<span class="ad-cta">'+safe(c.cta||'Learn more')+'</span></a>';
    slot.querySelector('.ad-x').onclick=function(){
      document.querySelectorAll('.ad-slot').forEach(function(s){s.innerHTML='';s.style.display='none';});
      try{sessionStorage.setItem('doivo_ad_dismissed','1');}catch(e){}};
    slot.querySelector('.ad-main').addEventListener('click',function(){beacon('click',c.id,kind);});
    shown++;try{sessionStorage.setItem('doivo_ad_shown',String(shown));}catch(e){}
    beacon('impression',c.id,kind);
  }
  function renderAll(){
    if(dismissed()){document.querySelectorAll('.ad-slot').forEach(function(s){s.style.display='none';});return;}
    document.querySelectorAll('.ad-slot').forEach(function(s){
      var side=s.getAttribute('data-ad-slot')!=='below';
      if(side&&!window.matchMedia('(min-width:1280px)').matches)return;
      render(s);});
  }
  fetch('ads.json').then(function(r){return r.json()}).then(function(c){cfg=c;renderAll();}).catch(function(){});
  // Rotate the below-chat banner after answers (cap: max 6 impressions/session).
  // Nothing is ever inserted into the message stream.
  window.__doivoAnswerDone=function(){answers++;
    if(answers%2===0){var s=document.querySelector('[data-ad-slot="below"]');if(s)render(s);}};
})();
