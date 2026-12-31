import {Redis} from '@upstash/redis';
import {randomUUID} from 'node:crypto';
import {getGmailTransporter} from './gmail-smtp.js';
import {getAdminClient} from './server-auth.js';
import {roundKey, ensureRound} from './eros-store.js';
import {invitation} from './eros-invites.js';

export function readyMailer(){
  if(process.env.EROS_EMAIL_ENABLED!=='true' || process.env.SITE_MODE==='classic')return null;
  const origin=process.env.NEXT_PUBLIC_SITE_URL;
  try {invitation(origin);}catch{return null;}
  const smtp=getGmailTransporter();
  if(!smtp)return null;
  return {
    origin,
    async getUser(id){
      const {data,error}=await getAdminClient().auth.admin.getUserById(id);
      if(error)throw error;
      return data.user;
    },
    async send(mail){
      const info=await smtp.sendMail({...mail,from:process.env.GMAIL_USER});
      if(!info.accepted?.length)throw Error('No SMTP confirmation');
    }
  };
}

const claim=`
local root,room,box=unpack(KEYS)
if redis.call('EXISTS',room)==1 or redis.call('HLEN',room..':consent')~=2
 or redis.call('HEXISTS',root,ARGV[1])==0 or redis.call('HEXISTS',root,ARGV[2])==0 then return 0 end
if ARGV[4]=='retry' then
  if redis.call('HGET',box,ARGV[1])~='failed' then return 0 end
  redis.call('HDEL',box,ARGV[1])
end
return redis.call('HSETNX',box,ARGV[1],ARGV[3])
`;

export async function notifyReady(ctx,mailer,db=Redis.fromEnv(),retry=false){
  if(ctx.test || !mailer)return;
  const {key,room,pair}=ctx,box=key+':ready-mail';
  const link=new URL('/login?redirect=/',mailer.origin);
  await Promise.all(pair.map(async(member,i)=>{
    if(!await db.eval(claim,[key,room,box],[member,pair[1-i],randomUUID(),retry?'retry':'new']))return;
    let sending=false;
    try{
      const user=await mailer.getUser(member.slice(5));
      if(!user?.email_confirmed_at || !user.email || user.app_metadata?.eros_test_pair ||
        'user:'+user.id!==member || Date.parse(user.banned_until)>Date.now() ||
        await db.exists(room) || await db.hlen(room+':consent')!==2 ||
        !await db.hexists(key,member) || !await db.hexists(key,pair[1-i])){
        await db.hset(box,{[member]:'skipped'});
        return;
      }
      sending=true;
      await mailer.send({to:user.email,subject:'月下配對 · 你哋可以開始傾偈喇',
        text:['你哋都確認想認識對方，聊天室已經準備好。','用報名時嘅帳戶登入，試下由今日一件小事開始。',link.href,'Black Cat Under The Moon'].join('\n\n')});
      await db.hset(box,{[member]:'sent'});
    }catch(e){
      const failed=!sending || ['EAUTH','EENVELOPE','ECONNECTION'].includes(e.code) || e.responseCode>=400;
      await db.hset(box,{[member]:failed?'failed':'review'});
    }
  }));
}

export async function readyStats(retry=false,mailer=null,db=Redis.fromEnv()){
  await ensureRound();
  const key=roundKey(),box=key+':ready-mail';
  if(retry && mailer){
    const previous=await db.hgetall(box)||{};
    const pairs=await db.hget(key,'batch')||[];
    const jobs=pairs.map((pair,i)=>({pair,key,room:key+':pair:'+i}))
      .filter(ctx=>ctx.pair.some(member=>previous[member]==='failed'));
    await Promise.all(jobs.slice(0,2).map(ctx=>notifyReady(ctx,mailer,db,true)));
  }
  const states=Object.values(await db.hgetall(box)||{});
  const count=s=>states.filter(v=>v===s).length;
  return {sent:count('sent'),failed:count('failed'),review:states.length-count('failed')-count('sent')-count('skipped')};
}
