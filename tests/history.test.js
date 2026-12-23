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
