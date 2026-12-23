/* محاسبه‌گر طلا — رابط کاربری و دریافت قیمت لحظه‌ای؛ منطق محاسبه در calc.js است */
(function () {
  'use strict';

  var G = window.GoldCalc;
  var STR = window.GoldI18n;
  /* زبان: انتخاب کاربر (پیش‌فرض فارسی). با عوض‌کردن زبان صفحه دوباره بارگذاری می‌شود */
  var LANG_KEY = 'gold-calc-lang';
  var HANDOFF_KEY = 'gold-calc-handoff';
  var lang = 'fa';
  try { if (localStorage.getItem(LANG_KEY) === 'en') lang = 'en'; } catch (e) {}
  var LOC = lang === 'en' ? 'en-US' : 'fa-IR';

  function t(key, vars) {
    var table = STR[lang] || STR.fa;
    var s = key in table ? table[key] : (key in STR.fa ? STR.fa[key] : key);
    if (vars) s = s.replace(/\{(\w+)\}/g, function (m, k) { return k in vars ? vars[k] : m; });
    return s;
  }

  var HAS_WAGE = { new: true, melted: false };
  var DEFAULTS = { type: 'new', weight: '', unit: 'gram', karat: '18', wageMode: 'pct', wage: '', profit: '', tax: '', mode: 'online', manual: '' };

  /* ── قالب‌بندی اعداد ── */
  var money = new Intl.NumberFormat(LOC, { maximumFractionDigits: 0 });
  var pctFmt = new Intl.NumberFormat(LOC, { maximumFractionDigits: 1 });
  var grouped = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
  var gramFmt = new Intl.NumberFormat(LOC, { maximumFractionDigits: 3 });
  var clock = new Intl.DateTimeFormat(LOC, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

  function tomans(n) {
    if (typeof n === 'bigint') {
      try { return money.format(n); } catch (e) { return money.format(Number(n)); }
    }
    return money.format(Math.round(n));
  }
  function $id(id) { return document.getElementById(id); }

  /* ── نسخه‌ی انگلیسی: جهت صفحه، متن‌های ثابت، توضیح ابزارها ── */
  function toLatinDigits(s) {
    return String(s).replace(/[۰-۹]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); }).replace(/٬/g, ',').replace(/٫/g, '.');
  }
  function applyLanguage() {
    var root = document.documentElement;
    root.lang = lang;
    root.dir = lang === 'en' ? 'ltr' : 'rtl';
    if (lang !== 'en') return;
    var map = STR.enStatic || {};
    document.title = t('meta.title');
    var desc = document.querySelector('meta[name=description]');
    if (desc) desc.setAttribute('content', t('meta.desc'));
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
    var node, list = [];
    while ((node = walker.nextNode())) list.push(node);
    list.forEach(function (n) {
      var p = n.parentNode && n.parentNode.nodeName;
      if (p === 'SCRIPT' || p === 'STYLE') return;
      var key = n.nodeValue.trim();
      if (key && Object.prototype.hasOwnProperty.call(map, key)) n.nodeValue = n.nodeValue.replace(key, map[key]);
    });
    ['aria-label', 'title', 'label'].forEach(function (attr) {
      document.querySelectorAll('[' + attr + ']').forEach(function (el) {
        var v = el.getAttribute(attr);
        if (Object.prototype.hasOwnProperty.call(map, v)) el.setAttribute(attr, map[v]);
      });
    });
    document.querySelectorAll('[placeholder]').forEach(function (el) {
      el.setAttribute('placeholder', toLatinDigits(el.getAttribute('placeholder')));
    });
    document.querySelectorAll('#karat option').forEach(function (o) { o.textContent = purityName(o.value); });
  }
  applyLanguage();

  var langBtn = $id('langBtn');
  if (langBtn) {
    langBtn.textContent = lang === 'en' ? 'فا' : 'EN';
    langBtn.setAttribute('aria-label', t('lang.switch'));
    langBtn.title = t('lang.switch');
    langBtn.setAttribute('lang', lang === 'en' ? 'fa' : 'en');
    langBtn.addEventListener('click', function () {
      try {
        localStorage.setItem(LANG_KEY, lang === 'en' ? 'fa' : 'en');
        /* عددهای فرم فقط برای همین بارگذاری دوباره منتقل و بلافاصله پاک می‌شوند */
        sessionStorage.setItem(HANDOFF_KEY, JSON.stringify({ at: Date.now(), s: S }));
      } catch (e) {}
      location.reload();
    });
  }

  /* «۱۸ عیار» یا «عیار ۷۵۰» */
  function purityName(code) {
    var s = String(code);
    return s.charAt(0) === 'p'
      ? t('purity.milli', { p: money.format(Number(s.slice(1))) })
      : t('purity.karat', { k: money.format(Number(s)) });
  }

  /* جداکننده هزارگان هم‌زمان با تایپ و پاک‌کردن، بدون پریدن نشانگر */
  function groupLive(input) {
    var before = input.value;
    var caret = input.selectionStart;
    var from = caret == null ? before.length : caret;
    var digitsBefore = (G.toLatin(before.slice(0, from)).match(/\d/g) || []).length;

    var digits = G.toLatin(before).replace(/\D/g, '');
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

  function amountNum(raw) {
    var r = G.parseAmount(raw);
    return r.ok ? G.toNumber(r.value) : 0;
  }

  /* ── وضعیت ─────────────────────────────────────────────── */

  /* هیچ‌چیز ذخیره نمی‌شود؛ هر بار که برنامه باز شود از همین پیش‌فرض‌ها شروع می‌شود */
  var S = Object.assign({}, DEFAULTS);
  /* تب فعال صفحه: «calc» فرم و نتیجه، «tools» ابزارها؛ نرخ محاسبه تغییری نمی‌کند */
  var view = 'calc';
  var net = { price: 0, time: '', status: 'idle', at: 0, busy: false };
  var notice = { text: '', until: 0, timer: 0 };

  var el = {
    segType: $id('segType'), segMode: $id('segMode'), segUnit: $id('segUnit'), segWage: $id('segWage'), wageFieldLabel: $id('wageFieldLabel'), weightHint: $id('weightHint'),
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
    clearAll: $id('clearAll'), share: $id('share'), rate: $id('rate'), rateVal: $id('rateVal'), refresh: $id('refresh')
  };

  /* ── محاسبه ────────────────────────────────────────────── */

  function calc() {
    return G.calculate({
      weight: S.weight, unit: S.unit, karat: S.karat, type: S.type,
      wageMode: S.wageMode, wage: S.wage, profit: S.profit, tax: S.tax,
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

  /* پیام خطای زیر هر فیلد؛ قاب فیلد هم قرمز می‌شود */
  var ERR_KEY = { format: 'err.format', max100: 'err.max100' };
  function setFieldError(input, code, isAmount) {
    var box = input.closest('.box');
    var msg = $id(input.id + 'Err');
    var text = code ? t(isAmount && code === 'format' ? 'err.formatAmount' : ERR_KEY[code]) : '';
    if (box) box.classList.toggle('is-err', !!code);
    input.setAttribute('aria-invalid', code ? 'true' : 'false');
    if (msg) {
      msg.textContent = text;
      msg.hidden = !code;
    }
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

  var paintHooks = [];

  function paint() {
    var online = S.mode === 'online';
    var hasWage = HAS_WAGE[S.type];
    var isMelted = S.type === 'melted';
    var c = calc();

    /* نوع طلا و حالت قیمت */
    var toolsView = view === 'tools';
    document.body.classList.toggle('is-tools', toolsView);
    Array.prototype.forEach.call(el.segType.querySelectorAll('[data-type]'), function (b) {
      var name = b.getAttribute('data-type');
      var active = toolsView ? name === 'tools' : name === S.type;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    Array.prototype.forEach.call(el.segUnit.querySelectorAll('[data-unit]'), function (b) {
      var active = b.getAttribute('data-unit') === S.unit;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    Array.prototype.forEach.call(el.segWage.querySelectorAll('[data-wage]'), function (b) {
      var active = b.getAttribute('data-wage') === S.wageMode;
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
    var byAmount = S.wageMode === 'toman';
    el.wageFieldLabel.textContent = t(byAmount ? 'field.wageToman' : 'field.wagePct');
    el.wage.placeholder = byAmount ? money.format(1500000) : money.format(15);
    el.wage.setAttribute('inputmode', byAmount ? 'numeric' : 'decimal');
    el.profitFieldLabel.textContent = t(isMelted ? 'field.commission' : 'field.profit');
    /* عدد راهنمای کارمزد آب‌شده معمولاً حدود ۱٪ است، نه ۷٪ سود طلای نو */
    el.profit.placeholder = isMelted ? money.format(1) : money.format(7);
    el.taxField.hidden = isMelted;
    el.profitTaxGrid.classList.toggle('is-melted', isMelted);
    el.taxRow.hidden = isMelted;

    /* مثقال: وزن معادل به گرم زیر فیلد */
    var showGrams = S.unit === 'mithqal' && !c.errors.weight && G.toNumber(c.grams) > 0;
    el.weightHint.hidden = !showGrams;
    if (showGrams) el.weightHint.textContent = t('hint.grams', { g: gramFmt.format(G.toNumber(c.grams)) });

    /* خطای ورودی‌ها */
    setFieldError(el.weight, c.errors.weight);
    setFieldError(el.wage, c.errors.wage, byAmount);
    setFieldError(el.profit, c.errors.profit);
    setFieldError(el.tax, c.errors.tax);
    setFieldError(el.price, online ? null : c.errors.price, true);

    /* فیلد قیمت */
    el.price.readOnly = online;
    if (document.activeElement !== el.price) {
      el.price.value = online
        ? (net.price > 0 ? grouped.format(net.price) : '')
        : (c.errors.price ? S.manual : (amountNum(S.manual) > 0 ? grouped.format(amountNum(S.manual)) : ''));
    }

    /* پیام منبع قیمت — «نرخ» ساعت خود منبع است، «بررسی» ساعت همین دستگاه */
    var checked = net.at ? t('hint.checked', { time: clock.format(new Date(net.at)) }) : '';
    if (online) {
      if (net.status === 'loading' && !net.price) setHint(t('hint.loading'));
      else if (net.price && net.status === 'ok') setHint(t('hint.rate', { src: net.source || 'tgju', time: net.time || '—' }) + checked);
      else if (net.price) setHint(t('hint.cached', { time: net.time || '—' }) + checked);
      else if (net.status === 'error') setHint(t('hint.error'), true);
      else setHint(t('hint.loading'));
    } else if (net.status === 'error' && !net.price && !(amountNum(S.manual) > 0)) {
      setHint(t('hint.error'), true);
    } else {
      setHint(t('hint.manual'));
    }

    if (notice.until > Date.now() && notice.text) setHint(notice.text);

    /* قیمت هر گرم برای عیار انتخاب‌شده — فقط برای نرخ آنلاین که ۱۸ عیار است */
    if (online && !c.is18 && c.perGram > 0n) {
      el.karatHint.hidden = false;
      el.karatHint.textContent = t('hint.karat', { k: purityName(c.purity), p: tomans(c.perGram) });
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
    el.wageLbl.textContent = !hasWage ? t('row.wage')
      : byAmount ? t('row.wageToman', { p: tomans(c.wagePerGram) })
      : t('row.wagePct', { p: pctFmt.format(c.pct) });
    el.wageAmt.textContent = c.ready ? tomans(c.wageAmt) : '—';
    el.profitLbl.textContent = t(isMelted ? 'row.commission' : 'row.profit', { p: pctFmt.format(c.profitPct) });
    el.profitAmt.textContent = c.ready ? tomans(c.profitAmt) : '—';
    el.taxLbl.textContent = t('row.tax', { p: pctFmt.format(c.taxPct) });
    el.taxAmt.textContent = c.ready ? tomans(c.taxAmt) : '—';
    el.buy.textContent = c.ready ? tomans(c.buy) : '—';

    var diffAmt = c.sell - c.buy;
    if (!c.ready) {
      el.diff.classList.remove('is-zero');
      el.diffLbl.textContent = t('diff.label');
      el.diffVal.textContent = '—';
    } else if (diffAmt > 0n) {
      el.diff.classList.remove('is-zero');
      el.diffLbl.textContent = t('diff.label');
      el.diffVal.textContent = tomans(diffAmt) + ' ' + t('unit.toman');
    } else {
      el.diff.classList.add('is-zero');
      el.diffLbl.textContent = t(isMelted ? 'diff.zeroMelted' : 'diff.zeroNew');
      el.diffVal.textContent = tomans(0) + ' ' + t('unit.toman');
    }

    el.share.disabled = !c.ready;

    /* «پاک کردن همه» فقط وقتی چیزی برای پاک‌کردن هست فعال است */
    el.clearAll.disabled = !hasInput() && !toolHasInput();

    /* دکمه بروزرسانی */
    el.refresh.hidden = !(online || net.status === 'error');
    el.refresh.classList.toggle('is-busy', net.busy);
    el.refresh.disabled = net.busy;

    /* نرخ زنده در هدر — از رابط حذف شده؛ فقط برای سازگاری نگه داشته شده */
    if (el.rate) {
      el.rate.hidden = !(net.price > 0);
      if (net.price > 0) {
        el.rateVal.textContent = tomans(net.price) + ' ' + t('unit.toman');
        el.rate.setAttribute('data-state', net.status === 'ok' ? 'ok' : 'stale');
      }
    }
  }

  function toolHasInput() {
    var ins = document.querySelectorAll('.tool-body input');
    for (var i = 0; i < ins.length; i++) if (ins[i].value.trim()) return true;
    return false;
  }

  function hasInput() {
    for (var k in DEFAULTS) if (k !== 'mode' && S[k] !== DEFAULTS[k]) return true;
    return S.mode === 'manual' && net.status !== 'error';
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

  /* ── اشتراک‌گذاری ───────────────────────────────────────── */

  /* خلاصه‌ی متنی محاسبه برای فرستادن در پیام‌رسان */
  function shareText() {
    var c = calc();
    var isMelted = S.type === 'melted';
    var unitName = t(S.unit === 'mithqal' ? 'unit.mithqal' : 'unit.gram');
    var weightText = G.toNumber(G.parseDecimal(S.weight).value);
    var T = ' ' + t('unit.toman');
    var lines = [
      t('share.title'),
      [t(isMelted ? 'type.melted' : 'type.new'), gramFmt.format(weightText) + ' ' + unitName, purityName(c.purity)].join(' · '),
      t('share.perGram', { p: tomans(c.perGram) + T }) + ' (' + (S.mode === 'online' ? t('share.online', { src: net.source || 'tgju', time: net.time || '—' }) : t('share.manual')) + ')',
      '',
      t('share.value') + ': ' + tomans(c.value) + T
    ];
    if (!isMelted) lines.push(el.wageLbl.textContent + ': ' + tomans(c.wageAmt) + T);
    lines.push(el.profitLbl.textContent + ': ' + tomans(c.profitAmt) + T);
    if (!isMelted) lines.push(el.taxLbl.textContent + ': ' + tomans(c.taxAmt) + T);
    lines.push('', t('share.sell') + ': ' + tomans(c.sell) + T, t('share.buy') + ': ' + tomans(c.buy) + T);
    lines.push('', location.origin + '/');
    return lines.join('\n');
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta);
      if (ok) resolve(); else reject(new Error('copy failed'));
    });
  }

  function share() {
    if (!calc().ready) return;
    var text = shareText();
    if (navigator.share) {
      navigator.share({ title: t('share.title'), text: text }).catch(function (e) {
        /* بستن پنجره‌ی اشتراک خطا نیست؛ خطای واقعی به کپی برمی‌گردد */
        if (e && e.name === 'AbortError') return;
        copyText(text).then(function () { flash(t('flash.copied'), 2200); }, function () { flash(t('flash.copyFail'), 2600); });
      });
      return;
    }
    copyText(text).then(function () { flash(t('flash.copied'), 2200); }, function () { flash(t('flash.copyFail'), 2600); });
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
          net.time = lang === 'en' ? toLatinDigits(data.time || '') : (data.time || '');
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
    var name = btn.getAttribute('data-type');
    if (name === 'tools') { view = 'tools'; paint(); return; }
    view = 'calc';
    S.type = name;
    paint();
  });

  el.segMode.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-mode]');
    if (!btn) return;
    var mode = btn.getAttribute('data-mode');
    if (mode === S.mode) return;
    if (mode === 'online' && net.status === 'error' && !net.price) {
      loadOnline(true, true).then(function () {
        if (net.status !== 'ok') flash(t('flash.refreshFail'), 2600);
      });
    }

    /* قیمت دستی قبلی را هنگام جابه‌جایی بین حالت‌ها حفظ می‌کنیم؛ نرخ آنلاین
       ۱۸ عیار است، پس برای حالت دستی به قیمت همان عیارِ انتخاب‌شده تبدیل می‌شود */
    if (mode === 'manual' && !S.manual && net.price > 0) {
      S.manual = grouped.format(G.round(G.mul(G.F(net.price), G.purityRatio(S.karat))));
    }
    S.mode = mode;
    if (mode === 'online' && !net.price) loadOnline(false);
    paint();
  });

  el.share.addEventListener('click', share);

  el.clearAll.addEventListener('click', function () {
    reset();
    flash(t('flash.cleared'), 1800);
  });

  el.refresh.addEventListener('click', function () {
    if (S.mode !== 'online' && net.status === 'error') S.mode = 'online';
    var p = loadOnline(true, true);
    if (p && p.then) {
      p.then(function () {
        if (net.status === 'ok') {
          el.refresh.classList.add('is-done');
          setTimeout(function () { el.refresh.classList.remove('is-done'); }, 1500);
          flash(t('flash.checked', { time: net.time || '—' }), 2600);
        } else {
          flash(t('flash.retry'), 2600);
        }
      });
    }
  });

  el.segUnit.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-unit]');
    if (!btn) return;
    S.unit = btn.getAttribute('data-unit');
    paint();
  });

  el.weight.addEventListener('input', function () { S.weight = el.weight.value; paint(); });
  el.wage.addEventListener('input', function () {
    if (S.wageMode === 'toman' && /^[\d۰-۹٠-٩,٬\s]*$/.test(el.wage.value)) groupLive(el.wage);
    S.wage = el.wage.value;
    paint();
  });

  /* عوض‌کردن درصد/تومان معنی عدد را عوض می‌کند، پس فیلد اجرت خالی می‌شود */
  el.segWage.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-wage]');
    if (!btn || btn.getAttribute('data-wage') === S.wageMode) return;
    S.wageMode = btn.getAttribute('data-wage');
    S.wage = '';
    el.wage.value = '';
    paint();
  });
  el.profit.addEventListener('input', function () { S.profit = el.profit.value; paint(); });
  el.tax.addEventListener('input', function () { S.tax = el.tax.value; paint(); });

  clearOnFocus(el.weight, 'weight');
  clearOnFocus(el.wage, 'wage');
  clearOnFocus(el.profit, 'profit');
  clearOnFocus(el.tax, 'tax');

  el.karat.addEventListener('change', function () { S.karat = el.karat.value; paint(); });

  el.price.addEventListener('input', function () {
    if (S.mode !== 'manual') return;
    /* فقط وقتی همه‌چیز رقم یا جداکننده است گروه‌بندی می‌شود؛ وگرنه متن دست‌نخورده می‌ماند تا خطا دیده شود */
    if (/^[\d۰-۹٠-٩,٬\s]*$/.test(el.price.value)) groupLive(el.price);
    S.manual = el.price.value;
    paint();
  });

  el.price.addEventListener('blur', function () {
    if (S.mode !== 'manual') return;
    var r = G.parseAmount(el.price.value);
    if (r.ok) S.manual = G.toNumber(r.value) > 0 ? grouped.format(G.toNumber(r.value)) : '';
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

  /* بعد از عوض‌کردن زبان، عددهای فرم برمی‌گردند */
  try {
    var hand = JSON.parse(sessionStorage.getItem(HANDOFF_KEY) || 'null');
    sessionStorage.removeItem(HANDOFF_KEY);
    if (hand && hand.s && Date.now() - hand.at < 15000) {
      Object.keys(DEFAULTS).forEach(function (k) { if (typeof hand.s[k] === 'string') S[k] = hand.s[k]; });
      el.weight.value = S.weight;
      el.wage.value = S.wage;
      el.profit.value = S.profit;
      el.tax.value = S.tax;
      if (S.mode === 'manual') el.price.value = S.manual;
    }
  } catch (e) {}

  el.karat.value = S.karat;
  /* ابزارها (tools.js) با هر تغییر ورودی دوباره حساب می‌شوند */
  var basePaint = paint;
  paint = function () { basePaint(); for (var i = 0; i < paintHooks.length; i++) paintHooks[i](); };

  /* ── حالت روشن و تیره ── */
  var themeBtn = $id('themeBtn');
  function setTheme(v) {
    document.documentElement.setAttribute('data-theme', v);
    var meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.setAttribute('content', v === 'light' ? '#f6f3ec' : '#08080a');
    themeBtn.setAttribute('aria-pressed', String(v === 'light'));
    themeBtn.setAttribute('aria-label', t(v === 'light' ? 'theme.toDark' : 'theme.toLight'));
    themeBtn.title = themeBtn.getAttribute('aria-label');
  }
  setTheme(document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark');
  themeBtn.addEventListener('click', function () {
    var next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    setTheme(next);
    try { localStorage.setItem('gold-calc-theme', next); } catch (e) {}
  });
  /* اگر کاربر خودش انتخاب نکرده، با عوض‌شدن تنظیم گوشی پوسته هم عوض شود */
  if (window.matchMedia) {
    var mq = matchMedia('(prefers-color-scheme: light)');
    var follow = function () {
      var saved = null;
      try { saved = localStorage.getItem('gold-calc-theme'); } catch (e) {}
      if (saved !== 'light' && saved !== 'dark') setTheme(mq.matches ? 'light' : 'dark');
    };
    if (mq.addEventListener) mq.addEventListener('change', follow); else if (mq.addListener) mq.addListener(follow);
  }

  /* ── راهنما ── */
  var guide = $id('guide');
  function openGuide() {
    $id('guideBody').innerHTML = t('guide.body'); /* متن ثابت خود اپ، نه ورودی کاربر */
    if (guide.showModal) guide.showModal(); else guide.setAttribute('open', '');
  }
  function closeGuide() { if (guide.close) guide.close(); else guide.removeAttribute('open'); }
  $id('helpBtn').addEventListener('click', openGuide);
  $id('guideClose').addEventListener('click', closeGuide);
  guide.addEventListener('click', function (e) { if (e.target === guide) closeGuide(); });

  window.GoldApp = {
    lang: lang,
    locale: LOC,
    t: t, tomans: tomans, money: money, pctFmt: pctFmt, gramFmt: gramFmt, groupLive: groupLive,
    setFieldError: setFieldError, flash: flash, purityName: purityName,
    state: function () { return S; },
    opts: function () {
      return { weight: S.weight, unit: S.unit, karat: S.karat, type: S.type, wageMode: S.wageMode,
        wage: S.wage, profit: S.profit, tax: S.tax, mode: S.mode,
        price: S.mode === 'online' ? net.price : S.manual };
    },
    repaint: function () { paint(); },
    live: function () { return { price: net.price, status: net.status, source: net.source }; },
    setWeight: function (v) { S.weight = v; el.weight.value = v; paint(); },
    onPaint: function (fn) { paintHooks.push(fn); fn(); }
  };

  paint();
  loadOnline(false);

  /* برای اطمینان از جای‌گیری درست، بعد از اولین رنگ‌آمیزی دوباره محاسبه شود */
  requestAnimationFrame(placeThumbs);
})();
