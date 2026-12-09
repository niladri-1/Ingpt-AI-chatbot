import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.RATE_LIMIT_GLOBAL = '20';
const { checkRateLimit, getClientKey } = await import('./rate-limit.ts');

test('per-client limit blocks the 13th request in a minute', () => {
  for (let i = 0; i < 12; i++) assert.equal(checkRateLimit('1.1.1.1').ok, true);
  const blocked = checkRateLimit('1.1.1.1');
  assert.equal(blocked.ok, false);
  assert.ok(blocked.retryAfter >= 1);
  assert.equal(checkRateLimit('2.2.2.2').ok, true);
});

test('global cap blocks everyone, even new clients and untracked ones', () => {
  for (let i = 0; i < 20; i++) checkRateLimit(null);
  assert.equal(checkRateLimit('3.3.3.3').ok, false);
  assert.equal(checkRateLimit(null).ok, false);
});

test('forwarded headers are ignored unless the proxy is trusted', () => {
  const headers = new Headers({ 'x-forwarded-for': '9.9.9.9, 8.8.8.8' });
  delete process.env.VERCEL;
  delete process.env.TRUST_PROXY;
  assert.equal(getClientKey(headers), null);
  process.env.TRUST_PROXY = '1';
  assert.equal(getClientKey(headers), '8.8.8.8');
});
