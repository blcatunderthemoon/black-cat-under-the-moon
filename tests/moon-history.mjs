import assert from 'node:assert/strict';
import {activityClock,appendPage} from '../src/lib/moon-history.js';

const range=(from,to)=>Array.from({length:to-from+1},(_,i)=>({seq:i+from}));
const start=range(1,50);
assert.deepEqual(appendPage(start,range(46,56)),range(7,56));
assert.deepEqual(appendPage(start,range(71,120)),range(71,120));
assert.equal(appendPage(start,range(5,6)),start);

let time=0;
const jobs=new Map();
function schedule(fn,ms,repeat=false){
  const id=Symbol();
  jobs.set(id,{fn,ms,at:time+ms,repeat});
  return id;
}
function advance(ms){
  const end=time+ms;
  while(true){
    const item=[...jobs].sort((a,b)=>a[1].at-b[1].at)[0];
    if(!item||item[1].at>end)break;
    const [id,job]=item;
    time=job.at;
    if(job.repeat)job.at+=job.ms;
    else jobs.delete(id);
    job.fn();
  }
  time=end;
}
const modes=[];
const clock=activityClock(mode=>modes.push(mode),{
  setTimeout:schedule,setInterval:(fn,ms)=>schedule(fn,ms,true),
  clearInterval:id=>jobs.delete(id),clearTimeout:id=>jobs.delete(id)
});
clock.visibility(false);
advance(119000);
clock.touch();
advance(119999);
assert.deepEqual(modes,['live']);
advance(1);
assert.equal(modes.at(-1),'idle');
advance(600000);
assert.equal(modes.filter(m=>m==='poll').length,10);
clock.touch();
assert.equal(modes.at(-1),'live');
clock.visibility(true);
advance(600000);
clock.touch();
assert.equal(modes.at(-1),'hidden');
assert.equal(jobs.size,0);
clock.visibility(false);
assert.equal(modes.at(-1),'live');
clock.stop();
assert.equal(jobs.size,0);
console.log('Offline client passed: bounded merge, gaps, idle polling, interaction, hidden and resume');
