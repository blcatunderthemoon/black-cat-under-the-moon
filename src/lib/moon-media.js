import {randomUUID} from 'node:crypto';
import sharp from 'sharp';
import {Redis} from '@upstash/redis';
import {getAdminClient} from './server-auth.js';
import {roundKey, ensureRound} from './eros-store.js';

function bucket(path){
  if(!/^(check|reveal)-[a-f0-9-]{36}\.jpg$/.test(path)) throw Error('Invalid image key');
  return getAdminClient().storage.from(path.startsWith('check-')?'moon-check-001':'moon-reveal-001');
}
export async function uploadPhoto(data,kind){
  if(typeof data!=='string'||!data.startsWith('data:image/jpeg;base64,')||data.length>2800000) throw Error('Invalid JPEG');
  const source=sharp(Buffer.from(data.split(',')[1],'base64'),{limitInputPixels:16000000,failOn:'warning'});
  const info=await source.metadata();
  if(info.format!=='jpeg'||Math.min(info.width,info.height)<100) throw Error('Invalid photo');
  const size=kind==='check'?640:1280;
  const bytes=await source.rotate().resize(size,size,{fit:'inside',withoutEnlargement:true}).jpeg({quality:82}).toBuffer();
  const path=kind+'-'+randomUUID()+'.jpg';
  // Register cleanup before upload so an interrupted request cannot orphan a file.
  await ensureRound();
  await Redis.fromEnv().zadd(roundKey()+':garbage',{score:Date.now()+600000,member:path});
  const {error}=await bucket(path).upload(path,bytes,{contentType:'image/jpeg',cacheControl:'0',upsert:false});
  if(error) throw error;
  return path;
}
export async function downloadPhoto(path){
  const {data,error}=await bucket(path).download(path);
  if(error) throw error;
  return Buffer.from(await data.arrayBuffer());
}
export async function removePhoto(path){
  await ensureRound();
  const {error}=await bucket(path).remove([path]);
  if(error) throw error;
  await Redis.fromEnv().zrem(roundKey()+':garbage',path);
}
export async function sweepPhotos(){
  await ensureRound();
  const db=Redis.fromEnv(),key=roundKey();
  const due=await db.zrange(key+':garbage',0,Date.now(),{byScore:true,offset:0,count:50});
  const results=await Promise.allSettled(due.map(removePhoto));
  const remaining=await db.zcount(key+':garbage',0,Date.now());
  return {remaining,failed:results.filter(r=>r.status==='rejected').length};
}
