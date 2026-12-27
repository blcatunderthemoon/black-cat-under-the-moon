import env from '@next/env';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {Redis} from '@upstash/redis';
import {createClient} from '@supabase/supabase-js';
env.loadEnvConfig(process.cwd());
const e=process.env;
e.VERCEL_ENV='qa-'+randomUUID();
e.CRON_SECRET=randomUUID();
const {getAdminClient}=await import('../src/lib/server-auth.js');
const {roundKey}=await import('../src/lib/eros-store.js');
const {findRoom}=await import('../src/lib/eros-room.js');
const {verification}=await import('../src/lib/moon-check.js');
const {uploadPhoto,downloadPhoto,removePhoto}=await import('../src/lib/moon-media.js');
const {default:room}=await import('../src/pages/api/eros/room.js');
const {default:cleanup}=await import('../src/pages/api/eros/cleanup.js');
const db=Redis.fromEnv(), key=roundKey(),admin=getAdminClient(),queue=key+':garbage';
const test=JSON.parse(readFileSync(path.join(e.LOCALAPPDATA,'Eros','test-pair.json'),'utf8'));
assert(test.url===e.SUPABASE_URL);
const client=()=>createClient(test.url,e.NEXT_PUBLIC_SUPABASE_ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const anon=client(), members=[client(),client()],tokens=[],files=new Set();
const bucket=(c,p)=>c.storage.from(p.startsWith('check-')?'moon-check-001':'moon-reveal-001');
const present=async p=>{
 const r=await bucket(admin,p).list('',{search:p});
 if(r.error)throw r.error;
 return r.data.some(x=>x.name===p);
};
const call=async(fn,token,method='GET',body={},query={})=>{
 const res={code:200,headers:{},setHeader(k,v){this.headers[k]=v},status(n){this.code=n;return this},end(){},json(x){this.data=x},send(x){this.data=x}};
 await fn({headers:{authorization:'Bearer '+token},method,body,query},res);
 return res;
};
const photo=async color=>'data:image/jpeg;base64,'+(await sharp({create:{width:1400,height:1000,channels:3,background:color}}).withMetadata().jpeg().toBuffer()).toString('base64');
const images=await Promise.all(['red','blue'].map(photo));
const access=async p=>{
 assert(await present(p));
 const bytes=await downloadPhoto(p);
 const meta=await sharp(bytes).metadata();
 assert(!meta.exif && meta.width===(p.startsWith('check-')?640:1280));
 await Promise.all([anon,...members].map(async c=>{
 const b=bucket(c,p);
 const [read,list,sign]=await Promise.all([b.download(p),b.list('',{search:p}),b.createSignedUrl(p,60)]);
 assert(read.error && sign.error && (list.error||!list.data.length),'private read/list/sign');
 const other=p.split('-')[0]+'-'+randomUUID()+'.jpg';
 const upload=await b.upload(other,bytes,{contentType:'image/jpeg'});
 if(!upload.error)files.add(other);
 assert(upload.error,'direct upload');
 }));
};
const sweep=async()=>{const result=await call(cleanup,e.CRON_SECRET);assert.equal(result.code,200);assert.equal(result.data.failed,0)};
let id;
try{
 for(const name of ['moon-check-001','moon-reveal-001']){
 const {data,error}=await admin.storage.getBucket(name);
 if(error)throw error;
 assert.equal(data.public,false);assert.equal(data.file_size_limit,2097152);assert.deepEqual(data.allowed_mime_types,['image/jpeg']);
 }
 console.log('Both private buckets confirmed');
 assert.equal((await call(cleanup,'invalid')).code,403);
 for(const [i,c] of members.entries()){
 const {email,password}=test.accounts[i];
 const {data,error}=await c.auth.signInWithPassword({email,password});
 if(error)throw error;
 const ctx=await findRoom(data.user);
 assert(ctx.test && ctx.room.startsWith('eros:test:'+e.VERCEL_ENV+':') && ctx.side===['a','b'][i]);
 if(i)assert.equal(id,ctx.room);
 id=ctx.room;tokens.push(data.session.access_token);
 }
 const user='user:'+randomUUID();
 await db.hset(key,{rules:{open:true,selfie:true,reveal:true},[user]:{answers:{}}});
 await db.expire(key,900);
 const challenge=await verification(user,'challenge');
 const selfie=await uploadPhoto(images[0],'check');files.add(selfie);
 await verification(user,'submit',challenge.id,selfie);
 await access(selfie);
 const entry=await db.hget(key,user);
 assert.equal((await verification(user,'image',entry.check.id)).path,selfie);
 entry.check.expires=Date.now()-1000;
 await db.hset(key,{[user]:entry});
 await sweep();
 assert(!await present(selfie));assert(!(await db.hget(key,user)).check);
 console.log('Selfie, EXIF, access controls, expired review and cleanup passed');
 const progress=id+':progress';
 const api=(i,...args)=>call(room,tokens[i],...args);
 const upload=i=>api(i,'PATCH',{action:'photo',image:images[i],consent:true});
 const read=i=>api(i,'GET',{}, {photo:'1'});
 for(const i of [0,1])assert.equal((await api(i,'PUT',{pledge:true})).code,200);
 assert.equal((await upload(0)).code,400);
 await db.hset(progress,{start:Date.now()-8*86400000,qualified:Date.now()-6*86400000,days:4});
 assert.equal((await upload(0)).code,200);
 const a=await db.hget(progress,'photoa');assert(a);files.add(a);
 await access(a);
 for(const i of [0,1])assert.equal((await read(i)).code,403);
 assert.equal((await upload(1)).code,200);
 const b=await db.hget(progress,'photob');assert(b);files.add(b);
 await Promise.all([0,1].map(async i=>{
 const r=await read(i);
 assert.equal(r.code,200);assert.match(r.headers['Cache-Control'],/no-store/);
 assert(r.data.equals(await downloadPhoto(i?a:b)));
 }));
 console.log('Early upload denied, one-sided access denied, mutual exchange correct');
 await db.hset(progress,{revealed:Date.now()-7*86400000-1});
 assert.equal((await read(1)).code,403);
 await sweep();
 for(const p of [a,b])assert(!await present(p));
 console.log('Expired exchange denied and both objects removed');
 // Replay with fresh test images and a due queue item, without any intervening reads.
 await db.hdel(progress,'revealed');
 assert.equal((await upload(0)).code,200);
 const single=await db.hget(progress,'photoa');files.add(single);
 assert(Number(await db.zscore(queue,single))>Date.now()+6*86400000);
 await db.zadd(queue,{member:single,score:Date.now()-1});
 await sweep();
 assert(!await present(single));
 console.log('Unmatched upload cleaned without chat activity');
 await db.hdel(progress,'photoa','uploada');
 for(const i of [0,1])assert.equal((await upload(i)).code,200);
 const paths=await Promise.all(['photoa','photob'].map(k=>db.hget(progress,k)));
 paths.forEach(p=>files.add(p));
 assert.equal((await read(0)).code,200);
 assert.equal((await api(0,'DELETE')).data.status,'ended');
 assert.equal((await read(1)).code,403);
 for(const p of paths)assert(!await present(p));
 console.log('Leave stopped access and deleted both objects');
}finally{
 const queued=await db.zrange(queue,0,-1);
 for(const p of new Set([...files,...queued]))if(await present(p))await removePhoto(p);
 await db.del(key,queue,...(id?['',':progress',':consent',':study',':chat',':seq',':ids'].map(k=>id+k):[]));
 await Promise.all(members.map(c=>c.auth.signOut({scope:'local'})));
}
