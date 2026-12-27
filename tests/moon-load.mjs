// One bounded, isolated QA run. Node 22.15+. No public listener or real user records.
import {consumeEvents} from '../src/lib/moon-events.js';
import env from '@next/env';
import {registerHooks} from 'node:module';
import {randomUUID} from 'node:crypto';
import {Redis} from '@upstash/redis';
import {createServer} from 'node:http';
import {setTimeout as sleep} from 'node:timers/promises';
import assert from 'node:assert/strict';
env.loadEnvConfig(process.cwd());
process.env.VERCEL_ENV='qa-'+randomUUID();
process.env.DASHBOARD_SECRET=randomUUID();
const {roundKey}=await import('../src/lib/eros-store.js');
const {default:admin}=await import('../src/pages/api/dashboard/moon.js');
const key=roundKey(), db=Redis.fromEnv(), count=40;
assert(key.startsWith('eros:qa-'));
const users=Array.from({length:count},()=>randomUUID());
users.sort().reverse(); // exercise reversed member order for blocking
const pairs=Array.from({length:count/2},(_,i)=>users.slice(i*2,i*2+2).map(id=>'user:'+id));
const rooms=pairs.map((_,i)=>key+':pair:'+i);
const shim=registerHooks({load(url,context,next){
 if(url.endsWith('/lib/moon-access.js'))return {format:'module',shortCircuit:true,source:'export const moonUser=async req=>{await req.verify();return {id:req.qaId}};export const throttle=()=>false;'};
 return next(url,context);
}});
const {default:room}=await import('../src/pages/api/eros/room.js');
shim.deregister();
const authClients=[],tokens=[],authDurations=[];
const {moonUser}=await import('../src/lib/moon-access.js?real');
if(process.argv.includes('--auth')){
 const {createClient}=await import('@supabase/supabase-js');
 const {readFileSync}=await import('node:fs');
 const {join}=await import('node:path');
 const creds=JSON.parse(readFileSync(join(process.env.LOCALAPPDATA,'Eros','test-pair.json'),'utf8'));
 assert(creds.url===process.env.SUPABASE_URL);
 for(const {email,password} of creds.accounts){
 const c=createClient(creds.url,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data,error}=await c.auth.signInWithPassword({email,password});
 if(error)throw error;
 assert(data.user.app_metadata.eros_test_pair===creds.pair);
 tokens.push(data.session.access_token);authClients.push(c);
 }
}
const startTime=Date.now();
const server=createServer(async(req,res)=>{
 const idx=users.indexOf(req.headers['x-qa']);
 if(idx<0){res.writeHead(403);res.end();return;}
 // Distinct synthetic session cache keys even when the QA auth clients are shared.
 req.headers.authorization='Bearer qa.'+Buffer.from(JSON.stringify({exp:Math.ceil(startTime/1000)+600})).toString('base64url')+'.'+users[idx];
 req.verify=async()=>{
 if(!tokens.length)return;
 const t=performance.now();
 await moonUser({headers:{authorization:'Bearer '+tokens[idx%2]}});
 authDurations.push(performance.now()-t);
 };
 req.qaId=users[idx];
 req.query=Object.fromEntries(new URL(req.url,'http://localhost').searchParams);
 let raw='';for await(const chunk of req)raw+=chunk;
 req.body=raw?JSON.parse(raw):{};
 res.status=n=>{res.statusCode=n;return res};
 res.json=x=>res.end(JSON.stringify(x));
 await room(req,res);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base='http://127.0.0.1:'+server.address().port;
const api=(i,path='',method='GET',body,signal)=>fetch(base+'/'+path,{method,headers:{'x-qa':users[i]},body:JSON.stringify(body),signal:signal||AbortSignal.timeout(20000)});
const events=new Map(),seen=new Set(),ready=new Set(),ctrl=new AbortController();
const ack=[],delivery=[],opens=[],errors=[];
let reads=0,duplicates=0,wrong=0,bytes=0,closed=0;
const now=()=>performance.now();
function stats(a){const arr=[...a].sort((a,b)=>a-b);const q=n=>Math.round(arr[Math.ceil(n*arr.length)-1]);return {n:arr.length,p50:q(.5),p95:q(.95),max:q(1)};}
async function listen(i){
 let last=0;
 const started=now();
 try{
 const r=await api(i,'?stream=1','GET',undefined,ctrl.signal);
 assert.equal(r.status,200);
 await consumeEvents(r.body,async message=>{
   if(!ready.has(i)){ready.add(i);opens.push(now()-started);return;}
   let list;
   if(message && message.seq<=last)return;
   if(message && message.seq===last+1){
     bytes+=Buffer.byteLength(JSON.stringify(message));
     list=[message];
   }else{
     const response=await api(i,'?after='+last);
     reads++;
     assert.equal(response.status,200);
     const raw=await response.text();bytes+=Buffer.byteLength(raw);
     list=JSON.parse(raw).messages||[];
   }
   for(const m of list){
    assert.equal(m.text,'今天想分享一件開心事');
    const source=events.get(m.id);
    if(!source||Math.floor(source.i/2)!==Math.floor(i/2)){wrong++;continue;}
    last=Math.max(last,m.seq);
    if(source.i===i)continue;
    if(seen.has(m.id)){duplicates++;continue;}
    seen.add(m.id);delivery.push(now()-source.start);
   }
 });
 if(!ctrl.signal.aborted)closed++;
 }catch(e){if(!ctrl.signal.aborted)errors.push(e.code||e.name)}
}
async function until(check,ms){const end=now()+ms;while(!check()&&now()<end)await sleep(40);}
const reports=[];
let streams=[];
try{
 const seed=db.pipeline();
 seed.hset(key,{rules:{prompts:true},batch:pairs,...Object.fromEntries(users.map(id=>['user:'+id,{research:true,answers:{interests:'睇戲'}}]))});
 seed.expire(key,600);
 for(const r of rooms){seed.hset(r+':consent',{a:1,b:1});seed.expire(r+':consent',600);}
 await seed.exec();
 if(!process.argv.includes('--safety')){
 streams=users.map((_,i)=>listen(i));
 await until(()=>ready.size===count,18000);
 console.log('SSE ready ms',stats(opens),errors);
 assert.equal(ready.size,count);
 const start=now();
 for(let wave=0;wave<3;wave++){
 if(wave>0 && process.argv.includes('--idle'))await sleep(11000);
 await Promise.all(users.map(async(_,i)=>{
 const id=randomUUID();events.set(id,{i,start:now()});
 try{
 const r=await api(i,'','POST',{id,text:'今天想分享一件開心事'});
 const body=await r.text();bytes+=Buffer.byteLength(body);
 assert.equal(r.status,200);assert.equal(JSON.parse(body).status,'active');
 ack.push(now()-events.get(id).start);
 }catch(e){errors.push(e.code||e.name)}
 }));
 await until(()=>seen.size===events.size,7500);
 await sleep(400);
 }
 if(authDurations.length)console.log('Auth ms',stats(authDurations));
 console.log(JSON.stringify({seconds:(now()-start)/1000,ack:stats(ack),peer:stats(delivery),reads,bytes,duplicates,wrong,closed,errors,missing:events.size-seen.size}));
 ctrl.abort();
 await Promise.all(streams);
 assert.equal(ack.length,120);assert.equal(delivery.length,120);
 assert.equal(wrong+duplicates+closed+errors.length,0);
 }else{
 const post=async(i,text)=>(await (await api(i,'','POST',{text,id:randomUUID()})).json()).messages.at(-1).seq;
 const patch=(action,id='',text='')=>api(0,'','PATCH',{action,id:String(id),text});
 const review=async(body,secret=process.env.DASHBOARD_SECRET)=>{
 const res={code:200,setHeader(){},status(n){this.code=n;return this},end(){},json(x){this.data=x}};
 await admin({method:body?'POST':'GET',headers:{'x-dashboard-key':secret},body},res);return res;
 };
 const own=await post(0,'private-unselected');
 const chosen=await post(1,'selected evidence');
 await post(1,'not-selected');
 assert.equal((await patch('report',own,'騷擾')).status,409);
 assert.equal((await patch('report',999,'騷擾')).status,409);
 assert.equal((await patch('report',chosen,'invalid')).status,400);
 assert.equal((await patch('report',chosen,'騷擾')).status,200);
 assert.equal((await patch('report',chosen,'騷擾')).status,429);
 assert([401,403].includes((await review(null,'wrong')).code));
 const result=await review();assert.equal(result.code,200);
 assert.equal(result.data.reports.length,1);
 const [report]=result.data.reports;reports.push(report.id);
 assert.equal(report.evidence,'selected evidence');
 assert(!JSON.stringify(result.data).includes('unselected')&&!JSON.stringify(result.data).includes('not-selected'));
 const ttl=await db.ttl(key+':report:'+report.id);
 assert(ttl>2591900&&ttl<=2592000);
 assert.equal((await (await patch('block')).json()).status,'ended');
 for(const i of [0,1]){
 for(const [path,method,body] of [['','GET'],['','POST',{id:randomUUID(),text:'封鎖後測試訊息'}]])
 assert.equal((await (await api(i,path,method,body)).json()).status,'ended');
 assert.equal((await api(i,'?photo=1')).status,403);
 }
 assert.equal(await db.exists(rooms[0]+':chat'),0);
 assert.deepEqual(await db.smembers(key+':blocked'),[[...pairs[0]].sort().join('|')]);
 assert.equal(await db.sismember(key+':blocked',[...pairs[0]].sort().join('|')),1);
 const {selectPairs}=await import('../src/lib/eros-pairing.js');
 const {initial}=await import('../src/lib/eros-rules.js');
 const {questions,parseAnswers}=await import('../src/lib/eros-questions.js');
 const answers=parseAnswers(24,{...Object.fromEntries(Object.entries(questions).map(([k,[,v]])=>[k,v[0]])),youngest:20,oldest:27});
 const pool=Object.fromEntries(pairs[0].map(id=>[id,answers]));
 assert.equal(selectPairs(pool,initial).length,1);
 assert.equal(selectPairs(pool,initial,new Set(),new Set(await db.smembers(key+':blocked'))).length,0);
 assert.equal((await (await api(2)).json()).status,'active');
 assert.equal((await review()).data.reports[0].evidence,'selected evidence');
 assert.equal((await review({action:'resolve',id:report.id})).data.reports.length,0);
 assert.equal(await db.exists(key+':report:'+report.id),0);
 console.log('Report selection, throttle, TTL, admin permissions, block, isolation, resolve passed');
 }
}finally{
 ctrl.abort();server.close();server.closeAllConnections();
 await Promise.allSettled(streams);
 await Promise.allSettled(authClients.map(c=>c.auth.signOut({scope:'local'})));
 const ids=await db.zrange(key+':reports',0,-1);
 await db.del(key,key+':reports',key+':blocked',...new Set([...ids,...reports].map(id=>key+':report:'+id)),...rooms.flatMap(r=>['',':progress',':study',':consent',':chat',':seq',':ids',':rate:a',':rate:b'].map(k=>r+k)));
}
