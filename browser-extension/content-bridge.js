
// Bridge: doivoai.com chat page <-> extension background. Only this origin.
(function(){
  const ORIGINS=['https://doivoai.com','https://www.doivoai.com','https://visualfizzagency.github.io'];
  window.addEventListener('message',async e=>{
    if(e.source!==window||!ORIGINS.includes(e.origin))return;
    const d=e.data; if(!d||d.source!=='doivo-chat')return;
    let resp;
    try{ resp=await chrome.runtime.sendMessage({kind:'doivo-command',id:d.id,code:d.code,action:d.action,args:d.args||{}}); }
    catch(err){ resp={ok:false,error:String(err&&err.message||err)}; }
    window.postMessage({source:'doivo-extension',id:d.id,resp},e.origin);
  });
  window.postMessage({source:'doivo-extension',type:'ready',version:'0.1.0'},location.origin);
})();
