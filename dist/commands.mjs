import {parse,nums,norm,faces,normalizeDental,spokenFinding} from './parse.mjs';

// Match complete utterances. A number or an incidental word is not a clinical entry.
const clean=s=>norm(s).replace(/[.,;:!?¿¡–-]+/g,' ').replace(/\s+/g,' ').trim();
const unknown={type:'unknown'};
function focus(text){
 const number=text.replace(/^(?:(?:la|el|al|en|a|del) )*(?:(?:pieza(?: dental)?|diente|muela|molar|numero) )?(?:numero )?/,'');
 // Reuse the exact same FDI vocabulary as the clinical parser.
 const result=parse(number+' caries');
 return nums.includes(result.id)&&!result.face&&result.kind==='Caries'?result.id:null
}
// Surface selection is an editor action, never a diagnosis or a deletion.
function surfaceCommand(text,current){
 const s=normalizeDental(text).replace(/^(?:ahora |y ahora |quiero |puedes |me puedes |quiero que |por favor )/,'')
  .replace(/\b(?:seleccion a|seleccion|selecciona|seleccionar|selecciones)\b/g,'selecciona')
  .replace(/\b(?:la |las )?(?:caras?|superficies?|areas?|zonas?) /g,'')
  .replace(/^en /,'');
 const verb='(?:selecciona|marca|marcar|agrega|anade|desmarca|deselecciona|quita)';
 const pattern='(?:'+faces.map(norm).join('|')+')';
 const list='(?:la )?'+pattern+'(?: (?:y )?(?:la )?'+pattern+')*';
 const match=s.match(new RegExp('^(?:('+verb+') )?('+list+')(?: (?:de|del|en|para) (.+))?$'));
 const reverse=!match&&s.match(new RegExp('^(?:en )?(.+?) (?:('+verb+') )?('+list+')$'));
 if(!match&&!reverse)return null;
 const [action,parts,target]=match?match.slice(1):[reverse[2],reverse[3],reverse[1]];
 const id=target?focus(target):current;
 if(target&&!id)return null;
 const surfaces=faces.filter(f=>parts.split(' ').includes(norm(f)));
 return {type:'surface',id:id||null,surfaces,checked:!['quita','desmarca','deselecciona'].includes(action)}
}
export function interpret(raw,selected=null,last=null){
 const phrase=raw.trim().replace(/^hola[, ]+(?=nira\b)/i,'').replace(/^(?:oye\s+)?(?:nira|moli|molly|moly|odonira)\b[\s,.:!?]*/i,'')
  .replace(/^(?:por favor|porfa)[, ]+/i,'').replace(/[, ]+(?:por favor|porfa)[.!?]*$/i,'').trim();
 const s=clean(phrase);
 if(/^(?:termina|terminar|finaliza|finalizar|cierra|cerrar) (?:la )?consulta$/.test(s))return {type:'finish'};
 const surface=surfaceCommand(s,selected);
 if(surface)return surface;
 if(/^(?:(?:para|deten|detener|pausa|pausar|termina|apaga|apagar|desactiva|desactivar|silencia|cierra)(?: el)? (?:dictado|microfono|micro|control por voz)|deja de escuchar|terminar dictado|para de escuchar|silencio)$/.test(s))return {type:'stop'};
 if(/^(ayuda|abrir ayuda|comandos|que puedo decir|que puedes hacer)$/.test(s))return {type:'help'};
 if(/^(cerrar|cierra|oculta|ocultar) (la )?ayuda$/.test(s))return {type:'closeHelp'};
 if(/^(confirmar|confirmo|confirma|confirmar eliminacion|si eliminar|si elimina|si borralo)$/.test(s))return {type:'confirm'};
 if(/^(?:si )?(?:guarda(?:r|lo|la)?|salva(?:r|lo)?)(?: el registro)?$/.test(s))return {type:'save'};
 if(/^(cancelar|cancela|no|mejor no|no guardes|no lo guardes|no guardar|no gracias|descartalo)$/.test(s))return {type:'cancel'};
 if(/^(deshacer|deshaz|deshacer lo ultimo|deshaz lo ultimo|borra lo ultimo|quita lo ultimo|elimina lo ultimo|borra el ultimo registro|quita el ultimo registro)$/.test(s))return {type:'undo'};
 const remove=s.match(/^(?:quita|quitar|borra|borrar|elimina|eliminar|suprime) (.+)$/);
 if(remove){
  const tail=remove[1].replace(/^(?:el )?registro (?:de |del )?/,'');
  if(!selected&&last&&/^(esto|eso|el registro|la anotacion|este registro|esta anotacion)$/.test(tail))return {type:'undo'};
  const id=/^(esto|eso|el registro|la anotacion|este registro|esta anotacion)$/.test(tail)?selected:focus(tail);
  if(id)return {type:'remove',id};
  const match=clinical(tail.replace(/^la /,''),selected);
  return match?.id?{type:'remove',id:match.id,kind:match.kind,face:match.face}:unknown
 }
 const nav=s.replace(/^(?:quiero (?:ver|mirar|que me muestres)|me gustaria ver|dejame ver|muestrame|muestra|mostrar|ver|ve a|vamos a|enfoca(?:me)?|enfocar|acercate a|acerca(?:me)?(?: a)?|abre|selecciona|amplia|pon(?:me)?|vuelve a|regresa a|cambia a|ir a|llevame a|haz zoom (?:en|a)|dame) /,'').replace(/^(?:el |la |una |al )/,'');
 if(/^(?:vista |arcada |maxilar |parte |dentadura |dientes )?(superior(?:es)?|de arriba)$/.test(nav))return {type:'view',view:1};
 if(/^(?:vista |arcada |maxilar |parte |dentadura |dientes )?(inferior(?:es)?|de abajo)$/.test(nav))return {type:'view',view:2};
 if(/^(vista completa|vista general|boca completa|dentadura completa|toda la boca|todas las piezas|todos los dientes|ambas arcadas|completa|odontograma|inicio|modelo completo|vista inicial)$/.test(nav))return {type:'view',view:0};
 if(/^(atras|volver|vuelve|salir|sal de la pieza|cierra la pieza|cerrar pieza|cerrar ficha|cierra la ficha|regresa|volver al odontograma)$/.test(s))return {type:'back'};
 if(/^(?:aisla(?:r)?(?:lo|la)?(?: (?:la pieza|pieza|el diente))?|solo (?:la pieza|el diente))$/.test(nav))return {type:'isolate',value:true};
 if(/^(arcada|dientes vecinos|piezas vecinas|mostrar arcada|quitar aislamiento)$/.test(nav))return {type:'isolate',value:false};
 if(/^(?:restablece(?:r)?|reinicia(?:r)?|centra(?:r|lo|la)?|resetea)(?: (?:la )?(?:vista|camara|pieza|posicion|modelo))?$/.test(s))return {type:'reset'};
 if(/^(vista frontal|de frente|frontal)$/.test(nav))return {type:'front'};
 if(/^(acerca(?:r|lo|la|te)?|amplia(?:r|lo|la)?|mas cerca|mas zoom|haz zoom|aumenta el zoom|zoom mas)(?: (?:un poco|mas|la pieza|el diente|el modelo))?$/.test(s))return {type:'zoom',step:1};
 if(/^(aleja(?:r|lo|la|te)?|reduce el zoom|mas lejos|menos zoom|zoom menos)(?: (?:un poco|mas|la pieza|el diente|el modelo))?$/.test(s))return {type:'zoom',step:-1};
 const motion=s.match(/^(?:(?:gira(?:r|lo|la)?|rota(?:r|lo|la)?|mueve(?:lo|la)?|mover|inclina(?:lo|la)?|desplaza(?:lo|la)?|mas)(?: (?:el modelo|la vista|la camara|la pieza|el diente))? )?(?:(un poco|mas) )?(?:(?:a|para|hacia) )?(?:la )?(derecha|izquierda|arriba|abajo)(?: (?:un poco|mas))?$/);
 if(motion)return {type:'turn',direction:motion[2],small:s.includes('un poco')};
 if(/^(notas|notas clinicas|mis notas|registros de notas)$/.test(nav))return {type:'tab',tab:1};
 if(/^(piezas|registro|registros|registro de consulta|mis registros)$/.test(nav))return {type:'tab',tab:0};
 const id=focus(nav);
 if(id)return {type:'focus',id};
 const change=/^(?:corregir|corrige|cambia|cambiar|rectifica)\b/.test(s);
 const body=phrase.replace(/^(?:corregir|corrige|cambia|cambiar|rectifica|anota|anotar|apunta|agrega|agregar|agrégale|agregale|añade|añadir|añádele|registra|registrar|marca|marcar|pon|guarda|guardar|escribe|dicta|coloca|hay)\b[,:.\s]+/i,'').replace(/^(?:una?|la) (?=caries|restauraci[oó]n|fractura|resina|corona|endodoncia|nota|implante)/i,'');
 if(/^(?:anota|apunta|escribe|registra) que /i.test(phrase)){
  return {type:'add',entry:{category:6,raw:phrase,note:phrase.replace(/^\S+ que /i,''),dictated:true}}
 }
 const spoken=spokenFinding(change?clean(body):s,change?last?.id:selected);
 if(spoken?.invalid||spoken?.missing||spoken?.invalidTooth)return {type:'unknown',finding:spoken};
 let entry=spoken||clinical(body,change?last?.id:selected);
 if(change&&!entry&&last?.id){
  const corrected=parse(last.id+' '+last.kind+' '+clean(body).replace(/^(?:a |por |es )/,''));
  if(corrected.id&&corrected.face)entry=corrected
 }
 if(entry&&(!change||entry.id))return {type:change?'correct':'add',entry:{...entry,raw:phrase,dictated:true}};
 return unknown
}
function clinical(body,selected){
 const direct=parse(body);
 if(direct.category!==7)return direct;
 const text=clean(body).replace(/^(?:en |a |para )?(?:el |la )?(?:muela|molar|pieza dental|pieza|diente) /,'').replace(/^(?:en |para )(?:la |el )?/,'').replace(/^(?:numero )/,'')
  .replace(/ (?:tiene|presenta|hay|con|agrega(?:le)?|anota(?:le)?|registra(?:le)?|marca(?:le)?)(?: una?)? /,' ').replace(/^(?:una?|la) /,'');
 const match=text.match(/^(.+?) (?:en|del|de|para) (?:(?:el|la) )?((?:(?:diente|pieza|muela|molar) )?.+)$/);
 let value=parse(text);
 if(match&&focus(match[2]))value=parse(focus(match[2])+' '+match[1]);
 if(!value.id&&selected&&nums.includes(selected))value=parse(selected+' '+text);
 return value.id?value:null
}
