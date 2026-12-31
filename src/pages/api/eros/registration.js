import {blockedEmail,emailWarning} from '../../../lib/email-domain.cjs';
import { parseAnswers } from '../../../lib/eros-questions';
import {moonUser,throttle} from '../../../lib/moon-access';
import {verifyTurnstile} from '../../../lib/turnstile';
import {sweepPhotos} from '../../../lib/moon-media';
import {findRoom,roomAction} from '../../../lib/eros-room';
import { experiment, syncEnrollment, rememberEnrollment, optOutEnrollment, readEnrollment, ensureRound } from '../../../lib/eros-store';
import {normalizeChannel} from '../../../lib/moon-channel';

export default async function handler(req,res) {
  res.setHeader('Cache-Control','private, no-store');
  const action = { GET:'read', POST:'join', DELETE:'leave' }[req.method];
  if (!action) return res.status(405).end();
  if (action === 'join' && (req.body?.adult !== true || !Number.isSafeInteger(req.body.age) || !Number.isInteger(req.body.revision)))
    return res.status(400).json({error:'請確認參加條件'});
  const answers = action==='join' && parseAnswers(req.body.age,req.body.answers);
  if(action==='join' && !answers) return res.status(400).json({error:'請完成問卷，並檢查接受嘅年齡範圍'});
  try {
    const user = await moonUser(req);
    if(action==='join'){
      if(blockedEmail(user.email)) return res.status(403).json({error:emailWarning});
      if(await throttle(user,'join',5)) return res.status(429).json({error:'請稍後再報名'});
      const verified=await verifyTurnstile(req.body.challenge,req.socket.remoteAddress);
      if(!verified.success || (process.env.CF_TURNSTILE_SECRET && verified.action!=='moon_join'))
        return res.status(400).json({error:'請重新完成人機驗證'});
    }
    if (user.app_metadata?.eros_test_pair) return res.status(403).json({error:'測試帳戶不佔用正式名額'});
    if(action==='leave') {
      const room=await findRoom(user);
      if(room) await roomAction(room,'leave');
    }
    if(action==='read') {
      const data = await syncEnrollment(user.id);
      return res.status(200).json(data);
    }
    const data = await experiment(action,user.id,req.body?.revision,req.body?.age,answers,action==='join' && req.body.research===true,action==='join' && req.body.intro===true,req.body?.studyVersion===2?2:0,action==='join' && req.body.profile===true,action==='join'?normalizeChannel(req.body?.channel):'unknown');
    if(action==='join' && !data.error && data.joined) {
      await rememberEnrollment(user.id, {
        answers,
        research: req.body.research===true,
        intro: req.body.intro===true,
        profile: req.body.profile===true,
        channel: normalizeChannel(req.body?.channel),
        studyVersion: req.body?.studyVersion===2 ? 2 : 0,
        at: Date.now(),
      });
    }
    if(action==='leave') {
      await optOutEnrollment(user.id);
      await sweepPhotos().catch(()=>{});
    }
    const round = await ensureRound();
    const roster = await readEnrollment(user.id);
    const enrolled = roster?.enrolled === true;
    res.status(data.error ? 409 : 200).json({...data, enrolled, skipThisRound: enrolled && roster.skipRound === round});
  } catch (e) {
    if(e.status===403) return res.status(403).json({error:'請確認電郵及帳戶狀態'});
    res.status(e.status === 401 ? 401 : 503).json({error:'請重新登入或稍後再試'});
  }
}
