/**
 * POST /api/eros/notify-next
 * Save a Before Sight waitlist email for the next open round.
 * Body: { email }
 */

import {Ratelimit} from '@upstash/ratelimit';
import {Redis} from '@upstash/redis';
import {checkIp} from '../../../lib/ip-guard.js';
import {getOptionalUser, getAdminClient} from '../../../lib/server-auth.js';
import {validateEmail} from '../../../lib/auth-credentials-policy.js';
import {normalizeEmailForPersonKey} from '../../../lib/response-dedupe.js';
import {blockedEmail, emailWarning} from '../../../lib/email-domain.cjs';

const PREFIX = 'Before Sight 下一期開放通知：';

const ratelimit = process.env.UPSTASH_REDIS_REST_URL
  ? new Ratelimit({
      redis: Redis.fromEnv(),
      limiter: Ratelimit.slidingWindow(5, '1 h'),
    })
  : null;

export default async function handler(req, res) {
  try {
    if (req.method !== 'POST') return res.status(405).json({error: 'Method not allowed'});

    const ip = (req.headers['x-forwarded-for'] ?? '').split(',')[0].trim() || '127.0.0.1';
    const guard = await checkIp(ip);
    if (guard.blocked) {
      return res.status(429).json({
        error: guard.reason === 'burst' ? '操作太頻繁，已暫時限制訪問。' : '訪問受限，請稍後再試。',
      });
    }
    if (ratelimit) {
      const {success} = await ratelimit.limit(`before-sight-notify:${ip}`);
      if (!success) return res.status(429).json({error: '傳送太頻繁，請稍後再試。'});
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const checked = validateEmail(body.email);
    if (!checked.ok) return res.status(400).json({error: checked.error});

    const email = normalizeEmailForPersonKey(checked.value);
    if (blockedEmail(email)) return res.status(403).json({error: emailWarning});

    const message = PREFIX + email;
    const admin = getAdminClient();
    const existing = await admin.from('contact_feedback').select('id').eq('message', message).limit(1);
    if (existing.error && existing.error.code !== '42P01') {
      console.error('[notify-next] lookup failed:', existing.error.message, existing.error.code);
      return res.status(500).json({error: '暫時未能記下，請稍後再試。'});
    }
    if (existing.data?.length) return res.status(200).json({success: true});

    const authUser = await getOptionalUser(req);
    const {error} = await admin.from('contact_feedback').insert({
      category: '其他',
      display_name: null,
      message,
      user_id: authUser?.id || null,
      is_crisis: false,
    });

    if (error) {
      if (error.code === '42P01') {
        return res.status(503).json({error: '通知名單尚未設定完成，請稍後再試。'});
      }
      console.error('[notify-next] insert failed:', error.message, error.code);
      return res.status(500).json({error: '暫時未能記下，請稍後再試。'});
    }

    return res.status(200).json({success: true});
  } catch (err) {
    console.error('[notify-next] unexpected error:', err);
    return res.status(500).json({error: '暫時未能記下，請稍後再試。'});
  }
}
