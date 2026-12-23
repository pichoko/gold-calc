<<<<<<< HEAD
/* محاسبه‌گر طلا — منطق محاسبه و دریافت قیمت لحظه‌ای */
(function () {
  'use strict';

  /* ── واژه‌نامه ─────────────────────────────────────────────
     محاسبه برای طلای نو:
       ارزش طلا       = وزن × قیمت هر گرم همان عیار
       اجرت           = ارزش طلا × درصد اجرت
       سود فروشنده    = (ارزش طلا + اجرت) × درصد سود
       مالیات         = (اجرت + سود) × درصد مالیات
       قیمت فروش      = ارزش طلا + اجرت + سود + مالیات

     محاسبه برای آب‌شده:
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

=======
/*-------------------- GOLD-CALC FIXED v2.0 --------------------*/
(function () {
  'use strict';

  /* ========== CONSTANTS & DEFAULTS ========== */
  var HAS_WAGE = { new: true, melted: false };
  
  var DEFAULTS = { 
    type: 'new', weight: '', karat: '18', 
    wage: '', profit: '', tax: '', 
    mode: 'online', manual: '' 
  };
  
  var SAMPLE = { wage: '15', profit: '7', tax: '10' };
  
  var FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
  var AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

  /* ========== UTILITY FUNCTIONS ========== */

  /**
   * Convert Persian/Arabic digits to Latin
   */
  function toLatin(value) {
    return String(value == null ? '' : value)
      .replace(/[۰-۹٠-٩]/g, function (ch) {
        var i = FA_DIGITS.indexOf(ch);
        return i > -1 ? String(i) : String(AR_DIGITS.indexOf(ch));
      })
      .replace(/٫/g, '.').replace(/,\,/g, ',');
  }

  /**
   * Parse input to number, return 0 for invalid
   */
>>>>>>> 097c253 (gold-calc v2.0: Bug fixes, architecture improvements, and optimizations)
  function num(value) {
    var normalized = toLatin(value).trim().replace(/[,\s]/g, '');
    if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized)) return 0;
    var n = Number(normalized);
    return isFinite(n) ? n : 0;
  }

<<<<<<< HEAD
  /* فیلد خالی یعنی «عدد نمونه»؛ عدد صفرِ واردشده یعنی واقعاً صفر */
=======
  /**
   * Get percentage from value or use sample
   */
>>>>>>> 097c253 (gold-calc v2.0: Bug fixes, architecture improvements, and optimizations)
  function pctOf(value, sample) {
    return toLatin(value).trim() === '' ? num(sample) : num(value);
  }

<<<<<<< HEAD
  var money = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 0 });
  var pctFmt = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 1 });
  var grouped = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
  var clock = new Intl.DateTimeFormat('fa-IR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

  function tomans(n) { return money.format(Math.round(n)); }
  function $id(id) { return document.getElementById(id); }

  /* جداکننده هزارگان هم‌زمان با تایپ و پاک‌کردن، بدون پریدن نشانگر */
=======
  /* ========== NUMBER FORMATTING ========== */
  var moneyFmt = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 0 });
  var pctFmt = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 1 });
  var groupedFmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
  var clock = new Intl.DateTimeFormat('fa-IR', { 
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23' 
  });

  function tomans(n) { return moneyFmt.format(Math.round(n)); }
  function $(id) { return document.getElementById(id); }

  /* ========== LIVE GROUPING WITH CURSOR FIX ========== */
>>>>>>> 097c253 (gold-calc v2.0: Bug fixes, architecture improvements, and optimizations)
  function groupLive(input) {
    var before = input.value;
    var caret = input.selectionStart;
    var from = caret == null ? before.length : caret;
<<<<<<< HEAD
    var digitsBefore = (toLatin(before.slice(0, from)).match(/\d/g) || []).length;

    var digits = toLatin(before).replace(/\D/g, '');
    var next = digits ? grouped.format(Number(digits)) : '';
=======

    /* Count digits before caret */
    var digitsBefore = (toLatin(before.slice(0, from)).match(/\d/g) || []).length;

    /* Remove non-digits, format */
    var digits = toLatin(before).replace(/\D/g, '');
    var next = digits ? groupedFmt.format(Number(digits)) : '';

>>>>>>> 097c253 (gold-calc v2.0: Bug fixes, architecture improvements, and optimizations)
    if (next === before) return;

    input.value = next;

<<<<<<< HEAD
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
=======
    /* Restore cursor based on DIGIT count, not character position */
    var pos = 0, seen = 0;
    for (var i = 0; i < next.length && seen < digitsBefore; i++) {
      if (/\d/.test(next.charAt(i))) {
        seen++;
        pos = i + 1;
      }
    }
    if (seen < digitsBefore) pos = next.length;

    try { input.setSelectionRange(pos, pos); } catch (e) {}
  }

  /* ========== STATE MANAGEMENT ========== */
>>>>>>> 097c253 (gold-calc v2.0: Bug fixes, architecture improvements, and optimizations)
  var S = Object.assign({}, DEFAULTS);
  if (!(S.type in HAS_WAGE)) S.type = 'new';
  if (S.mode !== 'manual') S.mode = 'online';
  if (S.karat == null) S.karat = '18';

<<<<<<< HEAD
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

  function calc() {
    var karat = Number(S.karat) || 18;
    var manual = S.mode !== 'online';
    var base = manual ? num(S.manual) : net.price;
    /* قیمت دستی همان قیمت هر گرمِ عیار انتخاب‌شده است و تبدیل نمی‌خورد؛
       نرخ آنلاین همیشه ۱۸ عیار است و بر اساس عیار انتخاب‌شده تبدیل می‌شود */
    var perGram = manual ? base : base * karat / 18;
    var weight = num(S.weight);
    var value = weight * perGram;
    var isMelted = S.type === 'melted';
    var priced = HAS_WAGE[S.type];          /* اجرت فقط برای طلای نو */
    var pct = priced ? pctOf(S.wage, SAMPLE.wage) : 0;
    var profitPct = pctOf(S.profit, SAMPLE.profit);
    var taxPct = isMelted ? 0 : pctOf(S.tax, SAMPLE.tax);

    /* هر جزء به تومان کامل گرد می‌شود و جمع از همان جزءهای گردشده ساخته می‌شود
       تا ردیف‌های تفکیک‌شده دقیقاً با مبلغ نهایی بخوانند */
    var gold = Math.round(value);
    var wageAmt = Math.round(value * pct / 100);
    var profitAmt = Math.round((value + wageAmt) * profitPct / 100);
    var taxAmt = isMelted ? 0 : Math.round((wageAmt + profitAmt) * taxPct / 100);

    return {
      karat: karat, perGram: perGram, weight: weight, value: gold, pct: pct,
      profitPct: profitPct, taxPct: taxPct,
      wageAmt: wageAmt, profitAmt: profitAmt, taxAmt: taxAmt,
      sell: gold + wageAmt + profitAmt + taxAmt, buy: gold,
      ready: weight > 0 && perGram > 0
    };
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

=======
  var net = { price: 0, time: '', status: 'idle', at: 0, busy: false };
  var notice = { text: '', until: 0, timer: 0 };

  var el = {
    segType: $('#segType'), segMode: $('#segMode'),
    weight: $('#weight'), karat: $('#karat'), wage: $('#wage'), price: $('#price'),
    profit: $('#profit'), tax: $('#tax'),
    sell: $('#sell'), value: $('#value'),
    wageAmt: $('#wageAmt'), profitAmt: $('#profitAmt'), taxAmt: $('#taxAmt'),
    buy: $('#buy'), diffVal: $('#diffVal')
  };

  /* ========== MODE BUTTON UI ========== */
  function updateModeButton(mode) {
    var buttons = el.segMode.querySelectorAll('button');
    buttons.forEach(function (btn) {
      btn.classList.toggle('is-active', btn.dataset.mode === mode);
    });
  }

  /* ========== FLASH MESSAGE ========== */
  function flash(text, duration) {
    notice.text = text;
    notice.until = Date.now() + (duration || 3000);
    clearTimeout(notice.timer);
    notice.timer = setTimeout(function () {
      notice.text = '';
    }, duration || 3000);
  }

  /* ========== PURE CALCULATION ENGINE ========== */
  /**
   * Calculate gold price - pure function, no DOM dependency
   * @param {Object} opts - Calculation options
   * @returns {Object} Calculation results
   */
  function calculateGold(opts) {
    var weight = num(opts.weight) || 0;
    var karat = num(opts.karat) || 18;
    var type = opts.type || 'new';
    var wage = Math.min(Math.max(num(opts.wage) || 0, 0), 100);
    var profit = Math.min(Math.max(num(opts.profit) || 0, 0), 100);
    var tax = Math.min(Math.max(num(opts.tax) || 0, 0), 100);
    var basePrice = num(opts.price) || 0;
    var mode = opts.mode || 'online';

    /* Purity factor based on 18k reference */
    var purityFactor = karat / 18;

    /* Gold value (pure gold weight × price per gram × purity) */
    var goldValue = weight * basePrice * purityFactor;

    var result = {
      weight: weight,
      karat: karat,
      type: type,
      goldValue: goldValue,
      wage: wage,
      profit: profit,
      tax: tax,
      mode: mode,
      goldValueStr: tomans(goldValue)
    };

    if (type === 'new') {
      /* NEW GOLD CALCULATIONS */
      var wageAmt = goldValue * (wage / 100);
      var profitAmt = (goldValue + wageAmt) * (profit / 100);
      var taxAmt = (wageAmt + profitAmt) * (tax / 100);
      var sell = goldValue + wageAmt + profitAmt + taxAmt;
      var buy = goldValue;

      result.wageAmt = wageAmt;
      result.profitAmt = profitAmt;
      result.taxAmt = taxAmt;
      result.sell = sell;
      result.buy = buy;
      result.sellStr = tomans(sell);
      result.buyStr = tomans(buy);
      result.diff = sell - buy;
      result.diffStr = tomans(sell - buy);
    } else {
      /* MELTED/GOLF-CALCULATED */
      var workmanship = goldValue * (wage / 100);
      result.wageAmt = workmanship;
      result.profitAmt = 0;
      result.taxAmt = 0;
      result.sell = goldValue + workmanship;
      result.buy = goldValue;
      result.sellStr = tomans(goldValue + workmanship);
      result.buyStr = tomans(goldValue);
      result.diff = workmanship;
      result.diffStr = tomans(workmanship);
    }

    return result;
  }

  /* ========== EVENT HANDLERS ========== */

  /* Type selection (new/melted) */
  el.segType.addEventListener('click', function (e) {
    if (e.target.tagName === 'BUTTON') {
      S.type = e.target.dataset.type;
      var buttons = el.segType.querySelectorAll('button');
      buttons.forEach(function (btn) {
        btn.classList.toggle('is-active', btn.dataset.type === S.type);
      });
      paint();
    }
  });

  /* Mode selection (online/manual) */
  el.segMode.addEventListener('change', function (e) {
    if (e.target.tagName === 'BUTTON') {
      S.mode = e.target.dataset.mode;
      if (S.mode === 'online') {
        S.manual = '';
        el.price.value = '';
      }
      updateModeButton(S.mode);
      paint();
    }
  });

  /* Weight input - with debounced groupLive */
  el.weight.addEventListener('input', function () {
    S.weight = el.weight.value;
    groupLive(el.weight);
    paint();
  });

  /* Wage input */
  el.wage.addEventListener('input', function () {
    S.wage = el.wage.value;
    groupLive(el.wage);
    paint();
  });

  /* Profit input */
  el.profit.addEventListener('input', function () {
    S.profit = el.profit.value;
    groupLive(el.profit);
    paint();
  });

  /* Tax input */
  el.tax.addEventListener('input', function () {
    S.tax = el.tax.value;
    groupLive(el.tax);
    paint();
  });

  /* Price input - manual mode */
>>>>>>> 097c253 (gold-calc v2.0: Bug fixes, architecture improvements, and optimizations)
  el.price.addEventListener('input', function () {
    if (S.mode !== 'manual') return;
    groupLive(el.price);
    S.manual = el.price.value;
    paint();
  });

  el.price.addEventListener('blur', function () {
    if (S.mode !== 'manual') return;
    var v = num(el.price.value);
<<<<<<< HEAD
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
=======
    S.manual = v > 0 ? groupedFmt.format(v) : '';
    paint();
  });

  /* Karat change */
  el.karat.addEventListener('change', function () {
    S.karat = el.karat.value;
    paint();
  });

  /* Clear on focus */
  function clearOnFocus(input, defaultVal) {
    input.addEventListener('focus', function () {
      if (input.value === defaultVal || input.value === '') {
        input.value = '';
        input.style.color = ''; /* or default color */
      }
    });
    input.addEventListener('blur', function () {
      if (input.value === '') {
        input.value = defaultVal;
        input.style.color = '#8d8d97';
      }
    });
  }

  clearOnFocus(el.weight, 'weight');
  clearOnFocus(el.wage, 'wage');
  clearOnFocus(el.profit, 'profit');
  clearOnFocus(el.tax, 'tax');

  /* ========== API: ONLINE PRICE FETCH ========== */
  async function loadOnline(fresh) {
    /* Cancel pending timeout if any */
    if (net.timer) {
      clearTimeout(net.timer);
      net.timer = 0;
    }

    if (net.busy && !fresh) {
      flash('در حال بروزرسانی...', 2000);
      return;
    }

    net.busy = true;
    net.status = 'loading';
    net.at = Date.now();

    /* UI state */
    el.rate.style.display = 'flex';
    el.rate.setAttribute('data-state', 'loading');

    try {
      var quote = null;
      var apiKey = process.env.ARZDIGITAL_API_KEY;

      /* Try ArzDigital first */
      if (apiKey) {
        var apiRes = await fetch('https://api.arzdigital.com/v1/prices?slugs=gold-gerami-18', {
          headers: {
            'accept': 'application/json',
            'x-api-key': apiKey,
            'user-agent': 'Mozilla/5.0 (compatible; gold-calc/1.0)'
          }
        });

        if (apiRes.ok) {
          var apiData = await apiRes.json();
          if (apiData && apiData['gold-gerami-18']) {
            var irt = Math.round(Number(apiData['gold-gerami-18'].price_irt));
            if (irt > 1000) {
              quote = {
                toman: irt,
                time: new Date(apiData['gold-gerami-18'].updated_at).toLocaleTimeString('fa-IR'),
                updatedAt: apiData['gold-gerami-18'].updated_at,
                source: 'ArzDigital'
              };
            }
          }
        }
      }

      /* Fallback to TGJU */
      if (!quote) {
        /* Widget API */
        var widgetRes = await fetch('https://api.tgju.org/v1/widget/tmp?keys=Geram18&lang=fa&response_type=json', {
          headers: { 'accept': 'application/json', 'pragma': 'no-cache', 'cache-control': 'no-cache' }
        });

        if (widgetRes.ok) {
          var widgetData = await widgetRes.json();
          var item = widgetData.response && widgetData.response.indicators && widgetData.response.indicators[0];
          if (item) {
            var rial = parseInt(String(item.p).replace(/\D/g, '')) || 0;
            if (rial >= 1000) {
              quote = {
                toman: Math.round(rial / 10),
                time: item.t || null,
                updatedAt: item.updated_at || null,
                source: 'tgju.org'
              };
            }
          }
        }
      }

      /* Table API fallback */
      if (!quote) {
        var tableRes = await fetch('https://api.tgju.org/v1/market/indicator/summary-table-data/geram18', {
          headers: { 'accept': 'application/json', 'pragma': 'no-cache', 'cache-control': 'no-cache' }
        });

        if (tableRes.ok) {
          var tableData = await tableRes.json();
          var row = tableData.data && tableData.data[0];
          if (row) {
            var rial = parseInt(String(row[0]).replace(/\D/g, '')) || 0;
            if (rial >= 1000) {
              quote = {
                toman: Math.round(rial / 10),
                time: null,
                updatedAt: null,
                source: 'tgju.org'
              };
            }
          }
        }
      }

      if (!quote) throw new Error('No price data');

      /* Update network state */
      net.price = quote.toman;
      net.time = quote.time || '—';
      net.status = 'ok';
      net.updatedAt = quote.updatedAt;

      /* Paint results */
      paint();

      /*flash('بروزرسانی شد: ' + net.time, 2500);*/

    } catch (err) {
      console.error('Gold price error:', err);
      net.status = 'error';
      net.price = 0;
      flash('بروزرسانی ناموفق بود - دوباره بزنید', 3000);
      /* Retry after 5 seconds on error */
      net.timer = setTimeout(function () { loadOnline(true); }, 5000);
    } finally {
      net.busy = false;
    }
  }

  /* Refresh button */
  el.refresh.addEventListener('click', function () {
    if (S.mode !== 'online' && net.status === 'error') S.mode = 'online';
    loadOnline(true);
  });

  /* Auto-update every 90 seconds (with visibility check) */
  net.updateInterval = setInterval(function () {
    if (S.mode === 'online' && document.visibilityState === 'visible') {
      loadOnline(false);
    }
  }, 90000);

  /* Visibility change handling */
>>>>>>> 097c253 (gold-calc v2.0: Bug fixes, architecture improvements, and optimizations)
  var hiddenAt = 0;
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') {
      hiddenAt = Date.now();
    } else {
      var away = hiddenAt ? Date.now() - hiddenAt : 0;
      hiddenAt = 0;
<<<<<<< HEAD
      if (away >= LOCK_AFTER) reset();
=======
      /* Reset after 2 minutes in background */
      if (away >= 120000) reset();
>>>>>>> 097c253 (gold-calc v2.0: Bug fixes, architecture improvements, and optimizations)
      if (S.mode === 'online' && Date.now() - net.at > 45000) loadOnline(true, false);
    }
  });

<<<<<<< HEAD
  /* رویدادهای خروج ممکن است هنگام بستن برنامه در همه مرورگرها اجرا نشوند. */
  window.addEventListener('pagehide', reset);
  window.addEventListener('beforeunload', reset);

  /* اگر مرورگر صفحه را از حافظه برگرداند (بدون بازشدن تازه) هم مثل بار اول شروع می‌کنیم */
=======
  /* Keyboard handling */
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target && e.target.tagName === 'INPUT') e.target.blur();
  });

  /* Resize/orientation */
  window.addEventListener('resize', placeThumbs);
  window.addEventListener('orientationchange', function () {
    setTimeout(placeThumbs, 120);
  });

  /* Font loading */
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(placeThumbs).catch(function () {});
  }

  /* ========== RESET FUNCTION ========== */
  function reset() {
    S = Object.assign({}, DEFAULTS);
    if (!(S.type in HAS_WAGE)) S.type = 'new';
    if (S.mode !== 'manual') S.mode = 'online';
    if (S.karat == null) S.karat = '18';

    net = { price: 0, time: '', status: 'idle', at: 0, busy: false };
    notice = { text: '', until: 0, timer: 0 };

    /* Reset form */
    el.weight.value = S.weight;
    el.wage.value = S.wage;
    el.profit.value = S.profit;
    el.tax.value = S.tax;
    el.karat.value = S.karat;
    S.manual = '';
    el.price.value = '';

    paint();
    loadOnline(false);

    requestAnimationFrame(placeThumbs);
  }

  /* Page show/hide */
  window.addEventListener('pagehide', reset);
  window.addEventListener('beforeunload', reset);
>>>>>>> 097c253 (gold-calc v2.0: Bug fixes, architecture improvements, and optimizations)
  window.addEventListener('pageshow', function (e) {
    if (e.persisted) reset();
  });

<<<<<<< HEAD
  /* بروزرسانی خودکار: هر ۹۰ ثانیه، بی‌صدا و بدون چرخش آیکون */
  setInterval(function () {
    if (S.mode === 'online' && document.visibilityState === 'visible') loadOnline(true, false);
  }, 90000);

  /* ── شروع ──────────────────────────────────────────────── */

  /* نسخه‌های قبلی ورودی‌ها را در همین مرورگر ذخیره می‌کردند؛ آن داده‌ی قدیمی یک بار پاک می‌شود */
=======
  /* ========== INITIALIZATION ========== */
  /* Clear old storage versions */
>>>>>>> 097c253 (gold-calc v2.0: Bug fixes, architecture improvements, and optimizations)
  try {
    localStorage.removeItem('goldcalc.v1');
    localStorage.removeItem('goldcalc.v2');
  } catch (e) {}

<<<<<<< HEAD
=======
  /* Initialize elements */
>>>>>>> 097c253 (gold-calc v2.0: Bug fixes, architecture improvements, and optimizations)
  if (!el.karat.querySelector('option[value="' + S.karat + '"]')) S.karat = '18';
  el.weight.value = S.weight;
  el.wage.value = S.wage;
  el.profit.value = S.profit;
  el.tax.value = S.tax;
  el.karat.value = S.karat;

<<<<<<< HEAD
  paint();
  loadOnline(false);

  /* برای اطمینان از جای‌گیری درست، بعد از اولین رنگ‌آمیزی دوباره محاسبه شود */
  requestAnimationFrame(placeThumbs);
})();
=======
  /* Initial paint and load */
  paint();
  loadOnline(false);

  /* Layout on first paint */
  requestAnimationFrame(placeThumbs);

})();
/*-------------------- END GOLD-CALC FIXED v2.0 --------------------*/
>>>>>>> 097c253 (gold-calc v2.0: Bug fixes, architecture improvements, and optimizations)
