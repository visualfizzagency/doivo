// First-party sponsored card in chat flow (ChatGPT-style placement):
// below a completed answer, never inside reply text. Clearly labelled,
// dismissible, frequency-capped, house ads until paid advertisers.
(function(){
  var cfg=null,answers=0,shown=0,idx=Math.floor(Math.random()*99);
  try{shown=+sessionStorage.getItem('doivo_ad_shown')||0;}catch(e){}
  fetch('ads.json').then(function(r){return r.json()}).then(function(c){cfg=c;}).catch(function(){});
  function beacon(type,id){var gw=cfg&&cfg.settings&&cfg.settings.gatewayUrl;if(!gw)return;
    try{fetch(gw.replace(/\/$/,'')+'/events/note',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({campaign:id,type:type}),keepalive:true}).catch(function(){});}catch(e){}}
  function pick(){if(!cfg||!cfg.campaigns)return null;var today=new Date().toISOString().slice(0,10);
    var live=cfg.campaigns.filter(function(c){return c.active&&c.url&&c.url!=='#'&&(!c.start||c.start<=today)&&(!c.end||c.end>=today);});
    if(!live.length)return null;return live[(idx++)%live.length];}
  window.__doivoAnswerDone=function(afterEl){
    answers++;
    // Cap: first card after 1st answer, then every 4 answers, max 3/session.
    if(shown>=3||(answers!==1&&answers%4!==0))return;
    try{if(sessionStorage.getItem('doivo_ad_dismissed'))return;}catch(e){}
    var c=pick();if(!c||!afterEl)return;
    var card=document.createElement('div');card.className='chat-ad';card.setAttribute('role','complementary');
    card.setAttribute('aria-label','Sponsored');
    var safe=function(s){var d=document.createElement('div');d.textContent=s||'';return d.innerHTML;};
    var icon=/^assets\//.test(c.icon||'')?c.icon:'assets/doivo-icon.svg';
    card.innerHTML='<div class="chat-ad-top"><span class="chat-ad-label">Sponsored</span>'+
      '<a class="chat-ad-why" href="https://ads.doivoai.com" target="_blank" rel="noopener">Why this ad?</a>'+
      '<button type="button" class="chat-ad-x" aria-label="Dismiss ad">✕</button></div>'+
      '<a class="chat-ad-main" href="'+safe(c.url)+'" target="_blank" rel="noopener sponsored">'+
      '<img class="chat-ad-icon" src="'+icon+'" alt="">'+
      '<span class="chat-ad-body"><b>'+safe(c.title)+'</b><span>'+safe(c.text)+'</span>'+
      '<small>'+safe(c.domain||'')+'</small></span>'+
      '<span class="chat-ad-cta">'+safe(c.cta||'Learn more')+'</span></a>';
    card.querySelector('.chat-ad-x').onclick=function(){card.remove();
      try{sessionStorage.setItem('doivo_ad_dismissed','1');}catch(e){}};
    card.querySelector('.chat-ad-main').addEventListener('click',function(){beacon('click',c.id);});
    afterEl.insertAdjacentElement('afterend',card);
    shown++;try{sessionStorage.setItem('doivo_ad_shown',String(shown));}catch(e){}
    beacon('impression',c.id);
    var msgs=document.getElementById('msgs');if(msgs)msgs.scrollTop=msgs.scrollHeight;
  };
})();
