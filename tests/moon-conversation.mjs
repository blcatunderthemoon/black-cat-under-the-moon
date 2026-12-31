import assert from 'node:assert/strict';
import {conversation,compare,reportIdeas,groupIdeas} from '../src/lib/moon-conversation.js';
import {dailyQuestions} from '../src/lib/moon-daily.js';
import {questions} from '../src/lib/eros-questions.js';
import {containsContact} from '../src/lib/eros-contact.js';
import {roomAction} from '../src/lib/eros-room.js';
const values=index=>Object.fromEntries(Object.entries(questions).map(([k,[,v]])=>[k,v[index%v.length]]));
const a=values(0),b={...values(1),interests:'睇戲'};
const safe=['interests','weekend_mode','social_energy','travel_mode','opener','daily_love_ritual','decision_making','comfort','communication_style','love_languages'];
const all=new Set();
const report=new Set();
const rememberReport=q=>{
  assert(q && !containsContact(q) && !q.includes('{'),q);
  report.add(q);
};
for(const k of safe){
 for(const mine of questions[k][1])for(const theirs of questions[k][1]){
   const row=compare(k,mine,theirs);
   const followUps=reportIdeas(row);
   assert.equal(new Set(followUps).size,3);
   for(const question of followUps){
     assert.doesNotMatch(question,/點樣開始鍾意|幾時開始習慣|你最難忘嗰次/);
     rememberReport(question);
   }
   groupIdeas([row]).forEach(rememberReport);
   assert.equal(row.shared,mine===theirs);
   for(const q of row.ideas){assert(q && !containsContact(q),q);all.add(q);}
 }
}
for(const [x,y,full] of [[a,b,true],[b,a,true],[a,a,true],[a,values(1),true],[a,b,false],[{}, {},false]]){
 const week=Array.from({length:7},(_,i)=>conversation(x,y,i+1,full));
 const prompts=week.flatMap(card=>card.prompts);
 prompts.forEach(q=>all.add(q));
 assert.equal(new Set(prompts).size,21);
 assert(prompts.every(q=>!containsContact(q)));
 for(const card of week){
   assert.equal(card.rows.length,full?10:0);
   assert.equal(card.context.length,3);
   for(const r of card.rows){
     assert(safe.includes(r.key));assert.equal(r.mine,x[r.key]);assert.equal(r.theirs,y[r.key]);
   }
   assert(!/分數|合適度|匹配度|適合你|identity|ideal_age|security_needs|relationship_goal|chat_window/.test(JSON.stringify(card)));
 }
}
for(const interests of questions.interests[1]){
  all.add(conversation({interests,weekend_mode:'隨心派'},{interests,weekend_mode:'隨心派'},2,true).prompts[0]);
}
const normalize=q=>q.normalize('NFKC').replace(/[\p{P}\s]/gu,'');
const source=new Map();
// Review likely answer collisions even when the wording differs.
// Strip the questionnaire preamble before checking the actual question.
const answerPatterns=[
  ['早餐選擇',/早餐.*(?:早起|早啲起身|特登)/],
  ['合開小店',/(?:深夜|合開).*小店.*賣/],
  ['學新技能',/學.*(?:技能|手藝)/],
  ['一齊煮嘅菜',/(?:入廚|一齊煮|煮第一餐).*(?:餸|餐枱|煮咩)/],
  ['揀一首歌',/(?:首|交換).*歌.*(?:揀|邊首)/],
  ['安排聯絡時間',/(?:傾偈時間|作息唔同步|忙嘅時間唔同).*(?:幾點|約時間|聯繫方式)/],
  ['聚會疲倦訊號',/聚會.*攰.*(?:動作|訊號)/],
  ['陪伴暗號',/(?:暗號|訊號).*(?:陪伴|人陪)/],
  ['生活糗事',/(?:攰|放工).*蝦碌/]
];
const answerSources=new Map();
for(const [name,bank] of [['話題',all],['默契題',dailyQuestions],['我哋之間',report]]){
  for(const q of bank){
    const question=q.replace(/^.*?」。/,'');
    for(const [intent,pattern] of answerPatterns){
      if(!pattern.test(question))continue;
      const previous=answerSources.get(intent);
      assert(!previous||previous.name===name, intent+' '+previous?.q+' / '+q);
      answerSources.set(intent,{name,q});
    }
    const key=normalize(q);
    assert(!source.has(key)||source.get(key)===name,source.get(key)+' / '+name+' '+q);
    source.set(key,name);
  }
  console.log(name,bank.size??bank.length);
}
assert.match(conversation(a,b,2,true).prompts[0],/放映會/);
assert.equal(conversation({interests:'unknown'},b,1,true).rows.length,0);
assert(!JSON.stringify(conversation(a,b)).includes('出街探索'));
for(const side of ['a','b']){
 const ctx={key:'qa',room:'qa:pair:0',side,pair:['user:a','user:b']};
 const mock={eval:async()=>({status:'active',day:1,answers:[a,b],both:true,sharing:true})};
 const data=await roomAction(ctx,'read',{},mock);
 assert(!data.answers && !data.both);
 assert.equal(data.card.rows.find(r=>r.key==='weekend_mode').mine,side==='a'?a.weekend_mode:b.weekend_mode);
}
console.log('10 topics, '+all.size+' distinct prompt variants, 21 per week, privacy, orientation and contact checks passed');
