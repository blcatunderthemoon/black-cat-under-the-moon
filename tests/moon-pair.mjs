import env from '@next/env';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {Redis} from '@upstash/redis';
import {createClient} from '@supabase/supabase-js';
env.loadEnvConfig(process.cwd());
const e=process.env;
e.VERCEL_ENV='qa-'+randomUUID();
const {findRoom}=await import('../src/lib/eros-room.js');
const {default:room}=await import('../src/pages/api/eros/room.js');
const db=Redis.fromEnv();
const test=JSON.parse(readFileSync(path.join(e.LOCALAPPDATA,'Eros','test-pair.json'),'utf8'));
assert(test.url===e.SUPABASE_URL);
const client=()=>createClient(test.url,e.NEXT_PUBLIC_SUPABASE_ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const members=[client(),client()],tokens=[];
const call=async(fn,token,method='GET',body={},query={})=>{
 const res={code:200,headers:{},setHeader(k,v){this.headers[k]=v},status(n){this.code=n;return this},end(){},json(x){this.data=x},send(x){this.data=x}};
 await fn({headers:{authorization:'Bearer '+token},method,body,query},res);
 return res;
};
// Optional small end-to-end test. Only use after installing moon-realtime.sql.
async function checkRealtime(api){
 const topics=await Promise.all([0,1].map(async i=>(await api(i)).topic));
 assert(topics.every(Boolean) && topics[0]!==topics[1]);
 const received=new Map();
 const subscribe=(i,topic)=>new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('Realtime join timeout')),12000);
   members[i].channel(topic,{config:{private:true}})
    .on('broadcast',{event:'room'},({payload})=>{
      if(payload?.id)received.get(i+':'+payload.id)?.(payload);
    }).subscribe(status=>{
      if(status==='SUBSCRIBED' || status==='CHANNEL_ERROR'){
        clearTimeout(timer);
        resolve(status);
      }
    });
 });
 const own=await Promise.all(topics.map((topic,i)=>subscribe(i,topic)));
 assert(own.every(s=>s==='SUBSCRIBED'),'Private join failed. Check moon-realtime.sql and Realtime settings.');
 console.log('Both authenticated inboxes joined');
 const times=[],segments=[],routes={};
 const summary=values=>{
   const sorted=values.slice().sort((a,b)=>a-b);
   return [0.5,0.95,1].map(q=>Math.round(sorted[Math.ceil(q*sorted.length)-1]));
 };
 for(let n=0;n<20;n++){
   const i=n%2,id=randomUUID(),text='測試訊息第 '+(n+1)+' 條';
   const start=performance.now();
   const arrived=new Promise((resolve,reject)=>{
     const timeout=setTimeout(()=>reject(Error('Realtime delivery timeout')),8000);
     received.set((1-i)+':'+id,m=>{
       clearTimeout(timeout);
       resolve({m,elapsed:performance.now()-start});
     });
   });
   const [{m,elapsed},reply]=await Promise.all([arrived,api(i,'POST',{id,text})]);
   assert.equal(m.text,text);
   times.push(elapsed);
   routes[reply.route]=(routes[reply.route]||0)+1;
   const [auth,redis,push]=reply.timing;
   segments.push({auth,redis,push,fanout:Math.round(elapsed-auth-redis),total:Math.round(elapsed)});
 }
 console.log('Push transport counts',routes);
 console.table(segments);
 for(const k of Object.keys(segments[0]))console.log(k,'p50,p95,max',summary(segments.map(x=>x[k])));
 times.sort((a,b)=>a-b);
 console.log('20 deliveries, handler to peer callback ms', {p50:Math.round(times[9]),p95:Math.round(times[18]),max:Math.round(times[19])});
 // A failed join may rejoin repeatedly on the same socket. Run this negative
 // control after delivery timing and close all channels immediately afterwards.
 assert.equal(await subscribe(0,topics[1]),'CHANNEL_ERROR','Cross-account join must fail');
 await Promise.all(members.map(c=>c.removeAllChannels()));
 console.log('Cross-account denial passed');
 return times[18];
}
let id,date;
try {
  for(const [i,c] of members.entries()){
 const {email,password}=test.accounts[i];
 const {data,error}=await c.auth.signInWithPassword({email,password});
 if(error)throw error;
 const ctx=await findRoom(data.user);
 assert(ctx.test && ctx.room.startsWith('eros:test:'+e.VERCEL_ENV+':') && ctx.side===['a','b'][i]);
 if(i)assert.equal(id,ctx.room);
 id=ctx.room;tokens.push(data.session.access_token);
 }
 const api=async(i,method='GET',body={},expected=200)=>{
   const r=await call(room,tokens[i],method,body);
   assert.equal(r.code,expected,method+' '+(body.action||'')+' '+r.code);
   if(method==='POST')r.data.route=r.headers['X-Moon-Transport'];
   if(method==='POST' && r.headers['Server-Timing'])r.data.timing=r.headers['Server-Timing'].split(',').map(x=>Number(x.split('=')[1]));
   return r.data;
 };
 assert.equal((await api(0,'PUT',{pledge:true})).status,'waiting');
 assert.equal((await api(1,'PUT',{pledge:true})).status,'active');
 const initial=await api(0);
 date=initial.daily[0].date;
 assert(initial.card.preview.length && !initial.card.full && !initial.card.rows.length);
 const answer=(i,text,status=200)=>api(i,'PATCH',{action:'daily',id:String(date),text},status);
 const a='我想去海邊聽浪聲。',b='我想同你去山頂睇夜景。';
 await answer(0,'我嘅 IG 係 @sample123',400);
 await answer(0,a);
 await answer(0,a);
 await answer(0,b,409);
 assert(!JSON.stringify(await api(1)).includes(a));
 await answer(1,b);
 for(const i of [0,1]){
   const r=await api(i);
   assert.equal(r.daily[0].mine,i?b:a);
   assert.equal(r.daily[0].theirs,i?a:b);
   assert.equal(r.messages.length,0);
 }
 console.log('Daily privacy, filter, retry, edit refusal and mutual reveal passed');
 const share=(i,text)=>api(i,'PATCH',{action:'compare',text});
 await share(0,'yes');
 assert.equal((await api(1)).card.rows.length,0);
 const right=(await share(1,'yes')).card,left=(await api(0)).card;
 assert(left.full && right.full);
 assert.equal(left.rows.length,10);
 assert.equal(left.rows.filter(x=>x.shared).length,6);
 for(const x of left.rows){
   const y=right.rows.find(y=>x.key===y.key);
   assert(x.mine===y.theirs && x.theirs===y.mine);
 }
 const {compare}=await import('../src/lib/moon-conversation.js');
 const row=left.rows.find(x=>!x.shared);
 const text=compare(row.key,row.mine,row.theirs).ideas[0];
 await api(0,'POST',{id:randomUUID(),text,prompt:true});
 assert.equal((await api(1)).messages[0].text,text);
 await share(1,'no');
 for(const i of [0,1])assert.equal((await api(i)).card.rows.length,0);
 const p95=process.argv.includes('--realtime')?await checkRealtime(api):null;
 await api(0,'DELETE');
 assert.equal(await db.exists(id+':daily:'+date),0);
 console.log('Mutual sharing, 6 shared / 4 different, chat, withdrawal and cleanup passed');
 if(p95!==null)assert(p95<1000,'P95 missed target');
} finally {
 (await import('../src/lib/moon-relay.js')).closeRelays();
 await Promise.all(members.map(c=>c.removeAllChannels()));
 await Promise.all(members.map(c=>c.auth.signOut({scope:'local'})));
 if(id)await db.del(...[':chat',':consent',':progress',':study',':seq',':ids',':rate:a',':rate:b',':daily:'+date].map(k=>id+k));
}