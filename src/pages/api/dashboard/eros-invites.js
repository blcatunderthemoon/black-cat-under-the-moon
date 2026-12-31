import {authorizeDashboardAccess,getDashboardSecret} from '../../../lib/dashboard-auth';
import {getAdminClient} from '../../../lib/server-auth';
import {getGmailTransporter} from '../../../lib/gmail-smtp';
import {sweepPhotos} from '../../../lib/moon-media';
import {readyStats,readyMailer} from '../../../lib/moon-ready';
import {sendInvites,retryFailures} from '../../../lib/eros-invites';

export const config={maxDuration:60};
export default async function handler(req,res) {
  res.setHeader('Cache-Control','private, no-store');
  if(req.method!=='POST') return res.status(405).end();
  if(!await authorizeDashboardAccess(req,res)) return;
  if(process.env.SITE_MODE==='classic' || (!getDashboardSecret() && process.env.NODE_ENV!=='production'))
    return res.status(403).json({error:'請先設定管理員金鑰並啟用實驗模式'});
  if(process.env.EROS_EMAIL_ENABLED!=='true')
    return res.status(409).json({error:'尚未啟用電郵通知，請核對寄件設定並啟用 EROS_EMAIL_ENABLED。'});
  const transport=getGmailTransporter();
  if(!transport) return res.status(503).json({error:'未設定 Gmail 寄件帳戶'});
  try {
    const cleanup=await sweepPhotos();
    if(cleanup.remaining) return res.status(409).json({error:'相片清理未完成，請稍後再試。'});
    if(req.body?.retry===true) await retryFailures();
    const admin=getAdminClient().auth.admin;
    const stats=await sendInvites({
      origin:process.env.NEXT_PUBLIC_SITE_URL,
      async getUser(id){
        const {data,error}=await admin.getUserById(id);
        if(error) throw error;
        return data.user;
      },
      async send(mail){
        const info=await transport.sendMail({...mail,from:process.env.GMAIL_USER});
        if(!info.accepted?.length) throw Error('No SMTP confirmation');
      }
    });
    stats.ready=await readyStats(req.body?.retry===true,readyMailer());
    res.json(stats);
  } catch {res.status(503).json({error:'未能完成通知，請檢查設定後繼續。'});}
}
