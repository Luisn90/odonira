import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import handler from './api/nira.mjs';
import {validatePlan,localPlan} from './dist/nira-plan.mjs';
import {detector,wav} from './dist/nira-audio.mjs';
import {trial} from './dist/nira.mjs';

const phrase='¿Me puedes mostrar la 24, girarla a la derecha y registrar caries oclusal?';
const step=(action,tooth='actual',kind='-',surfaces=[])=>({action,tooth,kind,surfaces});
const add=step('anotar','actual','Caries',['Oclusal']);
const steps=[step('ver','24'),step('derecha'),add];
const plan=validatePlan(steps,phrase);
assert.deepEqual(plan.map(s=>s.type),['focus','turn','add']);
assert.equal(plan[2].entry.id,24);
const last=plan[2].entry;
assert.equal(validatePlan([step('corregir','actual','-',['Distal'])],'quise decir distal',null,last)[0].entry.face,'Distal');
for(const [items,words] of [
 [[step('confirmar')],phrase],[[step('constructor')],phrase],[[step('ver','28')],phrase],
 [[step('ver','49')],'pieza 49'],[[add],'no anotes caries oclusal'],[[add],'caries oclusal en la 26'],
 [[add],'caries distal'],[[add],'algo oclusal'],[[step('ver','11'),add],'11 caries oclusal'],
 [[step('corregir','actual','-',['Distal'])],'quise decir distal'],[Array(6).fill(steps[1]),phrase]
])assert.deepEqual(validatePlan(items,words,24,null),[],words);
const simple=localPlan('Muéstrame la 24, gírala a la derecha y anota caries oclusal');
assert.deepEqual(simple.map(s=>s.type),['focus','turn','add']);
assert.equal(simple[2].entry.id,24);
assert.deepEqual(localPlan('Muéstrame la 24 y elimina todo'),[]);
assert.deepEqual(localPlan('No enfoques la 24 y anota caries distal'),[]);

const clips=[],processBlock=detector(x=>clips.push(x));
const feed=(n,v=0)=>{while(n--)processBlock(new Float32Array(512).fill(v),v)};
feed(80);feed(3,.07);feed(32);assert.equal(clips.length,0);
feed(24,.09);feed(30);assert.equal(clips.length,1);
const audio=wav(clips[0]);
assert.equal(Buffer.from(audio,'base64').readUInt32LE(24),16000);
feed(410,.1);feed(40);assert.equal(clips[1],null);
const original=globalThis.fetch;
const pass=randomUUID(),key=randomUUID();
const request=async(body,code=pass,origin='same-origin')=>{
 const res={setHeader(k,v){assert.equal(v,'no-store')},status(n){this.code=n;return this},json(data){this.data=data}};
 await handler({method:'POST',headers:{'content-type':'application/json','sec-fetch-site':origin,'x-nira-code':encodeURIComponent(code)},body},res);
 assert.ok(!JSON.stringify(res.data).includes(key));
 return res
};
try{
 let calls=0,status=200,silent=false,payload,form;
 globalThis.fetch=async(url,opts)=>{
  calls++;
  assert.equal(opts.headers.Authorization,'Bearer '+key);
  if(status!==200)return new Response(null,{status});
  if(url.endsWith('/audio/transcriptions')){
   form=opts.body;
   return Response.json({text:phrase,segments:[{no_speech_prob:silent?.99:.01}]})
  }
  payload=JSON.parse(opts.body);
  return Response.json({choices:[{message:{content:JSON.stringify({steps})}}]})
 };
 delete process.env.GROQ_API_KEY;
 assert.equal((await request({mode:'check'})).code,503);
 process.env.GROQ_API_KEY=key;process.env.ODONIRA_TEST_CODE=pass;
 assert.equal((await request({mode:'check'},'incorrecto')).code,401);
 assert.equal((await request({mode:'check'},pass,'cross-site')).code,403);
 assert.equal((await request({mode:'check'})).data.ready,true);
 assert.equal((await request({mode:'audio',audio:'mal'})).code,400);
 assert.equal(calls,0);
 const body={mode:'plan',phrase,selected:24,last:{...last,note:'privado'},name:'privado'};
 assert.deepEqual((await request(body)).data.steps,steps);
 assert.equal(JSON.stringify(payload).includes('privado'),false);
 assert.equal(payload.response_format.json_schema.strict,true);
 assert.deepEqual((await request({...body,phrase:'no quiero hacer nada'})).data.steps,[]);
 assert.equal((await request({mode:'audio',audio})).data.text,phrase);
 assert.equal(form.get('language'),'es');assert.equal(form.get('model'),'whisper-large-v3-turbo');
 assert.equal(form.get('file').type,'audio/wav');
 silent=true;assert.equal((await request({mode:'audio',audio})).data.text,'');
 status=429;assert.equal((await request(body)).code,429);
 status=401;assert.equal((await request(body)).data.error,'credential');
 calls=0;
 const ai=trial(),signal=new AbortController().signal;
 globalThis.fetch=async(url,opts)=>{
  calls++;assert.equal(url,'/api/nira');
  assert.equal(opts.headers['X-Nira-Code'],pass);
  assert.ok(!opts.body.includes('privado'));
  return Response.json({ready:true,steps})
 };
 await assert.rejects(ai.configure('hybrid','corto',false,signal));
 await ai.configure('hybrid',pass,false,signal);
 for(let i=0;i<20;i++)await ai.plan(phrase,24,body.last,signal);
 await assert.rejects(ai.plan(phrase,24,last,signal),/20/);
 assert.equal(calls,21);assert.equal(ai.usage.audio,0);
 await ai.configure('basic');assert.equal(ai.enabled,false);
 await assert.rejects(ai.transcribe(audio,signal));assert.equal(calls,21)
}finally{globalThis.fetch=original}
console.log('OK · Nira con proveedor simulado, permisos, contexto, órdenes, audio, silencio, cuotas y errores');
