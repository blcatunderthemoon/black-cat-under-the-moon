import {Redis} from '@upstash/redis';
import {roundKey, ensureRound} from '../../../lib/eros-store.js';
import {sweepPhotos} from '../../../lib/moon-media.js';
import {verification} from '../../../lib/moon-check.js';
import { bearerEquals } from '../../../lib/timing-safe-equal.js';

export const config={maxDuration:60};
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='GET'||!process.env.CRON_SECRET||!bearerEquals(req.headers.authorization, process.env.CRON_SECRET))
    return res.status(403).end();
  await ensureRound();
  const db=Redis.fromEnv(),key=roundKey();
  const now=Date.now();
  const all=await db.hgetall(key)||{};
  const stale=Object.entries(all).filter(([id,r])=>id.startsWith('user:') && r?.check?.expires<=now);
  await Promise.all(stale.slice(0,50).map(([member])=>verification(member,'read')));
  await db.zremrangebyscore(key+':reports',0,now-30*86400000);
  const cleanup=await sweepPhotos();
  return res.status(cleanup.remaining?503:200).json(cleanup);
}
