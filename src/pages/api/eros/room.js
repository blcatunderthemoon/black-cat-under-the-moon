import {viewerCode,recordSignal} from '../../../lib/moon-photo-events.js';
import {chatContext,chatBatch,warmChat} from '../../../lib/moon-fast.js';
import {readyMailer,notifyReady} from '../../../lib/moon-ready.js';
import {broadcast,inbox,prepareRelay} from '../../../lib/moon-realtime.js';
import {moonUser,throttle} from '../../../lib/moon-access.js';
import {uploadPhoto,downloadPhoto,sweepPhotos,removePhoto} from '../../../lib/moon-media.js';
import {containsContact} from '../../../lib/eros-contact.js';
import {findRoom,roomAction,chatScript} from '../../../lib/eros-room.js';
import {skipEnrollmentRound, syncEnrollment} from '../../../lib/eros-store.js';

export const config={maxDuration:60,api:{bodyParser:{sizeLimit:'3mb'}}};

export default async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store, no-transform');
  const allowed=['photoSignal','feature','exitReason','daily','compare','extend','note','undo','decline','choice','survey','report','block','withdrawStudy','photo'];
  const action=req.method==='PATCH' && allowed.includes(req.body?.action)?req.body.action:
    {GET:req.query.photo==='1'?'download':'read',PUT:'accept',POST:'send',DELETE:'leave'}[req.method];
  if(!action) return res.status(405).end();
  try {
    const fast=action==='send'||action==='read'||action==='feature';
    if(fast)warmChat(chatScript).catch(()=>{});
    let renewal;
    const verify=(renew=false)=>chatContext(req,async()=>{
      const account=await moonUser(req);
      return {user:{id:account.id},ctx:await findRoom(account)};
    },fast,renew,action==='send'?promise=>{renewal=promise;}:undefined);
    const start=performance.now();
    const {user,ctx}=await verify();
    const verified=performance.now();
    if(!ctx) return res.status(403).json({error:'呢個帳戶未有配對'});
    if(action==='photoSignal'){
      const type=req.body.type;
      if(!['capture','record'].includes(type))return res.status(400).end();
      if(await throttle(user,'photoSignal',6))return res.status(429).end();
      if(!(await roomAction(ctx,'download')).path)return res.status(403).end();
      await recordSignal(ctx,type);
      return res.status(204).end();
    }
    const text=typeof req.body?.text==='string'?req.body.text.trim():'';
    let id=typeof req.body?.id==='string'?req.body.id:'';
    const invalid=()=>res.status(400).json({error:'請檢查填寫內容或選項'});
    if(['feature','exitReason'].includes(action)){
      if(Object.keys(req.body).some(k=>!['id','action'].includes(k)))return invalid();
      if(action==='feature'?!/^(topicOpen|topicSwap|topicInsert|reportOpen|reportExpand|report(?:Life|Talk|Care)(?:Same|Different)|reportInsert|dailyOpen|appOpen)$/.test(id):!/^r(?:[1-9]|10)$/.test(id))return invalid();
      const result=await roomAction(ctx,action,{id},fast?chatBatch:undefined);
      if(result.denied)return res.status(409).json({error:'目前未能提交研究資料。'});
      return res.json({ok:true});
    }
    if(action==='accept' && req.body?.pledge!==true) return invalid();
    if(action==='note' && (text.length>160 || containsContact(text))) return res.status(400).json({error:'最多 160 字，避免提及 IG、Telegram 或 @帳號。'});
    if(action==='report' && (!['騷擾','冒認','詐騙','不當內容','其他'].includes(text)||!/^\d{0,12}$/.test(id))) return invalid();
    if(action==='daily' && (!/^\d{1,8}$/.test(id)||!text||text.length>160||containsContact(text)))
      return res.status(400).json({error:'請填寫 1 至 160 字，避免提及 IG、Telegram 或 @帳號。'});
    if(action==='compare' && !['yes','no'].includes(text))return invalid();
    if(action==='choice' && !['yes','later'].includes(text)) return invalid();
    if(action==='survey' && (!['third','before','after'].includes(id)||!(id==='third'?/^([1-5]{3}[0-5]?|skip)$/:/^([1-5]{3}|skip)$/).test(text))) return invalid();
    const after=Number(req.query.after || 0);
    const before=Number(req.query.before ?? 0);
    if(!Number.isSafeInteger(after)||after<0) return invalid();
    if(req.query.before!==undefined && (action!=='read'||req.query.stream||req.query.after!==undefined||
      !Number.isSafeInteger(before)||before<1))return invalid();
    if(action==='send'){
      if(!text||text.length>500||containsContact(text)) return res.status(422).json({error:'請勿提及 IG、Telegram 或 @帳號。'});
      if(typeof id!=='string'||!/^[a-f0-9-]{36}$/i.test(id)) return res.status(400).json({error:'訊息編號無效'});
    }
    if(req.query.stream)return res.status(410).end();
    if(action==='photo'){
      if(req.body?.consent!==true || await throttle(user,'photo',5)) return invalid();
      const check=await roomAction(ctx,'read',{after:Number.MAX_SAFE_INTEGER});
      if(!check.journey?.eligible || check.journey.declined || check.journey.revealed) return invalid();
      id=await uploadPhoto(req.body.image,'reveal');
    }
    if(action==='send')prepareRelay(ctx);
    const leaving=action==='leave' || action==='block';
    if(leaving && !ctx.test) await syncEnrollment(user.id);
    const data=await roomAction(ctx,action,{id,text,after,before,prompt:req.body?.prompt===true,source:req.body?.source},fast?chatBatch:undefined);
    if(leaving && !ctx.test) await skipEnrollmentRound(user.id);
    const written=performance.now();
    if(action==='photo' && (data.denied || data.status!=='active')) await removePhoto(id);
    if(['photo','undo','decline','block','leave'].includes(action)) await sweepPhotos().catch(()=>{});
    if(action==='download'){
      if(!data.path) return res.status(403).end();
      const bytes=await downloadPhoto(data.path);
      if((await roomAction(ctx,'download')).path!==data.path) return res.status(403).end();
      res.setHeader('Content-Type','image/jpeg');
      res.setHeader('X-Moon-Viewer',viewerCode(ctx));
      return res.send(bytes);
    }
    if(data.limited) return res.status(429).json({error:'請稍後再傳送'});
    if(data.denied && action==='daily')return res.status(409).json({error:'題目已更新，或者你已經交咗答案。請重新整理。'});
    if(data.denied) return res.status(409).json({error:'目前未符合操作條件，請重新整理。'});
    if(action==='read' && !before && data.status!=='ended')data.topic=inbox(ctx,ctx.side);
    // Redis is authoritative. A failed delivery must not turn a committed send into an error.
    if(data.status==='active' && (action==='accept'||(action==='read' && !before && !after && !req.query.idle)))prepareRelay(ctx);
    const route=await broadcast(ctx,action,data,id).catch(err=>{
      const reason=err.status || (err.name==='TimeoutError'?'timeout':'network');
      console.warn('Realtime delivery unavailable',action,reason,Math.round(performance.now()-written));
    });
    if(ctx.test && action==='send')res.setHeader('Server-Timing',
      'auth;dur='+Math.round(verified-start)+',redis;dur='+Math.round(written-verified)+',push;dur='+Math.round(performance.now()-written));
    if(ctx.test && action==='send')res.setHeader('X-Moon-Transport',route||'failed');
    if(renewal)await renewal;
    if(!ctx.test && ['read','accept'].includes(action)){
      if(data.status==='invited'||data.status==='waiting')data.notify=!!readyMailer();
      if(action==='accept' && data.status==='active'){
        await notifyReady(ctx,readyMailer()).catch(()=>console.warn('Chat email dispatch unavailable'));
      }
    }
    return res.json(data);
  } catch(e){
    if(res.headersSent) return res.end();
    res.status(e.status===401?401:e.status===403?403:503).json({error:'連線失敗，請重新登入或稍後重試。'});
  }
}
