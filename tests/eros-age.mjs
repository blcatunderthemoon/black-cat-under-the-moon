import env from '@next/env';
import { Redis } from '@upstash/redis';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { experiment } from '../src/lib/eros-store.js';
import { initial } from '../src/lib/eros-rules.js';
env.loadEnvConfig(process.cwd());
const scope='qa-'+randomUUID();
process.env.VERCEL_ENV=scope;
const key='eros:'+scope+':001';
const db=Redis.fromEnv();
try {
  const {minAge,maxAge,...legacy}=initial;
  await db.hset(key,{rules:JSON.stringify({...legacy,limit:40,applications:60})});
  await db.expire(key,300);
  assert.deepEqual((await experiment()).rules,initial);
  const saved=await experiment('save','',{...initial,minAge:21,maxAge:32,open:true});
  assert.equal(saved.rules.revision,1);
  for(const age of [20,33,21.5,undefined]){
    const r=await experiment('join','bad',1,age);
    assert(r.error && r.count===0);
  }
  assert.equal((await experiment('join','a',1,21)).count,1);
  assert.equal((await experiment('join','b',1,32)).count,2);
  assert((await experiment('save','',{...saved.rules,maxAge:35})).error);
  console.log('Age defaults, edits, admission, rule lock passed');
} finally { await db.del(key); }
for (const path of ['/','/dashboard/eros']) {
 const r=await fetch('http://127.0.0.1:3180'+path);
 assert.equal(r.status,200);
 if(path==='/'){
  const html=await r.text();
  assert(html.includes('"minAge":18') && html.includes('"maxAge":35'));
 }
 console.log(path,r.status);
}
import {batchMatch,currentAnswers,applicationStats} from '../src/lib/eros-store.js';
import {questions,parseAnswers} from '../src/lib/eros-questions.js';
import {selectPairs} from '../src/lib/eros-pairing.js';
const choices=Object.fromEntries(Object.entries(questions).map(([k,[,values]])=>[k,values[0]]));
const a=parseAnswers(24,{...choices,youngest:20,oldest:27});
assert(a);
assert.equal(parseAnswers(24,{...choices,youngest:20,oldest:27,ig:'abc'}),null);
assert.equal(selectPairs({a,b:{...a,age:32}},initial).length,0);
assert.equal(selectPairs({a,b:{...a,ideal_identity:'Pure'}},initial).length,0);
const pairs=selectPairs(Object.fromEntries(Array.from({length:60},(_,i)=>[String(i),a])),initial);
assert.equal(pairs.length,10);
assert.equal(new Set(pairs.flat()).size,20);
try {
  const unlimited={...initial,open:true,limit:2};
  await experiment('save','',unlimited);
  await db.expire(key,300);
  for(const id of ['a','b','c']) assert((await experiment('join',id,1,24,a)).joined);
  await experiment('save','',{...unlimited,revision:1,closeAt:Date.now()-60000});
  assert(!(await experiment('join','late',2,24,a)).joined);
  await db.del(key);
  const open={...initial,open:true,limit:2,applications:4};
  await experiment('save','',open);
  await db.expire(key,300);
  assert.deepEqual(selectPairs({a,b:a,c:a},open,new Set(['b','c'])),[['b','c']]);
  for(const id of ['a','b','c']) assert((await experiment('join',id,1,24,a)).joined);
  const race=await Promise.all(['d','e','f'].map(id=>experiment('join',id,1,24,a)));
  assert.equal(race.filter(row=>row.joined).length,1);
  const winner=['d','e','f'][race.findIndex(row=>row.joined)];
  await experiment('save','',{...open,revision:1,open:false});
  const savedEntry=await db.hget(key,'user:a');
  assert.equal(savedEntry.round,'001');
  assert.equal((await applicationStats()).complete,4);
  assert(currentAnswers({at:Date.now(),answers:a}));
  assert(!currentAnswers({...savedEntry,round:'002'}));
  assert(!currentAnswers({...savedEntry,source:'classic'}));
  assert(!currentAnswers({...savedEntry,version:999}));
  assert(!currentAnswers(Date.now()));
  const first=await batchMatch(2);
  assert.equal(first.preview,1);
  await experiment('leave',winner);
  assert((await batchMatch(2,first.stamp)).error);
  const next=await batchMatch(2);
  const done=await batchMatch(2,next.stamp);
  assert(done.finalized && done.pairCount===1,JSON.stringify(done));
  assert((await experiment('read','a')).matched);
  assert(!(await experiment('read','c')).matched);
  await experiment('leave','a');
  const former=await experiment('read','b');
  assert(!former.matched && former.previousPair);
  console.log('Batch matching, capacity, stale previews and withdrawal passed');
} finally {await db.del(key);}
