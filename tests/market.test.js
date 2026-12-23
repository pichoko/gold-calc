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

const M = require('../api/market.js');

test('ArzDigital: پیدا کردن شناسه‌ی سکه‌ها از روی نام', () => {
  const map = M.slugMap([
    { slug: 'gold-gerami-18', display_name: 'طلای ۱۸ عیار' },
    { slug: 'emami-gold', display_name: 'سکه امامی', name: 'Emami Coin' },
    { slug: 'half-azadi', display_name: 'نیم سکه بهار آزادی', name: 'Half Azadi Coin' },
    { slug: 'quarter-azadi', display_name: 'ربع سکه بهار آزادی', name: 'Quarter Azadi Coin' },
    { slug: 'azadi-gold', display_name: 'سکه تمام بهار آزادی', name: 'Bahar Azadi Coin' },
    { slug: 'gerami-coin', display_name: 'سکه گرمی', name: 'Gerami Coin' }
  ]);
  assert.deepEqual(map, { sekee: 'emami-gold', nim: 'half-azadi', rob: 'quarter-azadi', sekeb: 'azadi-gold', gerami: 'gerami-coin' });
});

test('ArzDigital: قیمت تومانی، انس به دلار، تغییر ۲۴ ساعته', () => {
  const r = M.parseArz({ status: 'success', data: {
    'emami-gold': { price_irt: 253500000, change_irt_24h: -0.2, price: 871.7, updated_at: '2026-12-23T18:00:00.000Z' },
    'gold-ounce': { price: 3657.85, change_24h: 0.02, price_irt: 1066682470, updated_at: '2026-12-23T18:10:00.000Z' }
  } }, { sekee: 'emami-gold', nim: 'nim-gold', ons: 'gold-ounce' });
  assert.equal(r.items.sekee.toman, 253500000);
  assert.equal(r.items.sekee.pct, -0.2);
  assert.equal(r.items.sekee.change, Math.round(253500000 - 253500000 / 0.998));
  assert.equal(r.items.ons.usd, 3657.85);
  assert.equal(r.items.nim, undefined);
  assert.equal(r.updatedAt, '2026-12-23T18:10:00.000Z');
});

test('بازار: اول ArzDigital، جاهای خالی از tgju، بدون ArzDigital فقط tgju', async () => {
  const tg = { items: { sekee: { toman: 1 }, nim: { toman: 2 }, ons: { usd: 3 } }, updatedAt: 'x' };
  let r = await M.getMarket({ arz: async () => ({ items: { sekee: { toman: 9 } }, updatedAt: 'y' }), tgju: async () => tg });
  assert.equal(r.items.sekee.toman, 9);
  assert.equal(r.items.nim.toman, 2);
  assert.equal(r.source, 'ArzDigital + tgju.org');
  r = await M.getMarket({ arz: async () => null, tgju: async () => tg });
  assert.equal(r.source, 'tgju.org');
  assert.equal(await M.getMarket({ arz: async () => null, tgju: async () => null }), null);
});
