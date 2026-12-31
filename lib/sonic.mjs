import {randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {BedrockRuntimeClient,InvokeModelWithBidirectionalStreamCommand} from '@aws-sdk/client-bedrock-runtime';
import {STSClient,AssumeRoleWithWebIdentityCommand} from '@aws-sdk/client-sts';
import {getVercelOidcToken} from '@vercel/oidc';

export const region='us-east-1',modelId='amazon.nova-2-sonic-v1:0';
// Reuse only short-lived credentials for the same role in this warm function.
let cached;
export async function identity(role,signal){
 if(!/^arn:aws:iam::[0-9]{12}:role\/OdoniraSonic$/.test(role))throw Error('awsSetup');
 if(cached?.role===role&&Date.now()<cached.until)return cached.value;
 let token;
 try{
  token=await getVercelOidcToken();
  // Only select the issuer mode here. STS verifies the signature, audience and subject.
  const {iss}=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString());
  if(iss==='https://oidc.vercel.com'){
   token=await getVercelOidcToken({audience:'https://vercel.com/luisn90s-projects',signal})
  }
 }catch{throw Error('oidc')}
 const sts=new STSClient({region,maxAttempts:1});
 try{
  const {Credentials:c}=await sts.send(new AssumeRoleWithWebIdentityCommand({
   RoleArn:role,WebIdentityToken:token,RoleSessionName:'odonira-production',DurationSeconds:900
  }),{abortSignal:signal});
  const value={accessKeyId:c.AccessKeyId,secretAccessKey:c.SecretAccessKey,sessionToken:c.SessionToken};
  cached={role,value,until:Math.min(Date.now()+300000,Number(c.Expiration)-60000)};
  return value
 }catch{throw Error('trust')}finally{sts.destroy()}
}
const pcm={mediaType:'audio/lpcm',sampleRateHertz:16000,sampleSizeBits:16,channelCount:1,audioType:'SPEECH',encoding:'base64'};
const frame=event=>({chunk:{bytes:Buffer.from(JSON.stringify({event}))}});
async function* input({audio,phrase,instructions,schema,signal}){
 const promptName=randomUUID();
 const send=(name,data)=>frame({[name]:{promptName,...data}});
 function* text(role,content){
  const contentName=randomUUID();
  yield send('contentStart',{contentName,type:'TEXT',interactive:role==='USER',role,textInputConfiguration:{mediaType:'text/plain'}});
  yield send('textInput',{contentName,content});
  yield send('contentEnd',{contentName})
 }
 yield frame({sessionStart:{inferenceConfiguration:{maxTokens:512,topP:.9,temperature:.1}}});
 yield send('promptStart',{textOutputConfiguration:{mediaType:'text/plain'},audioOutputConfiguration:{...pcm,voiceId:'lupe'},
  toolUseOutputConfiguration:{mediaType:'application/json'},toolConfiguration:{tools:[{toolSpec:{
   name:'odontograma',description:'Proponer las acciones solicitadas en la interfaz dental.',inputSchema:{json:JSON.stringify(schema)}
  }}]}});
 yield* text('SYSTEM',instructions+' Para cada turno llama una vez a odontograma con los pasos. Usa steps vacío si no hay acción segura. No respondas de viva voz.');
 const contentName=randomUUID();
 yield send('contentStart',{contentName,type:'AUDIO',interactive:true,role:'USER',audioInputConfiguration:pcm});
 if(!audio)yield* text('USER',phrase);
 // One bounded turn. Continue feeding silence during endpoint detection and tool selection.
 const silence=Buffer.alloc(1024);
 for(let i=0;!signal.aborted;i+=1024){
  const bytes=audio&&i<audio.length?audio.subarray(i,i+1024):silence;
  yield send('audioInput',{contentName,content:bytes.toString('base64')});
  await delay(32,undefined,{signal}).catch(()=>{})
 }
}
export async function sonicTurn(options,client=new BedrockRuntimeClient({region,credentials:options.credentials,maxAttempts:1})){
 const abort=new AbortController(),signal=AbortSignal.any([options.signal,abort.signal]);
 let text=options.audio?'':options.phrase,steps=[],userContent=null,tool=false;
 try{
  const body=input({...options,signal});
  const result=await client.send(new InvokeModelWithBidirectionalStreamCommand({modelId,body}),{abortSignal:signal});
  for await(const packet of result.body){
   if(!packet.chunk)throw Error(packet.throttlingException?'limit':'awsResponse');
   const {event:e}=JSON.parse(Buffer.from(packet.chunk.bytes).toString());
   if(e.contentStart?.role==='USER'&&e.contentStart.type==='TEXT'&&options.audio){
    const stage=JSON.parse(e.contentStart.additionalModelFields||'{}').generationStage;
    if(!stage||stage==='FINAL')userContent=e.contentStart.contentId
   }
   if(e.textOutput&&userContent&&e.textOutput.contentId===userContent)text+=e.textOutput.content;
   if(userContent&&e.contentEnd?.contentId===userContent&&e.contentEnd.stopReason==='END_TURN'&&text.trim()&&options.canResolve?.(text.trim()))break;
   if(e.toolUse?.toolName==='odontograma'){
    steps=JSON.parse(e.toolUse.content).steps;tool=true;
    if(text.trim())break
   }
   if(e.contentEnd?.contentId===userContent&&userContent&&tool)break;
   if(e.completionEnd?.stopReason==='END_TURN'||e.contentEnd?.stopReason==='INTERRUPTED')break
  }
  if(!text.trim()||text.length>400)return {text:'',steps:[]};
  return {text:text.trim(),steps}
 }finally{abort.abort();client.destroy()}
}
