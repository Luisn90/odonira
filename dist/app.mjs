import {pairedAgent,elevenSession,safeCommand,prohibited} from './eleven.mjs?v=voice6';
import {handsFree} from './handsfree.mjs?v=4';
import {voiceGate} from './voice-gate.mjs';
import {monitorInput} from './input-meter.mjs';
import {dialogue} from './dialogue.mjs';
import {trial} from './nira.mjs';
import {localPlan,validatePlan} from './nira-plan.mjs';
import {whisperSession} from './nira-audio.mjs';
import {createAssistant} from './moli.mjs';
import {readOrder,groundedFinding} from './dictation.mjs';
import {speechSession} from './speech.mjs';
import {turn,zoom,camera,interact,updateChart,reset,examine,returnToChart,surfacePreview} from './viewer.mjs';
import {render} from './model.mjs';
import {chart} from './chart.mjs';
import {parse,kinds,noteNames,nums,faces,validFaces,norm,orderedFaces} from './parse.mjs';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const paths={
 steth:'M5 3H3v5a6 6 0 0 0 12 0V3h-2M9 14v1a6 6 0 0 0 12 0v-3M18.5 9.5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M6 2v2m6-2v2',
 users:'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12.5 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 3.3a4 4 0 0 1 0 7.4M17 14a6 6 0 0 1 5 6v1',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9.3 9a2.8 2.8 0 1 1 4.1 2.5c-1.2.6-1.4 1.2-1.4 2M12 17h.01',
 history:'M3 11a9 9 0 1 1 2.1 7M3 5v6h5m4-4v5l3 2',
 down:'m6 9 6 6 6-6',folder:'M3 6a2 2 0 0 1 2-2h5l2 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM10 13h6m-3-3v6',
 check:'m5 12 4 4L19 6',box:'m12 2 9 5v10l-9 5-9-5V7ZM3 7l9 5 9-5m-9 5v10M7 4.8l9 5',
 expand:'M4 9V4h5m6 0h5v5m0 6v5h-5M4 15v5h5',plus:'M5 12h14m-7-7v14',minus:'M5 12h14',reset:'M3 11a9 9 0 1 1 2.1 7M3 5v6h5',
 rotate:'M10 9 6 6l4-3M6 6c18-3 21 11 6 12M5 9c-6 4-2 8 3 9m5-3 3 3-3 3',
 mic:'M8 6a4 4 0 0 1 8 0v6a4 4 0 0 1-8 0ZM5 11v1a7 7 0 0 0 14 0v-1M12 19v3',play:'M6 4.8a1 1 0 0 1 1.5-.8l12 7a1.1 1.1 0 0 1 0 2l-12 7a1 1 0 0 1-1.5-.8Z',
 keyboard:'M2 7a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2ZM6 9h.1m4 0h.1m4 0h.1m4 0h.1M6 12h.1m4 0h.1m4 0h.1m4 0h.1M8 15h8',
 tooth:'M12 4C8 2 5 2 3.5 5.3 2 8.7 5.2 21 8.2 21c2.3 0 1-7 3.8-7s1.5 7 3.8 7c3 0 6.2-12.3 4.7-15.7C19 2 16 2 12 4Zm0 0 2.5 1',
 pencil:'m4 16 12-12a2.8 2.8 0 0 1 4 4L8 20l-5 1ZM14 6l4 4',close:'m6 6 12 12M18 6 6 18',cloud:'M6 18a5 5 0 1 1 .2-10A7 7 0 0 1 19 10a4.2 4.2 0 0 1-1 8m-9-2 2 2 5-5',
 note:'M5 3h10l5 5v13H5ZM14 3v6h6M9 13h7m-7 4h5',stop:'M6 6h12v12H6Z'
};
const svg=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>',icon=k=>'<i>'+svg(k)+'</i>';
$$('[data-i]').forEach(x=>x.innerHTML=svg(x.dataset.i));
const colors=['#f36d67','#418bfa','#f1a239','#8e9aaa','#8960eb','#159b98','#d25bad','#66859c'],tints=[[255,149,145],[127,189,255],[255,204,120],[156,167,184],[186,151,255],[86,206,195],[244,146,207],[153,194,214]];
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const key='denta.demo.v1',persona=(name,age,hc)=>({name,age,hc,draft:[],visits:[],bg:['','','']});
let db={active:0,list:[persona('Sofía Martínez',32,'0042'),persona('Daniel López',45,'0043'),persona('Ana Torres',28,'0044')]};
db.list[0].draft=['Pieza 16 caries oclusal','Pieza 25 restauración distal','Pieza 36 fractura','Motivo de consulta Sensibilidad al frío.'].map(parse);
db.list[0].bg=['Control odontológico hace seis meses.','',''];
try{let data=JSON.parse(localStorage.getItem(key));if(data?.list?.length)db=data}catch{}
const pat=()=>db.list[db.active],draft=()=>pat().draft,dialog=$('#dialog');
let tab=0,selection=null,tm,canSave=true;
function toast(msg){clearTimeout(tm);$('#toast').textContent=msg;$('#toast').classList.add('show');tm=setTimeout(()=>$('#toast').classList.remove('show'),3400)}
function save(){
 try{localStorage.setItem(key,JSON.stringify(db));canSave=true}catch{canSave=false}
 $('#saved').innerHTML=icon('cloud')+(canSave?'Guardado local':'Sin guardar');
 if(!canSave)toast('No hay almacenamiento disponible. Los cambios son temporales.')
}
let resumeAfterDialog=false,leavingTimer;
function modal(title,html,submit,label='Guardar'){
 // A new voice command can arrive while the previous sheet is fading out.
 if(dialog.classList.contains('leaving')){
  clearTimeout(leavingTimer);dialog.inert=false;dialog.classList.remove('leaving')
 }
 if(!dialog.classList.contains('editor')){
  if(!dialog.open)resumeAfterDialog=true;
  hands.suspend()
 }
 dirty=false;clearPending();
 dialog.innerHTML='<form><div class="line"><h2>'+esc(title)+'</h2><button type="button" aria-label="Cerrar" class="icon" id="close">'+icon('close')+'</button></div>'+html+(submit?'<div class="actions"><button type="button" class="secondary" id="cancel">Cancelar</button><button class="primary">'+label+'</button></div>':'')+'</form>';
 $('#close').onclick=()=>dismissModal();if($('#cancel'))$('#cancel').onclick=()=>dismissModal();
 $('dialog form').onsubmit=e=>{e.preventDefault();if(submit)submit()};
 if(!dialog.open){
  if(dialog.classList.contains('editor'))dialog.show();
  else dialog.showModal()
 }
 else if(!reduced.matches)$('dialog form').animate([{opacity:0,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:280});
 dialog.scrollTop=0;
}
dialog.onclick=e=>{
 let r=dialog.getBoundingClientRect();
 if(e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dismissModal()
};
dialog.oncancel=e=>{e.preventDefault();dismissModal()};
function dismissModal(){
 if(!dialog.open||dialog.classList.contains('leaving'))return;
 dirty=false;clearPending();
 if(dialog.classList.contains('editor'))returnToChart();
 if(reduced.matches){dialog.close();return}
 dialog.classList.add('leaving');dialog.inert=true;
 leavingTimer=setTimeout(()=>{dialog.close();dialog.inert=false;dialog.classList.remove('leaving')},165)
}
dialog.onclose=()=>{
 if(dialog.open)return;
 dirty=false;dialog.classList.remove('editor');selection=null;highlight();
 if(resumeAfterDialog){resumeAfterDialog=false;hands.enter()}
};
function inspectTooth(id){
 dialog.classList.add('editor');examine(id)
}
function showFaces(transient=0){
 let mask=0;
 $$('.faces input').forEach((box,i)=>{if(box.checked||transient===i+1)mask|=1<<(i+1)});
 const index=kinds.indexOf($('#kind')?.value);
 surfacePreview(mask,tints[index]);
 $('#gesture span').textContent=$('.faces input:not(:disabled)')?'Arrastra para girar · Toca una superficie':'Arrastra para girar'
}
interact(tooth);
function request(){
 const {latest,marks,regions,legend}=chart(pat().visits,draft(),tints);
 updateChart(marks,Object.fromEntries(Object.entries(latest).map(([id,k])=>[id,colors[k]])),regions);
 $('#legend').innerHTML=[...legend].map(k=>'<span><b style="background:'+colors[k]+'"></b>'+kinds[k]+'</span>').join('');
 highlight()
}
function highlight(){$$('.num').forEach(b=>b.classList.toggle('selected',+b.dataset.id===selection))}
const display=(e,full=false)=>e.id?['Pieza '+e.id+' · '+e.kind,[e.face||(e.kind==='Ausente'?'Pieza completa':'Sin cara especificada'),e.note].filter(Boolean).join(' · ')]:[noteNames[e.category],e.note];
const sameFinding=(a,b)=>a.id===b.id&&a.kind===b.kind&&orderedFaces((a.face||'').split(', '))===orderedFaces((b.face||'').split(', '));
function entry(e,index){
 let [title,subtitle]=display(e),k=kinds.indexOf(e.kind);
 return '<button class="entry" data-index="'+index+'"><span class="tooth" style="--tone:'+(colors[k]||'#4770eb')+'">'+svg(e.id?'tooth':'note')+'</span><span class="info"><strong>'+esc(title)+'</strong><small>'+esc(subtitle)+'</small></span>'+icon('pencil')+'</button>'
}
function list(){
 let source=draft();
 $('#count').textContent=source.filter(e=>e.id).length;
 let html=source.map((e,i)=>!!e.id===(tab===0)?entry(e,i):'').join('');
 $('#entries').innerHTML=html||'<p class="empty">'+(tab?'Añade el motivo de consulta, la evaluación o el plan de tratamiento.':'Toca una pieza o dicta un hallazgo para empezar.')+'</p>';
 $$('.tabs button').forEach(b=>b.classList.toggle('active',+b.dataset.tab===tab));
 $$('#entries button').forEach((b,i)=>{
   b.onclick=()=>edit(+b.dataset.index);
   let id=source[+b.dataset.index]?.id;
   if(id){
    b.dataset.piece=id;
    const tag=$('.num[data-id="'+id+'"]');
    b.onmouseenter=()=>tag?.classList.add('linked');
    b.onmouseleave=()=>tag?.classList.remove('linked')
   }
   if(i<6&&!reduced.matches)b.animate([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:320,delay:25*i,easing:'cubic-bezier(.22,1,.36,1)',fill:'backwards'})
 });
 $$('.num.linked').forEach(b=>b.classList.remove('linked'));
 underline();
}
function refresh(){
 let p=pat();$('#av').textContent=p.name.split(' ').slice(0,2).map(s=>s[0]).join('').toUpperCase();
 $('#name').textContent=p.name;$('#meta').textContent=p.age+' años   ·   HC '+p.hc;
 save();list();request()
}
$$('[data-tab]').forEach(b=>b.onclick=()=>{tab=+b.dataset.tab;list()});
function tooth(id){
 const indices=draft().map((e,i)=>e.id===id?i:-1).filter(i=>i>=0);
 const previous=pat().visits.map(v=>({date:v.date,entries:v.entries.filter(e=>e.id===id)})).filter(v=>v.entries.length);
 selection=id;highlight();inspectTooth(id);
 if(!indices.length&&!previous.length)return edit(-1,id);
 $('#gesture span').textContent='Arrastra para girar';
 surfacePreview(0);
 const history=previous.map((v,i)=>'<details '+(!i?'open':'')+'><summary>Visita · '+esc(v.date)+'</summary>'+summary(v.entries)+'</details>').join('');
 modal('Pieza '+id,indices.map(i=>entry(draft()[i],i)).join('')+history+'<div class="actions"><button type="button" class="primary" id="addAnother">Añadir registro</button></div>');
 $$('dialog [data-index]').forEach(b=>b.onclick=()=>edit(+b.dataset.index));$('#addAnother').onclick=()=>edit(-1,id)
}
function options(arr,current){return arr.map(v=>'<option '+(v===current?'selected':'')+'>'+v+'</option>').join('')}
function edit(i=-1,id){
 let e=draft()[i]||{},isTooth=!!(e.id||id),n=e.id||id,idx=e.category??0;
 selection=n;highlight();if(isTooth)inspectTooth(n);
 let fields=isTooth?'<div class="row"><label>Pieza FDI<select id="id">'+options(nums,n)+'</select></label><label>Registro<select id="kind" required>'+(e.kind?'':'<option value="" disabled selected>Seleccionar</option>')+options(kinds,e.kind)+'</select></label></div><h3>Superficies</h3><div class="faces">'+faces.map(f=>'<label><input type="checkbox" value="'+f+'" '+(e.face?.includes(f)?'checked':'')+'>'+f+'</label>').join('')+'</div><small>Deja las caras sin marcar si corresponde a toda la pieza.</small>':'<label>Sección<select id="category">'+options(noteNames,noteNames[idx])+'</select></label>';
 modal((i<0?'Añadir ':'Editar ')+(isTooth?'registro':'nota'),fields+'<label>'+(isTooth?'Observaciones':'Anotación')+'<textarea id="note" maxlength="1500" '+(isTooth?'':'required')+'>'+esc(e.note)+'</textarea></label>'+(e.previous?'<p>Antes de corregir<br>«'+esc(e.previous)+'»</p>':'')+(e.raw?'<p>Texto original<br>«'+esc(e.raw)+'»</p>':'')+'<div id="warn" role="alert"></div>',()=>{
 let value={note:$('#note').value.trim(),raw:e.raw,previous:e.previous};
 $('#warn').textContent='';
 if(isTooth){
  let arr=$$('.faces input:checked').map(x=>x.value);
  value.id=+$('#id').value;value.kind=$('#kind').value;value.face=arr.join(', ');
  if(!validFaces(value.id,arr)||value.kind==='Ausente'&&arr.length){$('#warn').textContent='Revisa las superficies de la pieza seleccionada.';return}
  if(draft().some((x,j)=>i!==j&&sameFinding(value,x)&&value.note===(x.note||''))){$('#warn').textContent='Ese registro ya está en el borrador.';return}
 }else{
  if(!value.note)return;value.category=$('#category').selectedIndex
 }
 if(i<0)draft().unshift(value);else draft()[i]=value;tab=isTooth?0:1;
 dismissModal();refresh();toast('Borrador actualizado')
 });
 if(isTooth){
  function update(){
   let id=+$('#id').value;
   if(id!==selection){selection=id;highlight();examine(id)}
$$('.faces input').forEach(x=>{x.disabled=!validFaces(id,[x.value])||$('#kind').value==='Ausente';if(x.disabled)x.checked=false});
   showFaces()
  }
  $$('.faces input').forEach((box,j)=>{
   box.onchange=()=>showFaces();
   box.parentElement.onpointerenter=e=>{if(!box.disabled&&e.pointerType==='mouse'&&!box.checked)showFaces(j+1)};
   box.parentElement.onpointerleave=e=>{if(e.pointerType==='mouse')showFaces()}
  });
  $('#id').onchange=$('#kind').onchange=update;update()
 }
 if(i>=0){$('.actions').insertAdjacentHTML('afterbegin','<button type="button" id="remove" class="danger">Eliminar</button>');$('#remove').onclick=()=>{if($('#remove').textContent==='Eliminar'){$('#remove').textContent='Confirmar';return}draft().splice(i,1);dismissModal();refresh();toast('Registro eliminado')}}
}
$('#add').onclick=()=>edit(-1,tab?null:11);
function patients(){
 modal('Pacientes de prueba','<p>Selecciona una ficha para continuar su consulta.</p>'+db.list.map((p,i)=>'<button type="button" data-person="'+i+'" class="entry"><span class="info"><strong>'+esc(p.name)+'</strong><small>HC '+p.hc+' · '+p.age+' años · '+p.visits.length+' visitas cerradas</small></span>'+(i===db.active?icon('check'):'')+'</button>').join('')+'<div class="actions"><button class="primary" type="button" id="new">Nuevo paciente ficticio</button></div>');
 $$('[data-person]').forEach(b=>b.onclick=()=>choose(+b.dataset.person));
 $('#new').onclick=()=>modal('Paciente ficticio','<p class="notice">Solo para pruebas. Evita nombres y datos de pacientes reales.</p><label>Alias<input required id="alias" maxlength="36" placeholder="Ej. Paciente de prueba"></label><label>Edad<input required id="age" type="number" min="18" max="120"></label>',()=>{
 let name=$('#alias').value.trim();if(!name)return;
 db.list.push(persona(name,+$('#age').value,String(42+db.list.length).padStart(4,'0')));choose(db.list.length-1)
 },'Crear ficha')
}
function choose(index){
 db.active=index;tab=0;dismissModal();reset();refresh();hands.newVisit()
}
$('#patients').onclick=patients;

$('#background').onclick=()=>modal('Antecedentes','<p>'+esc(pat().name)+' · Ficha de prueba</p>'+['Historia médica y dental','Alergias','Medicación actual'].map((s,i)=>'<label>'+s+'<textarea class="bg" maxlength="1000" placeholder="Sin registrar">'+esc(pat().bg[i])+'</textarea></label>').join(''),()=>{pat().bg=$$('.bg').map(x=>x.value.trim());dismissModal();save();toast('Antecedentes actualizados')});
function summary(entries){return entries.map(e=>{let [a,b]=display(e);return '<h3>'+esc(a)+'</h3><p>'+esc(b)+'</p>'}).join('')}
function finishVisit(){
 const p=pat(),count=p.draft.length;
 const fail=msg=>{if(bar.inert)toast(msg);else report(msg);return msg};
 if(dirty||query)return fail('Termina la edición en curso antes de cerrar la consulta.');
 if(!count)return fail('No hay registros para cerrar la consulta.');
 if(p.draft.some(e=>e.category===7))return fail('Hay notas por revisar. Corrígelas antes de cerrar la consulta.');
 const marks=chart(p.visits,p.draft,tints).latest;
 const visit={entries:p.draft,bg:[...p.bg],date:new Date().toLocaleString('es-VE'),marks};
 p.visits.unshift(visit);p.draft=[];
 save();
 if(!canSave){
  p.draft=p.visits.shift().entries;
  return fail('No se pudo cerrar la consulta. El borrador sigue abierto.')
 }
 tab=0;list();request();
 hands.finish();
 if(!bar.inert)setVoice('off');
 dismissModal();
 const message='Consulta guardada · '+count+(count===1?' registro':' registros')+' · '+p.name;
 toast(message);
 return message
}
$('#finish').onclick=()=>{
 if(!draft().length)return toast('Agrega un registro para finalizar la consulta.');
 let unresolved=draft().some(e=>e.category===7);
 modal('Revisar consulta','<p>'+esc(pat().name)+' · HC '+pat().hc+'</p><div class="notice">'+(unresolved?'Hay dictados sin clasificar. Corrígelos en Notas clínicas antes de finalizar.':'Revisa las piezas, las caras y las notas. Al confirmar se guardará una copia local de esta visita y se abrirá un nuevo borrador.')+'</div>'+summary(draft())+(unresolved?'<div class="actions"><button id="resolve" type="button" class="primary">Revisar notas</button></div>':'<label class="confirm"><input type="checkbox" required> He revisado el registro de prueba.</label>'),unresolved?null:finishVisit,'Confirmar y cerrar');
 if(unresolved)$('#resolve').onclick=()=>{dismissModal();tab=1;list()}
};
$('#history').onclick=()=>{
 let p=pat();
 modal('Historial de consultas','<p>'+esc(p.name)+' · HC '+p.hc+'</p>'+(p.visits.length?p.visits.map((v,i)=>'<details '+(!i?'open':'')+'><summary>'+esc(v.date)+' · '+v.entries.length+' registros</summary><canvas class="snapshot" data-shot="'+i+'" width="630" height="730"></canvas>'+summary(v.entries)+'<h3>Antecedentes en la visita</h3><p>'+v.bg.map((x,j)=>['Historia','Alergias','Medicación'][j]+' · '+esc(x||'Sin registrar')).join('\n')+'</p></details>').join(''):'<p class="notice">Aún no hay visitas cerradas. Cuando finalices la consulta, aquí podrás ver el odontograma y las notas de esa fecha.</p>'));
 function shot(canvas){if(canvas.dataset.ready)return;
 const {marks,regions}=chart(p.visits.slice(+canvas.dataset.shot),[],tints);
 let {pixels}=render(630,730,{marks,regions});canvas.getContext('2d').putImageData(new ImageData(pixels,630,730),0,0);canvas.dataset.ready='1'}
 $$('details').forEach(x=>{x.ontoggle=()=>{if(x.open)shot(x.querySelector('canvas'))};if(x.open)shot(x.querySelector('canvas'))})
};
// Voice and typed commands use the same dispatcher and the active patient's draft.
const bar=$('#voice'),heard=$('#heard'),input=$('#commandText');
let lastWrite=0,editRevision=0,pending=null,expiry,feedbackTimer,previousEntry=null,dirty=false;
const inspecting=()=>dialog.open&&dialog.classList.contains('editor')&&!dialog.classList.contains('leaving');
const visible=()=>!document.hidden&&(!dialog.open||inspecting()||dialog.classList.contains('leaving'));
const ai=trial(),conversation=dialogue();
// The public consultation never asks for provider credentials or uses a paid endpoint.
ai.configure('talk','',true);
const canDictate=!!(window.SpeechRecognition||window.webkitSpeechRecognition);
let speechId=0,playbackBlocked=false;
let query=null,spoken=false,speechTimer;
function meterLevel(rms){
 if(rms===null){bar.style.removeProperty('--volume');return}
 bar.style.setProperty('--volume',Math.min(1.15,.12+rms*22).toFixed(2))
}
const gate=voiceGate();
const browserSpeech=speechSession({
 standby:()=>gate.quiet,
 // A cold page has no user activation. Let the browser open its own microphone
 // directly, without waiting for Web Audio or competing for a second stream.
 turns:false,level:meterLevel,monitor:monitorInput,
 directFirst:()=>navigator.userActivation?.hasBeenActive===false,
 activity(phase){
  if(spoken||gate.quiet)return;
  bar.classList.toggle('has-sound',phase==='sound');
  $('#micText').textContent=phase==='sound'?'Navegador · Recibiendo voz':'Nira · Navegador'
 },
 notice(text){
  if(gate.quiet||query||spoken||pending||bar.classList.contains('hearing'))return;
  clearTimeout(feedbackTimer);heard.textContent=text
 },
 Speech:window.SpeechRecognition||window.webkitSpeechRecognition,visible,state:setVoice,
 interim(text){if(!gate.quiet&&!spoken){bar.classList.add('hearing');heard.textContent=text}},
 execute:route
});
const whisper=whisperSession({
 state:setVoice,visible,execute:route,context:()=>editRevision,muted:()=>spoken||gate.quiet,transcribe:async(audio,signal)=>{
  const selected=inspecting()?selection:null,person=pat(),e=previousEntry,revision=editRevision;
  const last=e?.id?{id:e.id,face:e.face,kind:e.kind}:null;
  const data=await ai.transcribe(audio,signal,{selected,last});
  if(person!==pat()||e!==previousEntry||selected!==(inspecting()?selection:null)||revision!==editRevision)throw Error('Cambió la ficha. Repite la orden.');
  return data
 },report,
 level:meterLevel
});
// In direct audio modes, keep the audio context alive but discard all samples
// until the browser recognizer hears the wake phrase.
const wakeSpeech=speechSession({
 Speech:window.SpeechRecognition||window.webkitSpeechRecognition,visible,
 standby:()=>true,execute:route,
 state(mode,message){
  if(mode==='error'&&gate.quiet){if(agentId)setVoice('error',message);else whisper.stop(message)}
 }
});
const initialHash=location.hash;
let pairingStore;
try{pairingStore=window.localStorage}catch{}
const agentId=await pairedAgent(location,pairingStore).catch(()=>null);
window.addEventListener('hashchange',()=>{
 if(location.hash!==initialHash&&[location.hash,initialHash].some(h=>h.startsWith('#nira=')))location.reload()
});
function runNiraCommand(raw,cmd){
 if(!visible()||gate.quiet)return 'Escucha suspendida.';
 if(query||dirty&&cmd?.type!=='surface'){
  report('Termina la edición antes de cambiar la ficha.');
  return heard.textContent
 }
 if(pending)return pending.prompt;
 if(!cmd){
  report('No entendí la orden. Di «Muéstrame la pieza once».');
  return 'Orden no ejecutada. Pide aclaración.'
 }
 if(['add','batch','unknown'].includes(cmd.type)){
  return route(raw,null,false,cmd).then(()=>heard.textContent)
 }
 executeCommand(raw,cmd);
 return heard.textContent
}
function contextFor(raw){
 // Don't extend an earlier finding once a new form is open.
 if(!previousEntry?.id||!draft().includes(previousEntry))return null;
 const correcting=/\b(?:era|quise decir|equivoque|cambialo|corrige)\b/.test(norm(raw));
 return correcting||inspecting()&&!$('#kind')&&Date.now()-lastWrite<20000?previousEntry:null
}
bar.dataset.engine=agentId?'eleven':'browser';
const eleven=elevenSession({
 agentId,state:setVoice,level:meterLevel,
 activity(phase){
  if(gate.quiet||!visible())return;
  bar.classList.toggle('has-sound',phase==='input');
  $('#micText').textContent='Nira · ElevenLabs · '+({opening:'Abriendo micrófono',ready:'Escuchando',input:'Enviando audio',speaking:'Hablando'})[phase]
 },
 display(text){if(!pending&&visible()&&!gate.quiet)report(text.slice(0,160))},
 transcript(text){
  if(!visible()||gate.quiet)return 'Escucha suspendida.';
  const raw=text.replace(/[¿?¡!]/g,'').trim();
  const current=inspecting()?selection:null;
  const cmd=readOrder(raw,current,previousEntry);
  const words=norm(raw).replace(/[.,;:]/g,' ').replace(/\s+/g,' ').trim();
  if(cmd.type==='stop'||/^(?:oye )?(?:silencio nira|nira silencio|pausa nira|nira pausa)(?: por favor)?$/.test(words)){
   void route(raw);
   return 'Escucha detenida.'
  }
  if(cmd.type==='finish')return finishVisit();
  if(pending){
   if(['cancel','confirm'].includes(cmd.type)){
    executeCommand(raw,cmd);return heard.textContent
   }
   report(pending.prompt);return pending.prompt
  }
  if(['save','cancel','confirm','undo','remove'].includes(cmd.type)){
   conversation.reset();executeCommand(raw,cmd);return heard.textContent
  }
  if(cmd.type==='unparsed'){
   report('No se anotó la serie. Repite cada pieza con su hallazgo y superficie.');
   return heard.textContent
  }
  // Corrections and incomplete findings share the local dialogue context.
  if(!['batch','add'].includes(cmd.type)){
   const reply=conversation.read(raw,current,contextFor(raw),draft());
   if(reply?.type==='correct')return runNiraCommand(raw,reply);
   if(reply?.message){report(reply.message);return reply.message}
   if(reply?.type==='add')return runNiraCommand(raw,reply)
  }else conversation.reset();
  if(cmd.type==='add'&&!cmd.entry.id){
   runNiraCommand(raw,cmd);
   return 'Nota recibida. No repitas su contenido.'
  }
  if(prohibited.test(words)){
   conversation.reset();
   report('Sin cambios. Repite la orden si quieres modificar la ficha.');
   return 'No ejecutes cambios en este turno.'
  }
  if(cmd.type==='correct'||cmd.finish)return runNiraCommand(raw,cmd);
  const action=safeCommand(raw,current);
  if(action)return runNiraCommand(raw,action);
  report('Oí «'+text.slice(0,110)+'»');
  return null
 },
 control(raw,source){
  const current=inspecting()?selection:null;
  const cmd=safeCommand(raw,current);
  const steps=cmd?.type==='unknown'?localPlan(raw,current):[cmd];
  if(cmd?.type==='batch'||steps.some(s=>s?.type==='add'&&!groundedFinding(source,s.entry,current))){
   report('Repite la pieza, el hallazgo y la superficie.');
   return heard.textContent
  }
  return runNiraCommand(raw,cmd)
 }
});
const speech={
 get running(){return browserSpeech.running||whisper.running||eleven.running||wakeSpeech.running},
 start(){
  if(agentId){
   if(gate.quiet){setVoice('active');return wakeSpeech.start()}
   return eleven.start()
  }
  return ['aws','whisper'].includes(ai.mode)?whisper.start():browserSpeech.start()
 },
 stop(){wakeSpeech.stop();if(agentId)eleven.stop();else if(whisper.running)whisper.stop();else browserSpeech.stop()}
};
function cancelNira(){
 query?.abort();query=null;
 if(spoken){++speechId;clearTimeout(speechTimer);spoken=false;window.speechSynthesis?.cancel();browserSpeech.resumeAfterSpeech()}
}
function say(text){
 if(agentId||!ai.speak||!speech.running||spoken||!text)return;
 if(playbackBlocked&&navigator.userActivation?.hasBeenActive===false)return;
 if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)return toast('Este navegador no tiene salida de voz.');
 const voices=window.speechSynthesis.getVoices().filter(v=>v.lang.toLowerCase().startsWith('es'));
 const voice=voices.find(v=>v.localService&&/es[-_](VE|MX|US|CO)/i.test(v.lang))||voices.find(v=>v.localService)||voices[0];
 const u=new SpeechSynthesisUtterance(text.slice(0,200));
 if(voice)u.voice=voice;
 u.lang=voice?.lang||'es-VE';u.rate=1.06;
 const id=++speechId;
 spoken=true;browserSpeech.pause();
 const label=$('#micText'),before=label.textContent;
 label.textContent='Nira · Hablando';
 function release(){
  if(id!==speechId)return;
  clearTimeout(speechTimer);
  speechTimer=setTimeout(()=>{
   if(id!==speechId)return;
   spoken=false;label.textContent=before;if(browserSpeech.running)bar.dataset.reply='yes';browserSpeech.resumeAfterSpeech()
  },220)
 }
 u.onend=release;u.onerror=e=>{
  if(id!==speechId)return;
  if(e.error==='not-allowed'){
   playbackBlocked=true;
   toast('El navegador bloqueó el sonido. Puedes seguir dando órdenes.')
  }else if(e.error!=='canceled')toast('Revisa la voz en español de tu dispositivo.');
  release()
 };
 // Do not block recognition for 16 seconds if playback is denied before a gesture.
 function timeout(ms){
  clearTimeout(speechTimer);
  speechTimer=setTimeout(()=>{if(id===speechId){window.speechSynthesis.cancel();release()}},ms)
 }
 u.onstart=()=>{if(id===speechId)timeout(16000)};
 timeout(1700);
 try{window.speechSynthesis.speak(u)}catch{release()}
}
function answer(text){report(text);say(text)}
function respond(cmd){
 if(pending)return say(cmd.type==='undo'||cmd.type==='remove'?'Hay un registro para eliminar. Revisa la pantalla y di confirmar o cancelar.':pending.prompt.split(' · Di «')[0]+' ¿Confirmas?');
 const message=heard.textContent;
 // Keep listening across navigation and selection. Speak questions and outcomes.
 if(cmd.type==='surface'&&(message.endsWith('✓')||message.endsWith('desmarcada')))return;
 if(['zoom','turn','front','view','reset','back','tab'].includes(cmd.type))return;
 if(cmd.type==='isolate'&&inspecting())return;
 if(cmd.type==='focus'&&inspecting()&&selection===cmd.id)return;
 if(cmd.type==='save'&&/borrador/i.test(message)&&canSave)return;
 if(cmd.type==='cancel')return say('De acuerdo, sin cambios.');
 if(cmd.type==='confirm'&&message.startsWith('Eliminado'))return say('Registro eliminado del borrador.');
 if(cmd.type==='add'||cmd.type==='correct')return;
 if(cmd.type==='help')return say('Puedes pedirme una pieza, girarla o dictar un hallazgo.');
 if(message.length<150)say(message.replaceAll(' · ', ', '))
}
async function route(raw,receivedSteps,buffered=false,verified=null){
 if(!visible())return;
 const current=inspecting()?selection:null;
 if(spoken)return;
 if(speech.running){
  const action=gate.read(raw);
  if(action==='ignore')return;
  if(action==='stop')return stopVoice();
  if(action==='pause'){
   cancelNira();clearPending();conversation.reset();clearTimeout(feedbackTimer);
   bar.dataset.reply='';meterLevel(null);
   if(agentId){
    eleven.stop();
    if(!canDictate)return setVoice('error','Dictado apagado. Este navegador no permite reactivarlo por voz.');
    gate.read('silencio nira');setVoice('active');wakeSpeech.start();return
   }
   if(whisper.running&&!canDictate)return whisper.stop('Dictado apagado. Este navegador no permite reactivarlo por voz.');
   setVoice('active');
   if(whisper.running)wakeSpeech.start();
   return
  }
  if(action==='resume'){
   wakeSpeech.stop();if(agentId)return eleven.start();setVoice('active');
   return answer('Te escucho.')
  }
 }
 if(buffered&&pending)return report(pending.prompt);
 const parsed=verified||readOrder(raw,current,previousEntry);
 if(parsed.type==='finish')return finishVisit();
 if(parsed.type==='unparsed')return report('No se anotó la serie. Repite cada pieza con su hallazgo y superficie.');
 const dialogTurn=!verified&&ai.enabled&&!query&&!['batch','add'].includes(parsed.type)
  ?conversation.read(raw,current,contextFor(raw),draft()):null;
 if(dialogTurn?.message){
  clearPending();return answer(dialogTurn.message)
 }
 const command=dialogTurn||parsed;
 if(buffered&&['save','confirm'].includes(command.type))return report('Repite la orden después de revisar el cambio.');
 if(command.type==='stop'||command.type==='cancel'){
  cancelNira();conversation.reset();executeCommand(raw,command);return respond(command)
 }
 if(query){
  cancelNira();
  if(['save','confirm'].includes(command.type))return report('Espera a que termine el dictado.')
 }
 const first=command.type==='batch'?command.entries[0]:command.type==='add'?command.entry:null;
 if(first&&first.id===current&&current&&!dirty&&!first.face&&first.kind!=='Ausente'&&$('#kind')?.value===''){
  const chosen=$$('.faces input:checked').map(x=>x.value);
  if(chosen.length&&validFaces(current,chosen))first.face=chosen.join(', ')
 }
 const direct=command.type==='unknown'?localPlan(raw,current):[];
 if(first?.id){
  if(dirty)return report('Termina de editar la ficha antes de usar Nira.');
  conversation.reset();
  return executeCommand(raw,{type:'batch',entries:command.entries||[first],finish:command.finish})
 }
 if(!direct.length&&(command.type!=='unknown'||!ai.enabled)){
  executeCommand(raw,command);
  conversation.remember(command);
  respond(command);
  return
 }
 clearPending();
 if(dirty)return report('Termina de editar la ficha antes de usar Nira.');
 const token=query=new AbortController(),person=pat(),last=previousEntry;
 const timeout=setTimeout(()=>token.abort(),20000);
 clearTimeout(feedbackTimer);report('Interpretando · '+raw.slice(0,90));
 try{
  const steps=direct.length?null:receivedSteps??(await ai.plan(raw,current,last,token.signal)).steps;
  if(query!==token||!visible()||person!==pat()||dirty||current!==(inspecting()?selection:null))return;
  const plan=direct.length?direct:validatePlan(steps,raw,current,last);
  if(!plan.length){
   report('Oí «'+raw.slice(0,80)+'». '+(current?'¿Qué hago con la pieza '+current+'?':'¿Puedes repetirlo con el número de pieza?'));
   return say(current?'¿Qué quieres hacer con la pieza '+current+'?':'¿Puedes repetirlo con el número de pieza?')
  }
  const additions=plan.filter(step=>step.type==='add').map(step=>step.entry);
  const correction=plan.find(step=>step.type==='correct');
  if(correction){executeCommand(raw,correction);respond(correction);return}
  for(const step of plan)if(step.type!=='add')executeCommand(raw,step);
  conversation.remember(plan.at(-1));
  if(!additions.length){respond(plan.at(-1));return}
  executeCommand(raw,{type:'batch',entries:additions})
 }catch(e){if(query===token)answer(e.message)}
 finally{clearTimeout(timeout);if(query===token)query=null}
}
function report(text){
 if(gate.quiet)return;
 bar.classList.remove('hearing');
 heard.textContent=text;
 clearTimeout(feedbackTimer);
 if(!agentId&&speech.running&&!query)feedbackTimer=setTimeout(()=>{
  if(!query&&bar.dataset.mode==='active'&&!pending&&!bar.classList.contains('hearing'))heard.textContent='Di «Silencio, Nira» para pausar'
 },6500);
 if(bar.inert)toast(text)
}
function clearPending(){
 clearTimeout(expiry);pending=null;bar.classList.remove('pending')
}
function setVoice(mode,message){
 if(mode==='error')hands.failed();
 const listening=['active','starting','waiting'].includes(mode);
 if(!listening){gate.reset();wakeSpeech.stop()}
 bar.classList.toggle('quiet',gate.quiet);
 const writing=mode==='keyboard';
 document.body.classList.toggle('listening',listening);
 bar.inert=mode==='off';
 bar.dataset.mode=mode;bar.classList.remove('has-sound');
 bar.classList.remove('hearing');
 $('#commandForm').hidden=!writing;
 $('#micText').textContent=({active:agentId?'Nira · ElevenLabs':'Nira · Dictado del navegador',starting:agentId?'Nira · Conectando a ElevenLabs':'Activando micrófono…',waiting:'Reconectando',error:agentId?'Nira · ElevenLabs':'Nira · Dictado del navegador'})[mode]||'';
 if(gate.quiet){
  $('#micText').textContent='Nira · En pausa';
  heard.textContent='Micrófono activo · Di «Escucha, Nira»';
 }else if(mode==='active'&&query)heard.textContent='Interpretando la orden…';
 else if(mode==='active'&&ai.speak&&heard.textContent&&bar.dataset.reply==='yes'){bar.dataset.reply='';report(pending?.prompt||heard.textContent)}
 else if(mode==='active'&&pending)heard.textContent=pending.prompt;
 else if(mode==='active'){
  heard.textContent='Di «Pieza 36, caries mesial» y sigue dictando.';
  clearTimeout(feedbackTimer);
  if(!agentId)feedbackTimer=setTimeout(()=>{if(!query&&!pending&&!bar.classList.contains('hearing'))heard.textContent='Di «Silencio, Nira» para pausar'},4700)
 }else heard.textContent=message||'';
 $('#stopVoice').innerHTML=icon(listening?'stop':'close');
 $('#stopVoice').setAttribute('aria-label',listening?'Detener escucha':'Cerrar control');
 for(const button of [$('#voiceToggle'),$('#detailMic')]){
  button.innerHTML=icon(listening?'stop':'mic');
  button.setAttribute('aria-pressed',String(listening));
  button.setAttribute('aria-label',listening?'Detener escucha':'Activar control por voz');
  button.title=listening?'Detener escucha':'Activar voz · Solo datos ficticios. El navegador puede enviar audio para transcribirlo.'
 }
 if(!listening){
  bar.dataset.reply='';conversation.reset();cancelNira();clearTimeout(feedbackTimer);clearPending();previousEntry=null;input.value='';
  assistant.help(false)
 }
}
new ResizeObserver(()=>document.body.style.setProperty('--voice-h',bar.offsetHeight+12+'px')).observe(bar);
function stopVoice(){hands.disable()}
function toggleVoice(){
 if(speech.running)return stopVoice();
 if(!bar.inert)stopVoice();
 hands.enable()
}
$('#voiceToggle').onclick=$('#detailMic').onclick=toggleVoice;
$('#stopVoice').onclick=stopVoice;
$('#type').onclick=$('#writeCmd').onclick=()=>{
 stopVoice();setVoice('keyboard','Escribe una orden o una nota');input.focus()
};
$('#commandForm').onsubmit=e=>{
 e.preventDefault();
 const raw=input.value.trim();if(!raw)return;
 input.value='';route(raw)
};
function closePiece(){
 if(!inspecting())return;
 returnToChart();
 dialog.close();dialog.classList.remove('editor');selection=null;dirty=false;highlight()
}
function confirmChange(label,entry,apply){
 const person=pat(),snapshot=JSON.stringify(entry);
 pending={apply,person,entry,snapshot,until:Date.now()+15000,prompt:label+' · Di «Confirmar» o «Cancelar».'};
 bar.classList.add('pending');
 expiry=setTimeout(()=>{clearPending();report('Se canceló el cambio. El borrador sigue igual.')},15000);
 report(pending.prompt)
}
function executeCommand(raw,cmd){
 if(!visible())return;
 const current=inspecting()?selection:null;

 const {type}=cmd;
 if(type==='stop'){stopVoice();toast('Escucha detenida');return}
 if(type==='cancel'){clearPending();report('Sin cambios');return}
 if(type==='save'){
  if(pending)return report(pending.prompt);
  if(!current||!$('#kind'))return report(draft().length?'El borrador ya está actualizado.':'Indica el hallazgo y la pieza antes de guardar.');
  if(!$('#kind').value)return report('¿Qué registro anoto en la pieza '+current+'? Por ejemplo, «Caries».');
  const label=[current,$('#kind').value,...$$('.faces input:checked').map(x=>x.value)].join(' ');
  $('dialog form').requestSubmit();
  if($('#warn')?.textContent)return report($('#warn').textContent);
  return report(canSave?'Guardado en borrador · '+label:'No se pudo guardar en este navegador.')
 }
 if(type==='confirm'){
  const p=pending;clearPending();
  if(!p||Date.now()>p.until||pat()!==p.person||(p.entry&&(!draft().includes(p.entry)||JSON.stringify(p.entry)!==p.snapshot))||dirty)
   return report('No hay cambios pendientes para confirmar.');
  return p.apply()
 }
 clearPending();
 if(type==='surface'){
  const {id,surfaces,checked}=cmd;
  if(!id)return report('Indica la pieza. Por ejemplo, mesial de la 11.');
  if(!validFaces(id,surfaces))return report('Esa superficie no está disponible en la pieza '+id+'.');
  if(current!==id||!$('#kind')){
   if(dirty)return report('Guarda o cancela la edición antes de cambiar de pieza.');
   if(!checked)return report('No hay superficies seleccionadas en esa ficha.');
   edit(-1,id)
  }
  const boxes=$$('.faces input').filter(box=>surfaces.includes(box.value));
  if(boxes.length!==surfaces.length||boxes.some(box=>box.disabled))return report('El registro actual no admite esa superficie.');
  for(const box of boxes)box.checked=checked;
  if($('#remove'))dirty=true;
  showFaces();
  return report(surfaces.join(' y ')+' · '+id+(checked?' ✓':' desmarcada'))
 }
 if(type==='help'||type==='closeHelp'){
  const shown=type==='help';
  const ok=assistant.help(shown);
  return report(ok?(shown?'Puedes encadenar órdenes.':'Ayuda cerrada'):'Prueba «Ver pieza 24» o «Vista completa»')
 }
 if(type==='turn'||type==='front'){
  turn(cmd.direction||'front',cmd.small);
  return report(type==='front'?'Vista frontal':'Giro hacia '+(['derecha','izquierda'].includes(cmd.direction)?'la ':'')+cmd.direction)
 }
 if(type==='zoom'){zoom(cmd.step*.2);return report('Zoom · '+Math.round(camera.zoom*100)+' %')}
 if(type==='reset'){if(current)$('#align').click();else reset(camera.view);return report('Vista restablecida')}
 if(type==='isolate'){
  if(!current)return report('Primero di qué pieza quieres ver.');
  if(!!camera.isolate!==cmd.value)$('#isolate').click();
  return report('Pieza '+current+(cmd.value?' aislada':' con sus vecinas'))
 }
 if(type==='unknown')return report('No entendí la orden. Di «Ayuda».');
 if(dirty)return report('Guarda o cancela la edición manual antes de cambiar de pieza.');
 if(type==='focus'){
  tooth(cmd.id);return report('Pieza '+cmd.id+' · '+$('#designation').textContent)
 }
 if(type==='view'||type==='back'){
  closePiece();
  if(type==='view')reset(cmd.view);
  return report(['Vista completa','Arcada superior','Arcada inferior'][camera.view])
 }
 if(type==='tab'){
  closePiece();tab=cmd.tab;list();
  if($('#viewer').classList.contains('big'))$('#exit').click();
  if(matchMedia('(max-width:800px)').matches)$('.record').scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'});
  return report(tab?'Notas clínicas':'Registro de piezas')
 }
 function changed(entry,focusId,message){
  previousEntry=entry;lastWrite=Date.now();
  tab=entry&&!entry.id?1:0;
  if(current&&!focusId)closePiece();
  if(!current&&entry?.id&&(camera.zoom>1.05||camera.view&&camera.view!==(entry.id<30?1:2)))reset();
  if(!current)selection=entry?.id||null;
  refresh();$('#entries').scrollTop=0;
  if(focusId){surfacePreview(0);tooth(focusId)}
  if(!canSave)return report('Cambio temporal · No se pudo guardar en el navegador.');
  if(entry)eleven.quietReply();
  report(message);assistant.received(false)
 }
 const label=e=>e?.id?'Pieza '+e.id+' · '+e.kind+(e.face?' · '+e.face:''):noteNames[e.category]+' · '+e.note;
 if(type==='remove'||type==='undo'){
  let matches=type==='undo'?draft().filter(e=>e===previousEntry):draft().filter(e=>e.id===cmd.id&&(!cmd.kind||e.kind===cmd.kind)&&(!cmd.face||e.face===cmd.face));
  if(!matches.length)return report('No hay un registro coincidente en este borrador.');
  if(matches.length>1)return report('Hay varios registros. Indica hallazgo y superficie.');
  const e=matches[0];
  return confirmChange('¿Eliminar '+label(e).slice(0,72)+'?',e,()=>{
   draft().splice(draft().indexOf(e),1);changed(null,current,'Eliminado · '+label(e))
  })
 }
 if(type==='batch'){
  const fresh=[];
  for(const e of cmd.entries){
   const parts=e.face?e.face.split(', '):[];
   if(!kinds.includes(e.kind)||!validFaces(e.id,parts)||e.kind==='Ausente'&&parts.length)
    return report('Revisa la pieza y las superficies. No se anotó la serie.');
   if(!draft().some(x=>sameFinding(x,e))&&!fresh.some(x=>sameFinding(x,e)))fresh.push(e)
  }
  if(!fresh.length){
   eleven.quietReply();
   if(cmd.finish)return finishVisit();
   return report('Ese registro ya está en el borrador.')
  }
  const last=fresh.at(-1);
  const details=fresh.map(e=>[e.id,e.kind,e.face||'pieza completa'].join(' '));
  const summary=details.length===1?details[0]:fresh.length+' registros · '+details.slice(0,3).join(' · ')+(fresh.length>3?'…':'');
  draft().unshift(...fresh.reverse());
  changed(last,cmd.finish?null:last.id,'Guardado en borrador · '+summary);
  if(cmd.finish&&canSave)return finishVisit();
  return
 }
 const e=cmd.entry;
 if(!e)return;
 const duplicate=draft().find(x=>e.id?sameFinding(x,e):x.category===e.category&&x.note===e.note);
 if(duplicate)return report('Ya existe en el borrador · '+label(e));
 if(type==='correct'){
  const original=previousEntry;
  if(!original?.id||!draft().includes(original))return report('Solo puedes corregir el último dictado de esta sesión.');
  e.previous=original.raw;draft().splice(draft().indexOf(original),1,e);
  return changed(e,current?e.id:null,'Corregido · '+label(e))
 }
 draft().unshift(e);
 changed(e,(current||e.dictated)&&e.id?e.id:null,label(e)+' · Borrador')
}
document.addEventListener('pointerdown',()=>{if(whisper.running)editRevision++},true);

dialog.addEventListener('input',()=>{
 if(!inspecting())return;
 editRevision++;
 // A face chosen by touch belongs to the next dictated finding, just as
 // a voice selection does. Keep actual edits and free text protected.
 dirty=!!($('#remove')||$('#kind')?.value||$('#note')?.value);
 clearPending()
});
function help(){modal('Guía de la consulta','<p class="notice">Prototipo con datos ficticios. Usa solo ejemplos. Los cambios se guardan en este navegador, sin sincronización con otros equipos.</p><h3>Odontograma</h3><p>Las 32 piezas permanentes usan la numeración FDI. D e I corresponden a la derecha e izquierda del paciente. Toca una pieza para ampliarla. Arrastra para girarla o pulsa Aislar pieza para verla sin los dientes vecinos. Las superficies coloreadas son orientativas. Comprueba sus nombres en la ficha antes de guardar. Arrastra para girar. Con zoom, arrastra para desplazar.</p><p>Cada cara muestra el color de su último hallazgo. El número indica el último registro de la pieza. Abre la pieza para ver todos los hallazgos y sus visitas anteriores.</p><h3>Control por voz</h3><p>El navegador puede enviar audio a un servicio externo para transcribirlo. Usa únicamente datos ficticios. Al abrir la consulta concede el permiso. Puedes encadenar órdenes desde que se activa el dictado. También puedes escribir órdenes desde el menú del paciente.</p><p>«Muéstrame la pieza veinticuatro»<br>«Selecciona mesial de la pieza 11» · «Desmarca mesial»<br>«Aísla la pieza» · «Gira a la derecha»<br>«Acércate» · «Vista frontal» · «Vista completa»<br>«Arcada superior» · «Ver notas»</p><h3>Dictar varios hallazgos</h3><p>Di «Pieza 36, caries mesial y oclusal, restauración distal, pieza 11, fractura incisal». Los hallazgos pasan al borrador en cuanto se reconocen. Si varias piezas comparten un hallazgo, di «Caries oclusal en las piezas 36 y 37». También puedes abrir una pieza, decir «Mesial» y luego «Caries». Para texto libre empieza con «Nota».</p><p>Di «Y oclusal» para añadir una cara al último hallazgo o «No, era distal» para corregirlo. «Deshacer lo último» pide confirmar la eliminación. Di «Confirmar» o «Cancelar» en 15 segundos.</p><h3>Cerrar la consulta</h3><p>Revisa el borrador y di «Terminar consulta». La visita se guarda en el historial local del paciente y el micrófono se apaga. El botón «Finalizar consulta» permite revisar el resumen antes del cierre manual.</p><p>«Silencio, Nira» pausa el dictado. El micrófono sigue activo y el navegador puede procesar audio en un servicio externo. Di «Escucha, Nira» para continuar o «Apaga el micrófono» para detener la captura.</p><p>Registros por pieza · '+kinds.join(', ')+'. El modelo es ilustrativo. Revisa siempre los datos antes de cerrar la consulta.</p>')}
$('#help').onclick=help;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
function underline(){
 let active=$('.tabs .active');
 $('#underline').style.width=active.offsetWidth+'px';
 $('#underline').style.transform='translateX('+active.offsetLeft+'px)'
}
new ResizeObserver(underline).observe($('.tabs'));
document.fonts.ready.then(underline);
function menu(open){
 $('#patientMenu').inert=!open;
 $('#profile').setAttribute('aria-expanded',String(open))
}
$('#profile').onclick=()=>menu($('#patientMenu').inert);
document.addEventListener('click',e=>{if(!e.target.closest('#profile'))menu(false)});
document.addEventListener('focusin',e=>{if(!e.target.closest('.switcher'))menu(false)});
$('#quick').onclick=()=>$('#background').click();
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!bar.inert){e.preventDefault();stopVoice();return}
 if(e.key==='Escape'&&dialog.open&&dialog.classList.contains('editor')){e.preventDefault();dismissModal()}
 else if(e.key==='Escape'&&!dialog.open){menu(false)}
});
$$('.num').forEach(b=>{
 const link=v=>$$('#entries [data-piece="'+b.dataset.id+'"]').forEach(el=>el.classList.toggle('linked',v));
 b.onmouseenter=()=>link(true);b.onmouseleave=()=>link(false)
});
const assistant=createAssistant({
 icon,
 pending:()=>draft().filter(e=>e.category===7).length,
 openReview:()=>{
  const i=draft().findIndex(e=>e.category===7);
  if(i<0)return;
  tab=1;list();edit(i)
 }
});
refresh()
const hands=handsFree({
 page:document,win:window,available:()=>!dialog.open||inspecting(),
 running:()=>speech.running,quiet:()=>gate.quiet,stop:()=>speech.stop(),
 start(paused){
  if(paused)gate.read('silencio nira');
  if(agentId===null)return setVoice('error','Enlace de prueba incorrecto.');
  if(!agentId&&!canDictate)return setVoice('error','El dictado no está disponible. Abre en Chrome o escribe una orden.');
  document.body.classList.add('nira-on');
  speech.start()
 }
});
hands.enter();
