const errors={
 invitation:'Código temporal incorrecto o vencido. Revisa que lo hayas copiado completo.',
 awsSetup:'Faltan ODONIRA_AWS_ROLE o ODONIRA_TEST_CODE en Vercel. El modo básico sigue disponible.',
 oidc:'Activa OIDC en el proyecto de Vercel y vuelve a desplegar.',
 trust:'AWS rechazó la conexión de Vercel. Revisa la confianza del rol OdoniraSonic.',
 awsAccess:'El rol no tiene acceso a Nova 2 Sonic en Virginia.',
 awsResponse:'No se completó el turno con Amazon. Revisa Bedrock y tu cuota.',
 setup:'Faltan GROQ_API_KEY u ODONIRA_TEST_CODE en Vercel. Sigue disponible el control básico.',
 access:'Código de prueba incorrecto.',origin:'Abre Odonira directamente para activar la prueba.',
 credential:'Groq rechazó la clave del servidor. Comprueba la configuración.',
 limit:'Límite de prueba alcanzado. Espera antes de reintentar o usa el modo básico.',
 provider:'Groq no respondió correctamente. Repite la orden o usa el modo básico.',
 audio:'Audio no válido. Repite una frase corta.',input:'Di una orden más breve.'
};
export function trial(){
 let code='',mode='basic',speak=false,used={audio:0,plan:0};
 async function call(task,data,signal,pass=code,engine=mode){
  if(engine==='talk'&&task==='plan')return {steps:[]};
  if(!pass)throw Error(errors.access);
  if(task!=='check'){
   if(used[task]>=20)throw Error('Has alcanzado las 20 peticiones de prueba de este modo en esta página.');
   ++used[task]
  }
  let response;
  try{
   response=await fetch('/api/nira',{method:'POST',cache:'no-store',credentials:'same-origin',signal,
    headers:{'Content-Type':'application/json','X-Nira-Code':encodeURIComponent(pass)},
    body:JSON.stringify({mode:task,...data,...(['aws','fast'].includes(engine)?{provider:"aws"}:{})})})
  }catch{throw Error('No hay conexión con Nira. Vuelve a intentarlo.')}
  const result=await response.json().catch(()=>null);
  if(!response.ok||!result)throw Error(errors[result?.error]||'La función de Nira no está disponible en este sitio.');
  return result
 }
 return {
  get mode(){return mode},get enabled(){return mode!=='basic'},get speak(){return speak},
  get usage(){return {...used}},
  async configure(next,password,voice,signal){
   if(next==='talk'){mode=next;code='';speak=voice;return}
   if(next==='basic'){mode=next;code='';speak=false;return}
   const pass=password.trim()||code;
   if(pass.length<12||pass.startsWith('gsk_'))throw Error('Escribe tu código privado de prueba de 12 caracteres o más. Nunca pegues aquí la clave de Groq.');
   const res=await call('check',{},signal,pass,next);
   if(!res.ready||signal.aborted)throw Error(errors.setup);
   mode=next;code=pass;speak=voice
  },
  transcribe:(audio,signal,context)=>call('audio',{audio,...(mode==='aws'?context:{})},signal),
  plan:(phrase,selected,last,signal)=>call('plan',{phrase,selected,last:last?.id?{id:last.id,kind:last.kind,face:last.face}:null},signal)
 }
}
