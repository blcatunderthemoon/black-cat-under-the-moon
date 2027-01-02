import {createHmac} from 'node:crypto';
import {Redis} from '@upstash/redis';
import {roundKey} from './eros-store.js';

export function viewerCode(ctx){
  return createHmac('sha256',process.env.SUPABASE_SERVICE_ROLE_KEY)
    .update('moon-photo-v1:'+ctx.room+':'+ctx.side).digest('hex').slice(0,12).toUpperCase();
}

// Two 15-day buckets. Each expires at the end of the following bucket.
const span=15*86400000;
const key=(i,round=roundKey())=>round+':photo-alerts:'+i;
export async function recordSignal(ctx,type){
  if(ctx.test)return;
  const at=Date.now(),i=Math.floor(at/span),code=viewerCode(ctx);
  await Redis.fromEnv().eval(`
    if redis.call('SET',KEYS[2],'1','EX',10,'NX') then
      redis.call('LPUSH',KEYS[1],ARGV[1])
      redis.call('LTRIM',KEYS[1],0,99)
      redis.call('PEXPIREAT',KEYS[1],ARGV[2])
    end
    return 1`,[key(i,ctx.key),key(i,ctx.key)+':'+code+':'+type],[JSON.stringify({at,code,type}),(i+2)*span]);
}
export async function recentSignals(){
  const i=Math.floor(Date.now()/span),db=Redis.fromEnv();
  const rows=await db.pipeline().lrange(key(i),0,99).lrange(key(i-1),0,99).exec();
  return rows.flat().map(row=>typeof row==='string'?JSON.parse(row):row).slice(0,100);
}
