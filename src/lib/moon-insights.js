export const surveys={
  third:['有幾期待收到對方訊息？','搵話題有幾容易？','有幾好奇對方外表？'],
  before:['你對對方有幾多好感？','有幾想見面？','有幾常想像對方外表？'],
  after:['你對對方有幾多好感？','有幾想見面？','之前嘅交流有幾影響你嘅感受？'],
};
export const timingChoices=['而家','多一兩日','傾夠七日','雙方自然想換時','暫時唔想換'];
export const exitReasons=['傾唔到共同話題','對方回覆太少','感覺得我主動','相處方式唔適合','換相後感覺有落差','等換相太耐','對身份有疑慮','最近太忙','對方令我感到不舒服','其他原因'];
const hour=3600000,day=hour*24;
const sum=(rows,fn)=>rows.reduce((n,r)=>n+(Number(fn(r))||0),0);
const count=(rows,k)=>rows.filter(r=>r[k]).length;
const mean=(values)=>values.length?+(sum(values,x=>x)/values.length).toFixed(2):null;
const median=values=>{
  const a=values.filter(Number.isFinite).sort((x,y)=>x-y);
  return a.length?mean([a[Math.floor((a.length-1)/2)],a[Math.floor(a.length/2)]]):null;
};
function object(v){
  if(typeof v==='string')try{return JSON.parse(v)||{};}catch{return {};}
  return v||{};
}
function distribution(labels,answers){
  return {n:answers.length,items:answers.length<5?[]:labels.map((label,i)=>({label,count:answers.filter(a=>a===i+1).length}))};
}

// Only computed values and fixed labels may leave this module. No per-pair output.
export function insights(records,now=Date.now()){
  const all=records.filter(r=>r?.schema2 && now-r.schema2<90*day);
  const rows=all.filter(r=>r.accepted).map(r=>({...r,m:object(r.summary)}));
  const ratios=[];
  const rate=(label,base,hit)=>ratios.push({label,count:base.filter(hit).length,total:base.length});
  const mature=(key,days)=>rows.filter(r=>r[key] && now-r[key]>=days*day);
  rate('24 小時內雙向交流',mature('accepted',1),r=>r.reply && r.reply-r.accepted<=day);
  rate('曾用話題或報告草稿發訊息',rows,r=>r.prompt);
  for(const d of [3,7])rate('首次互動起第 '+d+' 日雙向活躍',mature('reply',d),r=>r['day'+d]);
  rate('達標後已換相',rows.filter(r=>r.eligible),r=>r.reveal);
  rate('換相後 48 小時內雙向交流',mature('reveal',2),r=>r.continued);
  rate('雙方曾選擇繼續',mature('reveal',2),r=>r.bothYes);
  for(const h of [24,72])rate('換相後 '+h+' 小時內雙向交流',mature('reveal',h/24),r=>r.m['post'+h+'a'] && r.m['post'+h+'b']);
  const funnel=[['開啟邀請','opened'],['至少一人接受','oneAccept'],['雙方接受','accepted'],['有人開口','firstMessage'],['雙向交流','reply'],['可換相','eligible'],['已換相','reveal'],['雙方曾選擇繼續','bothYes']].map(([label,key])=>({label,count:count(all,key)}));
  const features=[['話題','topicOpen'],['換題','topicSwap'],['放入話題','topicInsert'],['送出話題','topicSend'],
    ['每日默契題','dailyOpen'],['至少一人作答','dailyAnswer'],['雙方揭曉','dailyBoth'],
    ['雙人報告','reportOpen'],['至少一人同意分享','share'],['雙方同意分享','shared'],['展開喜好','reportExpand'],['插入追問','reportInsert'],['送出追問','reportSend'],
    ['主畫面 App 開啟聊天室','appOpen']].map(([label,k])=>({label,count:count(rows,k),total:rows.length}));
  const reportGroup=rows.filter(row=>row.shared);
  const reportDetails=[
    ['展開生活情境','reportLife'],['展開日常聯繫','reportTalk'],['展開表達在意','reportCare'],
    ['追問相同選擇','reportSame'],['追問不同選擇','reportDifferent']
  ].map(([label,key])=>({label,count:count(reportGroup,key),total:reportGroup.length}));
  const opened=rows.filter(row=>row.reportOpen);
  reportDetails.push({label:'同一人相隔至少一分鐘再開',count:count(opened,'reportReopen'),total:opened.length});
  const sent=mature('reportSend',2/24);
  reportDetails.push({label:'首次送出報告草稿後兩小時內對方有發言',count:count(sent,'reportReply'),total:sent.length});
  rate('首次用草稿後兩小時內對方有回覆',mature('prompt',2/24),r=>r.promptReply);
  rate('達標後至少一人成功上載',rows.filter(r=>r.eligible),r=>r.firstUpload);
  rate('達標後主動拒絕換相',rows.filter(r=>r.eligible),r=>r.photoDeclined);
  const started=sum(rows,r=>r.startedQuestions),completed=sum(rows,r=>r.completedQuestions);
  const attempts=sum(rows,r=>r.m.attempts)-(rows.filter(r=>r.m.attempt && now-r.m.attempt<2*hour).length);
  const recovered=sum(rows,r=>r.m.recovered);
  const daily=Array.from({length:7},(_,i)=>{
    const sample=mature('accepted',i+1);
    const days=sample.map(r=>object(r['d'+(i+1)]));
    const totals=days.map(d=>(d.a||0)+(d.b||0));
    return {day:i+1,total:days.length,active:days.filter(d=>d.a&&d.b).length,
      messages:sum(totals,x=>x),median:median(totals),turns:sum(days,d=>d.turns),
      uneven:days.filter((d,j)=>totals[j]>=10 && Math.max(d.a||0,d.b||0)>=0.8*totals[j]).length,
      comparable:totals.filter(n=>n>=10).length};
  });
  const starters=mature('accepted',7).map(r=>Array.from({length:7},(_,i)=>object(r['d'+(i+1)]).first).filter(Boolean)).filter(v=>v.length>=3);
  const gaps=['少於 1 分鐘','1–5 分鐘','5–30 分鐘','30 分鐘至 2 小時','2–6 小時','6 小時或以上'].map((label,i)=>({label,count:sum(rows,r=>r.m['gap'+(i+1)])}));
  const periods=['00–06','06–12','12–18','18–24'].map((label,i)=>({label,count:sum(rows,r=>r.m['time'+i])}));
  const feedback=[],coverage=[],prefs=[],paired=[];
  for(const key of Object.keys(surveys)){
    const values=rows.flatMap(r=>[r[key+'a'],r[key+'b']]);
    const replies=values.map(String).filter(v=>/^[1-5]{3}[0-5]?$/.test(v));
    coverage.push({key,n:replies.length,skipped:values.filter(v=>v==='skip').length});
    if(key==='third')for(const v of replies)if(+v[3])prefs.push(+v[3]);
    if(replies.length>=5)surveys[key].forEach((question,i)=>feedback.push({key,question,count:replies.length,mean:mean(replies.map(v=>+v[i]))}));
  }
  for(const r of rows)for(const side of ['a','b']){
    const a=String(r['before'+side]),b=String(r['after'+side]);
    if(/^[1-5]{3}$/.test(a)&&/^[1-5]{3}$/.test(b))paired.push([a,b]);
  }
  const comparison=paired.length<5?[]:surveys.before.slice(0,2).map((label,i)=>({label,
    before:mean(paired.map(p=>+p[0][i])),after:mean(paired.map(p=>+p[1][i]))}));
  const photos=mature('reveal',2).filter(r=>r.reveal-r.accepted>=2*day && r.m.pre48!=null);
  const exits=all.filter(r=>r.exitType==='leave');
  const reasons=exits.filter(r=>/^r(?:[1-9]|10)$/.test(r.reason)).map(r=>Number(r.reason.slice(1)));
  const verified=all.filter(r=>Number(r.verified)===1);
  const other=all.filter(r=>Number(r.verified)===0);
  const verification=verified.length>=5 && other.length>=5?
    [{label:'至少一人完成真人確認',count:count(verified,'accepted'),total:verified.length},
     {label:'未有真人確認',count:count(other,'accepted'),total:other.length}]:[];
  const app=rows.filter(r=>r.appOpen);
  const appReturn=app.filter(r=>Object.keys(r).filter(k=>/^appDay[0-9]+$/.test(k)).length>=2).length;
  return {samples:all.length,verification,appReturn,appTotal:app.length,funnel,ratios,features,reportDetails,feedback,coverage,comparison,paired:paired.length,
    periods,gaps,daily,started,completed,attempts,recovered,
    firstReply:median(rows.filter(r=>r.reply && r.firstMessage).map(r=>(r.reply-r.firstMessage)/60000)),
    silent:median(rows.filter(r=>r.m.silence!=null).map(r=>r.m.silence)),
    initiators:starters.length,oneSided:starters.filter(v=>new Set(v).size===1).length,
    pre:mean(photos.map(r=>r.m.pre48)),post:mean(photos.map(r=>(r.m.post48a||0)+(r.m.post48b||0))),photoN:photos.length,
    postDelay:median(photos.map(r=>r.m.postDelay)),
    preferences:distribution(timingChoices,prefs),reasons:distribution(exitReasons,reasons),
    exits:exits.length,declined:exits.filter(r=>!r.accepted).length,afterPhoto:exits.filter(r=>r.reveal).length,
    exitDays:median(exits.filter(r=>r.accepted).map(r=>(r.ended-r.accepted)/day)),
    expired:all.filter(r=>r.exitType==='expired').length,blocked:all.filter(r=>r.exitType==='block').length};
}
