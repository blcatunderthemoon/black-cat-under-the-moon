import env from '@next/env';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {Redis} from '@upstash/redis';
env.loadEnvConfig(process.cwd());
process.env.DASHBOARD_SECRET=randomUUID();
const scope='qa-'+randomUUID();
process.env.VERCEL_ENV=scope;
const {default:admin}=await import('../src/pages/api/dashboard/eros.js');
const {roundKey,experiment}=await import('../src/lib/eros-store.js');
const {questions,parseAnswers}=await import('../src/lib/eros-questions.js');
const {verification}=await import('../src/lib/moon-check.js');
const {uploadPhoto,removePhoto}=await import('../src/lib/moon-media.js');
const {getAdminClient}=await import('../src/lib/server-auth.js');
const {default:sharp}=await import('sharp');
const db=Redis.fromEnv(),key=roundKey();
async function call(method='GET',body={},secret=process.env.DASHBOARD_SECRET){
 const res={setHeader(){},status(n){this.code=n;return this},json(data){this.data=data},end(){}};
 await admin({headers:{'x-dashboard-key':secret},body,method},res);
 return res;
}
let file;
try{
 assert([401,403].includes((await call('GET',{},'invalid')).code));
 const {rules}= (await call()).data;
 const change={...rules,title:'QA only',selfie:true,open:true,limit:2};
 assert.equal((await call('PUT',change)).code,200);
 await db.expire(key,600);
 assert.equal((await call('PUT',change)).code,409);
 assert.equal((await call()).data.rules.title,'QA only');
 process.env.VERCEL_ENV=scope+'-empty';
 assert.equal((await call()).data.rules.title,rules.title);
 process.env.VERCEL_ENV=scope;
 const answers=parseAnswers(24,{...Object.fromEntries(Object.entries(questions).map(([k,[,values]])=>[k,values[0]])),youngest:20,oldest:27});
 for(const u of ['a','b','c'])assert((await experiment('join',u,1,24,answers)).joined);
 const challenge=await verification('user:c','challenge');
 const sample=await sharp({create:{width:180,height:160,channels:3,background:'green'}}).jpeg().toBuffer();
 file=await uploadPhoto('data:image/jpeg;base64,'+sample.toString('base64'),'check');
 await verification('user:c','submit',challenge.id,file);
 assert.equal((await call('PUT',{...change,revision:1,open:false})).code,200);
 const preview=await call('POST',{revision:2});
 assert.equal(preview.data.preview,1);
 assert.equal((await call('POST',{revision:2,stamp:preview.data.stamp})).data.finalized,true);
 const row=await db.hget(key,'user:c');
 assert(!row.check);
 assert(!(await experiment('read','c')).matched);
 const {data,error}=await getAdminClient().storage.from('moon-check-001').list('',{search:file});
 if(error)throw error;
 assert.equal(data.length,0);
 file=null;
 console.log('Admin authorization, persistence, stale save, environment isolation, unmatched selfie cleanup on lock passed');
}finally{
 process.env.VERCEL_ENV=scope;
 if(file)await removePhoto(file);
 await db.del(key,key+':locked',key+':garbage');
}
