
const $=id=>document.getElementById(id);
async function refresh(){
  const o=await chrome.storage.local.get(['pairingCode','stopped','allowedSites','pendingApproval']);
  $('status').textContent=o.pairingCode?'Paired. Doivo chat can now ask permission per site.':'Not paired yet.';
  $('stopState').textContent=o.stopped?'STOPPED — Doivo cannot use your browser.':'Running — Doivo still needs per-site permission.';
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  $('sites').innerHTML=(o.allowedSites||[]).map(s=>'<li>'+esc(s)+'</li>').join('')||'<li>None yet</li>';
  const p=o.pendingApproval;
  if(p&&!p.decision){$('pending').style.display='block';$('pOrigin').textContent=p.origin;$('pAction').textContent=p.action;}
  else $('pending').style.display='none';
}
$('pair').onclick=async()=>{const c=$('code').value.trim().toUpperCase();
  if(c.length<4)return;await chrome.storage.local.set({pairingCode:c,stopped:false});refresh();};
$('unpair').onclick=async()=>{await chrome.storage.local.set({pairingCode:'',allowedSites:[],pendingApproval:null});refresh();};
$('stop').onclick=async()=>{await chrome.storage.local.set({stopped:true,pendingApproval:null});refresh();};
$('resume').onclick=async()=>{await chrome.storage.local.set({stopped:false});refresh();};
async function decide(d){const o=await chrome.storage.local.get('pendingApproval');const p=o.pendingApproval;
  if(!p)return;
  if(d!=='deny'){ // grant host access for that site from this user gesture
    const origins=[p.origin+'/*'];
    if(p.action==='screenshot')origins.push('<all_urls>'); // captureVisibleTab requires it
    try{await chrome.permissions.request({origins});}catch(e){}}
  p.decision=d;await chrome.storage.local.set({pendingApproval:p});
  try{await chrome.action.setBadgeText({text:''});}catch(e){}
  setTimeout(refresh,600);}
$('allowOnce').onclick=()=>decide('allow-once');
$('allowAlways').onclick=()=>decide('allow-always');
$('deny').onclick=()=>decide('deny');
refresh();setInterval(refresh,1000);
