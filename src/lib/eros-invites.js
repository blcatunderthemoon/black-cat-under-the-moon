import {Redis} from '@upstash/redis';
import {randomUUID} from 'node:crypto';
import {roundKey, ensureRound} from './eros-store.js';

export function invitation(origin) {
  const site=new URL(origin);
  if(site.protocol!=='https:' || site.username || site.password) throw Error('Invalid public site');
  const link=new URL('/login',site);
  link.searchParams.set('redirect','/?invite=1');
  return {
    subject:'月下配對 · 有一位新朋友想介紹俾你',
    text:['你好，','多謝你同我哋分享你嘅生活同對關係嘅期望。根據你哋兩個今期填嘅問卷，我哋為你搵到一位互相符合條件嘅朋友。','用報名時嘅帳戶登入，睇完對方同意公開嘅摘要，再決定今次適唔適合。雙方都有興趣，就開始對話。',link.href,'你可以揀「今次唔適合」，亦可以隨時退出。請勿直接回覆呢封電郵。','Black Cat Under The Moon'].join('\n\n'),
  };
}

// A send with an unknown SMTP outcome stays locked for manual review.
const claim=`
local root,box=KEYS[1],KEYS[2]
local member,other,room,side,lease=unpack(ARGV)
if redis.call('HEXISTS',root,member)==0 or redis.call('HEXISTS',root,other)==0
 or redis.call('EXISTS',room)==1 or redis.call('HEXISTS',room..':consent',side)==1 then return 0 end
return redis.call('HSETNX',box,member,lease)
`;

export async function sendInvites({getUser,send,origin,db=Redis.fromEnv(),size=4}) {
  const msg=invitation(origin);
  await ensureRound();
  const key=roundKey(),box=key+':outbox';
  const pairs=await db.hget(key,'batch') || [];
  const previous=await db.hgetall(box) || {};
  const jobs=pairs.flatMap((pair,index)=>pair.map((member,i)=>({member,other:pair[1-i],index,side:i?'b':'a'})))
    .filter(j=>!previous[j.member]);
  const slice=jobs.slice(0,size);
  await Promise.all(slice.map(async ({member,other,index,side})=>{
    const room=key+':pair:'+index;
    const lease=randomUUID();
    if(!await db.eval(claim,[key,box],[member,other,room,side,lease])){
      if(!await db.hexists(box,member)) await db.hsetnx(box,member,'skipped');
      return;
    }
    let sending=false;
    try {
      const user=await getUser(member.slice(5));
      if(!user?.email_confirmed_at || !user.email || user.app_metadata?.eros_test_pair ||
         'user:'+user.id!==member || Date.parse(user.banned_until)>Date.now() ||
         !await db.hexists(key,member) || !await db.hexists(key,other) || await db.exists(room) ||
         await db.hexists(room+':consent',side)){
        await db.hset(box,{[member]:'skipped'});
        return;
      }
      sending=true;
      await send({...msg,to:user.email});
      await db.eval(`
        redis.call('HSET',KEYS[1],ARGV[1],'sent')
        local other=redis.call('HGET',KEYS[1],ARGV[2])
        if other=='sent' or redis.call('HEXISTS',KEYS[2]..':consent',ARGV[4])==1 then
          redis.call('HSETNX',KEYS[2]..':progress','notified',ARGV[3])
          redis.call('HSETNX',KEYS[2]..':ops','created',ARGV[3])
          redis.call('HSETNX',KEYS[2]..':ops','metricV',2)
          redis.call('HSETNX',KEYS[2]..':ops','notified',ARGV[3])
          redis.call('EXPIRE',KEYS[2]..':ops',7776000)
        end
        return 1`,[box,room],[member,other,Date.now(),side==='a'?'b':'a']);
    } catch(e) {
      const definite=!sending || ['EAUTH','EENVELOPE','ECONNECTION'].includes(e.code) || e.responseCode>=400;
      await db.hset(box,{[member]:definite?'failed':'review'});
    }
  }));
  const values=Object.values(await db.hgetall(box)||{});
  const sent=values.filter(x=>x==='sent').length,skipped=values.filter(x=>x==='skipped').length;
  const failed=values.filter(x=>x==='failed').length;
  return {sent,skipped,failed,review:values.length-sent-skipped-failed,remaining:pairs.length*2-values.length};
}

export async function retryFailures(){
  await ensureRound();
  await Redis.fromEnv().eval(`
    local items=redis.call('HGETALL',KEYS[1])
    for i=1,#items,2 do
      if items[i+1]=='failed' then redis.call('HDEL',KEYS[1],items[i]) end
    end
    return 1`,[roundKey()+':outbox'],[]);
}
