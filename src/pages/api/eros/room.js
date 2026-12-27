import {chatContext,chatBatch,warmChat} from '../../../lib/moon-fast.js';
import {Redis} from '@upstash/redis';
import {moonUser,throttle} from '../../../lib/moon-access.js';
import {uploadPhoto,downloadPhoto,sweepPhotos,removePhoto} from '../../../lib/moon-media.js';
import {containsContact} from '../../../lib/eros-contact.js';
import {findRoom,roomAction,chatScript} from '../../../lib/eros-room.js';

export const config={maxDuration:60,api:{bodyParser:{sizeLimit:'3mb'}}};

function stream(res,ctx,verify) {
  return new Promise(resolve=>{
    const sub=Redis.fromEnv().subscribe(ctx.room+':updates');
    res.setHeader('Content-Type','text/event-stream');
    res.setHeader('X-Accel-Buffering','no');
    res.flushHeaders();
    const wake=()=>{if(!res.destroyed && !res.writableEnded) res.write('data: refresh\n\n');};
    const ping=setInterval(wake,20000);
    const timeout=setTimeout(close,50000);
    // Refresh only while the stream is open. Stagger renewals across clients.
    const renewal=setInterval(async()=>{
      try{
        const next=await verify(true);
        if(next.ctx?.room!==ctx.room || next.ctx.side!==ctx.side)close();
      }catch{close();}
    },6000+Math.random()*1000);
    let stopped=false;
    function close(){
      if(stopped) return;
      stopped=true;
      clearInterval(ping);
      clearInterval(renewal);
      clearTimeout(timeout);
      sub.unsubscribe().catch(()=>{});
      if(!res.destroyed) res.end();
      resolve();
    }
    let delivery=Promise.resolve();
    sub.on('message',({channel,message})=>{
      delivery=delivery.then(async()=>{
        if(stopped || channel!==ctx.room+':updates')return;
        if(!Number.isSafeInteger(message?.seq))return wake();
        const current=await verify();
        if(current.ctx?.room!==ctx.room || current.ctx.side!==ctx.side)return close();
        if(!stopped && !res.destroyed && !res.writableEnded)
          res.write('data: '+JSON.stringify(message)+'\n\n');
      }).catch(close);
    });
    sub.on('subscribe',wake);
    sub.on('error',close);
    res.once('close',close);
    if(res.destroyed) close();
  });
}

export default async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store, no-transform');
  const allowed=['daily','compare','extend','note','undo','decline','choice','survey','report','block','withdrawStudy','photo'];
  const action=req.method==='PATCH' && allowed.includes(req.body?.action)?req.body.action:
    {GET:req.query.photo==='1'?'download':'read',PUT:'accept',POST:'send',DELETE:'leave'}[req.method];
  if(!action) return res.status(405).end();
  try {
    const fast=action==='send'||action==='read';
    if(fast)warmChat(chatScript).catch(()=>{});
    const verify=(renew=false)=>chatContext(req,async()=>{
      const account=await moonUser(req);
      return {user:{id:account.id},ctx:await findRoom(account)};
    },fast,renew);
    const {user,ctx}=await verify();
    if(!ctx) return res.status(403).json({error:'呢個帳戶未有配對'});
    const text=typeof req.body?.text==='string'?req.body.text.trim():'';
    let id=typeof req.body?.id==='string'?req.body.id:'';
    const invalid=()=>res.status(400).json({error:'請檢查填寫內容或選項'});
    if(action==='accept' && req.body?.pledge!==true) return invalid();
    if(action==='note' && (text.length>160 || containsContact(text))) return invalid();
    if(action==='report' && (!['騷擾','冒認','詐騙','不當內容','其他'].includes(text)||!/^\d{0,12}$/.test(id))) return invalid();
    if(action==='daily' && (!/^\d{1,8}$/.test(id)||!text||text.length>160||containsContact(text)))
      return res.status(400).json({error:'請填寫 1 至 160 字，避免提及 IG 或 Telegram。'});
    if(action==='compare' && !['yes','no'].includes(text))return invalid();
    if(action==='choice' && !['yes','later'].includes(text)) return invalid();
    if(action==='survey' && (!['third','before','after'].includes(id)||!/^([1-5]{3}|skip)$/.test(text))) return invalid();
    const after=Number(req.query.after || 0);
    const before=Number(req.query.before ?? 0);
    if(!Number.isSafeInteger(after)||after<0) return invalid();
    if(req.query.before!==undefined && (action!=='read'||req.query.stream||req.query.after!==undefined||
      !Number.isSafeInteger(before)||before<1))return invalid();
    if(action==='send'){
      if(!text||text.length>500||containsContact(text)) return res.status(422).json({error:'請勿提及 IG 或 Telegram。'});
      if(typeof id!=='string'||!/^[a-f0-9-]{36}$/i.test(id)) return res.status(400).json({error:'訊息編號無效'});
    }
    if(action==='read' && req.query.stream==='1') return await stream(res,ctx,verify);
    if(action==='photo'){
      if(req.body?.consent!==true || await throttle(user,'photo',5)) return invalid();
      const check=await roomAction(ctx,'read',{after:Number.MAX_SAFE_INTEGER});
      if(!check.journey?.eligible || check.journey.declined || check.journey.revealed) return invalid();
      id=await uploadPhoto(req.body.image,'reveal');
    }
    const data=await roomAction(ctx,action,{id,text,after,before,prompt:req.body?.prompt===true},fast?chatBatch:undefined);
    if(action==='photo' && (data.denied || data.status!=='active')) await removePhoto(id);
    if(['photo','undo','decline','block','leave'].includes(action)) await sweepPhotos().catch(()=>{});
    if(action==='download'){
      if(!data.path) return res.status(403).end();
      const bytes=await downloadPhoto(data.path);
      if((await roomAction(ctx,'download')).path!==data.path) return res.status(403).end();
      res.setHeader('Content-Type','image/jpeg');
      return res.send(bytes);
    }
    if(data.limited) return res.status(429).json({error:'請稍後再傳送'});
    if(data.denied && action==='daily')return res.status(409).json({error:'題目已更新，或者你已經交咗答案。請重新整理。'});
    if(data.denied) return res.status(409).json({error:'目前未符合操作條件，請重新整理。'});
    return res.json(data);
  } catch(e){
    if(res.headersSent) return res.end();
    res.status(e.status===401?401:e.status===403?403:503).json({error:'連線失敗，請重新登入或稍後重試。'});
  }
}
