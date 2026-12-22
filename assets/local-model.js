/* Browser-local model lane (free, no server, no VPS): runs on the USER's
   device. Two routes, both opt-in only — nothing downloads without a click:
   1) Chrome built-in Prompt API (LanguageModel) when available.
   2) WebLLM (WebGPU) small model, downloaded once (~350MB-700MB), cached.
   Honest limits: small models = simple tasks, drafts, classification,
   offline fallback. Hard tasks still go to the free provider pool. */
(function(){
'use strict';
let engine=null,loading=null;
async function chromeAI(){
  try{
    if(typeof LanguageModel!=='undefined'){
      const a=await LanguageModel.availability();
      if(a==='available'||a==='downloadable')return true;}
    if(window.ai&&window.ai.languageModel){
      const c=await window.ai.languageModel.capabilities();
      return c.available!=='no';}
  }catch(e){}
  return false;}
function webgpu(){return !!navigator.gpu;}
async function status(){return{chromeAI:await chromeAI(),webgpu:webgpu(),
  loaded:!!engine,model:engine?engine.__model:null};}
async function loadWebLLM(onProgress){
  if(engine)return engine;
  if(loading)return loading;
  loading=(async()=>{
    const webllm=await import('https://esm.run/@mlc-ai/web-llm');
    // Small, permissively-licensed starter model; user clicked to download.
    const model='Qwen2.5-0.5B-Instruct-q4f16_1-MLC';
    const e=await webllm.CreateMLCEngine(model,{
      initProgressCallback:p=>{if(onProgress)onProgress(p.text||'',p.progress||0);}});
    e.__model=model;engine=e;return e;})();
  try{return await loading;}finally{loading=null;}}
async function ask(messages,onToken){
  const prompt=messages.map(m=>m.role+': '+m.content).join('\n');
  if(await chromeAI()){
    try{
      let session;
      if(typeof LanguageModel!=='undefined')session=await LanguageModel.create();
      else session=await window.ai.languageModel.create();
      let text='';
      if(session.promptStreaming&&onToken){
        for await(const chunk of session.promptStreaming(prompt)){text=chunk;onToken(text);}
      }else{text=await session.prompt(prompt);if(onToken)onToken(text);}
      if(session.destroy)session.destroy();
      if(text&&text.trim())return{text:text.trim(),model:'on-device (browser built-in)'};}
    catch(e){/* fall through to WebLLM if loaded */}
  }
  if(engine){
    const stream=await engine.chat.completions.create({messages,stream:true,max_tokens:800});
    let text='';
    for await(const c of stream){const d=c.choices?.[0]?.delta?.content||'';
      if(d){text+=d;if(onToken)onToken(text);}}
    if(text.trim())return{text:text.trim(),model:'on-device '+engine.__model};}
  return null;}
window.__doivoLocal={status,loadWebLLM,ask,webgpu,chromeAI};
})();
