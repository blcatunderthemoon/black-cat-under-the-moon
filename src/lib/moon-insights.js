export const surveys={
  third:['有幾期待收到對方訊息？','搵話題有幾容易？','有幾好奇對方外表？'],
  before:['你對對方有幾多好感？','有幾想見面？','有幾常想像對方外表？'],
  after:['你對對方有幾多好感？','有幾想見面？','之前嘅交流有幾影響你嘅感受？'],
};

export function insights(records,now=Date.now()){
  const rows=records.filter(r=>r?.accepted);
  const ratios=[];
  function rate(label,base,hit){
    ratios.push({label,count:base.filter(hit).length,total:base.length});
  }
  const mature=(key,days)=>rows.filter(r=>r[key] && now-r[key]>=days*86400000);
  rate('24 小時內雙向交流',mature('accepted',1),r=>r.reply && r.reply-r.accepted<=86400000);
  rate('使用話題草稿送出訊息',rows,r=>r.prompt);
  for(const d of [3,7]) rate('第 '+d+' 日雙向活躍',mature('reply',d),r=>r['day'+d]);
  rate('達標後雙方換相',rows.filter(r=>r.eligible),r=>r.reveal);
  rate('換相後 48 小時內雙向交流',mature('reveal',2),r=>r.continued);
  rate('雙方選擇繼續',mature('reveal',2),r=>r.bothYes);
  const feedback=[];
  for(const key of Object.keys(surveys)){
    const replies=rows.flatMap(r=>[r[key+'a'],r[key+'b']]).filter(v=>/^[1-5]{3}$/.test(String(v)));
    if(replies.length>=5) surveys[key].forEach((question,i)=>feedback.push({
      question,key,count:replies.length,mean:(replies.reduce((sum,v)=>sum+Number(String(v)[i]),0)/replies.length).toFixed(1)
    }));
  }
  return {ratios,feedback};
}
