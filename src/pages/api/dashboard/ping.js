/**
 * GET /api/dashboard/ping — verify x-dashboard-key (used by LocalDashboardKeyGate).
 * Anonymous callers never learn whether a key is configured or valid.
 */

import { isDashboardKeyValid } from '../../../lib/dashboard-auth.js';
import { getDashboardSecret } from '../../../lib/dashboard-secret.js';
import { isProduction } from '../../../lib/production-guard.js';
import {
  createRateLimiter,
  getClientIp,
  rateLimitOrPass,
  rateLimitResponse,
} from '../../../lib/rate-limit.js';

const pingLimiter = createRateLimiter('dashboard-ping', 20, '15 m');

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const limited = await rateLimitOrPass(pingLimiter, `dashboard-ping:${getClientIp(req)}`);
  if (!limited.ok) return rateLimitResponse(res, limited.reason);

  const secret = getDashboardSecret();
  if (!secret) {
    if (isProduction()) {
      return res.status(503).json({
        error: 'Dashboard authentication is not configured',
        code: 'DASHBOARD_SECRET_MISSING',
      });
    }
    return res.status(200).json({ ok: true });
  }

  const provided = req.headers['x-dashboard-key'] || '';
  if (!isDashboardKeyValid(provided)) {
    return res.status(401).json({ error: 'Unauthorised.' });
  }

  return res.status(200).json({ ok: true });
}
