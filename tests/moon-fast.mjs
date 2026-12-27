import assert from 'node:assert/strict';
import {chatContext} from '../src/lib/moon-fast.js';
import {consumeEvents} from '../src/lib/moon-events.js';
const request=(token,exp=2000)=>({headers:{authorization:'Bearer qa.'+Buffer.from(JSON.stringify({exp})).toString('base64url')+'.'+token}});
let calls=0;
const load=async()=>({ctx:{room:'r'},counter:++calls});
const real=Date.now;
let t=1000000;
Date.now=()=>t;
try{
 const a=request('a'),b=request('b');
 const [x,y]=await Promise.all([chatContext(a,load,true),chatContext(a,load,true)]);
 assert.equal(x,y);assert.equal(calls,1);
 assert.notEqual(await chatContext(b,load,true),x);
 assert.equal(await chatContext(a,load,true),x);
 t+=10001;
 assert.notEqual(await chatContext(a,load,true),x);
 const denied=async()=>{throw Error('suspended')};
 await assert.rejects(chatContext(a,denied,true,true));
 await assert.rejects(chatContext(a,denied,true));
 await assert.rejects(chatContext(b,denied,false));
 await assert.rejects(chatContext(request('expired',1001),load,true));
}finally{Date.now=real;}
const message={text:'星光🌙\n你好',seq:1};
const bytes=new TextEncoder().encode('data: refresh\n\ndata: '+JSON.stringify(message)+'\n\n');
const seen=[];
await consumeEvents(new ReadableStream({start(c){for(const byte of bytes)c.enqueue(Uint8Array.of(byte));c.close();}}),m=>seen.push(m));
assert.deepEqual(seen,[null,message]);
console.log('Cache isolation, expiry, renewal denial, fresh auth and fragmented SSE passed');
