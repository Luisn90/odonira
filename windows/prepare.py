from pathlib import Path
import shutil
web=Path("web")
import subprocess,sys,tempfile
shared=Path('../android-local').resolve()
with tempfile.TemporaryDirectory() as tmp:
    staging=Path(tmp)/'assets/web'
    shutil.copytree('../dist',staging)
    (staging/'eleven-sdk.mjs').unlink(missing_ok=True)
    (staging/'local.mjs').write_text((shared/'local.mjs').read_text().replace('../dist/', './'))
    subprocess.run([sys.executable,str(shared/'adapt.py')],cwd=tmp,check=True)
    shutil.copytree(staging,web,dirs_exist_ok=True)
shutil.copy("../android-local/grammar.txt","grammar.txt")
p=web/"index.html"
p.write_text(p.read_text().replace('<base href="/">','').replace('<button id="extra"><i data-i="tooth"></i>Ampliar Nira</button>','').replace('El navegador puede enviar audio para transcribirlo.','Voz procesada en este equipo.').replace("Odonira Voz","Odonira Windows"))
p=web/'app.mjs'
s=p.read_text().split("document.querySelector('#extra')")[0]
s="""import './desktop.mjs';
function persist(data=null){
 const xhr=new XMLHttpRequest();
 xhr.open('POST','db',false);xhr.setRequestHeader('X-Odonira','1');xhr.send(data);
 if(xhr.status!==200)throw Error('SQLite');
 return xhr.responseText
}
"""+s.replace('localStorage.getItem(key)','persist()').replace('localStorage.setItem(key,JSON.stringify(db))','persist(JSON.stringify(db))')
s=s.replace("if(data?.list?.length)db=data}catch{}","if(data?.list?.length)db=data}catch{alert('No se pudo abrir la base local. Cierra y vuelve a abrir Odonira.');throw Error('SQLite')}")
s=s.replace('Nira · Local · Sin internet','Nira · Windows · Local')
p.write_text(s)
shutil.copy('desktop.mjs',web)
shutil.copy('conversation.mjs',web)
shutil.copy('local.mjs',web)
s="import {finding,quantity} from './conversation.mjs';\n"+p.read_text()
def change(a,b):
 global s
 assert a in s,a
 s=s.replace(a,b)
change("input.value='';route(raw)","input.value='';speech.write(raw)")
change("' · '+e.kind","' · '+finding(e)")
change("[e.id,e.kind,e.face","[e.id,finding(e),e.face")
change("let fields=isTooth?", "let fields=isTooth?")
change("fields+'<label>'","fields+(isTooth?'<label id=\"qtyField\">Cantidad de caries<input type=\"number\" id=\"qty\" min=\"1\" max=\"10\" step=\"1\" value=\"'+quantity(e)+'\"></label>':'')+'<label>'")
change("value.kind=$('#kind').value;","value.kind=$('#kind').value;if(value.kind==='Caries')value.quantity=Number($('#qty').value)||1;")
change("$('#id').onchange=$('#kind').onchange=update;update()","""const toggleQuantity=()=>{$('#qtyField').hidden=$('#qty').disabled=$('#kind').value!=='Caries'};
  $('#id').onchange=update;$('#kind').onchange=()=>{update();toggleQuantity()};update();toggleQuantity()""")
change("const duplicate=draft().find(x=>e.id?", "if(type==='correct'&&previousEntry?.quantity&&!e.quantity)e.quantity=previousEntry.quantity;\n const duplicate=draft().find(x=>type==='correct'&&x===previousEntry?false:e.id?")
change("if(!draft().some(x=>sameFinding(x,e))", """const prior=draft().find(x=>sameFinding(x,e));
   if(prior&&quantity(prior)!==quantity(e))return report('Ya tengo '+label(prior)+'. Edita la cantidad en ese registro.');
   if(!prior""")
change("$('#count').textContent=source.filter(e=>e.id).length","$('#count').textContent=source.filter(e=>e.id).reduce((n,e)=>n+quantity(e),0)")
change("El navegador puede enviar audio a un servicio externo para transcribirlo.","La voz se procesa en este equipo.")
change("y el navegador puede procesar audio en un servicio externo","para reconocer la orden de reactivación")
change("Nira · Windows · Local","Nira · Local")
change("$('#voiceToggle').onclick=", """window.addEventListener('restart-mic',()=>{stopVoice();hands.enable()});
$('#voiceToggle').onclick=""")
p.write_text(s)
with (web/'voice.css').open('a') as f:
 f.write("""
#audioInput{background:transparent;color:#516380;font:inherit;font-size:11px;width:100%;margin:2px 0 0;padding:1px;border:0;cursor:pointer;height:19px}
#voice[data-mode=keyboard] #audioInput{display:none}
#voice .feedback{min-width:0;grid-template-columns:minmax(0,1fr)}
#voice[data-mode=active] #equalizer b{transform:scaleY(var(--volume,.12))!important}
#qtyField[hidden]{display:none}
""")
with open('grammar.txt','a') as f:
 f.write('\n'+Path('extra-grammar.txt').read_text())
s=p.read_text()
change("const details=fresh.map(e=>[e.id,finding(e),e.face||'pieza completa'].join(' '));","const details=fresh.map(e=>'Pieza '+e.id+' · '+finding(e)+' · '+(e.face||'pieza completa'));")
change("'Guardado en borrador · '+summary","'Anoté '+summary")
change("bar.dataset.reply='';conversation.reset();cancelNira();clearTimeout(feedbackTimer);clearPending();previousEntry=null;input.value='';","bar.dataset.reply='';conversation.reset();cancelNira();clearTimeout(feedbackTimer);clearPending();if(!writing)previousEntry=null;input.value='';")
p.write_text(s)
change("stopVoice();setVoice('keyboard','Escribe una orden o una nota');input.focus()","const recent=previousEntry;stopVoice();setVoice('keyboard','Escribe una orden o una nota');if(draft().includes(recent))previousEntry=recent;input.focus()")
change("if(!fresh.length){","if(!fresh.length){\n   if(cmd.entries.length===1)previousEntry=draft().find(x=>sameFinding(x,cmd.entries[0]));")
change("const summary=details.length===1?details[0]:","const summary=details.length===1?finding(last).toLowerCase()+(last.face?' en '+last.face.toLowerCase():'')+' en la pieza '+last.id:")
p.write_text(s)
