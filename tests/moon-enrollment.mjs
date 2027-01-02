// Offline only. Python needs fakeredis[lua]. No Supabase, Redis or email credentials.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {Redis} from '@upstash/redis';
import {questions,parseAnswers,questionnaireVersion} from '../src/lib/eros-questions.js';
import {experiment,applicationStats,batchMatch,syncEnrollment,currentAnswers,roundKey,source,syncAllStanding} from '../src/lib/eros-store.js';
import {initial} from '../src/lib/eros-rules.js';

const child=spawn('python',['-X','utf8','-u','-c',`
import fakeredis,json,sys
db=fakeredis.FakeRedis(decode_responses=True)
for line in sys.stdin:
    op,*args=json.loads(line)
    if op=='hset':result=db.hset(args[0],mapping={k:json.dumps(v) for k,v in args[1].items()})
    else:result=getattr(db,op)(*args)
    print(json.dumps(result))
`],{stdio:['pipe','pipe','inherit']});
const pending=[];
createInterface({input:child.stdout}).on('line',line=>pending.shift()(JSON.parse(line)));
const call=(...args)=>new Promise(resolve=>{
  pending.push(resolve);
  child.stdin.write(JSON.stringify(args)+'\n');
});
const decode=v=>{try{return JSON.parse(v)}catch{return v}};
const db={
  get:key=>call('get',key),hset:(key,obj)=>call('hset',key,obj),
  hget:async(...a)=>decode(await call('hget',...a)),
  hgetall:async key=>Object.fromEntries(Object.entries(await call('hgetall',key)).map(([k,v])=>[k,decode(v)])),
  eval:async(lua,keys,args)=>decode(await call('eval',lua,keys.length,...keys,...args)),
  smembers:async()=>[]
};
Redis.fromEnv=()=>db;
process.env.VERCEL_ENV='offline';
try {
  const key=roundKey(),id='old',member='user:'+id;
  const answers=parseAnswers(27,{...Object.fromEntries(Object.entries(questions).map(([k,[,opts]])=>[k,opts[0]])),youngest:23,oldest:40});
  const old={answers,at:Date.now(),version:2,source,round:'001',enrolled:true,research:true,studyVersion:2,intro:true,profile:true};
  await db.hset(key,{[member]:old,'user:untagged':{answers,at:Date.now()}});
  await db.hset('eros:offline:roster',{[member]:old});
  await db.hset('eros:offline:roster:v3',{'user:invalid':old});
  await experiment('save','',{...initial,open:true});
  await syncAllStanding();
  const state=await syncEnrollment(id);
  assert(!state.enrolled&&!state.joined&&state.count===0);
  assert.equal((await applicationStats()).excluded,2);
  const join=(uid,name)=>experiment('join',uid,1,27,answers,true,true,2,true,'unknown',name);
  for(const name of ['test','admin','@moon_cat',''])assert((await join(id,name)).error);
  assert.equal((await join(id,'Hedwig')).count,1);
  assert((await join(id,'Alice')).error);
  await syncEnrollment(id);
  const row=await db.hget(key,member);
  assert.equal(row.version,questionnaireVersion);
  const archived=await db.hget(key+':legacy-answers',member);
  assert.equal(archived.version,2);
  assert.deepEqual(archived.answers,answers);
  assert.equal(archived.displayName,undefined);
  assert(currentAnswers(row));
  for(const change of [{source:'classic'},{version:2},{profile:false},{displayName:'test'},{round:'002'}])
    assert.equal(currentAnswers({...row,...change}),null);
  const stats=await applicationStats();
  assert.equal(stats.complete,1);
  assert.equal(stats.registrations[0].displayName,'Hedwig');
  assert(!('answers' in stats.registrations[0]));
  await experiment('save','',{...initial,revision:1});
  assert.equal((await batchMatch(2)).eligible,1);
  await call('set','eros:offline:round','002');
  await experiment('save','',{...initial,open:true});
  await syncAllStanding();
  assert.equal((await applicationStats()).registrations[0].carried,true);
  assert.equal((await experiment('leave',id)).count,0);
  console.log('Passed: isolation, names, duplicates, dashboard, eligibility, carry and withdrawal');
} finally {child.stdin.end()}
