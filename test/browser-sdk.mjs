// Exercise the actual bundled voice entry point, without opening a paid session.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
window.addEventListener=()=>{};
window.removeEventListener=()=>{};
globalThis.document={addEventListener(){},removeEventListener(){}};
const denied=new DOMException('Mic requested','NotAllowedError');
Object.defineProperty(navigator,'mediaDevices',{value:{async getUserMedia(){throw denied}}});
globalThis.fetch=async()=>{throw Error('Unexpected network request')};
const {Conversation}=await import('../dist/eleven-sdk.mjs');
await assert.rejects(Conversation.startSession({agentId:'agent_demo',connectionType:'websocket',useWakeLock:false}),e=>e===denied);
