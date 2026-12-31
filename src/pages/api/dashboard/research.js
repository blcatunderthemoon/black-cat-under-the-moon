import {Redis} from '@upstash/redis';
import {authorizeDashboardAccess,getDashboardSecret} from '../../../lib/dashboard-auth.js';
import {roundKey,currentAnswers,ensureRound} from '../../../lib/eros-store.js';
import {insights} from '../../../lib/moon-insights.js';
import {parseResearchQuery,roundInsights} from '../../../lib/moon-round-metrics.js';

const hash=v=>v && typeof v==='object' && !Array.isArray(v)?v:{};
const num=v=>{const n=Number(v);return Number.isSafeInteger(n)&&n>0?n:0;};
const read=v=>{
  if(v && typeof v==='object') return v;
  if(typeof v!=='string' || !v) return null;
  try{return JSON.parse(v);}catch{return null;}
};

export default async function handler(req,res){
  res.setHeader('Cache-Control','private,no-store');
  if(!await authorizeDashboardAccess(req,res))return;
  if(req.method!=='GET')return res.status(405).end();
  if(process.env.SITE_MODE==='classic'||(!getDashboardSecret() && process.env.NODE_ENV!=='production'))return res.status(403).end();
  const now=Date.now();
  const round=await ensureRound();
  const query=parseResearchQuery(req.query,{round,now});
  if(query.error)return res.status(400).json({error:query.error});
  try{
    const key=roundKey(),db=Redis.fromEnv();
    const [pairs,submitted,rulesRaw,box,rows]=await Promise.all([
      db.hget(key,'batch'),db.get(key+':cohort'),db.hget(key,'rules'),db.hgetall(key+':outbox'),db.hgetall(key),
    ]);
    const list=Array.isArray(pairs)?pairs:[];
    const total=list.length;
    const rules=hash(read(rulesRaw)||rulesRaw);
    const outbox=hash(box);
    const records=hash(rows);
    const pipe=db.pipeline();
    for(let i=0;i<total;i++){
      const room=key+':pair:'+i;
      pipe.hgetall(room+':study');
      pipe.hgetall(room+':ops');
      pipe.hgetall(room+':progress');
      pipe.hgetall(room+':consent');
      pipe.get(room);
    }
    const packed=total?await pipe.exec():[];
    const studies=[],snapshots=[];
    const boxEmpty=!Object.keys(outbox).length;
    for(let i=0;i<total;i++){
      const study=hash(packed[i*5]);
      const ops=hash(packed[i*5+1]);
      const progress=hash(packed[i*5+2]);
      const consent=hash(packed[i*5+3]);
      const room=packed[i*5+4];
      studies.push(study);
      const pair=list[i]||[];
      const notified=num(ops.notified)||num(progress.notified);
      const sentA=boxEmpty?!!notified:outbox[pair[0]]==='sent';
      const sentB=boxEmpty?!!notified:outbox[pair[1]]==='sent';
      snapshots.push({
        ops,progress,study,
        consented:!!study.schema2,
        invited:true,
        sentA,sentB,
        acceptA:consent.a,acceptB:consent.b,
        ended:room==='ended'?num(ops.ended)||1:0,
      });
    }
    const eligible=submitted==null
      ?Object.entries(records).filter(([k,v])=>k.startsWith('user:')&&currentAnswers(read(v)||v)).length
      :Number(submitted);
    const channels=Object.entries(records).flatMap(([k,v])=>{
      if(!k.startsWith('user:'))return [];
      const row=read(v)||v;
      return currentAnswers(row)?[row.channel||'unknown']:[];
    });
    const invitedPeople=snapshots.reduce((n,p)=>n+(p.sentA?1:0)+(p.sentB?1:0),0);
    return res.json({
      now:query.cutoff,total,submitted:submitted==null?null:Number(submitted),
      ...insights(studies,query.cutoff),
      roundBoard:roundInsights({
        as_of:query.cutoff,round:query.round,mode:query.mode,metric_v:query.metric_v,
        inviteHours:rules.inviteHours||24,eligible,invitedPeople,
        waitlist:Math.max(0,eligible-invitedPeople),
        pairs:snapshots,channels,
      },query.cutoff),
    });
  }catch{return res.status(503).json({error:'暫時未能載入研究統計'});}
}
