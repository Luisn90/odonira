import {createAssistant} from './moli.mjs';
import {camera,interact,updateChart,reset,examine,returnToChart,surfacePreview} from './viewer.mjs';
import {render} from './model.mjs';
import {parse,kinds,noteNames,nums,faces,validFaces,norm} from './parse.mjs';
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
let waves='';
for(let i=0;i<36;i++){
 let t=i/35,d='';
 for(let x=0;x<=400;x+=2){
 let a=x/400,y=50+Math.sin(a*13+t*3.9-1.1)*(7+24*Math.sin(a*3.14)**.65)+12*Math.cos(a*21-t*3+1)*Math.sin(t*3.14);
 d+=(x?'L':'M')+x+' '+y.toFixed(1)
 }
 waves+='<path d="'+d+'" />'
}
$('#wave').innerHTML='<svg viewBox="0 0 400 100" preserveAspectRatio="none" fill="none" stroke="url(#audio)" stroke-width="1.05"><defs><linearGradient id="audio"><stop stop-color="#8a7bff" stop-opacity=".08"/><stop offset=".31" stop-color="#785afa" stop-opacity=".52"/><stop offset=".65" stop-color="#4179ff" stop-opacity=".62"/><stop offset="1" stop-color="#69ceff" stop-opacity=".12"/></linearGradient></defs>'+waves+'</svg>';
const colors=['#f36d67','#418bfa','#f1a239','#8e9aaa','#8960eb','#159b98','#d25bad','#66859c'],tints=[[255,149,145],[127,189,255],[255,204,120],[156,167,184],[186,151,255],[86,206,195],[244,146,207],[153,194,214]];
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const key='denta.demo.v1',persona=(name,age,hc)=>({name,age,hc,draft:[],visits:[],bg:['','','']});
let db={active:0,list:[persona('Sofía Martínez',32,'0042'),persona('Daniel López',45,'0043'),persona('Ana Torres',28,'0044')]};
db.list[0].draft=['Pieza 16 caries oclusal','Pieza 25 restauración distal','Pieza 36 fractura','Motivo de consulta Sensibilidad al frío.'].map(parse);
db.list[0].bg=['Control odontológico hace seis meses.','',''];
try{let data=JSON.parse(localStorage.getItem(key));if(data?.list?.length)db=data}catch{}
const pat=()=>db.list[db.active],draft=()=>pat().draft,dialog=$('#dialog');
let tab=0,selection=null,old=null,tm,rec=null,simulateTimer,canSave=true;
function toast(msg){clearTimeout(tm);$('#toast').textContent=msg;$('#toast').classList.add('show');tm=setTimeout(()=>$('#toast').classList.remove('show'),3400)}
function save(){
 try{localStorage.setItem(key,JSON.stringify(db));canSave=true}catch{canSave=false}
 $('#saved').innerHTML=icon('cloud')+(canSave?'Guardado local':'Sin guardar');
 if(!canSave)toast('No hay almacenamiento disponible. Los cambios son temporales.')
}
function modal(title,html,submit,label='Guardar'){
 clearTimeout(simulateTimer);
 if(rec)stopVoice();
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
 if(dialog.classList.contains('editor'))returnToChart();
 if(reduced.matches){dialog.close();return}
 dialog.classList.add('leaving');dialog.inert=true;
 setTimeout(()=>{dialog.close();dialog.inert=false;dialog.classList.remove('leaving')},165)
}
dialog.onclose=()=>{dialog.classList.remove('editor');selection=null;highlight()};
function inspectTooth(id){
 voicePanel(false);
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
 let marks={},legend=new Set([0,1,2]),past=old?.marks||pat().visits[0]?.marks||{};
 for(let [id,k] of Object.entries(past)){marks[id]=k;legend.add(k)}
 if(!old)for(let e of draft())if(e.id){let k=kinds.indexOf(e.kind);marks[e.id]=k;legend.add(k)}
 const palette=Object.fromEntries(Object.entries(marks).map(([id,k])=>[id,tints[k]]));
 updateChart(palette,Object.fromEntries(Object.entries(marks).map(([id,k])=>[id,colors[k]])));
 $('#legend').innerHTML=[...legend].map(k=>'<span><b style="background:'+colors[k]+'"></b>'+kinds[k]+'</span>').join('');
 highlight()
}
function highlight(){$$('.num').forEach(b=>b.classList.toggle('selected',+b.dataset.id===selection))}
const display=(e,full=false)=>e.id?['Pieza '+e.id+' · '+e.kind,[e.face||(e.kind==='Ausente'?'Pieza completa':'Sin cara especificada'),e.note].filter(Boolean).join(' · ')]:[noteNames[e.category],e.note];
function entry(e,index){
 let [title,subtitle]=display(e),k=kinds.indexOf(e.kind);
 return '<button class="entry" data-index="'+index+'"><span class="tooth" style="--tone:'+(colors[k]||'#4770eb')+'">'+svg(e.id?'tooth':'note')+'</span><span class="info"><strong>'+esc(title)+'</strong><small>'+esc(subtitle)+'</small></span>'+icon('pencil')+'</button>'
}
function list(){
 let source=old?.entries||draft();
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
 let indices=draft().map((e,i)=>e.id===id?i:-1).filter(i=>i>=0),prev=pat().visits[0]?.marks[id];
 selection=id;highlight();inspectTooth(id);
 if(!indices.length&&prev==null)return edit(-1,id);
 $('#gesture span').textContent='Arrastra para girar';
 const last=draft()[indices[0]]||pat().visits.flatMap(v=>v.entries).find(e=>e.id===id);
 if(last?.face){
  let bits=0;
  for(const f of last.face.split(', ')){
   const j=faces.indexOf(f);if(j>=0)bits|=1<<(j+1)
  }
  surfacePreview(bits,tints[kinds.indexOf(last.kind)])
 }
 modal('Pieza '+id,(prev!=null?'<p class="notice">Último estado guardado · '+kinds[prev]+'</p>':'')+indices.map(i=>entry(draft()[i],i)).join('')+'<div class="actions"><button type="button" class="primary" id="addAnother">Añadir registro</button></div>');
 $$('dialog [data-index]').forEach(b=>b.onclick=()=>edit(+b.dataset.index));$('#addAnother').onclick=()=>edit(-1,id)
}
function options(arr,current){return arr.map(v=>'<option '+(v===current?'selected':'')+'>'+v+'</option>').join('')}
function edit(i=-1,id){
 let e=draft()[i]||{},isTooth=!!(e.id||id),n=e.id||id,idx=e.category??0;
 selection=n;highlight();if(isTooth)inspectTooth(n);
 let fields=isTooth?'<div class="row"><label>Pieza FDI<select id="id">'+options(nums,n)+'</select></label><label>Registro<select id="kind" required>'+(e.kind?'':'<option value="" disabled selected>Seleccionar</option>')+options(kinds,e.kind)+'</select></label></div><h3>Superficies</h3><div class="faces">'+faces.map(f=>'<label><input type="checkbox" value="'+f+'" '+(e.face?.includes(f)?'checked':'')+'>'+f+'</label>').join('')+'</div><small>Deja las caras sin marcar si corresponde a toda la pieza.</small>':'<label>Sección<select id="category">'+options(noteNames,noteNames[idx])+'</select></label>';
 modal((i<0?'Añadir ':'Editar ')+(isTooth?'registro':'nota'),fields+'<label>'+(isTooth?'Observaciones':'Anotación')+'<textarea id="note" maxlength="1500" '+(isTooth?'':'required')+'>'+esc(e.note)+'</textarea></label>'+(e.previous?'<p>Antes de corregir<br>«'+esc(e.previous)+'»</p>':'')+(e.raw?'<p>Texto original<br>«'+esc(e.raw)+'»</p>':'')+'<div id="warn" role="alert"></div>',()=>{
 let value={note:$('#note').value.trim(),raw:e.raw,previous:e.previous};
 if(isTooth){
  let arr=$$('.faces input:checked').map(x=>x.value);
  value.id=+$('#id').value;value.kind=$('#kind').value;value.face=arr.join(', ');
  if(!validFaces(value.id,arr)||value.kind==='Ausente'&&arr.length){$('#warn').textContent='Revisa las superficies de la pieza seleccionada.';return}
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
 voicePanel(false);clearTimeout(simulateTimer);db.active=index;tab=0;dismissModal();reset();refresh();$('#heard').textContent='«Pieza 24, caries oclusal»'
}
$('#patients').onclick=patients;

$('#background').onclick=()=>modal('Antecedentes','<p>'+esc(pat().name)+' · Ficha de prueba</p>'+['Historia médica y dental','Alergias','Medicación actual'].map((s,i)=>'<label>'+s+'<textarea class="bg" maxlength="1000" placeholder="Sin registrar">'+esc(pat().bg[i])+'</textarea></label>').join(''),()=>{pat().bg=$$('.bg').map(x=>x.value.trim());dismissModal();save();toast('Antecedentes actualizados')});
function summary(entries){return entries.map(e=>{let [a,b]=display(e);return '<h3>'+esc(a)+'</h3><p>'+esc(b)+'</p>'}).join('')}
$('#finish').onclick=()=>{
 if(!draft().length)return toast('Agrega un registro para finalizar la consulta.');
 let unresolved=draft().some(e=>e.category===7);
 modal('Revisar consulta','<p>'+esc(pat().name)+' · HC '+pat().hc+'</p><div class="notice">'+(unresolved?'Hay dictados sin clasificar. Corrígelos en Notas clínicas antes de finalizar.':'Revisa las piezas, las caras y las notas. Al confirmar se guardará una copia local de esta visita y se abrirá un nuevo borrador.')+'</div>'+summary(draft())+(unresolved?'<div class="actions"><button id="resolve" type="button" class="primary">Revisar notas</button></div>':'<label class="confirm"><input type="checkbox" required> He revisado el registro de prueba.</label>'),unresolved?null:()=>{
 let p=pat(),marks={...p.visits[0]?.marks};
 for(let e of [...draft()].reverse())if(e.id)marks[e.id]=kinds.indexOf(e.kind);
 p.visits.unshift({entries:p.draft,bg:[...p.bg],date:new Date().toLocaleString('es-VE'),marks});p.draft=[];tab=0;refresh();
 if(!canSave){p.draft=p.visits.shift().entries;list();request();return}
 dismissModal();$('#heard').textContent='«Pieza 24, caries oclusal»';toast('Consulta guardada en el historial de '+p.name)
 },'Confirmar y cerrar');
 if(unresolved)$('#resolve').onclick=()=>{dismissModal();tab=1;list()}
};
$('#history').onclick=()=>{
 let p=pat();
 modal('Historial de consultas','<p>'+esc(p.name)+' · HC '+p.hc+'</p>'+(p.visits.length?p.visits.map((v,i)=>'<details '+(!i?'open':'')+'><summary>'+esc(v.date)+' · '+v.entries.length+' registros</summary><canvas class="snapshot" data-shot="'+i+'" width="630" height="730"></canvas>'+summary(v.entries)+'<h3>Antecedentes en la visita</h3><p>'+v.bg.map((x,j)=>['Historia','Alergias','Medicación'][j]+' · '+esc(x||'Sin registrar')).join('\n')+'</p></details>').join(''):'<p class="notice">Aún no hay visitas cerradas. Cuando finalices la consulta, aquí podrás ver el odontograma y las notas de esa fecha.</p>'));
 function shot(canvas){if(canvas.dataset.ready)return;let v=p.visits[+canvas.dataset.shot],marks=Object.fromEntries(Object.entries(v.marks).map(([id,k])=>[id,tints[k]]));
 let {pixels}=render(630,730,{marks});canvas.getContext('2d').putImageData(new ImageData(pixels,630,730),0,0);canvas.dataset.ready='1'}
 $$('details').forEach(x=>{x.ontoggle=()=>{if(x.open)shot(x.querySelector('canvas'))};if(x.open)shot(x.querySelector('canvas'))})
};
function ingest(raw){
 raw=raw.trim();if(!raw)return;
 const command=norm(raw).replace(/[.,!?¡¿:\s]+/g,' ').trim();
 if(rec&&assistant.command(command))return;
 if(command==='detener dictado'||command==='pausar dictado'){stopVoice();$('#heard').textContent='Dictado detenido';return}
 const correction=/^(corregir|corrige)[,:. ]+/i.test(raw);
 let e=parse(raw.replace(/^(corregir|corrige)[,:. ]+/i,''));
 if(correction){
  if(e.id&&draft()[0]?.id&&draft()[0]?.dictated){
   e.previous=draft().shift().raw;
  }else e={raw,category:7,note:raw};
 }
 e.dictated=true;
 $('#heard').textContent='«'+raw+'»';
 draft().unshift(e);tab=e.id?0:1;selection=e.id;
 if(e.id&&camera.zoom>1.05)reset(camera.view);
 if(e.id&&camera.view&&camera.view!==(e.id<30?1:2))reset();
 refresh();$('#entries').scrollTop=0;
 assistant.received(e.category===7);
 toast(e.id?'Pieza '+e.id+' · '+e.kind+' · Borrador':e.category===7?'Frase por revisar en Notas clínicas':noteNames[e.category]+' · Borrador')
}
$('#simulate').onclick=()=>{
 stopVoice();clearTimeout(simulateTimer);
 let phrases=['Pieza 24, caries oclusal','Pieza 47, restauración mesial','Pieza 21, fractura incisal','Nota Paciente solicita control en febrero'];
 let raw=phrases.find(r=>!draft().some(e=>e.raw===r))||phrases[0];
 let words=raw.split(' '),i=0;
 function step(){if(dialog.open)return;$('#heard').textContent=words.slice(0,++i).join(' ')+'…';if(i<words.length)simulateTimer=setTimeout(step,280);else ingest(raw)}
 step()
};
$('#type').onclick=()=>modal('Escribir una indicación','<label>Una frase por registro<textarea id="input" required maxlength="400" placeholder="Pieza 14, caries distal"></textarea></label><p>También puedes usar el micrófono del teclado. Si la frase no se reconoce, aparecerá en Notas clínicas para revisarla.</p>',()=>{let raw=$('#input').value;if(!raw.trim())return;dismissModal();ingest(raw)},'Añadir al borrador');
function help(){modal('Guía de la consulta','<p class="notice">Prototipo con datos ficticios. Usa solo ejemplos. Los cambios se guardan en este navegador, sin sincronización con otros equipos.</p><h3>Odontograma</h3><p>Las 32 piezas permanentes usan la numeración FDI. D e I corresponden a la derecha e izquierda del paciente. Toca una pieza para ampliarla. Arrastra para girarla o pulsa Aislar pieza para verla sin los dientes vecinos. Las superficies coloreadas son orientativas. Comprueba sus nombres en la ficha antes de guardar. Arrastra para girar. Con zoom, arrastra para desplazar.</p><p>El color muestra el registro más reciente de toda la pieza. Las superficies se detallan en el registro. Las marcas de la visita anterior se conservan como referencia.</p><h3>Dicta una frase y haz una pausa</h3><p>«Pieza uno seis, caries oclusal»<br>«Pieza veinticinco, restauración distal»<br>«Pieza 18, ausente»<br>«Motivo de consulta, sensibilidad al frío»<br>«Plan, solicitar radiografía»</p><h3>Comandos de voz</h3><p>«Corregir, pieza 24, caries distal» reemplaza el último registro si fue un dictado de una pieza. «Detener dictado» apaga el micrófono. Mientras está activo, di «Moli, ayuda» o «Moli, cerrar ayuda» para consultar ejemplos sin añadir una nota.</p><p>Registros por pieza · '+kinds.slice(0,7).join(', ')+'. Para otros hallazgos usa el botón +.</p><p>Las frases dudosas quedan por revisar. Verifica el texto y la pieza antes de cerrar. El modelo es ilustrativo y el sistema no emite diagnósticos.</p>')}
$('#guide').onclick=$('#help').onclick=help;
function stopVoice(){
 let current=rec;rec=null;if(current)try{current.abort()}catch{}
 listening(false);$('#mic').classList.remove('live');$('#micText').textContent='Iniciar dictado';$('#orb').innerHTML=icon('mic');
 if($('#heard').textContent.startsWith('Escuchando'))$('#heard').textContent='Dictado detenido'
}
function startVoice(){
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!Speech){$('#heard').textContent='Sin reconocimiento de voz. Prueba «Escribir» o «Probar ejemplo».';return}
 let r=new Speech();rec=r;r.lang='es-VE';r.continuous=true;r.interimResults=true;
 listening(true);$('#mic').classList.add('live');$('#micText').textContent='Detener dictado';$('#orb').innerHTML=icon('stop');$('#heard').textContent='Escuchando…';
 let handled=new Set();
 r.onresult=ev=>{
  if(rec!==r)return;
  let interim='';
  for(let i=ev.resultIndex;i<ev.results.length;i++){
   let item=ev.results[i],txt=item[0].transcript.trim();
   if(rec!==r)break;
   if(!item.isFinal)interim+=' '+txt;
   else if(!handled.has(i)){handled.add(i);ingest(txt)}
  }
  if(interim&&rec===r)$('#heard').textContent=interim
 };
 r.onerror=e=>{if(r!==rec)return;stopVoice();$('#heard').textContent=e.error==='no-speech'?'No se detectó voz. Intenta de nuevo.':'Micrófono no disponible. Prueba «Escribir» o «Probar ejemplo».'};
 r.onend=()=>{if(rec===r)stopVoice()};
 try{r.start()}catch{stopVoice();$('#heard').textContent='No se pudo iniciar. Prueba «Escribir».'}
}
let consent=false;
$('#mic').onclick=()=>{
 clearTimeout(simulateTimer);if(rec)return stopVoice();
 if(consent)return startVoice();
 modal('Dictado de prueba','<p>El navegador puede enviar el audio a un servicio externo para transcribirlo. Usa frases ficticias, sin datos de pacientes ni conversaciones de terceros.</p><p>La demo conserva el texto en este navegador y no guarda grabaciones. Revisa siempre cada anotación.</p>',()=>{consent=true;dismissModal();startVoice()},'Activar micrófono')
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopVoice()});
window.addEventListener('pagehide',stopVoice);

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
function listening(value){
 document.body.classList.toggle('listening',value);
 $('#voiceToggle').innerHTML=icon(value?'stop':'mic');
 $('#voiceToggle').setAttribute('aria-label',value?'Detener dictado':'Dictado por voz')
}
function voicePanel(open){
 $('#voice').inert=!open;
 $('#voiceToggle').setAttribute('aria-expanded',String(open));
 if(!open){stopVoice();clearTimeout(simulateTimer)}
}
$('#voiceToggle').onclick=()=>{
 if(rec){stopVoice();return}
 if($('#voice').inert)voicePanel(true);
 else if(consent)$('#mic').click();
 else voicePanel(false)
};
$('#dismiss').onclick=()=>voicePanel(false);
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&dialog.open&&dialog.classList.contains('editor')){e.preventDefault();dismissModal()}
 else if(e.key==='Escape'&&!dialog.open){menu(false);voicePanel(false)}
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
