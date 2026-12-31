import {getAdminClient,requireUser} from './server-auth.js';
import {Redis} from '@upstash/redis';
import {roundKey, ensureRound} from './eros-store.js';

export async function moonUser(req) {
  const user=await requireUser(req);
  const {data,error}=await getAdminClient().from('profiles').select('status').eq('id',user.id).maybeSingle();
  if(error) throw error;
  if(!user.email_confirmed_at || ['deleted','suspended'].includes(data?.status) || Date.parse(user.banned_until)>Date.now())
    throw Object.assign(Error('Unavailable account'),{status:403});
  return user;
}

export async function throttle(user,action,limit=10){
  await ensureRound();
  const count=await Redis.fromEnv().eval("local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],60) end; return n",
    [roundKey()+':rate:'+action+':'+user.id],[]);
  return count>limit;
}
