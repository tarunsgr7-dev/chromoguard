import crypto from 'node:crypto';
import { env } from '../config/env.js';

function toBase64Url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function fromBase64Url(input) {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLength = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLength), 'base64').toString('utf8');
}

export function signLocalToken(user, expiresInSeconds = 60 * 60 * 24) {
  const header = toBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const payload = toBase64Url(
    JSON.stringify({
      sub: user.id,
      email: user.email || null,
      role: user.role || 'authenticated',
      userMetadata: user.userMetadata || {},
      iat: now,
      exp: now + expiresInSeconds,
    })
  );

  const signingInput = `${header}.${payload}`;
  const signature = crypto
    .createHmac('sha256', env.localAuthSecret)
    .update(signingInput)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  return `${signingInput}.${signature}`;
}

export function verifyLocalToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [header, payload, signature] = parts;
  const signingInput = `${header}.${payload}`;
  const expectedSig = crypto
    .createHmac('sha256', env.localAuthSecret)
    .update(signingInput)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  const sigBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const decoded = JSON.parse(fromBase64Url(payload));
    const now = Math.floor(Date.now() / 1000);
    if (!decoded?.sub || (decoded.exp && decoded.exp < now)) {
      return null;
    }
    return {
      id: decoded.sub,
      email: decoded.email || null,
      role: decoded.role || 'authenticated',
      userMetadata: decoded.userMetadata || {},
    };
  } catch {
    return null;
  }
}
