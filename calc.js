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

  /* ── واحد وزن و عیار ───────────────────────────────────── */

  /* مثقال بازار طلای ایران = ۴٫۶۰۸ گرم */
  var UNITS = { gram: ONE, mithqal: F(4608, 1000) };

  /* کد عیار: «18» یعنی ۱۸ عیار (از ۲۴)، «p750» یعنی عیار هزارم ۷۵۰ (از ۱۰۰۰).
     نسبت هر عیار به ۱۸ عیار (= ۷۵۰) برگردانده می‌شود. */
  function purityRatio(code) {
    var s = String(code == null ? '18' : code);
    if (s.charAt(0) === 'p') {
      var p = Number(s.slice(1));
      return p > 0 && p <= 1000 ? F(p, 750) : ONE;
    }
    var k = Number(s);
    return k > 0 && k <= 24 ? F(k, 18) : ONE;
  }
  function isBase18(code) { var s = String(code); return s === '18' || s === 'p750'; }

  function toGrams(weight, unit) { return mul(weight, UNITS[unit] || ONE); }

  /* ── محاسبه‌ی اصلی ─────────────────────────────────────── */

  /*
     طلای نو:
       ارزش طلا       = وزن (گرم؛ مثقال × ۴٫۶۰۸) × قیمت هر گرم همان عیار
       اجرت           = ارزش طلا × درصد اجرت  (یا: وزن به گرم × اجرت هر گرم به تومان)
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
    var purity = String(opts.karat == null ? '18' : opts.karat);

    var w = parseDecimal(opts.weight);
    if (!w.ok) errors.weight = w.error;
    var grams = toGrams(w.value, opts.unit);

    var p = parseAmount(opts.price);
    if (!p.ok) errors.price = p.error;
    var ratio = purityRatio(purity);
    var perGram = manual ? p.value : mul(p.value, ratio);
    var value = mul(grams, perGram);

    /* اجرت: درصدی از ارزش طلا، یا مبلغ ثابت برای هر گرم (wageMode = 'toman') */
    var wageExact = ZERO, wagePct = ZERO, wagePerGram = ZERO;
    var wageByAmount = opts.wageMode === 'toman';
    if (!isMelted) {
      if (wageByAmount) {
        var wa = parseAmount(opts.wage);
        if (!wa.ok) errors.wage = wa.error;
        wagePerGram = wa.value;
        wageExact = mul(grams, wagePerGram);
      } else {
        var wp = parsePercent(opts.wage);
        if (!wp.ok) errors.wage = wp.error;
        wagePct = wp.value;
        wageExact = pct(value, wagePct);
      }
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
      purity: purity,
      is18: isBase18(purity),
      ratio: ratio,
      grams: grams,
      perGram: round(perGram),
      valueExact: value,
      value: gold,
      wageMode: wageByAmount ? 'toman' : 'pct', wagePerGram: round(wagePerGram),
      pct: toNumber(wagePct), profitPct: toNumber(pp.value), taxPct: toNumber(taxPct),
      wageAmt: wageAmt, profitAmt: profitAmt, taxAmt: taxAmt,
      sell: gold + wageAmt + profitAmt + taxAmt,
      buy: gold,
      errors: errors,
      ready: !hasError && isPos(grams) && isPos(perGram)
    };
  }

  /* ── محاسبه‌ی برعکس از مبلغ فاکتور ─────────────────────────
     با دانستن مبلغ نهایی، وزن، قیمت و درصد سود و مالیات، اجرتی که فروشنده حساب کرده:
       فاکتور = ارزش + (اجرت + سود) × (۱ + مالیات)،  سود = (ارزش + اجرت) × درصد سود
       ⇒ اجرت = ((فاکتور − ارزش) ÷ (۱ + مالیات) − ارزش × سود) ÷ (۱ + سود)
     برای آب‌شده: کارمزد = (فاکتور − ارزش) ÷ ارزش */
  function reverseInvoice(opts, invoice) {
    var base = calculate(Object.assign({}, opts, { wage: '', wageMode: 'pct' }));
    var inv = parseAmount(invoice);
    var errors = Object.assign({}, base.errors);
    delete errors.wage;
    if (!inv.ok) errors.invoice = inv.error;
    var V = base.valueExact;
    var ready = Object.keys(errors).length === 0 && isPos(V) && isPos(inv.value);
    if (!ready) return { ready: false, errors: errors };
    var T = inv.value;
    var p = div(parsePercent(opts.profit).value, F(100));
    var out = { ready: true, errors: errors, melted: opts.type === 'melted', value: base.value };
    if (out.melted) {
      var c = div(sub(T, V), V);
      out.pct = toNumber(mul(c, F(100)));
      out.amount = round(sub(T, V));
      out.below = c.n < 0n;
      return out;
    }
    var t = div(parsePercent(opts.tax).value, F(100));
    var W = div(sub(div(sub(T, V), add(ONE, t)), mul(V, p)), add(ONE, p));
    out.wageAmt = round(W);
    out.pct = toNumber(mul(div(W, V), F(100)));
    out.perGram = round(div(W, base.grams));
    out.below = W.n < 0n;
    return out;
  }

  /* ── با این مبلغ چه وزنی می‌شود خرید؟ ─────────────────────
     فاکتور با وزن خطی است؛ وزن = بودجه ÷ فاکتور یک واحد وزن.
     جواب به ۰٫۰۰۱ پایین گرد می‌شود و با خود محاسبه چک می‌شود که از بودجه بیشتر نشود. */
  function budgetWeight(opts, budget) {
    var b = parseAmount(budget);
    var unitOpts = Object.assign({}, opts, { weight: '1' });
    var one = calculate(unitOpts);
    var errors = Object.assign({}, one.errors);
    delete errors.weight;
    if (!b.ok) errors.budget = b.error;
    if (Object.keys(errors).length || !one.ready || !isPos(b.value)) return { ready: false, errors: errors };
    var g = toGrams(ONE, opts.unit);
    var V1 = one.valueExact;
    var W1 = opts.type === 'melted' ? ZERO
      : opts.wageMode === 'toman' ? mul(g, parseAmount(opts.wage).value)
      : pct(V1, parsePercent(opts.wage).value);
    var P1 = pct(add(V1, W1), parsePercent(opts.profit).value);
    var T1 = opts.type === 'melted' ? ZERO : pct(add(W1, P1), parsePercent(opts.tax).value);
    var per = add(add(V1, W1), add(P1, T1));
    var milli = floor(div(mul(b.value, F(1000)), per));
    var res;
    for (var guard = 0; guard < 5 && milli > 0n; guard++) {
      res = calculate(Object.assign({}, opts, { weight: String(Number(milli) / 1000) }));
      if (res.sell <= round(b.value)) break;
      milli -= 1n;
    }
    if (milli <= 0n) return { ready: true, errors: errors, weight: 0, sell: 0n, left: round(b.value) };
    return { ready: true, errors: errors, weight: Number(milli) / 1000, sell: res.sell, left: round(b.value) - res.sell };
  }

  /* ── مقایسه‌ی پیشنهاد چند فروشنده ─────────────────────────
     هر پیشنهاد اجرت و سود خودش را دارد؛ وزن، عیار، قیمت و مالیات از فرم اصلی می‌آید.
     برای آب‌شده «سود» همان کارمزد است و اجرت نادیده گرفته می‌شود. */
  function compareOffers(opts, offers) {
    var rows = [], best = -1;
    for (var i = 0; i < offers.length; i++) {
      var o = offers[i] || {};
      var filled = String(o.wage || '').trim() !== '' || String(o.profit || '').trim() !== '';
      var r = calculate(Object.assign({}, opts, { wage: o.wage, profit: o.profit }));
      var row = { index: i, filled: filled, errors: r.errors, ready: filled && r.ready, sell: r.sell };
      rows.push(row);
      if (row.ready && (best < 0 || row.sell < rows[best].sell)) best = i;
    }
    var readyCount = 0;
    for (var j = 0; j < rows.length; j++) {
      if (!rows[j].ready) continue;
      readyCount++;
      rows[j].extra = rows[j].sell - rows[best].sell;
    }
    return { rows: rows, best: best, ready: readyCount >= 2 };
  }

  /* ── سود و زیان طلایی که قبلاً خریده‌ای ──────────────────────
     ارزش فروش امروز = ارزش طلا (وزن × قیمت همان عیار) × (۱ − کسر هنگام فروش)
     سود/زیان = ارزش فروش − مبلغی که پرداخته‌ای
     قیمت سربه‌سر = قیمت هر گرم ۱۸ عیاری که با آن ارزش فروش برابر پرداختی می‌شود */
  function profitLoss(opts, paid, deduct) {
    var base = calculate(Object.assign({}, opts, { wage: '', profit: '', tax: '' }));
    var errors = {};
    ['weight', 'price'].forEach(function (k) { if (base.errors[k]) errors[k] = base.errors[k]; });
    var pd = parseAmount(paid);
    if (!pd.ok) errors.paid = pd.error;
    var dd = parsePercent(deduct);
    if (!dd.ok) errors.deduct = dd.error;
    if (Object.keys(errors).length || !base.ready || !isPos(pd.value)) return { ready: false, errors: errors };
    var keep = sub(ONE, div(dd.value, F(100)));
    var saleExact = mul(base.valueExact, keep);
    var sale = round(saleExact);
    var paidN = round(pd.value);
    var pnl = sale - paidN;
    var out = {
      ready: true, errors: errors,
      sale: sale, paid: paidN, pnl: pnl,
      pct: toNumber(div(mul(F(pnl), F(100)), F(paidN))),
      deductAmt: round(base.valueExact) - sale
    };
    /* سربه‌سر: پرداختی ÷ (گرم × نسبت عیار × سهم باقی‌مانده) */
    var denom = mul(mul(base.grams, base.ratio), keep);
    out.breakeven18 = isPos(denom) ? round(div(F(paidN), denom)) : 0n;
    out.breakevenOwn = isPos(base.grams) && isPos(keep) ? round(div(F(paidN), mul(base.grams, keep))) : 0n;
    return out;
  }

  /* ── حباب سکه ────────────────────────────────────────────
     سکه‌ی تمام (امامی و بهار آزادی) ۸٫۱۳۳ گرم با عیار ۹۰۰ است؛ نیم و ربع به همان نسبت.
     ارزش طلای سکه = وزن × (۹۰۰ ÷ ۷۵۰) × قیمت هر گرم ۱۸ عیار؛ حباب = قیمت − ارزش طلا */
  var COIN_GRAMS = { sekee: F(8133, 1000), sekeb: F(8133, 1000), nim: F(40665, 10000), rob: F(203325, 100000) };

  function coinBubble(key, price, per18) {
    var g = COIN_GRAMS[key];
    if (!g || !(price > 0) || !(per18 > 0)) return null;
    var gold = mul(mul(g, F(900, 750)), F(Math.round(per18)));
    var bubble = sub(F(Math.round(price)), gold);
    return { gold: round(gold), bubble: round(bubble), pct: toNumber(div(mul(bubble, F(100)), gold)) };
  }

  return {
    coinBubble: coinBubble,
    profitLoss: profitLoss,
    compareOffers: compareOffers,
    reverseInvoice: reverseInvoice, budgetWeight: budgetWeight,
    F: F, add: add, sub: sub, mul: mul, div: div, pct: pct, whole: whole, round: round, floor: floor, toNumber: toNumber,
    toLatin: toLatin, parseDecimal: parseDecimal, parsePercent: parsePercent, parseAmount: parseAmount,
    UNITS: UNITS, purityRatio: purityRatio, isBase18: isBase18, toGrams: toGrams,
    calculate: calculate
  };
});
