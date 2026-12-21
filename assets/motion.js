/* Doivo Motion Studio — coded motion video, in-browser preview + WebM render.
   Scenes are drawn with Canvas 2D (no server, no credits). Audio (free voice/
   music models) is planned for a later update; renders are silent for now. */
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
#motionCanvas{background:#111827;border-radius:16px;max-width:100%;height:auto;box-shadow:0 18px 50px rgba(17,24,39,.25)}
.motion-timeline{width:100%;display:grid;gap:6px}
.motion-timeline input[type=range]{width:100%;accent-color:#6D28D9}
.motion-scenes{display:flex;gap:6px;font-size:11px;color:#6b7280}
.motion-scenes span{flex:1;text-align:center;padding:5px 2px;border-radius:8px;background:#fff;border:1px solid #e5e0d5}
.motion-scenes span.on{background:#6D28D9;color:#fff;border-color:#6D28D9}
#motionOut{width:100%;display:grid;gap:8px;justify-items:center}
#motionOut video{max-width:280px;border-radius:14px}
.motion-note{font-size:12px;color:#6b7280;text-align:center}`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
const panel=document.createElement('div');
panel.id='motionPanel';panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','Motion Studio');
panel.innerHTML=`
<div class="motion-card">
 <div class="motion-head"><div><h3>Motion Studio</h3>
 <p>Coded motion video — preview it live, then render a WebM right in your browser — the file is made and downloaded on your device, never stored on our server. Free, no credits. Voice &amp; music from free audio models come in a later update.</p></div>
 <button class="iconbtn" type="button" id="motionClose" aria-label="Close Motion Studio">✕</button></div>
 <div class="motion-grid">
  <div class="motion-form">
   <label>Headline<textarea id="mTitle" rows="2" maxlength="90">One AI can't do every job.</textarea></label>
   <label>Sub line<textarea id="mSub" rows="2" maxlength="120">Chat, code, design and research — one free agent picks the right model.</textarea></label>
   <label>Points (one per line)<textarea id="mPoints" rows="3" maxlength="200">No API key
No credit card
Just sign in and start</textarea></label>
   <label>Call to action<input id="mCta" maxlength="40" value="Start free — doivoai.com"></label>
   <div class="motion-row">
    <label style="flex:1">Format<select id="mFormat"><option value="9:16">9:16 Reel</option><option value="16:9">16:9 Wide</option><option value="1:1">1:1 Square</option></select></label>
    <label style="flex:1">Length<select id="mDur"><option value="5">5s</option><option value="8" selected>8s</option><option value="12">12s</option></select></label>
    <label style="flex:1">Theme<select id="mTheme"><option value="paper">Warm paper</option><option value="dark">Dark cinematic</option><option value="violet">Violet</option></select></label>
   </div>
   <div class="motion-row">
    <button class="btn ghost" type="button" id="mPlay">▶ Preview</button>
    <button class="btn v" type="button" id="mRender">Render WebM</button>
   </div>
   <p class="motion-note" id="mStatus">Preview plays the exact scenes that will render.</p>
  </div>
  <div class="motion-stage">
   <canvas id="motionCanvas" width="540" height="960"></canvas>
   <div class="motion-timeline">
    <input type="range" id="mScrub" min="0" max="1000" value="0" aria-label="Timeline">
    <div class="motion-scenes"><span data-s="0">1 · Hook</span><span data-s="1">2 · Points</span><span data-s="2">3 · Call to action</span></div>
   </div>
   <div id="motionOut"></div>
  </div>
 </div>
</div>`;
document.body.appendChild(panel);
const $=id=>panel.querySelector('#'+id);
const cv=$('motionCanvas'),ctx=cv.getContext('2d');
const SIZES={'9:16':[540,960],'16:9':[960,540],'1:1':[720,720]};
const THEMES={paper:{bg:'#F7F5F0',ink:'#111827',mut:'#6b7280',acc:'#6D28D9',card:'#ffffff'},
 dark:{bg:'#0B0F1A',ink:'#F7F5F0',mut:'#9ca3af',acc:'#A78BFA',card:'#151B2D'},
 violet:{bg:'#6D28D9',ink:'#ffffff',mut:'#DDD6FE',acc:'#111827',card:'#7C3AED'}};
let playing=false,raf=0,t0=0,offset=0;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ease=t=>1-Math.pow(1-clamp(t,0,1),3);
const seg=(t,a,b)=>ease((t-a)/(b-a));
function cfg(){return{title:$('mTitle').value.trim()||'Doivo',sub:$('mSub').value.trim(),
 points:$('mPoints').value.split('\n').map(s=>s.trim()).filter(Boolean).slice(0,4),
 cta:$('mCta').value.trim()||'Start free',dur:+$('mDur').value,th:THEMES[$('mTheme').value]};}
function wrap(text,x,y,maxW,lh,font,color,align='center'){ctx.font=font;ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='middle';
 const words=text.split(/\s+/);let line='',yy=y;
 for(const w of words){const test=line?line+' '+w:w;
  if(ctx.measureText(test).width>maxW&&line){ctx.fillText(line,x,yy);line=w;yy+=lh;}else line=test;}
 if(line)ctx.fillText(line,x,yy);return yy;}
function rr(x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r);}
function dots(cx,cy,s,color,alpha){ctx.save();ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=s*.09;
 const pts=[[0,0],[0,-1.5],[1.3,-.8],[1.3,.9],[0,1.5],[-1.3,.9],[-1.3,-.8]];
 for(const[dx,dy]of pts.slice(1)){ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+dx*s,cy+dy*s);ctx.stroke();}
 pts.forEach(([dx,dy],i)=>{ctx.beginPath();ctx.arc(cx+dx*s,cy+dy*s,(i?s*.34:s*.62),0,7);ctx.fill();});ctx.restore();}
function draw(t){ /* t = seconds */
 const c=cfg(),W=cv.width,H=cv.height,th=c.th,p=clamp(t/c.dur,0,1);
 ctx.fillStyle=th.bg;ctx.fillRect(0,0,W,H);
 /* soft accent blob, slow drift */
 const bx=W*(.82+.05*Math.sin(t*.7)),by=H*.12;
 const g=ctx.createRadialGradient(bx,by,10,bx,by,W*.55);
 g.addColorStop(0,th.acc+'33');g.addColorStop(1,th.acc+'00');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
 const u=Math.min(W,H)/540; /* unit */
 /* scene windows */
 const s1=seg(p,0,.045)*(1-seg(p,.30,.38));
 const s2=seg(p,.36,.44)*(1-seg(p,.68,.76));
 const s3=seg(p,.74,.84);
 /* brand mark, always */
 dots(W/2,H*.10+ (1-seg(p,0,.06))*30*u,26*u,th.acc,seg(p,0,.05));
 ctx.font=`800 ${30*u}px Inter,system-ui,sans-serif`;ctx.fillStyle=th.ink;ctx.textAlign='center';
 ctx.globalAlpha=seg(p,.02,.08);ctx.fillText('DOIVO',W/2,H*.10+64*u);ctx.globalAlpha=1;
 if(s1>0){ctx.save();ctx.globalAlpha=s1;const rise=(1-seg(p,0,.14))*46*u;
  wrap(c.title,W/2,H*.40+rise,W*.84,64*u,`800 ${54*u}px Inter,system-ui,sans-serif`,th.ink);
  ctx.globalAlpha=s1*seg(p,.05,.14);
  wrap(c.sub,W/2,H*.40+150*u+rise,W*.78,34*u,`400 ${25*u}px Inter,system-ui,sans-serif`,th.mut);
  ctx.restore();}
 if(s2>0){ctx.save();ctx.globalAlpha=s2;
  wrap(c.title,W/2,H*.27,W*.84,46*u,`800 ${38*u}px Inter,system-ui,sans-serif`,th.ink);
  c.points.forEach((pt,i)=>{const a=seg(p,.40+i*.07,.50+i*.07);if(a<=0)return;
   const y=H*.42+i*92*u+(1-a)*36*u,w=W*.78,x=(W-w)/2;
   ctx.save();ctx.globalAlpha=s2*a;ctx.shadowColor='rgba(17,24,39,.14)';ctx.shadowBlur=24*u;ctx.shadowOffsetY=8*u;
   rr(x,y-34*u,w,68*u,18*u);ctx.fillStyle=th.card;ctx.fill();ctx.shadowColor='transparent';
   ctx.beginPath();ctx.arc(x+38*u,y,15*u,0,7);ctx.fillStyle=th.acc;ctx.fill();
   ctx.strokeStyle='#fff';ctx.lineWidth=4*u;ctx.beginPath();
   ctx.moveTo(x+30*u,y);ctx.lineTo(x+36*u,y+6*u);ctx.lineTo(x+47*u,y-7*u);ctx.stroke();
   ctx.font=`700 ${26*u}px Inter,system-ui,sans-serif`;ctx.fillStyle=th.ink;ctx.textAlign='left';ctx.textBaseline='middle';
   ctx.fillText(pt,x+68*u,y);ctx.restore();});
  ctx.restore();}
 if(s3>0){ctx.save();ctx.globalAlpha=s3;const rise=(1-s3)*40*u;
  dots(W/2,H*.36+rise,40*u,th.acc,s3);
  wrap(c.cta,W/2,H*.55+rise,W*.84,58*u,`800 ${46*u}px Inter,system-ui,sans-serif`,th.ink);
  const bw=Math.min(W*.72,ctx.measureText(c.cta).width+90*u),pulse=1+.03*Math.sin(t*4);
  ctx.save();ctx.translate(W/2,H*.68+rise);ctx.scale(pulse,pulse);
  rr(-bw/2,-34*u,bw,68*u,34*u);ctx.fillStyle=th.acc;ctx.fill();
  ctx.font=`700 ${25*u}px Inter,system-ui,sans-serif`;ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText('doivoai.com',0,2*u);ctx.restore();ctx.restore();}
 /* progress bar */
 ctx.fillStyle=th.acc;ctx.globalAlpha=.9;ctx.fillRect(0,H-6*u,W*p,6*u);ctx.globalAlpha=1;
 panel.querySelectorAll('.motion-scenes span').forEach((el,i)=>{
  el.classList.toggle('on',(p<.36&&i===0)||(p>=.36&&p<.74&&i===1)||(p>=.74&&i===2));});
 if(document.activeElement!==$('mScrub'))$('mScrub').value=Math.round(p*1000);
}
function size(){const[w,h]=SIZES[$('mFormat').value];cv.width=w;cv.height=h;
 cv.style.width=(h>w?'300px':'100%');draw(offset);}
function stop(){playing=false;cancelAnimationFrame(raf);$('mPlay').textContent='▶ Preview';}
function play(){if(playing){offset=(performance.now()-t0)/1000;stop();return;}
 playing=true;$('mPlay').textContent='⏸ Pause';t0=performance.now()-offset*1000;
 const tick=now=>{if(!playing)return;let t=(now-t0)/1000;
  if(t>=cfg().dur){t=cfg().dur;draw(t);offset=0;stop();return;}
  draw(t);raf=requestAnimationFrame(tick);};
 raf=requestAnimationFrame(tick);}
async function render(){
 const c=cfg();stop();offset=0;
 if(!cv.captureStream||typeof MediaRecorder==='undefined'){
  $('mStatus').textContent='This browser cannot record canvas video — try Chrome or Edge.';return;}
 const mime=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm']
  .find(m=>MediaRecorder.isTypeSupported(m));
 if(!mime){$('mStatus').textContent='WebM recording is not supported in this browser.';return;}
 $('mRender').disabled=true;$('motionOut').innerHTML='';
 const stream=cv.captureStream(30),chunks=[];
 const rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:6_000_000});
 rec.ondataavailable=e=>e.data.size&&chunks.push(e.data);
 const done=new Promise(r=>rec.onstop=r);
 rec.start(200);const start=performance.now();
 await new Promise(res=>{const tick=now=>{const t=(now-start)/1000;
   $('mStatus').textContent='Rendering… '+Math.min(100,Math.round(t/c.dur*100))+'%';
   if(t>=c.dur){draw(c.dur);res();return;}draw(t);requestAnimationFrame(tick);};
  requestAnimationFrame(tick);});
 rec.stop();await done;
 const blob=new Blob(chunks,{type:'video/webm'}),url=URL.createObjectURL(blob);
 const mb=(blob.size/1048576).toFixed(2);
 $('motionOut').innerHTML=`<video src="${url}" controls playsinline loop></video>
  <a class="btn v" href="${url}" download="doivo-motion-${Date.now()}.webm">Download WebM (${mb} MB)</a>
  <p class="motion-note">Silent render — voice &amp; music from free audio models arrive in a later update.</p>`;
 $('mStatus').textContent='Rendered '+c.dur+'s WebM ('+mb+' MB) — preview above, download when ready.';
 $('mRender').disabled=false;offset=0;draw(0);
}
function open(prefill){panel.hidden=false;
 if(prefill){const clean=prefill.replace(/^(make|create|build|generate)?\s*(a\s+)?(coded\s+)?motion\s+video\s*(about|for|on)?\s*/i,'').trim();
  if(clean.length>3)$('mTitle').value=clean.slice(0,90);}
 size();offset=0;draw(0);play();}
function close(){stop();panel.hidden=true;}
$('motionClose').onclick=close;
panel.addEventListener('click',e=>{if(e.target===panel)close();});
addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden)close();});
$('mPlay').onclick=()=>{if(!playing&&offset>=cfg().dur)offset=0;play();};
$('mRender').onclick=render;
$('mScrub').addEventListener('input',e=>{stop();offset=e.target.value/1000*cfg().dur;draw(offset);});
['mTitle','mSub','mPoints','mCta','mTheme','mDur'].forEach(id=>$(id).addEventListener('input',()=>draw(offset)));
$('mFormat').addEventListener('change',size);
document.querySelectorAll('[data-open-motion]').forEach(b=>b.addEventListener('click',e=>{e.preventDefault();open();}));
/* Chat intent: "motion video …" opens the studio with the topic as headline,
   instead of only describing one. The chat answer still runs. */
const form=document.getElementById('form'),input=document.getElementById('input');
if(form&&input)form.addEventListener('submit',()=>{
 const t=input.value.trim();
 if(/\bmotion video\b|video banao|render.*video|video.*render/i.test(t))
  setTimeout(()=>open(t),350);
},true);
window.__doivoMotion={open,close,draw,render};
if(new URLSearchParams(location.search).has('motion'))setTimeout(()=>open(),400);
})();
