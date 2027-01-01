export function normalizeLocal(text){
 return text.replace(/\bmesía(?: al)?\b|\bme si al\b/g,'mesial')
  .replace(/\bo club sal\b/g,'oclusal').replace(/\ben sí sal\b/g,'incisal')
  .replace(/^(silencio|pausa|escucha) mira$/,'$1 nira')
}
export function localSession(bridge,state,route,display,paused){
 let seq=0,running=false;
 window.localEvent=(id,type,value)=>{
  if(id!==seq||!running)return;
  if(type==='error'){running=false;state('error',value);return}
  if(type==='active'){state('active');return}
  if(type==='partial'){if(value&&!paused())display(normalizeLocal(value));return}
  const {text,result}=JSON.parse(value);
  if(!text)return;
  if(!result?.length||text.includes('[unk]')||result.some(w=>w.conf<(w.word==='y'?.5:.75))){
   if(!paused())display('No se aplicó la orden. Repite pieza, hallazgo y cara.');
   return
  }
  route(normalizeLocal(text))
 };
 return {
  get running(){return running},
  start(){running=true;state('starting','Preparando voz local · Solo datos ficticios');bridge.start(++seq)},
  stop(){running=false;seq++;bridge.stop();state('off')}
 }
}
