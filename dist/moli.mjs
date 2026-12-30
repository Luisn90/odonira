// The assistant uses local UI state only. Its artwork is independent of the guidance.
const $=s=>document.querySelector(s);
export function createAssistant({pending,openReview,icon}){
 const host=$('#moli'),trigger=$('#moliButton'),tray=$('#moliTray'),message=$('#moliHint'),toggle=$('#moliToggle'),dialog=$('#dialog');
 const mobile=matchMedia('(max-width:800px)'),quiet=matchMedia('(prefers-reduced-motion: reduce)');
 let hideTimer,firstTimer,lastContext='',opened=false,disabled=false;
 const seen=new Set();
 try{disabled=localStorage.getItem('denta.moli.hidden')==='yes'}catch{}
 function preference(){
  host.hidden=disabled;
  toggle.innerHTML=icon('tooth')+(disabled?'Mostrar a Moli':'Ocultar a Moli');
 }
 function dismissHint(){
  clearTimeout(hideTimer);clearTimeout(firstTimer);host.classList.remove('speaking');
 }
 function nod(){
  if(!quiet.matches)trigger.animate([{transform:'translateY(0) rotate(0)'},{transform:'translateY(-5px) rotate(-6deg)',offset:.37},{transform:'translateY(0) rotate(0)'}],{duration:560,easing:'ease-in-out'})
 }
 function hint(key,text){
  if(disabled||opened||seen.has(key)||document.hidden||mobile.matches||dialog.open&&!dialog.classList.contains('editor'))return;
  dismissHint();seen.add(key);message.textContent=text;host.classList.add('speaking');nod();
  hideTimer=setTimeout(dismissHint,6100)
 }
 function context(){
  if(document.body.classList.contains('inspecting'))return 'tooth';
  if(document.body.classList.contains('listening'))return 'live';
  if(pending())return 'review';
  if(!$('#voice').inert)return 'voice';
  if($('[data-tab="1"]').classList.contains('active'))return 'notes';
  if($('#viewer').classList.contains('moved'))return 'zoom';
  if($('#viewer').classList.contains('focus'))return 'arch';
  return 'home'
 }
 const vibrate=()=>host.classList.toggle('attention',pending()>0);
 const action=(name,label,doIt)=>({name,label,doIt});
 function guidance(mode){
  const views=action('reset','Restablecer vista',()=>$('#reset').click());
  const guide=action('help','Guía de uso',()=>$('#help').click());
  const voice=action('mic','Abrir dictado',()=>$('#voiceToggle').click());
  const notes=action('note','Ver notas',()=>$('[data-tab="1"]').click());
  const addNote=action('plus','Añadir nota',()=>{$('[data-tab="1"]').click();$('#add').click()});
  const check=action('note','Revisar frase',openReview);
  const full=action('tooth','Vista completa',()=>$('[data-view="0"]').click());
  const align=action('reset','Restablecer',()=>$('#align').click());
  if(mode==='tooth'){
   const n=$('#number').textContent;
   const isolated=$('#isolate').getAttribute('aria-pressed')==='true';
   const isolate=action('tooth',isolated?'Ver arcada':'Aislar pieza',()=>$('#isolate').click());
   let text='Puedes girar la pieza y consultar sus registros. Pulsa «Añadir registro» para marcar otra superficie.';
   if($('#kind')){
    const checked=[...document.querySelectorAll('.faces input:checked')].map(el=>el.value.toLowerCase());
    if($('#kind').value==='Ausente')text='Al elegir «Ausente» se desactivan las superficies. Comprueba el número de pieza antes de guardar.';
    else if(checked.length)text='Has marcado '+checked.join(', ')+'. Toca de nuevo una superficie para desmarcarla. Comprueba los nombres antes de guardar.';
    else text='Gira la pieza para ver otra cara. Puedes marcarla sobre el modelo o desde la ficha y comprobar el nombre antes de guardar.'
   }
   return ['Pieza '+n,text,[isolate,align]]
  }
  if(mode==='review')return ['Dictado pendiente',pending()===1?'Una frase quedó sin clasificar. Revisa el texto y elige su sección antes de cerrar la consulta.':'Hay '+pending()+' frases sin clasificar. Revisa cada una antes de cerrar la consulta.',[check,notes]];
  if(mode==='live')return ['Dictado activo','Di «Pieza 24, caries oclusal» y haz una pausa. Para corregir la última pieza, di «Corregir, pieza 24, caries distal». Di «Moli, cerrar ayuda» para seguir dictando o «Detener dictado» para terminar.',[action('stop','Detener dictado',()=>$('#mic').click())]];
  if(mode==='voice')return ['Dicta una frase a la vez','Prueba con «Pieza 24, caries oclusal». Durante el dictado, di «Moli, ayuda» para verme o «Moli, cerrar ayuda» para ocultar esta guía.',[action('keyboard','Escribir',()=>$('#type').click()),guide]];
  if(mode==='notes')return ['Notas clínicas','Pulsa el lápiz para corregir una nota. Si usas el dictado, empieza con «Motivo de consulta» o «Plan de tratamiento».',[addNote,voice]];
  if(mode==='zoom')return ['Explora la arcada','Con la vista ampliada puedes arrastrar el modelo para desplazarlo. Restablece el encuadre para volver a girarlo.',[views,voice]];
  if(mode==='arch')return ['Una arcada a la vez','Toca un diente o su número para ampliarlo. Cuando cierres la ficha, volverás a esta misma vista.',[full,voice]];
  return ['¿Cómo te ayudo?','Toca un diente para ampliarlo y marcar sus superficies. También puedes dictar un hallazgo o añadir una nota.',[voice,addNote,guide]]
 }
 function render(){
  const mode=context();lastContext=mode;vibrate();
  const [title,text,actions]=guidance(mode);
  $('#moliTitle').textContent=title;$('#moliText').textContent=text;
  $('#moliActions').replaceChildren(...actions.map(({name,label,doIt})=>{
   const button=document.createElement('button');button.type='button';button.innerHTML=icon(name)+label;
   button.onclick=()=>{close();doIt()};return button
  }))
 }
 function open(){
  if(disabled||document.hidden)return;
  dismissHint();render();opened=true;
  tray.inert=false;host.classList.add('open');trigger.setAttribute('aria-expanded','true');nod()
 }
 function close(){
  dismissHint();opened=false;tray.inert=true;host.classList.remove('open');trigger.setAttribute('aria-expanded','false')
 }
 trigger.onclick=()=>opened?close():open();
 $('#moliClose').onclick=()=>{close();trigger.focus({preventScroll:true})};
 toggle.onclick=()=>{
  close();disabled=!disabled;preference();
  try{localStorage.setItem('denta.moli.hidden',disabled?'yes':'no')}catch{}
  if(!disabled)open()
 };
 document.addEventListener('pointerdown',e=>{if(!host.contains(e.target)&&!toggle.contains(e.target))close()},true);
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&opened){
   e.preventDefault();e.stopImmediatePropagation();close();trigger.focus({preventScroll:true})
  }
 },true);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)close()});
 const watch=new MutationObserver(()=>{
  const mode=context();
  if(dialog.open&&!dialog.classList.contains('editor')){close();return}
  if(mode!==lastContext){
   dismissHint();lastContext=mode;
   if(mode==='tooth')hint('tooth','Usa «Aislar pieza» para verla sin los dientes vecinos.');
   if(mode==='voice')hint('voice','Durante el dictado puedes decir «Moli, ayuda».');
   if(mode==='zoom')hint('zoom','Ahora puedes arrastrar el modelo para desplazarlo.')
  }
  vibrate();if(opened)render()
 });
 for(const [el,attr] of [[document.body,'class'],[$('#viewer'),'class'],[$('#voice'),'inert'],[dialog,'open'],[$('#isolate'),'aria-pressed']]){
  watch.observe(el,{attributes:true,attributeFilter:[attr]})
 }
 watch.observe($('#entries'),{childList:true});
 preference();lastContext=context();vibrate();
 if(!disabled){
  firstTimer=setTimeout(()=>{
   if(sessionStorageSafe()||context()!=='home')return;
   hint('hello','¡Hola! Soy Moli. Tócame si necesitas ayuda con la consulta.');
   if(!mobile.matches)try{sessionStorage.setItem('moli.welcome','1')}catch{}
  },880)
 }
 function sessionStorageSafe(){try{return sessionStorage.getItem('moli.welcome')==='1'}catch{return false}}
 return {
  command(phrase){
   if(!/^(moli|molly|moly) (ayuda|abrir ayuda|cerrar ayuda|ocultar ayuda)$/.test(phrase))return false;
   if(disabled){$('#heard').textContent='Moli está oculta. Puedes mostrarla en el menú del paciente.';return true}
   if(/cerrar|ocultar/.test(phrase))close();else open();
   $('#heard').textContent=opened?'Ayuda de Moli · Dictado activo':'Ayuda cerrada · Dictado activo';
   return true
  },
  received(review){
   vibrate();
   if(disabled)return;
   if(review)hint('review','Hay una frase por revisar en Notas clínicas.');
   else if(!opened)nod()
  }
 }
}
