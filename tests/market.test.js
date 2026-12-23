const test = require('node:test');
const assert = require('node:assert/strict');
const { parse } = require('../api/market.js');

test('بازار: ریال به تومان، انس به دلار، جهت تغییر', () => {
  const r = parse({ response: { indicators: [
    { name: 'sekee', p: '2522600000', d: '15000000', dp: 0.6, dt: 'low', updated_at: '2026-12-23 21:57:06' },
    { name: 'ons', p: '3603.09', d: '9.3', dp: 0.26, dt: 'high', updated_at: '2026-12-23 21:57:05' },
    { name: 'nim', p: '1,302,700,000', d: '0', dp: 0, dt: '' },
    { name: 'unknown', p: '1' }, { name: 'rob', p: '' }
  ] } });
  assert.deepEqual(r.items.sekee, { toman: 252260000, change: -1500000, pct: -0.6 });
  assert.deepEqual(r.items.ons, { usd: 3603.09, change: 9.3, pct: 0.26 });
  assert.equal(r.items.nim.toman, 130270000);
  assert.equal(r.items.rob, undefined);
  assert.equal(r.items.unknown, undefined);
  assert.equal(r.updatedAt, '2026-12-23 21:57:06');
  assert.deepEqual(parse('<html>').items, {});
});
