import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {strict as assert} from 'node:assert';
import {sonicTurn,modelId,region} from '../lib/sonic.mjs';
import {serve,schema,instructions} from '../api/nira.mjs';
import {wav} from '../dist/nira-audio.mjs';
import {trial} from '../dist/nira.mjs';
import {validatePlan} from '../dist/nira-plan.mjs';
import {interpret} from '../dist/commands.mjs';

const audio=readFileSync(new URL('pieza24.pcm',import.meta.url));
const options={audio,schema,instructions,signal:AbortSignal.timeout(18000)};
if(process.argv.includes('--live')){
 console.log('Una prueba con consumo de AWS ·',region,modelId,'· audio sintético de 3,7 s');
 try{
  const {text,steps}=await sonicTurn(options);
  const local=interpret(text),plan=validatePlan(steps,text);
  console.log('Transcripción recibida:',text||'(vacía)');
  const ok=local.id===24||plan.some(x=>x.type==='focus'&&x.id===24);
  console.log(ok?'OK · Nova respondió y Odonira reconoció la pieza 24.':'Revisar · no se reconoció la pieza 24.');
  if(!ok)process.exitCode=1
 }catch(e){console.error('No se pudo completar la prueba:',e.name,e.$metadata?.httpStatusCode||'',e.message?.slice(0,200));process.exitCode=1}
}else{
 const text='¿Me enseñas la pieza veinticuatro?',steps=[{action:'ver',tooth:'24',kind:'-',surfaces:[]}];
 const packet=event=>({chunk:{bytes:Buffer.from(JSON.stringify({event}))}});
 let destroyed=false;
 const mock={destroy(){destroyed=true},async send({input}){
  assert.equal(input.modelId,modelId);
  const events=[];
  for await(const p of input.body){
   const e=JSON.parse(p.chunk.bytes).event;events.push(e);
   if(e.audioInput)break
  }
  assert.equal(events[1].promptStart.toolConfiguration.tools[0].toolSpec.name,'odontograma');
  assert.equal(events.at(-1).audioInput.content,audio.subarray(0,1024).toString('base64'));
  return {body:[packet({contentStart:{role:'USER',type:'TEXT',contentId:'u',additionalModelFields:'{"generationStage":"FINAL"}'}}),
   packet({textOutput:{contentId:'u',content:text}}),packet({textOutput:{contentId:'other',content:'Confirmar'}}),
   packet({toolUse:{toolName:'odontograma',content:JSON.stringify({steps})}})]}
 }};
 assert.deepEqual(await sonicTurn(options,mock),{text,steps});assert.ok(destroyed);
 const secret=randomUUID();
 process.env.ODONIRA_TEST_CODE=secret;
 delete process.env.GROQ_API_KEY;
 delete process.env.ODONIRA_AWS_ROLE;
 let turns=0,identityCalls=0,denied=false;
 const sdk={identity:async()=>{identityCalls++;if(denied)throw Error('trust');return {}},
  sonicTurn:async o=>{turns++;assert.ok(!o.instructions.includes('datos-privados'));return {text,steps}}};
 const orig=globalThis.fetch;
 globalThis.fetch=async(_,options)=>{
  const body=JSON.parse(options.body);assert.equal(body.provider,'aws');
  const headers={'content-type':'application/json','x-nira-code':options.headers['X-Nira-Code']};
  const res={setHeader(){},status(s){this.s=s;return this},json(obj){return Response.json(obj,{status:this.s})}};
  return serve({body,method:'POST',headers},res,sdk)
 };
 try{
  const client=trial(),configure=code=>client.configure('aws',code,false,options.signal);
  await assert.rejects(configure(secret),/ODONIRA_AWS_ROLE/);
  process.env.ODONIRA_AWS_ROLE='arn:aws:iam::000000000000:role/OdoniraSonic';
  await assert.rejects(configure(randomUUID()),/incorrecto/);assert.equal(identityCalls,0);
  denied=true;await assert.rejects(configure(secret),/confianza/);
  denied=false;await configure(secret);assert.equal(turns,0);
  await assert.rejects(client.transcribe('wrong',options.signal),/válido/);
  const result=await client.transcribe(wav(new Float32Array(32000)),options.signal,{last:{id:24,kind:'Caries',face:'datos-privados'}});
  assert.equal(validatePlan(result.steps,result.text)[0].id,24);assert.equal(turns,1);
  assert.deepEqual((await client.plan('Muéstrame la 25',null,null,options.signal)).steps,[]);
  assert.deepEqual(validatePlan(steps,'Muéstrame la 25'),[]);
  console.log('OK · Amazon simulado, sesión, permiso, transcripción, datos mínimos, validación y cierre')
 }finally{globalThis.fetch=orig}
}
