from pathlib import Path
p=Path('assets/web/app.mjs')
s=p.read_text()
def replace(a,b):
 global s
 assert a in s,a
 s=s.replace(a,b)
replace("ai.configure('talk','',true)","ai.configure('talk','',false)")
replace("const agentId=await pairedAgent(location,pairingStore).catch(()=>null);","const agentId='';")
replace('const speech={',"""import {localSession} from './local.mjs';
const speech=localSession(window.OfflineNira,setVoice,route,text=>{heard.textContent=text},()=>gate.quiet);
const unusedSpeech={""")
replace("if(!agentId&&!canDictate)return setVoice", "if(!window.OfflineNira)return setVoice")
replace('Nira · Dictado del navegador','Nira · Local · Sin internet')
replace('El navegador puede enviar audio para transcribirlo.','Voz local en este dispositivo.')
replace("if(!agentId)feedbackTimer=setTimeout","if(!speech.running)feedbackTimer=setTimeout")
s=s[:s.index("db.list[0].draft=")]+s[s.index("try{let data=JSON.parse(localStorage"): ]
s=s[:s.index("const unusedSpeech=")]+s[s.index("function cancelNira()"): ]
p.write_text(s)
