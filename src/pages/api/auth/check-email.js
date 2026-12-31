/**
 * POST /api/auth/check-email
 * Validates email format only. Does not reveal whether an account exists.
 */

import { blockedEmail, emailWarning } from '../../../lib/email-domain.cjs';
import { validateEmail } from '../../../lib/auth-credentials-policy.js';
import {
  createRateLimiter,
  getClientIp,
  rateLimitOrPass,
  rateLimitResponse,
} from '../../../lib/rate-limit.js';

const checkEmailLimiter = createRateLimiter('signup-check-email', 12, '1 m');

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const limited = await rateLimitOrPass(checkEmailLimiter, `signup-check-email:${getClientIp(req)}`);
  if (!limited.ok) return rateLimitResponse(res, limited.reason);

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const emailCheck = validateEmail(body.email);
    if (!emailCheck.ok) {
      return res.status(400).json({ error: emailCheck.error });
    }

    if (blockedEmail(emailCheck.value)) return res.status(400).json({ error: emailWarning });
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('[check-email]', err);
    return res.status(500).json({ error: '無法驗證 Email，請稍後再試。' });
  }
}
