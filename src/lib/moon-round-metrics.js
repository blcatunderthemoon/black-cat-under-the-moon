import {hideSmallChannels,normalizeChannel} from './moon-channel.js';

const hour=3600000,day=hour*24;
export const ROUND_ID='001';
export const METRIC_V=2;

const time=v=>{
  const n=Number(v);
  return Number.isSafeInteger(n) && n>0 ? n : 0;
};
const seen=(stamp,asOf)=>time(stamp)>0 && time(stamp)<=asOf;
const age=(stamp,asOf)=>seen(stamp,asOf)?asOf-time(stamp):null;

export function hongKongDay(ts){
  return Math.floor((time(ts)+28800000)/day);
}
export function sameHongKongDay(a,b){
  return time(a)>0 && time(b)>0 && hongKongDay(a)===hongKongDay(b);
}
export function fourthInOriginalWindow(start,fourthAt,days=7){
  const from=time(start),at=time(fourthAt);
  return from>0 && at>=from && at<=from+days*day;
}

export function card({key,label,n=0,denominator=0,pending=0,missing=0,unit,window,as_of,note}){
  const den=Number(denominator)||0;
  const hit=Number(n)||0;
  return {
    key,label,n:hit,denominator:den,pending:Number(pending)||0,missing:Number(missing)||0,
    unit,window,as_of,
    rate:den?hit/den:null,
    display:den?hit+' / '+den:'未有樣本',
    note:note||undefined,
  };
}

export function parseResearchQuery(query={}, {round=ROUND_ID,now=Date.now()}={}){
  const metric=query.metric_v==null || query.metric_v===''?METRIC_V:Number(query.metric_v);
  if(metric!==1 && metric!==2) return {error:'請檢查輪次、截止時間或版本'};
  const asked=query.round==null || query.round===''?round:String(query.round);
  if(asked!==round) return {error:'請檢查輪次、截止時間或版本'};
  const mode=query.mode==null || query.mode===''?'free':String(query.mode);
  if(mode!=='free' && mode!=='paid') return {error:'請檢查輪次、截止時間或版本'};
  let cutoff=now;
  if(query.cutoff!=null && query.cutoff!==''){
    cutoff=Number(query.cutoff);
    if(!Number.isSafeInteger(cutoff) || cutoff<=0 || cutoff>now+60000)
      return {error:'請檢查輪次、截止時間或版本'};
    cutoff=Math.min(cutoff,now);
  }
  return {metric_v:metric,round:asked,mode,cutoff};
}

function clip(stamp,asOf){
  return seen(stamp,asOf)?time(stamp):0;
}

export function normalizePair(raw={},asOf=Date.now()){
  const ops=raw.ops||{};
  const progress=raw.progress||{};
  const study=raw.study||{};
  const observed=!!(time(ops.created) || time(ops.metricV)===METRIC_V || ops.metricV==='2');
  const notified=clip(ops.notified||progress.notified,asOf);
  const acceptA=clip(ops.acceptA||raw.acceptA,asOf);
  const acceptB=clip(ops.acceptB||raw.acceptB,asOf);
  const mutual=clip(ops.mutualAccepted||(acceptA&&acceptB?Math.max(acceptA,acceptB):0),asOf);
  const unlocked=clip(ops.unlocked||raw.unlocked,asOf);
  const firstA=clip(ops.firstA||progress.firsta,asOf);
  const firstB=clip(ops.firstB||progress.firstb,asOf);
  const firstMessage=clip(ops.firstMessage||(firstA&&firstB?Math.min(firstA,firstB):firstA||firstB),asOf);
  const firstMutual=clip(ops.firstMutual||progress.start,asOf);
  const start=clip(ops.start||progress.start||firstMutual,asOf);
  const fourth=clip(ops.fourth,asOf);
  const ended=clip(ops.ended||raw.ended,asOf);
  const studyOk=raw.consented===true && time(study.schema2)>0 && asOf-time(study.schema2)<90*day;
  return {
    test:raw.test===true,
    observed,
    invited:raw.invited!==false,
    sentA:raw.sentA!==false && raw.invited!==false,
    sentB:raw.sentB!==false && raw.invited!==false,
    notified,
    seenA:clip(ops.seenA,asOf),
    seenB:clip(ops.seenB,asOf),
    acceptA,acceptB,mutual,unlocked,
    firstA,firstB,firstMessage,firstMutual,start,
    fourth:fourthInOriginalWindow(start,fourth)?fourth:0,
    fourthLate:clip(ops.fourthLate,asOf) || (fourth && !fourthInOriginalWindow(start,fourth)?fourth:0),
    ended,
    exitType:ops.exitType||study.exitType||'',
    leaveA:clip(ops.leaveA,asOf),
    leaveB:clip(ops.leaveB,asOf),
    consented:studyOk,
    studyOpened:studyOk?clip(study.opened,asOf):0,
    studyAccepted:studyOk?clip(study.accepted,asOf):0,
    studyReply:studyOk?clip(study.reply,asOf):0,
    studyFourth:studyOk?clip(study.fourthMutual,asOf):0,
    studyBothYes:studyOk?clip(study.bothYes,asOf):0,
    studyReveal:studyOk?clip(study.reveal,asOf):0,
  };
}

function inviteClosed(pair,asOf,inviteHours){
  if(pair.mutual || pair.ended) return true;
  if(!pair.notified) return false;
  return asOf>=pair.notified+inviteHours*hour;
}

function hideResearch(cards,sample){
  if(sample>=5) return cards;
  return cards.map(c=>({...c,n:null,denominator:null,pending:null,missing:null,rate:null,display:'樣本不足五對，已隱藏',hidden:true}));
}

export function freeRoundMetrics(input={}){
  const asOf=time(input.as_of)||Date.now();
  const inviteHours=Number(input.inviteHours)||24;
  const metric=input.metric_v===1?1:2;
  const mode=input.mode==='paid'?'paid':'free';
  const pairs=(input.pairs||[]).map(p=>p && Object.hasOwn(p,'observed') && p.ops==null?p:normalizePair(p,asOf)).filter(p=>!p.test)
    .map(p=>mode==='free' && p.mutual && !p.unlocked?{...p,unlocked:p.mutual}:p);
  const invitedPairs=pairs.filter(p=>p.invited && p.sentA && p.sentB);
  const eligible=Number(input.eligible)||0;
  const invitedPeople=Number.isInteger(input.invitedPeople)?input.invitedPeople:invitedPairs.length*2;
  const waitlist=Number.isInteger(input.waitlist)?input.waitlist:Math.max(0,eligible-invitedPeople);
  const observed=invitedPairs.filter(p=>p.observed);
  const missingOps=invitedPairs.length-observed.length;
  const closed=invitedPairs.filter(p=>inviteClosed(p,asOf,inviteHours));
  const pendingInvite=invitedPairs.length-closed.length;
  const mutual=closed.filter(p=>p.mutual);
  const unlocked=invitedPairs.filter(p=>p.unlocked);
  const missingUnlock=mutual.filter(p=>!p.unlocked && p.observed).length+mutual.filter(p=>!p.observed && !p.unlocked).length;
  const mature24=unlocked.filter(p=>age(p.unlocked,asOf)>=day);
  const pending24=unlocked.length-mature24.length;
  const hit24=mature24.filter(p=>p.firstMutual && p.firstMutual-p.unlocked<=day && p.firstMutual>=p.unlocked);
  const mature48=unlocked.filter(p=>age(p.unlocked,asOf)>=2*day);
  const silent48=mature48.filter(p=>!p.firstMutual || p.firstMutual>p.unlocked+2*day);
  const split48={
    none:silent48.filter(p=>!p.firstMessage).length,
    one:silent48.filter(p=>p.firstMessage && !p.firstMutual).length,
    left:silent48.filter(p=>p.ended && p.ended<=p.unlocked+2*day && !p.firstMutual).length,
  };
  const matureWeek=invitedPairs.filter(p=>p.firstMutual && age(p.firstMutual,asOf)>=7*day);
  const pendingWeek=invitedPairs.filter(p=>p.firstMutual && age(p.firstMutual,asOf)<7*day).length;
  const fourth=matureWeek.filter(p=>p.fourth && p.fourth>=p.firstMutual);
  const consented=invitedPairs.filter(p=>p.consented);
  const researchUnlock=consented.filter(p=>metric===1?p.studyAccepted:p.unlocked||p.studyAccepted);
  const research24base=researchUnlock.filter(p=>age(metric===1?p.studyAccepted:p.unlocked||p.studyAccepted,asOf)>=day);
  const research24hit=research24base.filter(p=>{
    const from=metric===1?p.studyAccepted:p.unlocked||p.studyAccepted;
    const reply=metric===1?p.studyReply:p.firstMutual||p.studyReply;
    return reply && from && reply-from<=day && reply>=from;
  });
  const researchWeek=consented.filter(p=>{
    const from=metric===1?p.studyReply:p.firstMutual||p.studyReply;
    return from && age(from,asOf)>=7*day;
  });
  const researchFourth=researchWeek.filter(p=>metric===1?false:p.fourth||p.studyFourth);
  const bothYes=consented.filter(p=>p.studyBothYes);
  const researchPending24=researchUnlock.length-research24base.length;
  const opsCards=[
    card({key:'supply',label:'有效供應覆蓋',n:invitedPeople,denominator:eligible,unit:'人',window:'截止時合資格',as_of:asOf}),
    card({key:'accept',label:'雙方接受率',n:mutual.length,denominator:closed.length,pending:pendingInvite,missing:0,unit:'對',window:'已到回應截止的有效邀請',as_of:asOf}),
    card({key:'ready',label:'就緒率',n:unlocked.length,denominator:mutual.length,missing:missingUnlock,unit:'對',window:'互相接受後',as_of:asOf,note:input.mode==='paid'?'收費輪就緒需付款檢查':'免費輪雙方接受後即可傳訊'}),
    card({key:'mutual24',label:'24h 首次雙向率',n:hit24.length,denominator:mature24.length,pending:pending24,missing:unlocked.filter(p=>!p.observed && !p.firstMutual).length,unit:'對',window:'解鎖後 24 小時',as_of:asOf}),
    card({key:'silent48',label:'48h 未開始',n:silent48.length,denominator:mature48.length,pending:unlocked.length-mature48.length,unit:'對',window:'解鎖後 48 小時',as_of:asOf}),
    card({key:'fourth',label:'四日交流率',n:fourth.length,denominator:matureWeek.length,pending:pendingWeek,missing:invitedPairs.filter(p=>p.firstMutual && !p.observed && !p.fourth).length,unit:'對',window:'首次雙向後原期 168 小時',as_of:asOf}),
  ];
  const researchCards=[
    ...hideResearch([
      card({key:'research24',label:metric===1?'24h 雙向（舊口徑）':'研究樣本 24h 雙向',n:research24hit.length,denominator:research24base.length,pending:researchPending24,unit:'對',window:metric===1?'接受後 24 小時':'解鎖後 24 小時',as_of:asOf}),
      card({key:'researchFourth',label:metric===1?'四日交流（舊資料未記錄）':'研究樣本四日交流',n:researchFourth.length,denominator:researchWeek.length,pending:consented.filter(p=>p.firstMutual && age(p.firstMutual,asOf)<7*day).length,unit:'對',window:'首次雙向後原期 168 小時',as_of:asOf,note:metric===1?'舊口徑用第 3／7 日，不計四日雙向':undefined}),
      card({key:'bothYes',label:'雙方想繼續',n:bothYes.length,denominator:consented.filter(p=>p.studyReveal).length,unit:'對',window:'換相後自願選擇',as_of:asOf}),
    ],consented.length),
    card({key:'coverage',label:'研究覆蓋',n:consented.length,denominator:invitedPairs.length,unit:'對',window:'雙方同意且未撤回',as_of:asOf}),
  ];
  const complete=invitedPairs.length>0 && pendingInvite===0 && pendingWeek===0 && pending24===0;
  return {
    round:input.round||ROUND_ID,
    mode:input.mode==='paid'?'paid':'free',
    metric_v:metric,
    as_of:asOf,
    status:complete?'完成':'初步',
    eligible,invitedPeople,waitlist,
    invitedPairs:invitedPairs.length,
    mutualPairs:mutual.length,
    unlockedPairs:unlocked.length,
    missingOps,
    silent48:split48,
    ops:opsCards,
    research:researchCards,
    researchPairs:consented.length,
    paid:paidUnavailable(asOf),
    channels:channelReport(input.channels,eligible),
  };
}

function channelReport(rows,eligible){
  if(!Array.isArray(rows) || !rows.length) return {available:false,shown:[],note:'未有渠道紀錄'};
  const counts={};
  for(const row of rows){
    const code=normalizeChannel(typeof row==='string'?row:row?.channel);
    counts[code]=(counts[code]||0)+1;
  }
  const hidden=hideSmallChannels(counts);
  if(eligible<5 || (!hidden.shown.length)) return {available:true,shown:[],hidden:true,note:'渠道樣本不足五人，已隱藏'};
  return {available:true,shown:hidden.shown,hidden:hidden.hidden||hidden.otherHidden,note:hidden.otherHidden?'不足五人的渠道已合併或隱藏':undefined};
}

export function paidUnavailable(asOf=Date.now()){
  return {
    available:false,
    as_of:asOf,
    note:'本輪為免費試行，付款帳尚未接入。收費指標只可用已核實訂單計算，不能用舊 Premium 紀錄或頁面點擊代替。',
    cards:[
      card({key:'firstPay',label:'首付率',n:0,denominator:0,unit:'人',window:'已結案需首購',as_of:asOf}),
      card({key:'oneSided',label:'單邊付款卡住率',n:0,denominator:0,unit:'對',window:'兩人都需買且已結案',as_of:asOf}),
      card({key:'refund',label:'實退',n:0,denominator:0,unit:'筆',window:'已核對退款',as_of:asOf}),
    ],
  };
}

export function paidRoundMetrics(input={}){
  const asOf=time(input.as_of)||Date.now();
  const pairs=(input.pairs||[]).filter(p=>p && p.test!==true && p.closed);
  const orders=(input.orders||[]).filter(o=>o && o.test!==true);
  const needFirst=pairs.flatMap(p=>(p.people||[]).filter(person=>person.needFirst));
  const verifiedFirst=needFirst.filter(person=>person.verified);
  const ready=pairs.filter(p=>(p.people||[]).every(person=>person.ready));
  const bothNeed=pairs.filter(p=>(p.people||[]).every(person=>person.needBuy));
  const oneSided=bothNeed.filter(p=>{
    const paid=(p.people||[]).filter(person=>person.paid).length;
    return paid===1;
  });
  const verified=orders.filter(o=>o.verified);
  const gross=verified.reduce((n,o)=>n+(Number(o.amount)||0),0);
  const refunds=(input.refunds||[]).filter(r=>r && r.completed);
  const refunded=refunds.reduce((n,r)=>n+(Number(r.amount)||0),0);
  const fees=(input.fees||[]).reduce((n,f)=>n+(Number(f.amount)||0),0);
  const retained=verifiedFirst.filter(person=>!person.refunded).length;
  return {
    available:true,
    as_of:asOf,
    firstVerified:verified.length,
    retained,
    gross,refunded,fees,
    net:gross-refunded-fees,
    cards:[
      card({key:'firstPay',label:'首付率',n:verifiedFirst.length,denominator:needFirst.length,unit:'人',window:'已結案需首購',as_of:asOf}),
      card({key:'ready',label:'雙方就緒',n:ready.length,denominator:pairs.length,unit:'對',window:'已結案互相接受',as_of:asOf}),
      card({key:'oneSided',label:'單邊付款卡住率',n:oneSided.length,denominator:bothNeed.length,unit:'對',window:'兩人都需買且已結案',as_of:asOf}),
      card({key:'gross',label:'毛入帳',n:gross,denominator:gross||0,unit:'港元',window:'已核實訂單',as_of:asOf,note:gross?undefined:'未有樣本'}),
    ],
  };
}

export function roundInsights(source={},now=Date.now()){
  const asOf=time(source.as_of)||now;
  return freeRoundMetrics({...source,as_of:asOf});
}
