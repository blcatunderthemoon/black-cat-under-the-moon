import {sweepPhotos} from '../../../lib/moon-media.js';
import { authorizeDashboardAccess } from '../../../lib/dashboard-auth.js';
import { validRules, initial } from '../../../lib/eros-rules.js';
import { experiment, batchMatch, applicationStats, startNextRound, syncAllStanding } from '../../../lib/eros-store.js';

export const config={maxDuration:60};
export default async function handler(req,res) {
  res.setHeader('Cache-Control','private, no-store');
  if (!(await authorizeDashboardAccess(req,res))) return;
  if (!['GET','PUT','POST'].includes(req.method)) return res.status(405).end();
  try {
    let data;
    if(req.method==='POST' && req.body?.action==='next-round'){
      data=await startNextRound();
    } else if(req.method==='POST'){
      data=await batchMatch(req.body?.revision,req.body?.stamp);
    } else if (req.method === 'PUT') {
      if (!validRules(req.body)) return res.status(400).json({error:'請檢查名稱、人數、年齡上下限（18–120 歲）同日數'});
      const rules = Object.fromEntries(Object.keys(initial).map(k => [k,req.body[k]]));
      data = await experiment('save','',rules);
      if (!data.error && data.rules?.open) await syncAllStanding();
      if (!data.error) data = await experiment();
    } else {
      data = await experiment();
      if (data.rules?.open && !data.finalized) {
        await syncAllStanding();
        data = await experiment();
      }
    }
    if(data.finalized && req.method==='POST') await sweepPhotos();
    if(data.rules && !data.error) data.stats=await applicationStats();
    res.status(data.error ? 409 : 200).json(data);
  } catch { res.status(503).json({error:'未能連接實驗資料庫'}); }
}
