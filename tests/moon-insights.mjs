import assert from 'node:assert/strict';
import {insights} from '../src/lib/moon-insights.js';
const day=86400000,now=100*day;
const sample={opened:90*day,schema2:90*day,accepted:90*day,firstMessage:90*day,reply:90*day+60000,
  eligible:96*day,reveal:97*day,firstUpload:97*day,continued:97*day,day3:93*day,
  thirdb:4325,beforea:345,aftera:'455',beforeb:521,afterb:'skip',
  exitType:'leave',ended:99*day,reason:'r2',startedQuestions:2,completedQuestions:1,
  summary:{attempts:1,recovered:1,pre48:10,post24a:1,post24b:1,post48a:2,post48b:3,gap1:1,time0:5},
  d1:{a:9,b:1,turns:1,first:'a'},d2:{a:1,first:'a'},d3:{a:1,b:1,first:'a'},
  text:'DO_NOT_LEAK',id:'DO_NOT_LEAK',user:'DO_NOT_LEAK'};
const rows=Array.from({length:5},()=>({...sample}));
const report=insights([...rows,{schema2:now,opened:now,accepted:now},{opened:now,accepted:now},null,{opened:day,schema2:1}],now);
assert.equal(report.funnel[0].count,6);
assert.deepEqual(report.daily[0],{day:1,total:5,active:5,messages:50,turns:5,median:10,uneven:5,comparable:5});
assert.equal(report.ratios[0].total,5);
assert.equal(report.firstReply,1);
assert.equal(report.oneSided,5);
assert.equal(report.recovered,5);
assert.equal(report.completed,5);
assert.equal(report.started,10);
assert.equal(report.pre,10);
assert.equal(report.post,5);
assert.equal(report.preferences.items[4].count,5);
assert.equal(report.comparison[0].before,3);
assert.equal(report.comparison[0].after,4);
assert.equal(report.paired,5);
assert.equal(report.reasons.items[1].count,5);
assert(!JSON.stringify(report).includes('DO_NOT_LEAK'));
const other=insights(rows.map(r=>({...r,reason:'r10'})),now);
assert.equal(other.reasons.items[9].count,5);
const unopened=insights([{schema2:now,created:now}],now);
assert.equal(unopened.samples,1);
assert.equal(unopened.funnel[0].count,0);
assert.equal(unopened.ratios[0].total,0);
assert.equal(insights(rows.map(r=>({...r,thirdb:'skip'})),now).coverage[0].skipped,5);
const few=insights(rows.slice(0,4),now);
assert(!few.reasons.items.length && !few.preferences.items.length && !few.comparison.length);
assert(!insights([],now).feedback.length);
assert.equal(insights([{...sample,summary:JSON.stringify(sample.summary)}],now).post,5);
console.log('Cohorts, maturity, missing data, privacy, paired changes and small-group thresholds passed');
