import {createHash} from 'node:crypto';
import {Redis} from '@upstash/redis';
import {roundKey, ensureRound} from './eros-store.js';

const sessions=new Map();
// Cache only verified identities and their immutable room assignment. No tokens,
// message data or consent state. Sensitive actions always call the authority.
export async function chatContext(req,load,fast,renew=false,retain){
  await ensureRound();
  const header=req.headers.authorization;
  if(!header?.startsWith('Bearer '))return load();
  const key=roundKey()+':'+createHash('sha256').update(header).digest('hex');
  const hit=sessions.get(key);
  if(!fast){sessions.delete(key);return load();}
  if(!renew && hit?.until>Date.now()){
    // Start renewal while the current authorization is still valid. Never serve
    // expired entries. The handler keeps the request alive through completion.
    if(retain && !hit.pending && hit.until-Date.now()<6000){
      retain(chatContext(req,load,true,true).catch(()=>{}));
    }
    return hit.value;
  }
  if(hit?.pending)return hit.pending;
  let exp;
  try{
    exp=Number(JSON.parse(Buffer.from(header.split('.')[1],'base64url')).exp)*1000;
  }catch{return load();}
  if(!Number.isFinite(exp))return load();
  const entry=hit||{};
  if(!hit && sessions.size>=128)sessions.delete(sessions.keys().next().value);
  sessions.set(key,entry);
  entry.pending=load().then(value=>{
    if(exp<=Date.now())throw Object.assign(Error('Expired'),{status:401});
    if(value.ctx){
      entry.value=value;
      entry.until=Math.min(exp,Date.now()+10000);
    }else if(sessions.get(key)===entry)sessions.delete(key);
    return value;
  }).catch(error=>{
    if(sessions.get(key)===entry)sessions.delete(key);
    throw error;
  }).finally(()=>{delete entry.pending;});
  return entry.pending;
}

// Coalesce concurrent Redis REST calls in this instance. Each request still has
// its own atomic Lua check. Never retry failed writes under a different ID.
let cached;
export function warmChat(script){
  if(!cached || cached.script!==script){
    const entry={script,sha:Redis.fromEnv().scriptLoad(script)};
    cached=entry;
    entry.sha.catch(()=>{if(cached===entry)cached=null;});
  }
  return cached.sha;
}
let pending=[];
let timer;
async function flush(){
  clearTimeout(timer);
  const work=pending;
  pending=[];
  try{
    const pipe=Redis.fromEnv().pipeline();
    const sha=await warmChat(work[0].params[0]);
    for(const {params:[,keys,args]} of work)pipe.evalsha(sha,keys,args);
    const results=await pipe.exec({keepErrors:true});
    work.forEach(({resolve,reject,params},i)=>{
      const item=results[i];
      if(item?.error && /NOSCRIPT/i.test(String(item.error))){
        cached=null;
        Redis.fromEnv().eval(...params).then(resolve,reject);
        return;
      }
      if(!item || item.error)reject(new Error('Chat action failed'));
      else resolve(item.result);
    });
  }catch(e){for(const job of work)job.reject(e);}
}
export const chatBatch={
  eval(...params){
    return new Promise((resolve,reject)=>{
      pending.push({params,resolve,reject});
      if(pending.length===1)timer=setTimeout(flush,2);
      if(pending.length>=10)void flush();
    });
  }
};
