/* Doivo Motion Studio — topic-first coded motion video.
   Flow: user gives a topic in chat -> AI writes the scene script (JSON) ->
   canvas preview renders INSIDE the chat reply (no dummy/logo template) ->
   Render downloads a WebM made in the user's browser (nothing on our server).
   Render includes a free generated music bed (WebAudio, in-browser); voice preview uses device speech. */
(function(){
const css=`
#motionPanel{position:fixed;inset:0;z-index:90;background:rgba(17,24,39,.55);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:16px}
#motionPanel[hidden]{display:none}
.motion-card{background:#F7F5F0;color:#111827;width:min(980px,100%);max-height:94vh;overflow:auto;border-radius:20px;padding:20px;box-shadow:0 30px 80px rgba(0,0,0,.35)}
.motion-head{display:flex;justify-content:space-between;gap:12px;align-items:flex-start}
.motion-head h3{margin:0;font-size:22px;letter-spacing:-.02em}.motion-head p{margin:4px 0 0;color:#6b7280;font-size:13px}
.motion-grid{display:grid;grid-template-columns:300px 1fr;gap:18px;margin-top:16px}
@media(max-width:760px){.motion-grid{grid-template-columns:1fr}}
.motion-form{display:grid;gap:10px;align-content:start}
.motion-form label{font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#6b7280;display:grid;gap:5px}
.motion-form input,.motion-form textarea,.motion-form select{font:inherit;font-size:14px;padding:10px 12px;border:1px solid #e5e0d5;border-radius:12px;background:#fff;color:#111827;text-transform:none;letter-spacing:0;font-weight:400}
.motion-row{display:flex;gap:8px;flex-wrap:wrap}
.motion-row button{flex:1}
.motion-stage{display:grid;gap:10px;justify-items:center}
.motion-canvas{background:#111827;border-radius:16px;max-width:100%;height:auto;box-shadow:0 18px 50px rgba(17,24,39,.25)}
.motion-timeline{width:100%;display:grid;gap:6px}
.motion-timeline input[type=range]{width:100%;accent-color:#6D28D9}
.motion-scenes{display:flex;gap:6px;font-size:11px;color:#6b7280}
.motion-scenes span{flex:1;text-align:center;padding:5px 2px;border-radius:8px;background:#fff;border:1px solid #e5e0d5}
.motion-scenes span.on{background:#6D28D9;color:#fff;border-color:#6D28D9}
.motion-out{width:100%;display:grid;gap:8px;justify-items:center}
.motion-out video{max-width:280px;border-radius:14px}
.motion-note{font-size:12px;color:#6b7280;text-align:center}
/* inline chat preview */
.motion-inline{margin-top:12px;display:grid;gap:10px;justify-items:start;max-width:360px}
.motion-inline .motion-canvas{width:300px;max-width:100%}
.motion-inline .motion-timeline{max-width:300px}
.motion-inline .motion-controls{display:flex;gap:8px;flex-wrap:wrap}
.motion-inline .motion-out{justify-items:start}
.motion-script{font-size:13px;color:#5b554b}
.motion-script b{color:#111827}`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);

const SIZES={'9:16':[540,960],'16:9':[960,540],'1:1':[720,720]};
const THEMES={paper:{bg:'#F7F5F0',ink:'#111827',mut:'#6b7280',acc:'#6D28D9',card:'#ffffff'},
 dark:{bg:'#0B0F1A',ink:'#F7F5F0',mut:'#9ca3af',acc:'#A78BFA',card:'#151B2D'},
 violet:{bg:'#6D28D9',ink:'#ffffff',mut:'#DDD6FE',acc:'#111827',card:'#7C3AED'}};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ease=t=>1-Math.pow(1-clamp(t,0,1),3);
const seg=(t,a,b)=>ease((t-a)/(b-a));
const esc=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* Normalise an AI-written script; every field comes from the topic, no dummy copy. */
function normScript(s,topic){
 s=(s&&typeof s==='object')?s:{};
 const clean=(v,n)=>String(v||'').replace(/\s+/g,' ').trim().slice(0,n);
 let points=Array.isArray(s.points)?s.points.map(p=>clean(p,60)).filter(Boolean).slice(0,4):[];
 if(!points.length&&topic)points=[topic];
 return{
  title:clean(s.title,90)||clean(topic,90)||'Your video',
  sub:clean(s.sub,140),
  points,
  cta:clean(s.cta,48),
  theme:THEMES[s.theme]?s.theme:'dark',
  accent:/^#[0-9a-f]{6}$/i.test(s.accent||'')?s.accent:null,
  format:SIZES[s.format]?s.format:'9:16',
  dur:[5,8,12].includes(+s.dur)?+s.dur:8};
}
/* Local fallback when every free lane is busy: script still built from the topic. */
function fallbackScript(topic){
 const t=String(topic||'').trim();
 const parts=t.split(/[,;•\n]| - | — /).map(x=>x.trim()).filter(x=>x.length>2);
 return normScript({title:parts[0]||t,sub:parts[1]||'',
  points:parts.slice(1,4).length?parts.slice(1,4):[t],cta:'',theme:'dark'},t);
}

/* ---- canvas scene renderer (shared by chat preview + editor) ---- */
function drawScene(ctx,cfg,t){
 const W=ctx.canvas.width,H=ctx.canvas.height;
 const th=Object.assign({},THEMES[cfg.theme]||THEMES.dark);
 if(cfg.accent)th.acc=cfg.accent;
 const p=clamp(t/cfg.dur,0,1),u=Math.min(W,H)/540;
 const wrap=(text,x,y,maxW,lh,font,color,align='center')=>{
  ctx.font=font;ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='middle';
  const words=String(text).split(/\s+/).filter(Boolean);let line='',yy=y;
  for(const w of words){const test=line?line+' '+w:w;
   if(ctx.measureText(test).width>maxW&&line){ctx.fillText(line,x,yy);line=w;yy+=lh;}else line=test;}
  if(line)ctx.fillText(line,x,yy);return yy;};
 const rr=(x,y,w,h,r)=>{ctx.beginPath();ctx.roundRect(x,y,w,h,r);};
 /* seeded shapes from the title so each topic looks like itself */
 let seed=0;for(const ch of cfg.title)seed=(seed*31+ch.charCodeAt(0))>>>0;
 const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 const shapes=Array.from({length:9},()=>({x:rnd(),y:rnd(),r:.03+rnd()*.09,sp:.2+rnd()*.6,ring:rnd()>.5}));
 ctx.fillStyle=th.bg;ctx.fillRect(0,0,W,H);
 const bx=W*(.82+.05*Math.sin(t*.7)),by=H*.12;
 const g=ctx.createRadialGradient(bx,by,10,bx,by,W*.6);
 g.addColorStop(0,th.acc+'40');g.addColorStop(1,th.acc+'00');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
 shapes.forEach((s,i)=>{const a=.10+.10*Math.sin(t*s.sp+i);
  ctx.save();ctx.globalAlpha=Math.max(0,a);ctx.strokeStyle=th.acc;ctx.fillStyle=th.acc;ctx.lineWidth=3*u;
  const x=s.x*W,y=((s.y-t*.012*s.sp)%1+1)%1*H,r=s.r*Math.min(W,H)*(1+.08*Math.sin(t*s.sp*2));
  ctx.beginPath();ctx.arc(x,y,r,0,7);s.ring?ctx.stroke():ctx.fill();ctx.restore();});
 /* kinetic accent bars, bottom-left */
 for(let i=0;i<5;i++){const h=(26+34*Math.abs(Math.sin(t*1.6+i*.9)))*u;
  ctx.fillStyle=th.acc;ctx.globalAlpha=.28+.5*seg(p,0,.1);
  rr(W*.07+i*22*u,H*.93-h,11*u,h,6*u);ctx.fill();}
 ctx.globalAlpha=1;
 const s1=seg(p,0,.045)*(1-seg(p,.30,.38));
 const s2=seg(p,.36,.44)*(1-seg(p,.68,.76));
 const s3=seg(p,.74,.84);
 const sceneNo=p<.36?1:p<.74?2:3;
 ctx.font=`700 ${17*u}px Inter,system-ui,sans-serif`;ctx.fillStyle=th.mut;ctx.textAlign='right';
 ctx.globalAlpha=.85;ctx.fillText(sceneNo+' / 3',W*.93,H*.055);ctx.globalAlpha=1;
 /* accent rule that draws in */
 ctx.fillStyle=th.acc;rr(W/2-42*u*seg(p,.01,.09),H*.115,84*u*seg(p,.01,.09),7*u,4*u);ctx.fill();
 if(s1>0){ctx.save();ctx.globalAlpha=s1;const rise=(1-seg(p,0,.14))*46*u;
  const endY=wrap(cfg.title,W/2,H*.38+rise,W*.84,64*u,`800 ${54*u}px Inter,system-ui,sans-serif`,th.ink);
  if(cfg.sub){ctx.globalAlpha=s1*seg(p,.05,.14);
   wrap(cfg.sub,W/2,endY+86*u+rise,W*.78,34*u,`400 ${25*u}px Inter,system-ui,sans-serif`,th.mut);}
  ctx.restore();}
 if(s2>0){ctx.save();ctx.globalAlpha=s2;
  wrap(cfg.title,W/2,H*.24,W*.84,46*u,`800 ${38*u}px Inter,system-ui,sans-serif`,th.ink);
  cfg.points.forEach((pt,i)=>{const a=seg(p,.40+i*.07,.50+i*.07);if(a<=0)return;
   const y=H*.40+i*96*u+(1-a)*36*u,w=W*.80,x=(W-w)/2;
   ctx.save();ctx.globalAlpha=s2*a;ctx.shadowColor='rgba(17,24,39,.16)';ctx.shadowBlur=24*u;ctx.shadowOffsetY=8*u;
   rr(x,y-36*u,w,72*u,18*u);ctx.fillStyle=th.card;ctx.fill();ctx.shadowColor='transparent';
   ctx.beginPath();ctx.arc(x+40*u,y,16*u,0,7);ctx.fillStyle=th.acc;ctx.fill();
   ctx.font=`800 ${19*u}px Inter,system-ui,sans-serif`;ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.fillText(String(i+1),x+40*u,y+1*u);
   ctx.font=`700 ${25*u}px Inter,system-ui,sans-serif`;ctx.fillStyle=th.ink;ctx.textAlign='left';
   let label=pt;while(ctx.measureText(label).width>w-92*u&&label.length>4)label=label.slice(0,-2);
   if(label!==pt)label=label.trim()+'…';
   ctx.fillText(label,x+70*u,y);ctx.restore();});
  ctx.restore();}
 if(s3>0){ctx.save();ctx.globalAlpha=s3;const rise=(1-s3)*40*u;
  wrap(cfg.title,W/2,H*.34+rise,W*.84,56*u,`800 ${46*u}px Inter,system-ui,sans-serif`,th.ink);
  if(cfg.cta){ctx.font=`700 ${26*u}px Inter,system-ui,sans-serif`;
   const bw=Math.min(W*.8,ctx.measureText(cfg.cta).width+96*u),pulse=1+.03*Math.sin(t*4);
   ctx.save();ctx.translate(W/2,H*.60+rise);ctx.scale(pulse,pulse);
   rr(-bw/2,-36*u,bw,72*u,36*u);ctx.fillStyle=th.acc;ctx.fill();
   ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.fillText(cfg.cta,0,2*u);ctx.restore();}
  ctx.restore();}
 ctx.fillStyle=th.acc;ctx.globalAlpha=.9;ctx.fillRect(0,H-6*u,W*p,6*u);ctx.globalAlpha=1;
 return p;
}

/* Free generated music bed: soft chord pad + pulse, made in-browser, no model/server. */
function musicStream(dur){
 try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;
  const ac=new AC(),dest=ac.createMediaStreamDestination(),master=ac.createGain();
  master.gain.value=.16;master.connect(dest);
  const chords=[[220,261.63,329.63],[174.61,220,261.63],[196,246.94,293.66],[164.81,196,246.94]];
  const step=Math.max(1.6,dur/4);
  chords.forEach((ch,i)=>{ch.forEach(f=>{const o=ac.createOscillator(),g=ac.createGain();
   o.type='sine';o.frequency.value=f;const t=ac.currentTime+i*step;
   g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.33,t+.25);
   g.gain.setValueAtTime(.33,t+step-.3);g.gain.linearRampToValueAtTime(0,t+step);
   o.connect(g);g.connect(master);o.start(t);o.stop(t+step+.05);});});
  for(let t=0;t<dur;t+=.5){const o=ac.createOscillator(),g=ac.createGain(),at=ac.currentTime+t;
   o.type='triangle';o.frequency.value=t%2?440:329.63;
   g.gain.setValueAtTime(.10,at);g.gain.exponentialRampToValueAtTime(.001,at+.18);
   o.connect(g);g.connect(master);o.start(at);o.stop(at+.2);}
  return {stream:dest.stream,close:()=>setTimeout(()=>ac.close().catch(()=>{}),300)};}
 catch(e){return null;}}
function speakScript(cfg){
 if(!('speechSynthesis' in window))return false;
 speechSynthesis.cancel();
 const text=[cfg.title,cfg.sub,...cfg.points,cfg.cta].filter(Boolean).join('. ');
 const u=new SpeechSynthesisUtterance(text);u.rate=.96;speechSynthesis.speak(u);return true;}
/* ---- one player instance (chat inline or editor) ---- */
function makePlayer(canvas,getCfg,onTick){
 const ctx=canvas.getContext('2d');
 let playing=false,raf=0,t0=0,offset=0;
 const draw=t=>{const p=drawScene(ctx,getCfg(),t);if(onTick)onTick(p);};
 function size(){const[w,h]=SIZES[getCfg().format]||SIZES['9:16'];
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  canvas.style.width=(h>w?'300px':'100%');draw(offset);}
 function stop(){playing=false;cancelAnimationFrame(raf);}
 function play(){if(playing){offset=(performance.now()-t0)/1000;stop();return false;}
  if(offset>=getCfg().dur)offset=0;
  playing=true;t0=performance.now()-offset*1000;
  const tick=now=>{if(!playing)return;let t=(now-t0)/1000;
   if(t>=getCfg().dur){draw(getCfg().dur);offset=0;stop();
    if(player.onEnd)player.onEnd();return;}
   draw(t);raf=requestAnimationFrame(tick);};
  raf=requestAnimationFrame(tick);return true;}
 async function render(onStatus){
  const cfg=getCfg();stop();offset=0;draw(0);
  if(!canvas.captureStream||typeof MediaRecorder==='undefined')
   throw new Error('This browser cannot record canvas video — try Chrome or Edge.');
  const mime=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm']
   .find(m=>MediaRecorder.isTypeSupported(m));
  if(!mime)throw new Error('WebM recording is not supported in this browser.');
  const vStream=canvas.captureStream(30),music=musicStream(cfg.dur);
  const stream=new MediaStream([...vStream.getVideoTracks(),...(music?music.stream.getAudioTracks():[])]);
  const chunks=[];
  const rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:6_000_000});
  rec.ondataavailable=e=>e.data.size&&chunks.push(e.data);
  const done=new Promise(r=>rec.onstop=r);
  rec.start(200);const start=performance.now();
  await new Promise(res=>{const tick=now=>{const t=(now-start)/1000;
    if(onStatus)onStatus(Math.min(100,Math.round(t/cfg.dur*100)));
    if(t>=cfg.dur){draw(cfg.dur);res();return;}draw(t);requestAnimationFrame(tick);};
   requestAnimationFrame(tick);});
  rec.stop();await done;if(music)music.close();offset=0;draw(0);
  return new Blob(chunks,{type:'video/webm'});}
 const player={draw,size,stop,play,render,
  seek(p){stop();offset=p*getCfg().dur;draw(offset);},
  get playing(){return playing;},onEnd:null};
 return player;
}

/* ---- inline preview inside a chat reply ---- */
function mountPreview(container,script){
 const cfg=normScript(script,script&&script.title);
 container.innerHTML=`
 <div class="motion-inline">
  <canvas class="motion-canvas" aria-label="Motion video preview"></canvas>
  <div class="motion-timeline">
   <input type="range" class="m-scrub" min="0" max="1000" value="0" aria-label="Timeline">
   <div class="motion-scenes"><span>1 · Hook</span><span>2 · Points</span><span>3 · Close</span></div>
  </div>
  <div class="motion-controls">
   <button class="btn ghost m-play" type="button">▶ Preview</button>
   <button class="btn v m-render" type="button">Render &amp; download</button>
   <button class="btn ghost m-edit" type="button">Edit scenes</button>
   <button class="btn ghost m-voice" type="button">Voice preview</button>
  </div>
  <p class="motion-note m-status" style="text-align:left">Preview is the exact video. Render happens in your browser — the file downloads to your device, nothing is stored on our server. Render includes a free generated music bed. Voice preview uses your device voice.</p>
  <div class="motion-out"></div>
 </div>`;
 const canvas=container.querySelector('.motion-canvas');
 const scrub=container.querySelector('.m-scrub');
 const scenes=container.querySelectorAll('.motion-scenes span');
 const playBtn=container.querySelector('.m-play');
 const status=container.querySelector('.m-status');
 const player=makePlayer(canvas,()=>cfg,p=>{
  if(document.activeElement!==scrub)scrub.value=Math.round(p*1000);
  scenes.forEach((el,i)=>el.classList.toggle('on',(p<.36&&i===0)||(p>=.36&&p<.74&&i===1)||(p>=.74&&i===2)));});
 player.onEnd=()=>{playBtn.textContent='▶ Preview';};
 player.size();
 playBtn.onclick=()=>{playBtn.textContent=player.play()?'⏸ Pause':'▶ Preview';};
 scrub.addEventListener('input',e=>{player.seek(e.target.value/1000);playBtn.textContent='▶ Preview';});
 container.querySelector('.m-edit').onclick=()=>openEditor(cfg);
 container.querySelector('.m-voice').onclick=e=>{e.target.textContent=speakScript(cfg)?'Speaking…':'No voice here';};
 const renderBtn=container.querySelector('.m-render');
 renderBtn.onclick=async()=>{renderBtn.disabled=true;playBtn.textContent='▶ Preview';
  try{const blob=await player.render(pc=>status.textContent='Rendering… '+pc+'%');
   const url=URL.createObjectURL(blob),mb=(blob.size/1048576).toFixed(2);
   const slug=cfg.title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)||'motion';
   container.querySelector('.motion-out').innerHTML=
    `<video src="${url}" controls playsinline loop></video>
     <a class="btn v" href="${url}" download="doivo-${slug}.webm">Download WebM (${mb} MB)</a>`;
   status.textContent='Rendered '+cfg.dur+'s WebM ('+mb+' MB) — download it above.';
  }catch(err){status.textContent=err.message;}
  renderBtn.disabled=false;};
 /* autoplay the preview once, like a delivered video */
 setTimeout(()=>{if(player.play())playBtn.textContent='⏸ Pause';},250);
 return player;
}

/* ---- editor panel: only ever opened with a real script, no dummy copy ---- */
const panel=document.createElement('div');
panel.id='motionPanel';panel.hidden=true;panel.setAttribute('role','dialog');
panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','Motion Studio editor');
panel.innerHTML=`
<div class="motion-card">
 <div class="motion-head"><div><h3>Motion Studio — edit scenes</h3>
 <p>These scenes were written for your topic. Tweak them, preview, then render a WebM in your browser — the file downloads to your device, never stored on our server.</p></div>
 <button class="iconbtn" type="button" id="motionClose" aria-label="Close Motion Studio">✕</button></div>
 <div class="motion-grid">
  <div class="motion-form">
   <label>Headline<textarea id="mTitle" rows="2" maxlength="90" placeholder="Your topic headline"></textarea></label>
   <label>Sub line<textarea id="mSub" rows="2" maxlength="140" placeholder="One supporting line"></textarea></label>
   <label>Points (one per line)<textarea id="mPoints" rows="3" maxlength="240" placeholder="Point one&#10;Point two&#10;Point three"></textarea></label>
   <label>Closing line<input id="mCta" maxlength="48" placeholder="Closing call to action"></label>
   <div class="motion-row">
    <label style="flex:1">Format<select id="mFormat"><option value="9:16">9:16 Reel</option><option value="16:9">16:9 Wide</option><option value="1:1">1:1 Square</option></select></label>
    <label style="flex:1">Length<select id="mDur"><option value="5">5s</option><option value="8">8s</option><option value="12">12s</option></select></label>
    <label style="flex:1">Theme<select id="mTheme"><option value="dark">Dark cinematic</option><option value="paper">Warm paper</option><option value="violet">Violet</option></select></label>
   </div>
   <div class="motion-row">
    <button class="btn ghost" type="button" id="mPlay">▶ Preview</button>
    <button class="btn v" type="button" id="mRender">Render WebM</button>
   </div>
   <p class="motion-note" id="mStatus">Preview plays the exact scenes that will render.</p>
  </div>
  <div class="motion-stage">
   <canvas id="motionCanvas" class="motion-canvas" width="540" height="960"></canvas>
   <div class="motion-timeline">
    <input type="range" id="mScrub" min="0" max="1000" value="0" aria-label="Timeline">
    <div class="motion-scenes"><span>1 · Hook</span><span>2 · Points</span><span>3 · Close</span></div>
   </div>
   <div class="motion-out" id="motionOut"></div>
  </div>
 </div>
</div>`;
document.body.appendChild(panel);
const $=id=>panel.querySelector('#'+id);
let editorAccent=null;
function editorCfg(){return normScript({title:$('mTitle').value,sub:$('mSub').value,
 points:$('mPoints').value.split('\n'),cta:$('mCta').value,
 format:$('mFormat').value,dur:+$('mDur').value,theme:$('mTheme').value,
 accent:editorAccent},$('mTitle').value);}
const eScenes=panel.querySelectorAll('.motion-scenes span');
const ePlayer=makePlayer($('motionCanvas'),editorCfg,p=>{
 if(document.activeElement!==$('mScrub'))$('mScrub').value=Math.round(p*1000);
 eScenes.forEach((el,i)=>el.classList.toggle('on',(p<.36&&i===0)||(p>=.36&&p<.74&&i===1)||(p>=.74&&i===2)));});
ePlayer.onEnd=()=>{$('mPlay').textContent='▶ Preview';};
function openEditor(script){
 const cfg=normScript(script,script&&script.title);
 editorAccent=cfg.accent;
 $('mTitle').value=cfg.title;$('mSub').value=cfg.sub;
 $('mPoints').value=cfg.points.join('\n');$('mCta').value=cfg.cta;
 $('mFormat').value=cfg.format;$('mDur').value=String(cfg.dur);$('mTheme').value=cfg.theme;
 $('motionOut').innerHTML='';
 panel.hidden=false;ePlayer.size();ePlayer.seek(0);
 if(ePlayer.play())$('mPlay').textContent='⏸ Pause';}
function closeEditor(){ePlayer.stop();panel.hidden=true;}
$('motionClose').onclick=closeEditor;
panel.addEventListener('click',e=>{if(e.target===panel)closeEditor();});
addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden)closeEditor();});
$('mPlay').onclick=()=>{$('mPlay').textContent=ePlayer.play()?'⏸ Pause':'▶ Preview';};
$('mScrub').addEventListener('input',e=>{ePlayer.seek(e.target.value/1000);$('mPlay').textContent='▶ Preview';});
['mTitle','mSub','mPoints','mCta','mTheme','mDur'].forEach(id=>$(id).addEventListener('input',()=>ePlayer.draw(0)));
$('mFormat').addEventListener('change',()=>ePlayer.size());
$('mRender').onclick=async()=>{const btn=$('mRender');btn.disabled=true;
 try{const blob=await ePlayer.render(pc=>$('mStatus').textContent='Rendering… '+pc+'%');
  const url=URL.createObjectURL(blob),mb=(blob.size/1048576).toFixed(2);
  $('motionOut').innerHTML=`<video src="${url}" controls playsinline loop></video>
   <a class="btn v" href="${url}" download="doivo-motion-${Date.now()}.webm">Download WebM (${mb} MB)</a>`;
  $('mStatus').textContent='Rendered ('+mb+' MB) — preview above, download when ready.';
 }catch(err){$('mStatus').textContent=err.message;}
 btn.disabled=false;};

/* Entry points seed the chat with a topic prompt — the video is made in chat,
   never from a dummy template. */
function seedChat(){
 const input=document.getElementById('input');if(!input)return;
 if(!input.value.trim())input.value='Make a motion video about ';
 input.focus();
 input.setSelectionRange(input.value.length,input.value.length);
 input.dispatchEvent(new Event('input',{bubbles:true}));
 document.querySelector('.app')?.classList.remove('side-open');
 input.scrollIntoView({behavior:'smooth',block:'center'});}
document.querySelectorAll('[data-open-motion]').forEach(b=>
 b.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();seedChat();}));

const INTENT=/\bmotion video\b|video banao|render.*video|video.*render|make.*video|create.*video|video.*(banao|baniye|make|create)/i;
function topicFrom(text){
 return String(text||'')
  .replace(/^(please\s+)?(make|create|build|generate|render|baniye dao|banao)\s+(a\s+|an\s+|ekta\s+)?(coded\s+)?(motion\s+)?video\s*(about|for|on|of|er|er upore|upore)?\s*/i,'')
  .replace(/\s*(motion\s+)?video\s*(banao|baniye dao|make|create|render)\s*$/i,'')
  .trim()||String(text||'').trim();}

window.__doivoMotion={mountPreview,openEditor,closeEditor,normScript,fallbackScript,
 isIntent:t=>INTENT.test(t||''),topicFrom,esc};
})();
