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
 await api(0,'DELETE');
 assert.equal(await db.exists(id+':daily:'+date),0);
 console.log('Mutual sharing, 6 shared / 4 different, chat, withdrawal and cleanup passed');
} finally {
 await Promise.all(members.map(c=>c.auth.signOut({scope:'local'})));
 if(id)await db.del(...[':chat',':consent',':progress',':study',':seq',':ids',':rate:a',':rate:b',':daily:'+date].map(k=>id+k));
}