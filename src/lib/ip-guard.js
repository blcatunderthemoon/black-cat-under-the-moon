/**
 * src/lib/ip-guard.js
 * IP-level abuse detection for Drift Bottle API routes.
 *
 * Two layers:
 * 1. Manual block  — checks `ipblock:{ip}` key (24h TTL, set by burst detection).
 * 2. Burst detect  — counts requests via `burst:{ip}` in a 2-second sliding window.
 *    If >5 requests within 2 seconds, the IP is blocked for 24 hours.
 *
 * Production fails closed when Redis is missing or errors, matching login lockout.
 * Local development still fails open so the site stays usable without Redis.
 */

import { Redis } from '@upstash/redis';
import { isProduction } from './production-guard.js';

const redis = process.env.UPSTASH_REDIS_REST_URL
  ? Redis.fromEnv()
  : null;

const BURST_WINDOW_SECS = 2;
const BURST_THRESHOLD   = 5;
const BLOCK_TTL_SECS    = 86400; // 24 hours

/**
 * @param {string} ip
 * @returns {Promise<{ blocked: boolean, reason?: 'banned' | 'burst' | 'unconfigured' | 'unavailable' }>}
 */
export async function checkIp(ip) {
  if (!ip) return { blocked: isProduction(), reason: isProduction() ? 'unconfigured' : undefined };
  if (!redis) {
    return isProduction()
      ? { blocked: true, reason: 'unconfigured' }
      : { blocked: false };
  }

  try {
    // Layer 1: existing 24h ban
    const isBlocked = await redis.get(`ipblock:${ip}`);
    if (isBlocked) return { blocked: true, reason: 'banned' };

    // Layer 2: burst detection
    const burstKey = `burst:${ip}`;
    const count = await redis.incr(burstKey);
    if (count === 1) {
      // First increment — set the expiry for this window
      await redis.expire(burstKey, BURST_WINDOW_SECS);
    }
    if (count > BURST_THRESHOLD) {
      await redis.set(`ipblock:${ip}`, '1', { ex: BLOCK_TTL_SECS });
      return { blocked: true, reason: 'burst' };
    }

    return { blocked: false };
  } catch {
    if (isProduction()) return { blocked: true, reason: 'unavailable' };
    return { blocked: false };
  }
}

export function ipGuardResponse(res, guard) {
  if (guard.reason === 'unconfigured' || guard.reason === 'unavailable') {
    return res.status(503).json({ error: '暫時無法處理，請稍後再試。' });
  }
  return res.status(429).json({
    error: guard.reason === 'burst' ? '操作太頻繁，已暫時限制訪問。' : '訪問受限，請稍後再試。',
  });
}
