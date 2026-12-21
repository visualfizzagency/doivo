/* Safe mini-markdown renderer for chat replies (escapes HTML first) */
(function(){
function esc(s){return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function inline(s){
  s=esc(s);
  s=s.replace(/`([^`]+)`/g,'<code>$1</code>');
  s=s.replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>');
  s=s.replace(/(^|[^*])\*([^*\n]+)\*/g,'$1<em>$2</em>');
  s=s.replace(/!\[([^\]]*)\]\((https?:[^)\s]+)\)/g,'<img src="$2" alt="$1" loading="lazy">');
  s=s.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g,'<a href="$2" target="_blank" rel="noopener">$1</a>');
  return s;
}
window.renderMD=function(src){
  if(!src)return '';
  const blocks=[];let text=String(src).replace(/```(\w*)\n?([\s\S]*?)```/g,(m,l,c)=>{
    blocks.push('<div class="codeblock"><button type="button" class="code-copy" aria-label="Copy code">Copy</button><pre><code>'+esc(c.replace(/\n$/,''))+'</code></pre></div>');return '\u0001'+(blocks.length-1)+'\u0001';});
  const lines=text.split('\n');let html='',list=null,para=[];
  const flushP=()=>{if(para.length){html+='<p>'+para.map(inline).join('<br>')+'</p>';para=[];}};
  const flushL=()=>{if(list){html+='</'+list+'>';list=null;}};
  for(const raw of lines){
    const line=raw.trimEnd();const t=line.trim();
    if(/^\u0001\d+\u0001$/.test(t)){flushP();flushL();html+=blocks[+t.slice(1,-1)];continue;}
    if(!t){flushP();flushL();continue;}
    let m;
    if(/^\|.*\|$/.test(t)&&lines[lines.indexOf(raw)+1]!==undefined){}
    if(/^\|?[\s:|-]+\|?$/.test(t)&&t.includes('-')&&t.includes('|'))continue; /* table separator */
    if(t.startsWith('|')&&t.endsWith('|')&&t.split('|').length>2){
      flushP();flushL();
      const cells=t.slice(1,-1).split('|').map(c=>c.trim());
      if(!html.endsWith('</tr>')&&!html.includes('<table data-open'))html+='<table data-open="1">';
      const first=!html.endsWith('</tr>');
      html+='<tr>'+cells.map(c=>'<'+(first?'th':'td')+'>'+inline(c)+'</'+(first?'th':'td')+'>').join('')+'</tr>';
      continue;}
    if(html.includes('<table data-open')&&html.endsWith('</tr>')){html=html.replace('<table data-open="1">','<table>')+'</table>';}
    if(m=t.match(/^(#{1,4})\s+(.*)/)){flushP();flushL();const n=Math.min(m[1].length+2,5);html+='<h'+n+'>'+inline(m[2])+'</h'+n+'>';continue;}
    if(/^(-{3,}|\*{3,})$/.test(t)){flushP();flushL();html+='<hr>';continue;}
    if(m=t.match(/^[-*•]\s+(.*)/)){flushP();if(list!=='ul'){flushL();html+='<ul>';list='ul';}html+='<li>'+inline(m[1])+'</li>';continue;}
    if(m=t.match(/^\d+[.)]\s+(.*)/)){flushP();if(list!=='ol'){flushL();html+='<ol>';list='ol';}html+='<li>'+inline(m[1])+'</li>';continue;}
    if(m=t.match(/^>\s?(.*)/)){flushP();flushL();html+='<blockquote>'+inline(m[1])+'</blockquote>';continue;}
    flushL();para.push(line);
  }
  flushP();flushL();
  if(html.includes('<table data-open'))html=html.replace('<table data-open="1">','<table>')+'</table>';
  return html;
};
document.addEventListener('click',async e=>{
  const b=e.target.closest('.code-copy');if(!b)return;
  const code=b.parentElement.querySelector('code')?.innerText||'';
  try{await navigator.clipboard.writeText(code);}
  catch(_){const ta=document.createElement('textarea');ta.value=code;document.body.appendChild(ta);
    ta.select();document.execCommand('copy');ta.remove();}
  const old=b.textContent;b.textContent='Copied ✓';b.classList.add('done');
  setTimeout(()=>{b.textContent=old;b.classList.remove('done');},1600);
});
})();
