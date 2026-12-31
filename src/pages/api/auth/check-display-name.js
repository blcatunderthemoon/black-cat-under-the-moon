/**
 * POST /api/auth/check-display-name
 * Returns whether a display name is available.
 */

import { validateDisplayName } from '../../../lib/display-name-policy.js';
import { isDisplayNameTaken } from '../../../lib/display-name-uniqueness.js';
import { getAdminClient, getOptionalUser } from '../../../lib/server-auth.js';
import {
  createRateLimiter,
  getClientIp,
  rateLimitOrPass,
  rateLimitResponse,
} from '../../../lib/rate-limit.js';

const displayNameLimiter = createRateLimiter('check-display-name', 20, '1 m');

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const limited = await rateLimitOrPass(displayNameLimiter, `check-display-name:${getClientIp(req)}`);
  if (!limited.ok) return rateLimitResponse(res, limited.reason);

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const viewer = await getOptionalUser(req);
    const nameCheck = validateDisplayName(body.display_name, {
      previousName: body.previous_name,
    });
    if (!nameCheck.ok) {
      return res.status(400).json({ error: nameCheck.error, available: false });
    }

    if (
      body.previous_name &&
      validateDisplayName(body.previous_name).ok &&
      nameCheck.value === String(body.previous_name).trim()
    ) {
      return res.status(200).json({ available: true });
    }

    const admin = getAdminClient();
    const taken = await isDisplayNameTaken(admin, nameCheck.value, {
      excludeUserId: viewer?.id,
    });

    return res.status(200).json({ available: !taken });
  } catch (err) {
    console.error('[check-display-name]', err);
    return res.status(500).json({ error: '無法驗證名字，請稍後再試。' });
  }
}
