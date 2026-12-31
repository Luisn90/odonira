import {norm} from './parse.mjs';

// Only whole, addressed phrases can resume. Never replay speech heard on hold.
export function voiceGate(){
 let quiet=false;
 return {
  get quiet(){return quiet},
  reset(){quiet=false},
  read(raw){
   const s=norm(raw).replace(/[^a-z0-9]+/g,' ').trim()
    .replace(/^oye /,'').replace(/^por favor /,'').replace(/ por favor$/,'');
   if(/^(?:silencio nira|nira silencio|pausa nira|nira pausa)$/.test(s)){
    if(quiet)return 'ignore';
    quiet=true;return 'pause'
   }
   if(/^(?:escucha nira|nira escucha|reanuda nira|nira reanuda)$/.test(s)){
    quiet=false;return 'resume'
   }
   if(!quiet)return 'pass';
   if(/^(?:nira )?(?:apaga|desactiva) (?:el )?(?:microfono|micro|dictado)(?: nira)?$/.test(s))return 'stop';
   return 'ignore'
  }
 }
}
