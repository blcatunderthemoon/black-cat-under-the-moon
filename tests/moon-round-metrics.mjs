import assert from 'node:assert/strict';
import {normalizeChannel,channelFromSearch,hideSmallChannels} from '../src/lib/moon-channel.js';
import {
  card,parseResearchQuery,freeRoundMetrics,paidRoundMetrics,paidUnavailable,
  sameHongKongDay,fourthInOriginalWindow,normalizePair,
} from '../src/lib/moon-round-metrics.js';

const hour=3600000,day=24*hour,now=200*day;
const pair=(extra={})=>({
  invited:true,sentA:true,sentB:true,observed:true,consented:true,
  ops:{created:now-10*day,metricV:2,notified:now-9*day},
  study:{schema2:now-10*day,opened:now-9*day},
  ...extra,
});

function freeFixture(){
  const unlocked=now-3*day;
  const mutual=now-8*day;
  const pairs=[];
  for(let i=0;i<7;i++){
    const pairUnlock=i===6?now-12*hour:i<4?now-9*day:unlocked;
    const firstMutual=i<4?now-8*day:i<5?pairUnlock+3*hour:i===5?pairUnlock+30*hour:0;
    const start=firstMutual;
    const fourth=i<3;
    const spoke=i<6 || i===6;
    pairs.push(pair({
      acceptA:mutual,acceptB:mutual+hour,unlocked:pairUnlock,
      firstMutual,start,
      ops:{
        created:now-10*day,metricV:2,notified:now-9*day,
        seenA:now-9*day,seenB:now-9*day,
        acceptA:mutual,acceptB:mutual+hour,
        mutualAccepted:mutual+hour,
        unlocked:pairUnlock,
        firstA:spoke?(i===6?now-11*hour:pairUnlock+hour):0,
        firstB:firstMutual||0,
        firstMessage:spoke?(i===6?now-11*hour:pairUnlock+hour):0,
        firstMutual,start,
        fourth:fourth?start+4*day:0,
      },
      study:{
        schema2:now-10*day,opened:now-9*day,accepted:mutual+hour,
        reply:firstMutual,
        fourthMutual:fourth?start+4*day:0,
        reveal:i<2?now-2*day:0,bothYes:i===0?now-day:0,
      },
    }));
  }
  pairs.push(pair({ops:{created:now-10*day,metricV:2,notified:now-9*day,seenA:now-8*day,leaveA:now-8*day},ended:now-8*day}));
  pairs.push(pair({ops:{created:now-10*day,metricV:2,notified:now-9*day}}));
  return {
    as_of:now,eligible:20,invitedPeople:18,waitlist:2,inviteHours:24,metric_v:2,mode:'free',
    pairs,channels:Array.from({length:20},(_,i)=>i<12?'threads_pain01':i<17?'unknown':'ig_story01'),
  };
}

const free=freeRoundMetrics(freeFixture());
assert.equal(free.ops.find(c=>c.key==='supply').display,'18 / 20');
assert.equal(free.ops.find(c=>c.key==='accept').display,'7 / 9');
assert.equal(free.ops.find(c=>c.key==='mutual24').display,'5 / 6');
assert.equal(free.ops.find(c=>c.key==='fourth').display,'3 / 4');
assert.equal(free.ops.find(c=>c.key==='mutual24').pending,1);
assert.equal(free.ops.find(c=>c.key==='mutual24').denominator,6);
assert.equal(card({key:'empty',label:'空',n:0,denominator:0,unit:'對',window:'—',as_of:now}).display,'未有樣本');
assert.equal(free.channels.shown.find(c=>c.channel==='threads_pain01').n,12);
assert(!free.channels.shown.find(c=>c.channel==='ig_story01'));
assert(free.channels.hidden);

const delayed=freeRoundMetrics({
  as_of:now,eligible:2,invitedPeople:2,inviteHours:24,
  pairs:[pair({
    acceptA:now-40*hour,acceptB:now-40*hour,unlocked:now-10*hour,
    firstMutual:now-9*hour,
    ops:{created:now-2*day,metricV:2,notified:now-2*day,acceptA:now-40*hour,acceptB:now-40*hour,
      mutualAccepted:now-40*hour,unlocked:now-10*hour,firstA:now-9*hour-1000,firstB:now-9*hour,firstMutual:now-9*hour,start:now-9*hour},
  })],
});
assert.equal(delayed.ops.find(c=>c.key==='mutual24').denominator,0);
assert.equal(delayed.ops.find(c=>c.key==='mutual24').pending,1);
assert.equal(delayed.ops.find(c=>c.key==='mutual24').display,'未有樣本');

const matureDelay=freeRoundMetrics({
  as_of:now,eligible:2,invitedPeople:2,inviteHours:24,
  pairs:[pair({
    ops:{created:now-3*day,metricV:2,notified:now-3*day,acceptA:now-40*hour,acceptB:now-40*hour,
      mutualAccepted:now-40*hour,unlocked:now-30*hour,firstA:now-29*hour,firstB:now-28*hour,firstMutual:now-28*hour,start:now-28*hour},
  })],
});
assert.equal(matureDelay.ops.find(c=>c.key==='mutual24').display,'1 / 1');

const lateFourth=normalizePair({
  ops:{created:now-10*day,metricV:2,start:now-10*day,firstMutual:now-10*day,fourth:now-10*day+8*day,unlocked:now-10*day},
  consented:true,study:{schema2:now-10*day},
},now);
assert.equal(lateFourth.fourth,0);
assert(lateFourth.fourthLate);
assert.equal(fourthInOriginalWindow(now-10*day,now-10*day+8*day),false);
assert.equal(fourthInOriginalWindow(now-10*day,now-6*day),true);

const midnightA=Date.parse('2026-12-30T23:59:00+08:00');
const midnightB=Date.parse('2026-12-31T00:01:00+08:00');
assert.equal(sameHongKongDay(midnightA,midnightB),false);
assert(midnightB>midnightA);

const refused=freeRoundMetrics({
  as_of:now,eligible:4,invitedPeople:4,inviteHours:24,
  pairs:[
    pair({consented:false,study:null,ops:{created:now-10*day,metricV:2,notified:now-9*day,unlocked:now-3*day,firstMutual:now-3*day+hour,start:now-3*day+hour,acceptA:now-8*day,acceptB:now-8*day,mutualAccepted:now-8*day}}),
    pair({consented:false,study:{schema2:now-10*day},ops:{created:now-10*day,metricV:2,notified:now-9*day}}),
  ],
});
assert.equal(refused.researchPairs,0);
assert.equal(refused.research.find(c=>c.key==='research24').display,'樣本不足五對，已隱藏');
assert.equal(refused.ops.find(c=>c.key==='ready').n,1);

const empty=freeRoundMetrics({as_of:now,eligible:0,invitedPeople:0,pairs:[]});
assert.equal(empty.ops.find(c=>c.key==='supply').display,'未有樣本');
assert.equal(empty.ops.find(c=>c.key==='accept').display,'未有樣本');
assert.equal(paidUnavailable(now).available,false);
assert.equal(paidUnavailable(now).cards[0].display,'未有樣本');

const paid=paidRoundMetrics({
  as_of:now,
  pairs:[
    {closed:true,people:[{needFirst:true,needBuy:true,verified:true,paid:true,ready:true},{needFirst:true,needBuy:true,verified:true,paid:true,ready:true}]},
    {closed:true,people:[{needFirst:true,needBuy:true,verified:true,paid:true,ready:false},{needFirst:true,needBuy:true,verified:false,paid:false,ready:false}]},
    {closed:true,people:[{needFirst:false,needBuy:false,verified:false,paid:false,ready:true,credit:true},{needFirst:true,needBuy:true,verified:true,paid:true,ready:true}]},
    {closed:true,people:[{needFirst:false,needBuy:false,ready:true,credit:true},{needFirst:false,needBuy:false,ready:true,credit:true}]},
  ],
  orders:[
    {verified:true,amount:38},{verified:true,amount:38},{verified:true,amount:38},{verified:true,amount:38},
  ],
});
assert.equal(paid.cards.find(c=>c.key==='firstPay').display,'4 / 5');
assert.equal(paid.cards.find(c=>c.key==='ready').display,'3 / 4');
assert.equal(paid.cards.find(c=>c.key==='oneSided').display,'1 / 2');
assert.equal(paid.gross,152);
assert.equal(paid.firstVerified,4);

const afterRefund=paidRoundMetrics({
  as_of:now,
  pairs:[
    {closed:true,people:[{needFirst:true,needBuy:true,verified:true,paid:true,ready:true,refunded:true},{needFirst:true,needBuy:true,verified:true,paid:true,ready:true}]},
    {closed:true,people:[{needFirst:true,needBuy:true,verified:true,paid:true,ready:false},{needFirst:true,needBuy:true,verified:false,paid:false,ready:false}]},
    {closed:true,people:[{needFirst:false,needBuy:false,ready:true,credit:true},{needFirst:true,needBuy:true,verified:true,paid:true,ready:true}]},
    {closed:true,people:[{needFirst:false,needBuy:false,ready:true,credit:true},{needFirst:false,needBuy:false,ready:true,credit:true}]},
  ],
  orders:[{verified:true,amount:38},{verified:true,amount:38},{verified:true,amount:38},{verified:true,amount:38}],
  refunds:[{completed:true,amount:38}],
});
assert.equal(afterRefund.gross-afterRefund.refunded,114);
assert.equal(afterRefund.firstVerified,4);
assert.equal(afterRefund.retained,3);

const credits=paidRoundMetrics({
  as_of:now,
  pairs:[{closed:true,people:[{needFirst:false,needBuy:false,ready:true,credit:true},{needFirst:false,needBuy:false,ready:true,credit:true}]}],
  orders:[],
});
assert.equal(credits.cards.find(c=>c.key==='firstPay').display,'未有樣本');
assert.equal(credits.gross,0);

assert.equal(normalizeChannel('Threads_Pain01'),'threads_pain01');
assert.equal(normalizeChannel('https://evil.example/?email=a@b.c'),'unknown');
assert.equal(normalizeChannel('drop table'),'unknown');
assert.equal(channelFromSearch('?c=ig_story01'),'ig_story01');
assert.deepEqual(hideSmallChannels({threads_pain01:12,ig_story01:3,unknown:5}).shown.map(x=>x.channel).sort(),['threads_pain01','unknown']);

assert.equal(parseResearchQuery({round:'001',metric_v:'2'},{now}).metric_v,2);
assert(parseResearchQuery({round:'002'},{now}).error);
assert(parseResearchQuery({metric_v:'9'},{now}).error);
assert(parseResearchQuery({cutoff:'nope'},{now}).error);
assert.equal(parseResearchQuery({cutoff:String(now-hour)},{now}).cutoff,now-hour);

const leak=JSON.stringify(freeRoundMetrics({
  ...freeFixture(),
  pairs:freeFixture().pairs.map(p=>({...p,text:'DO_NOT_LEAK',email:'DO_NOT_LEAK',ops:{...p.ops,chat:'DO_NOT_LEAK'}})),
}));
assert(!leak.includes('DO_NOT_LEAK'));
assert(!leak.includes('user:'));

console.log('Round metrics, fixtures, maturity, paid ledger math, channels and query guards passed');
