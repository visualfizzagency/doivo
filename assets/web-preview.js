/* Doivo Website builder — user gives a topic in chat -> AI writes a complete
   single-file website -> live preview renders INSIDE the chat reply (sandboxed
   iframe) with code view + index.html download. File is made in the user's
   browser; nothing is stored on our server, and the site is NOT published/
   hosted by Doivo — the user downloads it and hosts it anywhere. */
(function(){
const css=`
.web-card{margin-top:12px;border:1px solid var(--line,#e5e0d5);border-radius:16px;overflow:hidden;background:#fff;max-width:100%}
.web-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:9px 12px;background:#F7F5F0;border-bottom:1px solid var(--line,#e5e0d5)}
.web-bar b{font-size:13px;color:#111827;margin-right:auto;display:flex;align-items:center;gap:7px}
.web-bar b i{width:8px;height:8px;border-radius:50%;background:#16a34a;display:inline-block}
.web-btn{font:inherit;font-size:12.5px;font-weight:600;padding:6px 12px;border-radius:999px;border:1px solid var(--line,#e5e0d5);background:#fff;color:#111827;cursor:pointer}
.web-btn:hover{border-color:#6D28D9;color:#6D28D9}
.web-btn.on{background:#6D28D9;border-color:#6D28D9;color:#fff}
.web-btn:disabled{opacity:.55;cursor:default}
.web-frame-wrap{background:#e9e4d8;display:flex;justify-content:center}
.web-frame{width:100%;height:480px;border:0;background:#fff;display:block;transition:width .25s ease}
.web-frame.mobile{width:390px;max-width:100%}
.web-code{display:none;max-height:480px;overflow:auto;background:var(--dark,#111827)}
.web-code pre{margin:0;padding:14px 16px}
.web-code code{font-family:ui-monospace,Menlo,monospace;font-size:12.5px;line-height:1.6;color:#e8e2d4;white-space:pre}
.web-card.show-code .web-frame-wrap{display:none}
.web-card.show-code .web-code{display:block}
.web-note{font-size:12px;color:#6b7280;padding:8px 12px;border-top:1px solid var(--line,#e5e0d5);background:#fff}`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
const esc=s=>String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* Build intent only: "website ki / how to make a website / ki ki paro"
   are questions, not build commands. */
const NOUN='(website|web\\s?site|landing\\s?page|web\\s?page|webpage|home\\s?page|portfolio(?:\\s+(?:site|page|website))?|site)';
const VERB='(make|create|build|design|generate|code|develop|redesign|banao|baniye\\s?dao|banai\\s?dao|baniye|tori\\s?koro|toiri\\s?koro)';
const INTENT=new RegExp('\\b'+VERB+'\\b[^.\\n]{0,60}\\b'+NOUN+'\\b|\\b'+NOUN+'\\b[^.\\n]{0,40}\\b(banao|baniye\\s?dao|banai\\s?dao|make|create|build|design)\\b|ওয়েবসাইট\\s*(বানাও|বানিয়ে|তৈরি)|ল্যান্ডিং\\s*পেজ\\s*(বানাও|বানিয়ে|তৈরি)','i');
const QUESTION=/\b(what can you do|what do you do|ki ki (paro|parbe|korte paro)|tumi ki|can you|parbe ki|parba ki|how (do|to)|kivabe|ki lage|what is a? ?website)\b|কি কি পারো|তুমি কি/i;
function isIntent(t){
 t=String(t||'');
 if(/motion video|video banao/i.test(t))return false; /* motion flow wins */
 if(QUESTION.test(t)&&!/\b(banao|baniye dao|build it|make it)\b/i.test(t))return false;
 if(INTENT.test(t))return true;
 /* "mdayubmondol.com aita dekho dekhe banao" = look at this site, build
    like it -> website build, even without the word website. */
 const hasDomain=/\b[a-z0-9-]+\.(?:com|org|net|io|ai|app|dev|co|bd|shop|store|site|online|xyz)\b/i.test(t);
 return hasDomain&&/\b(dekho|dekhe|er moto|same to same|like this|copy)\b/i.test(t)
   &&/\b(banao|baniye|banai|make|build|create|design)\b/i.test(t);}
const EDIT=/\b(change|edit|update|redesign|fix|add|remove|colou?r|dark|light|bigger|smaller|sundor|change koro|bodle dao|aro|notun kore)\b|পরিবর্তন|সুন্দর করো/i;
function isEditIntent(t,hasPrev){return !!hasPrev&&EDIT.test(String(t||''))&&String(t||'').length<300;}
function topicFrom(text){
 return String(text||'')
  .replace(new RegExp('^(please\\s+)?'+VERB+'\\s+(a\\s+|an\\s+|ekta\\s+|amar\\s+jonno\\s+ekta\\s+)?'+NOUN+'\\s*(for|about|on|er\\s+jonno|jonno)?\\s*','i'),'')
  .replace(new RegExp('\\s*'+NOUN+'\\s*(banao|baniye\\s?dao|make|create|build|design)\\s*$','i'),'')
  .trim()||String(text||'').trim();}

/* Pull a complete HTML document out of an AI reply (fenced or raw). */
function extractHtml(text){
 const t=String(text||'');
 let m=t.match(/```(?:html)?\s*\n?([\s\S]*?)```/i);
 let html=m?m[1]:t;
 const start=html.search(/<!doctype html|<html[\s>]/i);
 if(start<0)return null;
 html=html.slice(start);
 const end=html.toLowerCase().lastIndexOf('</html>');
 if(end>=0)html=html.slice(0,end+7);
 html=html.trim();
 if(html.length<200||!/<body[\s>]/i.test(html))return null;
 if(!/^<!doctype/i.test(html))html='<!doctype html>\n'+html;
 if(!/<\/html>\s*$/i.test(html))html+='\n</body></html>';
 return html;}

/* Local fallback when every free lane is busy: a real, usable page built
   from the topic (labelled honestly in chat), never a dummy brand page. */
function fallbackHtml(topic){
 const title=esc(String(topic||'My website').replace(/\s+/g,' ').trim().slice(0,70)||'My website');
 return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><style>
*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#111827;background:#F7F5F0}
header{display:flex;justify-content:space-between;align-items:center;padding:18px 6vw}
header b{font-size:20px;letter-spacing:-.02em}nav a{color:#374151;text-decoration:none;margin-left:22px;font-size:15px}
.hero{padding:9vh 6vw 7vh;max-width:900px}.hero h1{font-size:clamp(38px,6vw,64px);line-height:1.05;letter-spacing:-.03em;margin:0 0 18px}
.hero p{font-size:19px;line-height:1.6;color:#4b5563;max-width:620px}
.btn{display:inline-block;margin-top:14px;background:#6D28D9;color:#fff;padding:14px 28px;border-radius:999px;text-decoration:none;font-weight:700}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:18px;padding:0 6vw 8vh}
.card{background:#fff;border:1px solid #e5e0d5;border-radius:18px;padding:26px}.card h3{margin:0 0 10px;font-size:19px}
.card p{margin:0;color:#4b5563;line-height:1.6}footer{padding:26px 6vw;color:#6b7280;border-top:1px solid #e5e0d5}
</style></head><body>
<header><b>${title}</b><nav><a href="#features">Features</a><a href="#about">About</a><a href="#contact">Contact</a></nav></header>
<section class="hero"><h1>${title}</h1><p>Welcome — this page was built for you in chat. Tell Doivo what to change: colours, sections, text, or a completely new style.</p><a class="btn" href="#contact">Get started</a></section>
<section class="grid" id="features">
<div class="card"><h3>What we do</h3><p>Describe your main service or product here in one clear sentence.</p></div>
<div class="card"><h3>Why choose us</h3><p>Your strongest reason — quality, price, speed or trust.</p></div>
<div class="card"><h3>How it works</h3><p>Three simple steps from first message to finished result.</p></div>
</section>
<section class="hero" id="about" style="padding-top:0"><h1 style="font-size:34px">About</h1><p>Add your story here — who you are and who this is for.</p></section>
<footer id="contact">© ${title} · Built with Doivo</footer>
</body></html>`;}


/* Contrast guard: AI-written pages sometimes put e.g. orange text on an
   orange hero. Inject a small runtime check into the generated page itself
   (so preview AND downloaded file are fixed): any text under 4.5:1 contrast
   against its effective background is recoloured black or white, whichever
   contrasts more. */
const CONTRAST_GUARD='<script>(function(){function lum(c){var m=String(c).match(/[\\d.]+/g);if(!m)return null;var a=m.slice(0,3).map(function(v){v=+v/255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)});return 0.2126*a[0]+0.7152*a[1]+0.0722*a[2]}'
+'function ratio(a,b){var x=lum(a),y=lum(b);if(x==null||y==null)return 21;return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05)}'
+'function bg(el){var n=el;while(n&&n!==document.documentElement){var cs=getComputedStyle(n);if(cs.backgroundImage&&cs.backgroundImage!=="none")return null;var c=cs.backgroundColor;var m=String(c).match(/[\\d.]+/g);if(m&&(m.length<4||+m[3]>0))return c;n=n.parentElement}return "rgb(255,255,255)"}'
+'function fix(){document.querySelectorAll("h1,h2,h3,h4,p,a,span,button,li,td,th,label,strong,em,small,div").forEach(function(el){if(!el.textContent.trim()||el.children.length>3)return;var cs=getComputedStyle(el);var b=bg(el);if(!b)return;if(ratio(cs.color,b)<4.5){el.style.color=ratio("rgb(17,24,39)",b)>=ratio("rgb(255,255,255)",b)?"#111827":"#ffffff"}})}'
+'if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",fix);else fix();setTimeout(fix,600);})();<\/script>';
function withContrastGuard(html){
 if(html.includes('__doivoContrast')||html.length<50)return html;
 const g=CONTRAST_GUARD.replace('<script>','<script>/*__doivoContrast*/');
 return /<\/body>/i.test(html)?html.replace(/<\/body>/i,g+'</body>'):html+g;}

/* Mount preview card: sandboxed iframe (scripts run, cannot touch chat),
   Preview/Code toggle, desktop/mobile width, open full, download. */
function mount(container,html,opts){
 opts=opts||{};html=withContrastGuard(html);
 const card=document.createElement('div');card.className='web-card';
 card.innerHTML='<div class="web-bar"><b><i></i>Website preview</b>'
  +'<button class="web-btn on" type="button" data-w="preview">Preview</button>'
  +'<button class="web-btn" type="button" data-w="code">Code</button>'
  +'<button class="web-btn" type="button" data-w="device">Mobile</button>'
  +'<button class="web-btn" type="button" data-w="open">Open full ↗</button>'
  +'<button class="web-btn" type="button" data-w="download">Download index.html</button>'
  +(opts.onRemake?'<button class="web-btn" type="button" data-w="remake">Remake</button>':'')
  +'</div><div class="web-frame-wrap"><iframe class="web-frame" title="Website preview" sandbox="allow-scripts allow-modals"></iframe></div>'
  +'<div class="web-code"><div class="codeblock" style="position:relative"><button type="button" class="code-copy" aria-label="Copy code">Copy</button><pre><code></code></pre></div></div>'
  +'<div class="web-note">Preview runs in your browser — the file is not stored on our server and the site is not published yet. Download <b>index.html</b> and host it anywhere, or tell me what to change.</div>';
 const frame=card.querySelector('.web-frame');
 const shim='<script>(function(){function mem(){var d={};return{getItem:function(k){return k in d?d[k]:null},setItem:function(k,v){d[k]=String(v)},removeItem:function(k){delete d[k]},clear:function(){d={}},key:function(i){return Object.keys(d)[i]||null},get length(){return Object.keys(d).length}}}try{localStorage.getItem("__t")}catch(e){try{Object.defineProperty(window,"localStorage",{value:mem()});Object.defineProperty(window,"sessionStorage",{value:mem()})}catch(_){}}})();<\/script>';
 frame.srcdoc=/<head[^>]*>/i.test(html)?html.replace(/<head[^>]*>/i,m=>m+shim):shim+html;
 card.querySelector('.web-code code').textContent=html;
 const btns={};card.querySelectorAll('[data-w]').forEach(b=>btns[b.dataset.w]=b);
 btns.preview.onclick=()=>{card.classList.remove('show-code');btns.preview.classList.add('on');btns.code.classList.remove('on');};
 btns.code.onclick=()=>{card.classList.add('show-code');btns.code.classList.add('on');btns.preview.classList.remove('on');};
 btns.device.onclick=()=>{const m=frame.classList.toggle('mobile');btns.device.textContent=m?'Desktop':'Mobile';};
 btns.open.onclick=()=>{const u=URL.createObjectURL(new Blob([html],{type:'text/html'}));
  window.open(u,'_blank','noopener');setTimeout(()=>URL.revokeObjectURL(u),60000);};
 btns.download.onclick=()=>{const u=URL.createObjectURL(new Blob([html],{type:'text/html'}));
  const a=document.createElement('a');a.href=u;a.download='index.html';a.click();
  setTimeout(()=>URL.revokeObjectURL(u),5000);};
 if(opts.onRemake&&btns.remake)btns.remake.onclick=()=>opts.onRemake(btns.remake);
 container.appendChild(card);
 return card;}

/* Generic answers / restored history: any full HTML in a reply gets a preview. */
function enhance(bodyEl,text){
 if(!bodyEl||bodyEl.querySelector('.web-card'))return false;
 const html=extractHtml(text);
 if(!html)return false;
 mount(bodyEl,html);
 return true;}

/* Entry points seed the chat — the site is built in chat, no dummy studio. */
function seedChat(){
 const input=document.getElementById('input');if(!input)return;
 if(!input.value.trim())input.value='Build a website for ';
 input.focus();input.setSelectionRange(input.value.length,input.value.length);
 input.dispatchEvent(new Event('input',{bubbles:true}));
 document.querySelector('.app')?.classList.remove('side-open');
 input.scrollIntoView({behavior:'smooth',block:'center'});}
document.querySelectorAll('[data-open-web]').forEach(b=>
 b.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();seedChat();}));

window.__doivoWeb={isIntent,isEditIntent,topicFrom,extractHtml,fallbackHtml,mount,enhance,esc};
})();
