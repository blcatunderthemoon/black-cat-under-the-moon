import assert from 'node:assert/strict';
import {conversation,compare} from '../src/lib/moon-conversation.js';
import {questions} from '../src/lib/eros-questions.js';
import {containsContact} from '../src/lib/eros-contact.js';
import {roomAction} from '../src/lib/eros-room.js';
const values=index=>Object.fromEntries(Object.entries(questions).map(([k,[,v]])=>[k,v[index%v.length]]));
const a=values(0),b={...values(1),interests:'睇戲'};
const safe=['interests','weekend_mode','social_energy','travel_mode','opener','daily_love_ritual','decision_making','comfort','communication_style','love_languages'];
const all=new Set();
for(const k of safe){
 for(const mine of questions[k][1])for(const theirs of questions[k][1]){
   const row=compare(k,mine,theirs);
   assert.equal(row.shared,mine===theirs);
   for(const q of row.ideas){assert(q && !containsContact(q),q);all.add(q);}
 }
}
for(const [x,y,full] of [[a,b,true],[b,a,true],[a,a,true],[a,values(1),true],[a,b,false],[{}, {},false]]){
 const week=Array.from({length:7},(_,i)=>conversation(x,y,i+1,full));
 const prompts=week.flatMap(card=>card.prompts);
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
