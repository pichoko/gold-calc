/* اجرا: node --test tests/ */
const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('../calc.js');

const base = { type: 'new', mode: 'manual', karat: '18', weight: '', wage: '', profit: '', tax: '', price: '10000000' };
const run = (o) => G.calculate(Object.assign({}, base, o));
const s = (v) => String(v);

test('فرمول طلای نو با درصدهای وارد‌شده', () => {
  const r = run({ weight: '2', wage: '15', profit: '7', tax: '10' });
  assert.equal(s(r.value), '20000000');
  assert.equal(s(r.wageAmt), '3000000');
  assert.equal(s(r.profitAmt), '1610000');
  assert.equal(s(r.taxAmt), '461000');
  assert.equal(s(r.sell), '25071000');
  assert.equal(s(r.buy), '20000000');
  assert.equal(r.ready, true);
});

test('فیلدهای خالی (عدد خاکستری) صفر حساب می‌شوند', () => {
  const r = run({ weight: '2' });
  assert.equal(s(r.sell), '20000000');
  assert.equal(r.pct, 0);
  assert.equal(r.profitPct, 0);
  assert.equal(r.taxPct, 0);
});

test('آب‌شده: فقط کارمزد، بدون اجرت و مالیات', () => {
  const r = run({ type: 'melted', weight: '10', wage: '15', profit: '1', tax: '10' });
  assert.equal(s(r.wageAmt), '0');
  assert.equal(s(r.taxAmt), '0');
  assert.equal(s(r.profitAmt), '1000000');
  assert.equal(s(r.sell), '101000000');
});

test('حالت آنلاین قیمت ۱۸ عیار را به عیار انتخابی تبدیل می‌کند', () => {
  const r = run({ mode: 'online', karat: '24', weight: '1', price: 10000000 });
  assert.equal(s(r.perGram), '13333333');
  assert.equal(s(r.value), '13333333');
});

test('ممیز با ٫ ، / ، , و . یکسان خوانده می‌شود', () => {
  for (const w of ['2.5', '2,5', '۲/۵', '۲٫۵', '٢٫٥', '2،5', ' ۲.۵ ']) {
    const r = run({ weight: w });
    assert.equal(s(r.value), '25000000', 'وزن ' + w);
    assert.deepEqual(r.errors, {}, 'وزن ' + w);
  }
});

test('ورودی نامعتبر خطا می‌دهد و محاسبه انجام نمی‌شود', () => {
  for (const w of ['1.2.3', 'abc', '۲/۵/۱', '.', '-3', '1e3']) {
    const r = run({ weight: w });
    assert.equal(r.errors.weight, 'format', 'وزن ' + w);
    assert.equal(r.ready, false, 'وزن ' + w);
  }
});

test('درصد بیشتر از ۱۰۰ خطای max100 می‌دهد', () => {
  const r = run({ weight: '1', wage: '150' });
  assert.equal(r.errors.wage, 'max100');
  assert.equal(r.ready, false);
});

test('قیمت دستی با جداکننده‌های مختلف', () => {
  for (const p of ['10,000,000', '۱۰٬۰۰۰٬۰۰۰', '10.000.000', '10000000']) {
    assert.equal(s(run({ weight: '1', price: p }).value), '10000000', p);
  }
  assert.equal(run({ weight: '1', price: '10.5' }).errors.price, 'format');
});

test('دقت: ۰٫۳ × ۱۰٬۰۰۰ بدون خطای ممیز شناور', () => {
  const r = run({ weight: '0.3', price: '10000' });
  assert.equal(s(r.value), '3000');
});

test('گرد کردن اعداد منفی و مثبت', () => {
  assert.equal(G.round(G.F(5, 2)), 3n);
  assert.equal(G.round(G.F(-5, 2)), -3n);
  assert.equal(G.round(G.F(-4, 3)), -1n);
  assert.equal(G.floor(G.F(-4, 3)), -2n);
});

test('وزن به مثقال: ۱ مثقال = ۴٫۶۰۸ گرم', () => {
  const r = run({ weight: '1', unit: 'mithqal' });
  assert.equal(G.toNumber(r.grams), 4.608);
  assert.equal(s(r.value), '46080000');
  assert.equal(s(run({ weight: '2.5', unit: 'mithqal', price: '1000' }).value), '11520');
});

test('عیار هزارم: ۷۵۰ همان ۱۸ عیار و ۷۰۵ نسبت ۷۰۵/۷۵۰', () => {
  const online = { mode: 'online', weight: '1', price: 15000000 };
  assert.equal(s(run(Object.assign({ karat: 'p750' }, online)).value), '15000000');
  assert.equal(s(run(Object.assign({ karat: 'p705' }, online)).value), '14100000');
  assert.equal(s(run(Object.assign({ karat: 'p999' }, online)).value), '19980000');
  assert.equal(run({ karat: 'p750' }).is18, true);
  assert.equal(run({ karat: 'p705' }).is18, false);
});

test('آب‌شده به مثقال با عیار ۷۰۵ در حالت آنلاین', () => {
  const r = run({ type: 'melted', mode: 'online', karat: 'p705', unit: 'mithqal', weight: '1', price: 10000000, profit: '1' });
  // 4.608 g × 10,000,000 × 705/750 = 43,315,200
  assert.equal(s(r.value), '43315200');
  assert.equal(s(r.profitAmt), '433152');
});

test('در حالت دستی عیار قیمت را تغییر نمی‌دهد ولی مثقال وزن را تبدیل می‌کند', () => {
  const r = run({ karat: 'p705', unit: 'mithqal', weight: '1', price: '10000000' });
  assert.equal(s(r.value), '46080000');
});

test('اجرت به‌صورت مبلغ برای هر گرم', () => {
  const r = run({ weight: '2', wageMode: 'toman', wage: '1,500,000', profit: '7', tax: '10' });
  assert.equal(s(r.wageAmt), '3000000');
  assert.equal(s(r.profitAmt), '1610000');
  assert.equal(s(r.taxAmt), '461000');
  assert.equal(s(r.sell), '25071000');
  assert.equal(s(r.wagePerGram), '1500000');
  assert.equal(r.wageMode, 'toman');
});

test('اجرت مبلغی با وزن مثقال روی گرم واقعی حساب می‌شود', () => {
  const r = run({ weight: '1', unit: 'mithqal', wageMode: 'toman', wage: '1000000' });
  assert.equal(s(r.wageAmt), '4608000');
});

test('اجرت مبلغی بیشتر از ۱۰۰ خطای درصد نمی‌دهد ولی متن نامعتبر خطا دارد', () => {
  assert.deepEqual(run({ weight: '1', wageMode: 'toman', wage: '250000' }).errors, {});
  assert.equal(run({ weight: '1', wageMode: 'toman', wage: '2.5' }).errors.wage, 'format');
});

test('اجرت مبلغی روی آب‌شده اعمال نمی‌شود', () => {
  assert.equal(s(run({ type: 'melted', weight: '1', wageMode: 'toman', wage: '1000000' }).wageAmt), '0');
});

test('برعکس: از مبلغ فاکتور درصد اجرت درمی‌آید', () => {
  const base = { weight: '2', price: '10,000,000', profit: '7', tax: '10' };
  const r = G.reverseInvoice(base, '25,071,000');
  assert.equal(r.ready, true);
  assert.ok(Math.abs(r.pct - 15) < 1e-9, 'pct ' + r.pct);
  assert.equal(s(r.wageAmt), '3000000');
  assert.equal(s(r.perGram), '1500000');
  assert.equal(r.below, false);
});

test('برعکس: روند معکوس با اعداد دلخواه به همان فاکتور برمی‌گردد', () => {
  const base = { weight: '3.47', price: '9,876,543', profit: '5', tax: '9' };
  const sell = run(Object.assign({ wage: '18.5' }, base)).sell;
  const r = G.reverseInvoice(base, String(sell));
  assert.ok(Math.abs(r.pct - 18.5) < 0.001, 'pct ' + r.pct);
});

test('برعکس: آب‌شده، کارمزد و فاکتور کمتر از ارزش طلا', () => {
  const m = G.reverseInvoice({ type: 'melted', weight: '1', price: '10000000' }, '10100000');
  assert.ok(Math.abs(m.pct - 1) < 1e-9);
  assert.equal(s(m.amount), '100000');
  assert.equal(G.reverseInvoice({ weight: '1', price: '10000000' }, '9000000').below, true);
});

test('برعکس: ورودی ناقص یا نادرست آماده نیست', () => {
  assert.equal(G.reverseInvoice({ weight: '', price: '10000000' }, '1000').ready, false);
  assert.equal(G.reverseInvoice({ weight: '1', price: '10000000' }, 'abc').errors.invoice, 'format');
});

test('بودجه: بیشترین وزنی که از بودجه بیشتر نمی‌شود', () => {
  const base = { price: '10,000,000', wage: '15', profit: '7', tax: '10' };
  const r = G.budgetWeight(base, '25,071,000');
  assert.equal(r.weight, 2);
  assert.equal(s(r.left), '0');
  const r2 = G.budgetWeight(base, '30,000,000');
  assert.ok(r2.sell <= 30000000n);
  assert.ok(run(Object.assign({ weight: String(r2.weight + 0.001) }, base)).sell > 30000000n);
});

test('بودجه: به مثقال، اجرت مبلغی و آب‌شده', () => {
  const r = G.budgetWeight({ price: '10000000', unit: 'mithqal' }, '46080000');
  assert.equal(r.weight, 1);
  const w = G.budgetWeight({ price: '10000000', wageMode: 'toman', wage: '1000000' }, '22000000');
  assert.equal(w.weight, 2);
  const m = G.budgetWeight({ type: 'melted', price: '10000000', profit: '1', wage: '50' }, '10100000');
  assert.equal(m.weight, 1);
  assert.equal(G.budgetWeight({ price: '10000000' }, '5000').weight, 0);
});

test('مقایسه: ارزان‌ترین پیشنهاد و اختلاف بقیه', () => {
  const base = { weight: '2', price: '10000000', tax: '10' };
  const r = G.compareOffers(base, [{ wage: '15', profit: '7' }, { wage: '12', profit: '10' }, { wage: '', profit: '' }]);
  assert.equal(r.ready, true);
  assert.equal(s(r.rows[0].sell), '25071000');
  // 2,400,000 wage; profit 2,240,000; tax 464,000 → 25,104,000
  assert.equal(s(r.rows[1].sell), '25104000');
  assert.equal(r.best, 0);
  assert.equal(s(r.rows[1].extra), '33000');
  assert.equal(r.rows[2].ready, false);
});

test('مقایسه: کمتر از دو پیشنهاد کامل آماده نیست و خطا پیشنهاد را کنار می‌گذارد', () => {
  const base = { weight: '1', price: '10000000' };
  assert.equal(G.compareOffers(base, [{ wage: '10' }, {}]).ready, false);
  const r = G.compareOffers(base, [{ wage: '10' }, { wage: '150' }, { wage: '9' }]);
  assert.equal(r.rows[1].ready, false);
  assert.equal(r.rows[1].errors.wage, 'max100');
  assert.equal(r.best, 2);
});

test('مقایسه: آب‌شده با کارمزد', () => {
  const r = G.compareOffers({ type: 'melted', weight: '1', price: '10000000' }, [{ profit: '1' }, { profit: '0.5', wage: '20' }]);
  assert.equal(r.best, 1);
  assert.equal(s(r.rows[1].sell), '10050000');
});

test('سود و زیان: ضرر بعد از خرید با اجرت', () => {
  const r = G.profitLoss({ weight: '2', price: '10000000' }, '25,071,000', '');
  assert.equal(r.ready, true);
  assert.equal(s(r.sale), '20000000');
  assert.equal(s(r.pnl), '-5071000');
  assert.ok(Math.abs(r.pct - (-5071000 / 25071000 * 100)) < 1e-9);
  assert.equal(s(r.breakeven18), '12535500');
});

test('سود و زیان: سود، کسر هنگام فروش و عیار دیگر در حالت آنلاین', () => {
  const r = G.profitLoss({ weight: '1', price: '12000000' }, '10000000', '2');
  assert.equal(s(r.sale), '11760000');
  assert.equal(s(r.deductAmt), '240000');
  assert.equal(s(r.pnl), '1760000');
  const o = G.profitLoss({ mode: 'online', karat: 'p705', weight: '1', price: 15000000 }, '14100000', '');
  assert.equal(s(o.pnl), '0');
  assert.equal(s(o.breakeven18), '15000000');
  assert.equal(s(o.breakevenOwn), '14100000');
});

test('سود و زیان: ورودی ناقص یا نادرست', () => {
  assert.equal(G.profitLoss({ weight: '1', price: '1' }, '', '').ready, false);
  assert.equal(G.profitLoss({ weight: '1', price: '1' }, '1000', '120').errors.deduct, 'max100');
  assert.equal(G.profitLoss({ weight: '', price: '1' }, '1000', '').ready, false);
});

test('حباب سکه: ارزش طلای سکه‌ی تمام و نیم', () => {
  const r = G.coinBubble('sekee', 120000000, 10000000);
  // 8.133 × 1.2 × 10,000,000 = 97,596,000
  assert.equal(s(r.gold), '97596000');
  assert.equal(s(r.bubble), '22404000');
  assert.ok(Math.abs(r.pct - 22404000 / 97596000 * 100) < 1e-9);
  assert.equal(s(G.coinBubble('nim', 48798000, 10000000).bubble), '0');
  assert.equal(G.coinBubble('gerami', 1, 1), null);
  assert.equal(G.coinBubble('sekee', 0, 10000000), null);
});
