/* محاسبه‌گر طلا — منطق خالص محاسبه، بدون DOM
 * در مرورگر به‌صورت window.GoldCalc و در Node (برای تست‌ها) با require در دسترس است.
 *
 * ممیز شناور دودویی روی عددهایی مثل ۰٫۳ یا وزن ۱۰۶۱۳٫۴۶ خطای یک تومانی می‌دهد؛
 * برای همین حساب با کسرهای صحیح BigInt انجام می‌شود و فقط در پایان گرد می‌شود.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.GoldCalc = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ── کسرهای دقیق ───────────────────────────────────────── */

  var ZERO = { n: 0n, d: 1n };
  var ONE = { n: 1n, d: 1n };

  function F(n, d) { return { n: BigInt(n), d: BigInt(d == null ? 1 : d) }; }
  function add(a, b) { return { n: a.n * b.d + b.n * a.d, d: a.d * b.d }; }
  function sub(a, b) { return { n: a.n * b.d - b.n * a.d, d: a.d * b.d }; }
  function mul(a, b) { return { n: a.n * b.n, d: a.d * b.d }; }
  function div(a, b) {
    if (b.n === 0n) return ZERO;
    var n = a.n * b.d, d = a.d * b.n;
    return d < 0n ? { n: -n, d: -d } : { n: n, d: d };
  }
  function pct(a, p) { return { n: a.n * p.n, d: a.d * p.d * 100n }; }
  function whole(q) { return { n: q, d: 1n }; }
  function isPos(a) { return a.n > 0n; }
  /* گرد کردن به نزدیک‌ترین عدد صحیح؛ نیمه از صفر دور می‌شود */
  function round(a) {
    var neg = a.n < 0n, n = neg ? -a.n : a.n;
    var q = n / a.d, r = n % a.d;
    if (r * 2n >= a.d) q += 1n;
    return neg ? -q : q;
  }
  function floor(a) {
    var q = a.n / a.d;
    if (a.n < 0n && q * a.d !== a.n) q -= 1n;
    return q;
  }
  function toNumber(a) { return a.d === 1n ? Number(a.n) : Number(a.n) / Number(a.d); }

  /* ── خواندن ورودی ──────────────────────────────────────── */

  var FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
  var AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

  function toLatin(value) {
    return String(value == null ? '' : value).replace(/[۰-۹٠-٩]/g, function (ch) {
      var i = FA_DIGITS.indexOf(ch);
      return i > -1 ? String(i) : String(AR_DIGITS.indexOf(ch));
    });
  }

  function digitsToFrac(intPart, fracPart) {
    var f = fracPart || '';
    return { n: BigInt((intPart || '0') + f), d: 10n ** BigInt(f.length) };
  }

  /* وزن و درصد: هر کدام از . , / ٫ ، ٬ ممیز حساب می‌شود (۲/۵ ، 2,5 و ۲٫۵ همه یعنی دو و نیم).
     خروجی: { ok, empty, value, error } — error یکی از 'format' یا 'max100' است. */
  function parseDecimal(raw) {
    var s = toLatin(raw).replace(/\s+/g, '');
    if (s === '') return { ok: true, empty: true, value: ZERO };
    s = s.replace(/[.,\/٫،٬]/g, '.');
    var m = /^(\d*)(?:\.(\d*))?$/.exec(s);
    if (!m || (m[1] === '' && !m[2])) return { ok: false, empty: false, value: ZERO, error: 'format' };
    return { ok: true, empty: false, value: digitsToFrac(m[1], m[2]) };
  }

  function parsePercent(raw) {
    var r = parseDecimal(raw);
    if (r.ok && r.value.n > r.value.d * 100n) return { ok: false, empty: false, value: F(100), error: 'max100' };
    return r;
  }

  /* مبلغ به تومان: عدد صحیح، با جداکننده‌ی هزارگان دلخواه (۲۵,۰۰۰,۰۰۰ یا ۲۵٬۰۰۰٬۰۰۰ یا 25.000.000) */
  function parseAmount(raw) {
    if (typeof raw === 'number') {
      return isFinite(raw) && raw >= 0 ? { ok: true, empty: raw === 0, value: whole(BigInt(Math.round(raw))) } : { ok: false, empty: false, value: ZERO, error: 'format' };
    }
    var s = toLatin(raw).replace(/[\s,٬'’]/g, '');
    if (s === '') return { ok: true, empty: true, value: ZERO };
    if (/^\d{1,3}(?:\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    if (!/^\d+$/.test(s)) return { ok: false, empty: false, value: ZERO, error: 'format' };
    return { ok: true, empty: false, value: whole(BigInt(s)) };
  }

  /* ── محاسبه‌ی اصلی ─────────────────────────────────────── */

  /*
     طلای نو:
       ارزش طلا       = وزن × قیمت هر گرم همان عیار
       اجرت           = ارزش طلا × درصد اجرت
       سود فروشنده    = (ارزش طلا + اجرت) × درصد سود
       مالیات         = (اجرت + سود) × درصد مالیات
       قیمت فروش      = ارزش طلا + اجرت + سود + مالیات
     آب‌شده:
       کارمزد         = ارزش طلا × درصد کارمزد
       قیمت فروش      = ارزش طلا + کارمزد (بدون اجرت و مالیات)
     قیمت خرید از شما = ارزش طلا

     فیلد خالی (عدد خاکستری) یعنی صفر. در حالت آنلاین قیمت پایه ۱۸ عیار است و بر اساس
     عیار تبدیل می‌شود؛ در حالت دستی همان قیمت هر گرمِ عیار انتخاب‌شده است.
     هر جزء به تومان کامل گرد می‌شود و جمع از همان جزءهای گردشده ساخته می‌شود.
  */
  function calculate(opts) {
    var errors = {};
    var isMelted = opts.type === 'melted';
    var manual = opts.mode !== 'online';
    var karat = Number(opts.karat) || 18;

    var w = parseDecimal(opts.weight);
    if (!w.ok) errors.weight = w.error;
    var grams = w.value;

    var p = parseAmount(opts.price);
    if (!p.ok) errors.price = p.error;
    var ratio = F(karat, 18);
    var perGram = manual ? p.value : mul(p.value, ratio);
    var value = mul(grams, perGram);

    var wageExact = ZERO, wagePct = ZERO;
    if (!isMelted) {
      var wp = parsePercent(opts.wage);
      if (!wp.ok) errors.wage = wp.error;
      wagePct = wp.value;
      wageExact = pct(value, wagePct);
    }
    var pp = parsePercent(opts.profit);
    if (!pp.ok) errors.profit = pp.error;
    var taxPct = ZERO;
    if (!isMelted) {
      var tp = parsePercent(opts.tax);
      if (!tp.ok) errors.tax = tp.error;
      taxPct = tp.value;
    }

    var gold = round(value);
    var wageAmt = round(wageExact);
    var profitAmt = round(pct(add(value, whole(wageAmt)), pp.value));
    var taxAmt = isMelted ? 0n : round(pct(add(whole(wageAmt), whole(profitAmt)), taxPct));
    var hasError = Object.keys(errors).length > 0;

    return {
      karat: karat,
      grams: grams,
      perGram: round(perGram),
      valueExact: value,
      value: gold,
      pct: toNumber(wagePct), profitPct: toNumber(pp.value), taxPct: toNumber(taxPct),
      wageAmt: wageAmt, profitAmt: profitAmt, taxAmt: taxAmt,
      sell: gold + wageAmt + profitAmt + taxAmt,
      buy: gold,
      errors: errors,
      ready: !hasError && isPos(grams) && isPos(perGram)
    };
  }

  return {
    F: F, add: add, sub: sub, mul: mul, div: div, pct: pct, whole: whole, round: round, floor: floor, toNumber: toNumber,
    toLatin: toLatin, parseDecimal: parseDecimal, parsePercent: parsePercent, parseAmount: parseAmount,
    calculate: calculate
  };
});
