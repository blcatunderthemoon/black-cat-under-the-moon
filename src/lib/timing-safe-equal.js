/**
 * Constant-time secret comparison. Empty values never match.
 */

function toBytes(value) {
  const text = String(value || '');
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(text);
  return Uint8Array.from(Buffer.from(text, 'utf8'));
}

export function bearerEquals(authorization, secret) {
  const header = String(authorization || '');
  if (!header.startsWith('Bearer ')) return false;
  return secretsEqual(header.slice(7).trim(), secret);
}

export function secretsEqual(provided, expected) {
  const left = toBytes(provided);
  const right = toBytes(expected);
  if (!left.length || !right.length) return false;

  const len = Math.max(left.length, right.length);
  let diff = left.length === right.length ? 0 : 1;
  for (let i = 0; i < len; i += 1) {
    diff |= (left[i] || 0) ^ (right[i] || 0);
  }
  return diff === 0;
}
