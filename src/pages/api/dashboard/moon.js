import {Redis} from '@upstash/redis';
import {authorizeDashboardAccess,getDashboardSecret} from '../../../lib/dashboard-auth.js';
import {roundKey} from '../../../lib/eros-store.js';
import {verification,pendingChecks} from '../../../lib/moon-check.js';
import {downloadPhoto,sweepPhotos} from '../../../lib/moon-media.js';
import {insights} from '../../../lib/moon-insights.js';

export default async function handler(req,res){
  res.setHeader('Cache-Control','private,no-store');
  if(!await authorizeDashboardAccess(req,res)) return;
  if(process.env.SITE_MODE==='classic'||(!getDashboardSecret() && process.env.NODE_ENV!=='production')) return res.status(403).end();
  const key=roundKey(),db=Redis.fromEnv();
  try{
    const {action,id}=req.body||{};
    if(req.method==='POST'){
      if(!/^[a-f0-9-]{36}$/.test(id)) return res.status(400).end();
      if(action==='resolve'){
        await db.del(key+':report:'+id);
        await db.zrem(key+':reports',id);
      }else if(['approve','reject','image'].includes(action)){
        const pending=(await pendingChecks()).find(c=>c.id===id);
        if(!pending) return res.status(409).end();
        const result=await verification(pending.member,action,id);
        if(result==='invalid') return res.status(409).end();
        if(action==='image'){
          const bytes=await downloadPhoto(result.path);
          if((await verification(pending.member,action,id)).path!==result.path) return res.status(409).end();
          res.setHeader('Content-Type','image/jpeg');
          return res.send(bytes);
        }
        const cleanup=await sweepPhotos();
        if(cleanup.remaining) return res.status(503).end();
      }else return res.status(400).end();
    }else if(req.method!=='GET') return res.status(405).end();
    const pairs=await db.hget(key,'batch')||[];
    const pipe=db.pipeline();
    pairs.forEach((_,i)=>pipe.hgetall(key+':pair:'+i+':study'));
    const data=insights(pairs.length?await pipe.exec():[]);
    data.checks=(await pendingChecks()).map(({id,pose,expires})=>({id,pose,expires}));
    const ids=await db.zrange(key+':reports',0,49);
    const reports=ids.length?await db.mget(...ids.map(id=>key+':report:'+id)):[];
    data.reports=reports.flatMap((r,i)=>r?[{...r,id:ids[i]}]:[]);
    data.overdue=await db.zcount(key+':garbage',0,Date.now());
    return res.json(data);
  }catch{return res.status(503).json({error:'請核對 Redis、相片清理及權限設定'});}
}
