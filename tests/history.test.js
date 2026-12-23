const test = require('node:test');
const assert = require('node:assert/strict');
const { parse } = require('../api/history.js');

const row = (close, g, j) => [String(close), String(close - 1000), String(close + 1000), close.toLocaleString('en-US'),
  '<span class="low" dir="ltr">1478000</span>', '<span class="low" dir="ltr">0.59%</span>', g, j];

test('تاریخچه: ریال به تومان، مرتب از قدیم به جدید', () => {
  const pts = parse({ data: [row(250369000, '2026/12/22', '1405/10/01'), row(251840000, '2026/12/21', '1405/09/30')] }, 30);
  assert.equal(pts.length, 2);
  assert.equal(pts[0].date, '2026-12-21');
  assert.equal(pts[1].close, 25036900);
  assert.equal(pts[1].jdate, '1405/10/01');
  assert.equal(pts[1].high, 25036990 + 10);
});

test('تاریخچه: ردیف خراب و تاریخ تکراری کنار گذاشته می‌شوند و تعداد روز رعایت می‌شود', () => {
  const data = [row(250000000, '2026/12/22', 'a'), ['x'], row(250000000, '2026/12/22', 'a'), row(10, '2026/12/20', 'b')];
  for (let d = 1; d <= 9; d++) data.push(row(240000000 + d, '2026/11/0' + d, 'c'));
  const pts = parse({ data }, 5);
  assert.equal(pts.length, 5);
  assert.equal(pts[pts.length - 1].date, '2026-12-22');
  assert.deepEqual(parse(null, 30), []);
  assert.deepEqual(parse({ data: 'html' }, 30), []);
});

const H = require('../api/history.js');

test('ArzDigital: یک قیمت پایانی برای هر روز به وقت تهران، با کمینه و بیشینه', () => {
  // 2026-12-22 20:00 UTC = 23:30 تهران (همان روز) ؛ 2026-12-22 21:00 UTC = 00:30 تهران (روز بعد)
  const t1 = Date.UTC(2026, 11, 22, 8) / 1000, t2 = Date.UTC(2026, 11, 22, 20) / 1000, t3 = Date.UTC(2026, 11, 22, 21) / 1000;
  const pts = H.parseArz({ status: 'success', data: [
    { time: t2, price_usd: 100, irt_rate: 260000 },   // 26,000,000
    { time: t1, price_irt: 25500000.4 },
    { time: t3, price_irt: 25800000 },
    { time: 0, price_irt: 1 }, { time: t1, price_irt: 0 }
  ] }, 30);
  assert.deepEqual(pts, [
    { date: '2026-12-22', jdate: '', close: 26000000, high: 26000000, low: 25500000 },
    { date: '2026-12-23', jdate: '', close: 25800000, high: 25800000, low: 25800000 }
  ]);
  assert.deepEqual(H.parseArz({ status: { error_code: 1007 } }, 30), []);
});

test('تاریخچه: اول ArzDigital، اگر نبود tgju، اگر هیچ‌کدام null', async () => {
  const pts = [{ date: '2026-12-22', close: 1 }, { date: '2026-12-23', close: 2 }];
  let tgjuCalled = false;
  let r = await H.getHistory(30, { arz: async () => pts, tgju: async () => { tgjuCalled = true; return pts; } });
  assert.equal(r.source, 'ArzDigital'); assert.equal(tgjuCalled, false);
  r = await H.getHistory(30, { arz: async () => null, tgju: async () => pts });
  assert.equal(r.source, 'tgju.org');
  assert.equal(await H.getHistory(30, { arz: async () => null, tgju: async () => null }), null);
});
