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
