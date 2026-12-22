/* Doivo chat artifacts — browser-side: chart canvas+PNG, doc/CSV file
   download, QR code, SVG preview, code-block run/download, table CSV.
   Image generation is NOT built in (no image API): mountImage routes to
   a user-connected MCP image tool (ChatGPT/Gemini) or explains connecting. */
(function(){
const css=`
.art-card{margin-top:12px;border:1px solid var(--line,#e5e0d5);border-radius:16px;overflow:hidden;background:#fff;max-width:560px}
.art-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:9px 12px;background:#F7F5F0;border-bottom:1px solid var(--line,#e5e0d5)}
.art-bar b{font-size:13px;color:#111827;margin-right:auto}
.art-btn{font:inherit;font-size:12.5px;font-weight:600;padding:6px 12px;border-radius:999px;border:1px solid var(--line,#e5e0d5);background:#fff;color:#111827;cursor:pointer}
.art-btn:hover{border-color:#6D28D9;color:#6D28D9}
.art-body{padding:12px}.art-body img{max-width:100%;border-radius:12px;display:block}
.art-body canvas{max-width:100%;height:auto;display:block}
.art-note{font-size:12px;color:#6b7280;padding:8px 12px;border-top:1px solid var(--line,#e5e0d5)}
.art-loading{padding:34px 12px;text-align:center;color:#6b7280;font-size:14px}
.md table{border-collapse:collapse;margin:10px 0;font-size:14px;display:block;overflow-x:auto}
.md th,.md td{border:1px solid var(--line,#e5e0d5);padding:7px 11px;text-align:left}
.md th{background:#F7F5F0}
.md img{max-width:100%;border-radius:12px}
.tbl-tools{margin:2px 0 10px}`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
const esc=s=>String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function download(name,blob){const u=URL.createObjectURL(blob);const a=document.createElement('a');
 a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),5000);}
function card(container,title){const c=document.createElement('div');c.className='art-card';
 c.innerHTML='<div class="art-bar"><b>'+esc(title)+'</b></div><div class="art-body"></div>';
 container.appendChild(c);return{card:c,bar:c.querySelector('.art-bar'),body:c.querySelector('.art-body')};}
function btn(bar,label,fn){const b=document.createElement('button');b.type='button';b.className='art-btn';
 b.textContent=label;b.onclick=()=>fn(b);bar.appendChild(b);return b;}

/* ---- intents (questions excluded) ---- */
const Q=/\b(what can you do|ki ki paro|can you|parbe ki|how to|kivabe)\b|কি কি পারো/i;
const IMAGE=/\b(image|picture|photo|poster|logo|illustration|drawing|wallpaper|thumbnail|banner)\b[^.\n]{0,50}\b(banao|baniye|make|create|generate|draw|design)\b|\b(banao|baniye dao|make|create|generate|draw|design)\b[^.\n]{0,50}\b(image|picture|photo|poster|logo|illustration|drawing|wallpaper|thumbnail|banner)\b|ছবি (বানাও|বানিয়ে|আঁকো)|পোস্টার (বানাও|বানিয়ে)/i;
const CHART=/\b(chart|graph|diagram)\b[^.\n]{0,50}\b(banao|baniye|make|create|draw|show|dao)\b|\b(banao|make|create|draw)\b[^.\n]{0,50}\b(chart|graph)\b|চার্ট (বানাও|দাও)/i;
const QR=/\bqr\s?code\b[^.\n]{0,40}\b(banao|make|create|generate|dao)\b|\b(banao|make|create|generate)\b[^.\n]{0,40}\bqr\s?code\b/i;
const FILE=/\b(csv|excel|spreadsheet|word|docx?|pdf|document|file|report|letter|resume|cv)\b[^.\n]{0,60}\b(banao|baniye|make|create|generate|download|dao|likho|give|send)\b|\b(banao|make|create|generate|download|write|give|send)\b[^.\n]{0,60}\b(csv|excel|spreadsheet|word|docx?|pdf|document|file|report)\b|ফাইল (বানাও|দাও)/i;
const isImage=t=>!Q.test(t)&&IMAGE.test(t)&&!/motion|video|website/i.test(t);
const isChart=t=>!Q.test(t)&&(CHART.test(t)||(/\b(bar|line|pie)?\s*(chart|graph)\b/i.test(t)&&/[A-Za-z\u0980-\u09FF]+\s*[:=]?\s*-?\d/.test(t)));
const isQR=t=>!Q.test(t)&&QR.test(t);
const isFile=t=>!Q.test(t)&&FILE.test(t)&&!/website|video|image|poster/i.test(t);
function topicFrom(t,kind){
 return String(t||'')
  .replace(/^(please\s+)?(make|create|generate|draw|design|banao|baniye dao|baniye)\s+(a\s+|an\s+|ekta\s+)?/i,'')
  .replace(new RegExp('\\b('+kind+')\\b\\s*(of|for|about|er|jonno)?\\s*','i'),'')
  .replace(/\s*(banao|baniye dao|make|create|generate|draw|dao)\s*$/i,'')
  .trim()||String(t||'').trim();}

/* ---- image: MCP-connected tool only (no built-in image API) ---- */
function mountImage(container,prompt){
 if(window.__doivoTools){
  if(__doivoTools.imageTool()){__doivoTools.generateImage(container,prompt);return null;}
  __doivoTools.imageConnectCard(container,prompt);return null;}
 const{body}=card(container,'Image');
 body.innerHTML='<div class="art-loading">Image generation needs an MCP image tool (ChatGPT/Gemini) connected in Tools — Doivo has no built-in image API.</div>';
 return null;}

/* ---- QR ---- */
function mountQR(container,text){
 const{bar,body}=card(container,'QR code');
 const url='https://api.qrserver.com/v1/create-qr-code/?size=512x512&margin=16&data='+encodeURIComponent(text);
 body.innerHTML='<img alt="QR code" style="max-width:280px;margin:auto" src="'+url+'">';
 const n=document.createElement('div');n.className='art-note';n.textContent=text;body.parentElement.appendChild(n);
 btn(bar,'Download QR',async()=>{try{const r=await fetch(url);download('doivo-qr.png',await r.blob());}
  catch(e){window.open(url,'_blank','noopener');}});}

/* ---- chart (canvas, browser-side) ---- */
function mountChart(container,data){
 const{bar,body}=card(container,data.title||'Chart');
 const cv=document.createElement('canvas');cv.width=880;cv.height=520;body.appendChild(cv);
 const ctx=cv.getContext('2d'),labels=data.labels||[],vals=(data.values||[]).map(Number);
 let max=Math.max(...vals,1),min=Math.min(0,...vals);
 /* axis headroom: nice ceiling above the top value so its label never clips */
 const nice=v=>{const m=Math.pow(10,Math.floor(Math.log10(Math.abs(v)||1)));const n=Math.abs(v)/m;
  return (n<=1?1:n<=2?2:n<=2.5?2.5:n<=5?5:10)*m;};
 if(max>0)max=nice(max*1.15); if(min<0)min=-nice(Math.abs(min)*1.15);
 const cols=['#6D28D9','#0ea5e9','#16a34a','#f59e0b','#ef4444','#8b5cf6','#14b8a6','#f97316'];
 ctx.fillStyle='#fff';ctx.fillRect(0,0,880,520);
 ctx.fillStyle='#111827';ctx.font='700 24px system-ui';ctx.textAlign='center';
 ctx.fillText(String(data.title||'Chart').slice(0,60),440,42);
 const L=80,R=840,T=80,B=440,H=B-T;
 ctx.strokeStyle='#e5e0d5';ctx.fillStyle='#6b7280';ctx.font='15px system-ui';ctx.textAlign='right';
 for(let i=0;i<=4;i++){const y=B-H*i/4,v=min+(max-min)*i/4;
  ctx.beginPath();ctx.moveTo(L,y);ctx.lineTo(R,y);ctx.stroke();
  ctx.fillText(String(Math.round(v*100)/100),L-10,y+5);}
 const step=(R-L)/Math.max(labels.length,1);
 const yOf=v=>B-(v-min)/(max-min||1)*H;
 if(data.type==='pie'){
  const total=vals.reduce((a,b)=>a+Math.abs(b),0)||1;let a=-Math.PI/2;
  vals.forEach((v,i)=>{const sweep=Math.abs(v)/total*Math.PI*2;
   ctx.fillStyle=cols[i%cols.length];ctx.beginPath();ctx.moveTo(330,270);
   ctx.arc(330,270,170,a,a+sweep);ctx.closePath();ctx.fill();a+=sweep;});
  ctx.textAlign='left';ctx.font='17px system-ui';
  labels.forEach((l,i)=>{ctx.fillStyle=cols[i%cols.length];
   ctx.fillRect(560,130+i*36,18,18);ctx.fillStyle='#111827';
   ctx.fillText(String(l).slice(0,24)+' — '+vals[i],588,145+i*36);});
 }else if(data.type==='line'){
  ctx.strokeStyle='#6D28D9';ctx.lineWidth=4;ctx.beginPath();
  vals.forEach((v,i)=>{const x=L+step*(i+.5),y=yOf(v);i?ctx.lineTo(x,y):ctx.moveTo(x,y);});
  ctx.stroke();ctx.fillStyle='#6D28D9';
  vals.forEach((v,i)=>{ctx.beginPath();ctx.arc(L+step*(i+.5),yOf(v),7,0,7);ctx.fill();});
 }else{
  vals.forEach((v,i)=>{const w=Math.min(90,step*.58),x=L+step*i+(step-w)/2,y=yOf(v);
   ctx.fillStyle=cols[i%cols.length];
   ctx.beginPath();ctx.roundRect(x,Math.min(y,yOf(0)),w,Math.abs(yOf(0)-y),8);ctx.fill();});
 }
 if(data.type!=='pie'){ctx.fillStyle='#374151';ctx.font='16px system-ui';ctx.textAlign='center';
  labels.forEach((l,i)=>{ctx.fillText(String(l).slice(0,16),L+step*(i+.5),B+30);
   ctx.fillStyle='#111827';ctx.font='700 16px system-ui';
   ctx.fillText(String(vals[i]),L+step*(i+.5),yOf(vals[i])-14);
   ctx.fillStyle='#374151';ctx.font='16px system-ui';});}
 btn(bar,'Download PNG',()=>cv.toBlob(b=>download('doivo-chart.png',b),'image/png'));
 btn(bar,'Download CSV',()=>download('doivo-chart.csv',
  new Blob(['Label,Value\n'+labels.map((l,i)=>'"'+String(l).replace(/"/g,'""')+'",'+vals[i]).join('\n')],{type:'text/csv'})));}

/* ---- document / CSV file ---- */
function mountDoc(container,title,mdText,isCsv){
 const{bar,body}=card(container,isCsv?'Spreadsheet (CSV)':'Document');
 if(isCsv){
  const rows=mdText.trim().split('\n').map(r=>r.split(','));
  body.innerHTML='<div style="overflow-x:auto"><table style="border-collapse:collapse;font-size:14px">'
   +rows.map((r,i)=>'<tr>'+r.map(c=>'<'+(i?'td':'th')+' style="border:1px solid #e5e0d5;padding:7px 11px;text-align:left;'+(i?'':'background:#F7F5F0')+'">'+esc(c.replace(/^"|"$/g,''))+'</'+(i?'td':'th')+'>').join('')+'</tr>').join('')
   +'</table></div>';
  btn(bar,'Download CSV (Excel)',()=>download('doivo-file.csv',new Blob([mdText],{type:'text/csv'})));
 }else{
  body.innerHTML=window.renderMD?renderMD(mdText):'<pre>'+esc(mdText)+'</pre>';
  body.style.maxHeight='420px';body.style.overflow='auto';
  btn(bar,'Download .md',()=>download('doivo-document.md',new Blob([mdText],{type:'text/markdown'})));
  btn(bar,'Download Word (.doc)',()=>{
   const html='<html xmlns:o="urn:schemas-microsoft-com:office:office"><head><meta charset="utf-8"><title>'+esc(title)+'</title></head><body style="font-family:Calibri,sans-serif;line-height:1.6">'
    +(window.renderMD?renderMD(mdText):esc(mdText))+'</body></html>';
   download('doivo-document.doc',new Blob(['\ufeff'+html],{type:'application/msword'}));});
  btn(bar,'Print / Save PDF',()=>{
   const w=window.open('','_blank');if(!w)return;
   w.document.write('<!doctype html><title>'+esc(title)+'</title><style>body{font-family:Georgia,serif;max-width:720px;margin:40px auto;padding:0 20px;line-height:1.7;color:#111}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:6px 10px}</style>'
    +(window.renderMD?renderMD(mdText):esc(mdText)));
   w.document.close();w.focus();setTimeout(()=>w.print(),350);});
 }
 const n=document.createElement('div');n.className='art-note';
 n.textContent='File is made in your browser — nothing stored on our server.';
 body.parentElement.appendChild(n);}

/* ---- generic answer enhancement: SVG, tables, code downloads ---- */
function enhance(bodyEl){
 if(!bodyEl)return;
 bodyEl.querySelectorAll('.codeblock').forEach(cb=>{
  if(cb.dataset.art)return;cb.dataset.art='1';
  const code=cb.querySelector('code')?.innerText||'';
  const tools=document.createElement('div');tools.className='tbl-tools';
  if(/^\s*<svg[\s>]/i.test(code)){
   const wrap=document.createElement('div');wrap.className='art-card';
   wrap.innerHTML='<div class="art-bar"><b>SVG preview</b></div><div class="art-body" style="text-align:center"></div>';
   const img=new Image();img.style.maxWidth='100%';
   img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(code);
   wrap.querySelector('.art-body').appendChild(img);
   btn(wrap.querySelector('.art-bar'),'Download SVG',()=>
    download('doivo-image.svg',new Blob([code],{type:'image/svg+xml'})));
   cb.after(wrap);
  }
  if(/^(javascript|js)\b/i.test(cb.querySelector('code')?.className||'')||/^\s*(const|let|var|function|console\.)/.test(code)){
   btn(tools,'Run code',()=>{
    const out=document.createElement('div');out.className='art-card';
    out.innerHTML='<div class="art-bar"><b>Run output (browser sandbox)</b></div><div class="art-body"><pre style="white-space:pre-wrap;font-size:13px;margin:0">Running…</pre></div>';
    cb.after(out);const pre=out.querySelector('pre');
    const frame=document.createElement('iframe');
    frame.setAttribute('sandbox','allow-scripts');frame.style.display='none';
    const logs=[];const onMsg=e=>{if(e.data&&e.data.__doivoRun){logs.push(e.data.line);
      if(e.data.done){pre.textContent=logs.join('\n')||'(no output)';removeEventListener('message',onMsg);frame.remove();}}};
    addEventListener('message',onMsg);
    frame.srcdoc='<script>const send=(line,done)=>parent.postMessage({__doivoRun:1,line,done},"*");'
     +'console.log=(...a)=>send(a.map(x=>typeof x==="object"?JSON.stringify(x):String(x)).join(" "));'
     +'console.error=console.log;window.onerror=m=>{send("Error: "+m,1)};'
     +'try{'+code.replace(/<\/script/gi,'<\\/script')+'}catch(e){send("Error: "+e.message)}'
     +'send("",1);<\/script>';
    document.body.appendChild(frame);
    setTimeout(()=>{if(pre.textContent==='Running…'){pre.textContent=logs.join('\n')||'(timed out — possible infinite loop)';frame.remove();}},5000);});
   cb.after(tools);}
  const ext=/^\s*[\[{]/.test(code)?'json':/^[^,\n]+,[^,\n]+/.test(code.split('\n')[0]||'')&&code.includes('\n')?'csv':null;
  if(ext&&code.length>40){btn(tools,'Download .'+ext,()=>
   download('doivo-file.'+ext,new Blob([code],{type:'text/plain'})));cb.after(tools);}
 });
 bodyEl.querySelectorAll('table').forEach(tb=>{
  if(tb.dataset.art)return;tb.dataset.art='1';
  const tools=document.createElement('div');tools.className='tbl-tools';
  btn(tools,'Download table CSV',()=>{
   const csv=[...tb.querySelectorAll('tr')].map(tr=>
    [...tr.children].map(c=>'"'+c.innerText.replace(/"/g,'""')+'"').join(',')).join('\n');
   download('doivo-table.csv',new Blob([csv],{type:'text/csv'}));});
  tb.after(tools);});}

function parseChartData(t){const pairs=[];
 const stop=/^(make|create|draw|show|banao|baniye|dao|please|a|an|the|bar|line|pie|chart|graph|diagram|sales|data|of|for|with|and)$/i;
 const re=/([A-Za-z][A-Za-z'-]*(?: [A-Za-z][A-Za-z'-]*){0,2}?)\s*[:=]?\s*(-?\d+(?:\.\d+)?)(?=\s*(?:,|;|\.|$|\band\b|\b(?:chart|graph|please|banao|dao)\b|\s+[A-Za-z][A-Za-z'-]*\s*[:=]?\s*-?\d))/g;
 let m;const src=String(t||'');
 while((m=re.exec(src))&&pairs.length<12){
  let words=m[1].trim().split(/\s+/);
  while(words.length>1&&stop.test(words[0]))words.shift();
  const label=words.join(' '),v=Number(m[2]);
  if(label.length>1&&!stop.test(label)&&isFinite(v)&&!pairs.some(x=>x[0].toLowerCase()===label.toLowerCase()))
   pairs.push([label,v]);}
 if(pairs.length<2)return null;
 const type=/\bpie\b/i.test(t)?'pie':/\bline\b/i.test(t)?'line':'bar';
 return{type,title:(type==='pie'?'Pie':type==='line'?'Line':'Bar')+' chart',labels:pairs.map(x=>x[0]),values:pairs.map(x=>x[1])};}
window.__doivoArt={isImage,isChart,isQR,isFile,topicFrom,mountImage,mountQR,mountChart,mountDoc,enhance,download,parseChartData};
})();
