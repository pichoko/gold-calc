/* محاسبه‌گر طلا — منطق محاسبه و دریافت قیمت لحظه‌ای */
(function () {
  'use strict';

  /* ── واژه‌نامه ─────────────────────────────────────────────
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
     هر درصدی که صفر باشد سهمش صفر می‌شود و به جمع اضافه نمی‌شود.
  ───────────────────────────────────────────────────────── */
  var HAS_WAGE = { new: true, melted: false };

  var DEFAULTS = { type: 'new', weight: '', karat: '18', wage: '', profit: '', tax: '', mode: 'online', manual: '' };
  /* اعداد نمونه: خاکستری داخل فیلدها و درصدی که تا وقتی فیلد خالی است اعمال می‌شود.
     وزن نمونه اعمال نمی‌شود؛ تا وزن وارد نشود، محاسبه‌ای انجام نمی‌شود. */
  var SAMPLE = { wage: '15', profit: '7', tax: '10' };

  var FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
  var AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

  function toLatin(value) {
    return String(value == null ? '' : value).replace(/[۰-۹٠-٩]/g, function (ch) {
      var i = FA_DIGITS.indexOf(ch);
      return i > -1 ? String(i) : String(AR_DIGITS.indexOf(ch));
    }).replace(/٫/g, '.').replace(/٬/g, ',');
  }

  function num(value) {
    var normalized = toLatin(value).trim().replace(/[,\s]/g, '');
    if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized)) return 0;
    var n = Number(normalized);
    return isFinite(n) ? n : 0;
  }

  /* ممیز شناور دودویی روی عددهایی مثل ۰٫۳ یا وزن ۱۰۶۱۳٫۴۶ خطای یک تومانی می‌دهد؛
     برای همین حساب با کسرهای صحیح BigInt انجام می‌شود و فقط در پایان گرد می‌شود. */
  function frac(value) {
    var s = toLatin(value).trim().replace(/[,\s]/g, '');
    if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)) return { n: 0n, d: 1n };
    var p = s.split('.');
    var f = p[1] || '';
    return { n: BigInt((p[0] || '0') + f), d: 10n ** BigInt(f.length) };
  }

  function addF(a, b) { return { n: a.n * b.d + b.n * a.d, d: a.d * b.d }; }
  function mulF(a, b) { return { n: a.n * b.n, d: a.d * b.d }; }
  function pctF(a, p) { return { n: a.n * p.n, d: a.d * p.d * 100n }; }
  function roundF(a) {
    var q = a.n / a.d, r = a.n % a.d;
    return r * 2n >= a.d ? q + 1n : q;
  }
  function wholeF(q) { return { n: q, d: 1n }; }
  function fracNum(a) { return a.d === 1n ? Number(a.n) : Number(a.n) / Number(a.d); }

  /* فیلد خالی یعنی «عدد نمونه»؛ عدد صفرِ واردشده یعنی واقعاً صفر؛ درصد بین ۰ تا ۱۰۰ */
  function pctFrac(value, sample) {
    var f = frac(toLatin(value).trim() === '' ? sample : value);
    return f.n > f.d * 100n ? { n: 100n, d: 1n } : f;
  }

  /* ── قالب‌بندی اعداد ── */
  var money = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 0 });
  var pctFmt = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 1 });
  var grouped = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
  var clock = new Intl.DateTimeFormat('fa-IR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

  function tomans(n) {
    if (typeof n === 'bigint') {
      try { return money.format(n); } catch (e) { return money.format(Number(n)); }
    }
    return money.format(Math.round(n));
  }
  function $id(id) { return document.getElementById(id); }

  /* جداکننده هزارگان هم‌زمان با تایپ و پاک‌کردن، بدون پریدن نشانگر */
  function groupLive(input) {
    var before = input.value;
    var caret = input.selectionStart;
    var from = caret == null ? before.length : caret;
    var digitsBefore = (toLatin(before.slice(0, from)).match(/\d/g) || []).length;

    var digits = toLatin(before).replace(/\D/g, '');
    var next = digits ? grouped.format(Number(digits)) : '';
    if (next === before) return;

    input.value = next;

    var pos = 0;
    if (digitsBefore > 0) {
      var seen = 0;
      while (pos < next.length) {
        if (/\d/.test(next.charAt(pos))) {
          seen++;
          if (seen === digitsBefore) { pos++; break; }
        }
        pos++;
      }
    }
    try { input.setSelectionRange(pos, pos); } catch (e) {}
  }

  /* ── وضعیت ─────────────────────────────────────────────── */

  /* هیچ‌چیز ذخیره نمی‌شود؛ هر بار که برنامه باز شود از همین پیش‌فرض‌ها شروع می‌شود */
  var S = Object.assign({}, DEFAULTS);
  if (!(S.type in HAS_WAGE)) S.type = 'new';
  if (S.mode !== 'manual') S.mode = 'online';
  if (S.karat == null) S.karat = '18';

  /* قیمت شبکه و ورودی‌ها فقط در حافظه‌ی همین صفحه می‌مانند */
  var net = { price: 0, time: '', status: 'idle', at: 0, busy: false };
  /* پیام کوتاه بعد از بروزرسانی دستی */
  var notice = { text: '', until: 0, timer: 0 };

  var el = {
    segType: $id('segType'), segMode: $id('segMode'),
    weight: $id('weight'), karat: $id('karat'), wage: $id('wage'), price: $id('price'),
    profit: $id('profit'), tax: $id('tax'),
    profitFieldLabel: $id('profitFieldLabel'),
    wageField: $id('wageField'), taxField: $id('taxField'),
    profitTaxGrid: $id('profitTaxGrid'),
    wageRow: $id('wageRow'), wageLbl: $id('wageLbl'), wageAmt: $id('wageAmt'),
    profitRow: $id('profitRow'), profitLbl: $id('profitLbl'), profitAmt: $id('profitAmt'),
    taxRow: $id('taxRow'), taxLbl: $id('taxLbl'), taxAmt: $id('taxAmt'),
    hint: $id('hint'), karatHint: $id('karatHint'),
    sell: $id('sell'), value: $id('value'), buy: $id('buy'),
    diff: $id('diff'), diffLbl: $id('diffLbl'), diffVal: $id('diffVal'),
    rate: $id('rate'), rateVal: $id('rateVal'), refresh: $id('refresh')
  };

  /* ── محاسبه ────────────────────────────────────────────── */

  /* ورودی‌ها و نتیجه بدون دست‌زدن به DOM؛ در حالت آنلاین قیمت پایه ۱۸ عیار
     است و بر اساس عیار تبدیل می‌شود، در حالت دستی همان قیمت هر گرمِ عیار
     انتخاب‌شده است. درصدها بین ۰ تا ۱۰۰ محدود می‌شوند.

     هر جزء به تومان کامل گرد می‌شود و جمع از همان جزء‌های گردشده ساخته
     می‌شود تا ردیف‌های تفکیک‌شده دقیقاً با مبلغ نهایی بخوانند. */
  function calculateGold(opts) {
    var karat = Number(opts.karat) || 18;
    var manual = opts.mode !== 'online';
    var base = frac(opts.price);
    var perGram = manual ? base : mulF(base, { n: BigInt(karat), d: 18n });
    var weight = frac(opts.weight);
    var value = mulF(weight, perGram);
    var isMelted = opts.type === 'melted';
    var priced = HAS_WAGE[opts.type];
    var pct = priced ? pctFrac(opts.wage, SAMPLE.wage) : { n: 0n, d: 1n };
    var profitPct = pctFrac(opts.profit, SAMPLE.profit);
    var taxPct = isMelted ? { n: 0n, d: 1n } : pctFrac(opts.tax, SAMPLE.tax);

    var gold = roundF(value);
    var wageAmt = roundF(pctF(value, pct));
    var profitAmt = roundF(pctF(addF(value, wholeF(wageAmt)), profitPct));
    var taxAmt = isMelted ? 0n : roundF(pctF(addF(wholeF(wageAmt), wholeF(profitAmt)), taxPct));

    return {
      karat: karat, perGram: roundF(perGram),
      value: gold, pct: fracNum(pct), profitPct: fracNum(profitPct), taxPct: fracNum(taxPct),
      wageAmt: wageAmt, profitAmt: profitAmt, taxAmt: taxAmt,
      sell: gold + wageAmt + profitAmt + taxAmt, buy: gold,
      ready: weight.n > 0n && perGram.n > 0n
    };
  }

  function calc() {
    return calculateGold({
      weight: S.weight, karat: S.karat, type: S.type,
      wage: S.wage, profit: S.profit, tax: S.tax,
      price: S.mode === 'online' ? net.price : S.manual,
      mode: S.mode
    });
  }

  /* ── رندر ──────────────────────────────────────────────── */

  function placeThumbs() {
    var groups = document.querySelectorAll('[data-thumb]');
    for (var i = 0; i < groups.length; i++) {
      var seg = groups[i];
      var thumb = seg.querySelector('.seg-thumb');
      var active = seg.querySelector('.is-active');
      if (!thumb || !active) continue;

      var sr = seg.getBoundingClientRect();
      var ar = active.getBoundingClientRect();
      if (!ar.width) continue;

      thumb.style.width = ar.width + 'px';
      thumb.style.height = ar.height + 'px';
      thumb.style.top = (ar.top - sr.top - seg.clientTop) + 'px';
      thumb.style.transform = 'translateX(' + (ar.left - sr.left - seg.clientLeft) + 'px)';
    }
  }

  function setHint(text, isError) {
    el.hint.textContent = text;
    el.hint.classList.toggle('is-err', !!isError);
  }

  function flash(text, ms) {
    notice.text = text;
    notice.until = Date.now() + ms;
    clearTimeout(notice.timer);
    notice.timer = setTimeout(function () {
      notice.until = 0;
      paint();
    }, ms + 60);
    paint();
  }

  function paint() {
    var online = S.mode === 'online';
    var hasWage = HAS_WAGE[S.type];
    var isMelted = S.type === 'melted';
    var c = calc();

    /* نوع طلا و حالت قیمت */
    Array.prototype.forEach.call(el.segType.querySelectorAll('[data-type]'), function (b) {
      var active = b.getAttribute('data-type') === S.type;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    Array.prototype.forEach.call(el.segMode.querySelectorAll('[data-mode]'), function (b) {
      var active = b.getAttribute('data-mode') === S.mode;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    placeThumbs();

    /* اجرت و مالیات فقط برای طلای نو؛ سود آب‌شده با عنوان کارمزد نمایش داده می‌شود */
    el.wageField.hidden = !hasWage;
    el.wageRow.hidden = !hasWage;
    el.profitFieldLabel.textContent = isMelted ? 'کارمزد (٪)' : 'سود فروشنده (٪)';
    el.taxField.hidden = isMelted;
    el.profitTaxGrid.classList.toggle('is-melted', isMelted);
    el.profitRow.hidden = false;
    el.taxRow.hidden = isMelted;

    /* فیلد قیمت */
    el.price.readOnly = online;
    if (document.activeElement !== el.price) {
      el.price.value = online
        ? (net.price > 0 ? grouped.format(net.price) : '')
        : (num(S.manual) > 0 ? grouped.format(num(S.manual)) : '');
    }

    /* پیام منبع قیمت — «نرخ» ساعت خود tgju است، «بررسی» ساعت همین دستگاه */
    var checked = net.at ? clock.format(new Date(net.at)) : '';
    if (online) {
      if (net.status === 'loading' && !net.price) setHint('در حال دریافت قیمت…');
      else if (net.price && net.status === 'ok') setHint('نرخ ' + (net.source || 'tgju') + ' ' + (net.time || '—') + (checked ? ' · بررسی ' + checked : ''));
      else if (net.price) setHint('نرخ ذخیره‌شده ' + (net.time || '—') + (checked ? ' · بررسی ' + checked : ''));
      else if (net.status === 'error') setHint('دریافت قیمت آنلاین ممکن نشد — قیمت را دستی وارد کنید', true);
      else setHint('در حال دریافت قیمت…');
    } else if (net.status === 'error' && !net.price && !(num(S.manual) > 0)) {
      setHint('دریافت قیمت آنلاین ممکن نشد — قیمت را دستی وارد کنید', true);
    } else {
      setHint('قیمت دستی');
    }

    if (notice.until > Date.now() && notice.text) setHint(notice.text);

    /* قیمت هر گرم برای عیار انتخاب‌شده — فقط برای نرخ آنلاین که ۱۸ عیار است */
    if (online && c.karat !== 18 && c.perGram > 0) {
      el.karatHint.hidden = false;
      el.karatHint.textContent = 'هر گرم ' + tomans(c.karat) + ' عیار: ' + tomans(c.perGram) + ' تومان';
    } else {
      el.karatHint.hidden = true;
    }

    /* نتیجه */
    var sellText = c.ready ? tomans(c.sell) : '—';
    el.sell.textContent = sellText;
    /* مبلغ‌های چند میلیاردی از عرض کارت بیرون می‌زدند؛ برایشان قلم کوچک‌تر می‌شود */
    el.sell.classList.toggle('is-long', sellText.length > 12);
    el.sell.classList.toggle('is-tiny', sellText.length > 16);
    el.value.textContent = c.ready ? tomans(c.value) : '—';
    el.wageLbl.textContent = hasWage ? 'اجرت (' + pctFmt.format(c.pct) + '٪)' : 'اجرت';
    el.wageAmt.textContent = c.ready ? tomans(c.wageAmt) : '—';
    el.profitLbl.textContent = (isMelted ? 'کارمزد' : 'سود فروشنده') + ' (' + pctFmt.format(c.profitPct) + '٪)';
    el.profitAmt.textContent = c.ready ? tomans(c.profitAmt) : '—';
    el.taxLbl.textContent = 'مالیات ارزش افزوده (' + pctFmt.format(c.taxPct) + '٪)';
    el.taxAmt.textContent = c.ready ? tomans(c.taxAmt) : '—';
    el.buy.textContent = c.ready ? tomans(c.buy) : '—';

    var diffAmt = c.sell - c.buy;
    if (!c.ready) {
      el.diff.classList.remove('is-zero');
      el.diffLbl.textContent = 'تفاوت خرید و فروش';
      el.diffVal.textContent = '—';
    } else if (diffAmt > 0) {
      el.diff.classList.remove('is-zero');
      el.diffLbl.textContent = 'تفاوت خرید و فروش';
      el.diffVal.textContent = tomans(diffAmt) + ' تومان';
    } else {
      el.diff.classList.add('is-zero');
      el.diffLbl.textContent = (isMelted ? 'بدون کارمزد' : 'بدون اجرت') + ' — اختلافی وجود ندارد';
      el.diffVal.textContent = '۰ تومان';
    }

    /* دکمه بروزرسانی */
    el.refresh.hidden = !(online || net.status === 'error');
    el.refresh.classList.toggle('is-busy', net.busy);
    el.refresh.disabled = net.busy;

    /* نرخ زنده در هدر */
    el.rate.hidden = !(net.price > 0);
    if (net.price > 0) {
      el.rateVal.textContent = tomans(net.price) + ' تومان';
      el.rate.setAttribute('data-state', net.status === 'ok' ? 'ok' : 'stale');
    }
  }

  /* همه‌ی عددهای واردشده پاک می‌شوند تا برنامه هیچ‌چیز به یاد نداشته باشد */
  function reset() {
    if (document.activeElement && document.activeElement.tagName === 'INPUT') document.activeElement.blur();
    S = Object.assign({}, DEFAULTS);
    el.weight.value = '';
    el.wage.value = '';
    el.profit.value = '';
    el.tax.value = '';
    el.price.value = '';
    el.karat.value = S.karat;
    notice.text = '';
    notice.until = 0;
    clearTimeout(notice.timer);
    paint();
  }

  /* ── دریافت قیمت آنلاین ────────────────────────────────── */

  var pending = null;

  function loadOnline(force, manual) {
    if (pending) return pending;
    if (!force && net.price && Date.now() - net.at < 45000) return Promise.resolve();

    if (!net.price) net.status = 'loading';
    /* فقط بروزرسانی دستی (و اولین بارگذاری) آیکون را می‌چرخاند */
    net.busy = !!manual || !net.price;
    paint();

    var settle = function () {
      pending = null;
      net.busy = false;
      paint();
    };

    pending = new Promise(function (resolve) {
      var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 30000);

      fetch('api/gold' + (force ? '?fresh=1' : ''), {
        cache: 'no-store',
        headers: { accept: 'application/json' },
        signal: ctrl ? ctrl.signal : undefined
      })
        .then(function (res) {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return res.json();
        })
        .then(function (data) {
          if (!data || !data.ok || !(Number(data.toman) > 0)) throw new Error('bad payload');
          net.price = Number(data.toman);
          net.time = data.time || '';
          net.source = data.source || '';
          net.status = 'ok';
          net.at = Date.now();
        })
        .catch(function () {
          net.status = 'error';
          if (!net.price && S.mode === 'online') S.mode = 'manual';
        })
        .then(function () {
          clearTimeout(timer);
          resolve();
        });
    }).then(settle);

    return pending;
  }

  /* با لمس فیلد، عدد پاک می‌شود تا راحت تایپ کنی؛ مقدار قبلی دست‌نخورده
     می‌ماند، و اگر فیلد را خالی رها کنی، همان مقدار قبلی برمی‌گردد */
  function clearOnFocus(input, key) {
    var previous = '';
    input.addEventListener('focus', function () {
      previous = input.value;
      input.value = '';
    });
    input.addEventListener('blur', function () {
      if (input.value.trim()) return;
      input.value = previous;
      S[key] = previous;
      paint();
    });
  }

  /* ── رویدادها ──────────────────────────────────────────── */

  el.segType.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-type]');
    if (!btn) return;
    S.type = btn.getAttribute('data-type');
    paint();
  });

  el.segMode.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-mode]');
    if (!btn) return;
    var mode = btn.getAttribute('data-mode');
    if (mode === S.mode) return;
    if (mode === 'online' && net.status === 'error' && !net.price) {
      loadOnline(true, true).then(function () {
        if (net.status !== 'ok') flash('دریافت قیمت آنلاین ناموفق بود', 2600);
      });
    }

    /* قیمت دستی قبلی را هنگام جابه‌جایی بین حالت‌ها حفظ می‌کنیم؛ نرخ آنلاین
       ۱۸ عیار است، پس برای حالت دستی به قیمت همان عیارِ انتخاب‌شده تبدیل می‌شود */
    if (mode === 'manual' && !S.manual && net.price > 0) {
      var k = Number(S.karat) || 18;
      S.manual = grouped.format(Math.round(net.price * k / 18));
    }
    S.mode = mode;
    if (mode === 'online' && !net.price) loadOnline(false);
    paint();
  });

  el.refresh.addEventListener('click', function () {
    if (S.mode !== 'online' && net.status === 'error') S.mode = 'online';
    var p = loadOnline(true, true);
    if (p && p.then) {
      p.then(function () {
        if (net.status === 'ok') {
          el.refresh.classList.add('is-done');
          setTimeout(function () { el.refresh.classList.remove('is-done'); }, 1500);
          flash('بررسی شد · نرخ ' + (net.time || '—'), 2600);
        } else {
          flash('بروزرسانی ناموفق بود — دوباره بزنید', 2600);
        }
      });
    }
  });

  el.weight.addEventListener('input', function () { S.weight = el.weight.value; paint(); });
  el.wage.addEventListener('input', function () { S.wage = el.wage.value; paint(); });
  el.profit.addEventListener('input', function () { S.profit = el.profit.value; paint(); });
  el.tax.addEventListener('input', function () { S.tax = el.tax.value; paint(); });

  clearOnFocus(el.weight, 'weight');
  clearOnFocus(el.wage, 'wage');
  clearOnFocus(el.profit, 'profit');
  clearOnFocus(el.tax, 'tax');

  el.karat.addEventListener('change', function () { S.karat = el.karat.value; paint(); });

  el.price.addEventListener('input', function () {
    if (S.mode !== 'manual') return;
    groupLive(el.price);
    S.manual = el.price.value;
    paint();
  });

  el.price.addEventListener('blur', function () {
    if (S.mode !== 'manual') return;
    var v = num(el.price.value);
    S.manual = v > 0 ? grouped.format(v) : '';
    paint();
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target && e.target.tagName === 'INPUT') e.target.blur();
  });

  window.addEventListener('resize', placeThumbs);
  window.addEventListener('orientationchange', function () { setTimeout(placeThumbs, 120); });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(placeThumbs).catch(function () {});
  }

  /* در بازگشت از پس‌زمینه پس از دو دقیقه بازنشانی می‌شود؛
     مرورگر قفل دستگاه را از جابه‌جایی بین برنامه‌ها تشخیص نمی‌دهد. */
  var LOCK_AFTER = 120000;
  var hiddenAt = 0;
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') {
      hiddenAt = Date.now();
    } else {
      var away = hiddenAt ? Date.now() - hiddenAt : 0;
      hiddenAt = 0;
      if (away >= LOCK_AFTER) reset();
      if (S.mode === 'online' && Date.now() - net.at > 45000) loadOnline(true, false);
    }
  });

  /* رویدادهای خروج ممکن است هنگام بستن برنامه در همه مرورگرها اجرا نشوند. */
  window.addEventListener('pagehide', reset);
  window.addEventListener('beforeunload', reset);

  /* اگر مرورگر صفحه را از حافظه برگرداند (بدون بازشدن تازه) هم مثل بار اول شروع می‌کنیم */
  window.addEventListener('pageshow', function (e) {
    if (e.persisted) reset();
  });

  /* بروزرسانی خودکار: هر ۹۰ ثانیه، بی‌صدا و بدون چرخش آیکون */
  setInterval(function () {
    if (S.mode === 'online' && document.visibilityState === 'visible') loadOnline(true, false);
  }, 90000);

  /* ── شروع ──────────────────────────────────────────────── */

  /* نسخه‌های قبلی ورودی‌ها را در همین مرورگر ذخیره می‌کردند؛ آن داده‌ی قدیمی یک بار پاک می‌شود */
  try {
    localStorage.removeItem('goldcalc.v1');
    localStorage.removeItem('goldcalc.v2');
  } catch (e) {}

  if (!el.karat.querySelector('option[value="' + S.karat + '"]')) S.karat = '18';
  el.weight.value = S.weight;
  el.wage.value = S.wage;
  el.profit.value = S.profit;
  el.tax.value = S.tax;
  el.karat.value = S.karat;

  paint();
  loadOnline(false);

  /* برای اطمینان از جای‌گیری درست، بعد از اولین رنگ‌آمیزی دوباره محاسبه شود */
  requestAnimationFrame(placeThumbs);
})();
