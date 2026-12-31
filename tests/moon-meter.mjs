import env from '@next/env';
import {Redis} from '@upstash/redis';
import {randomUUID} from 'node:crypto';
import {roomAction} from '../src/lib/eros-room.js';
import {roundKey} from '../src/lib/eros-store.js';
env.loadEnvConfig(process.cwd());
process.env.VERCEL_ENV='qa-'+randomUUID();
const db=Redis.fromEnv(),key=roundKey(),room=key+':pair:0',pair=['user:a','user:b'];
const totals={};
const meter={eval:async(script,keys,args)=>{
 const wrapped=`local n=0
 local function cmd(...) n=n+1 return redis.call(...) end
 local function pcmd(...) n=n+1 return redis.pcall(...) end
 local function run()
 ${script.replaceAll('redis.call(','cmd(').replaceAll('redis.pcall(','pcmd(')}
 end
 local result=run()
 return cjson.encode({n=n,result=cjson.decode(result)})`;
 const {n,result}=await db.eval(wrapped,keys,args);
 (totals[args[1]]??=[]).push(n+2); // findRoom HGET + EVAL
 return result;
}};
try{
 const data={answers:{interests:'睇戲'},research:true,studyVersion:2};
 await db.hset(key,{rules:{prompts:true},'user:a':data,'user:b':data});
 await db.hset(room+':consent',{a:1,b:1});
 for(let i=0;i<4;i++){
 const ctx={key,room,pair,side:i%2?'a':'b'};
 await roomAction(ctx,'send',{id:randomUUID(),text:'合成訊息',after:i},meter);
 await roomAction(ctx,'read',{after:i},meter);
 await roomAction(ctx,'read',{after:i+1},meter);
 }
 console.log(totals);
}finally{
 await db.del(key,...[':consent',':seq',':study',':progress',':chat',':ids',':rate:a',':rate:b'].map(s=>room+s));
}
