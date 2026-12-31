import assert from 'node:assert/strict';
import {broadcast,inbox} from '../src/lib/moon-realtime.js';
import {randomUUID} from 'node:crypto';
process.env.SUPABASE_URL='https://example.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY='mock';
const pair=['user:'+randomUUID(),'user:'+randomUUID()];
const ctx={room:'local:001:pair:1',pair,side:'a'};
const a=inbox(ctx,'a'),b=inbox(ctx,'b');
assert(a.endsWith(pair[0]) && !a.includes(pair[1]) && b.endsWith(pair[1]));
assert.notEqual(a,inbox({...ctx,room:'local:002:pair:1'},'a'));
const qa=randomUUID();
assert(inbox({test:true,room:'eros:test:local:'+qa},'a').endsWith('qa:'+qa+':a'));
const row={id:randomUUID(),side:'a',seq:4,text:'你好'};
let calls=0;
async function send(url,options){
  calls++;
  assert.equal(url.pathname,'/realtime/v1/api/broadcast');
  const {messages}=JSON.parse(options.body);
  assert.deepEqual(messages.map(m=>m.topic),[a,b]);
  for(const m of messages){
    assert(m.private && m.event==='room');
    assert.deepEqual(m.payload,calls===1?row:{refresh:true});
  }
  return {ok:true};
}
const result={messages:[row],daily:[{mine:'hidden'}],card:{},status:'active'};
await broadcast(ctx,'send',result,row.id,send);
await broadcast(ctx,'send',result,'unknown',send);
for(const action of ['daily','accept','compare','block','leave'])await broadcast(ctx,action,result,'',send);
for(const action of ['report','read','download','survey'])await broadcast(ctx,action,result,'',send);
await broadcast(ctx,'send',{denied:true},row.id,send);
assert.equal(calls,7);
await assert.rejects(broadcast(ctx,'send',result,row.id,async()=>({ok:false,status:429})),e=>e.status===429);
await assert.rejects(broadcast(ctx,'send',result,row.id,async()=>{throw new DOMException('timeout','TimeoutError')}),e=>e.name==='TimeoutError');
console.log('Private topics, canonical delivery, redaction and denied actions passed');
