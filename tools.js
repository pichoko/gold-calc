/* محاسبه‌گر طلا — ابزارها در تب «ابزارها»؛ از ورودی‌های تب محاسبه استفاده می‌کنند */
(function () {
  'use strict';

  var G = window.GoldCalc;
  var A = window.GoldApp;
  if (!G || !A) return;
  var t = A.t;
  function $id(id) { return document.getElementById(id); }
  function T(n) { return A.tomans(n) + ' ' + t('unit.toman'); }
  function esc(s) { var d = document.createElement('div'); d.textContent = s; return d.innerHTML; }
  function setOut(node, html) { if (node.innerHTML !== html) node.innerHTML = html; }

  /* هر فیلد مبلغی: جداکننده‌ی هزارگان هنگام تایپ */
  function amountField(input, onChange) {
    input.addEventListener('input', function () {
      if (/^[\d۰-۹٠-٩,٬\s]*$/.test(input.value)) A.groupLive(input);
      A.repaint();
    });
  }

  /* «پاک کردن همه» ورودی ابزارها را هم خالی می‌کند */
  var clearBtn = $id('clearAll');
  function onClear(fn) { if (clearBtn) clearBtn.addEventListener('click', fn); }

  /* پیام «اول ورودی‌های بالا را کامل کنید» */
  function needInputs() { return '<span>' + esc(t('tool.needInputs')) + '</span>'; }

  /* ── نمودار قیمت ── */
  (function () {
    var tool = $id('toolChart'), box = $id('chart'), out = $id('chartOut'), seg = $id('segRange');
    if (!tool) return;
    var LOCAL_KEY = 'gold-calc-history';
    var days = 30, cache = {}, loading = {}, failed = {};
    var digits = new Intl.NumberFormat(A.locale, { useGrouping: false });

    /* قیمت‌هایی که این دستگاه دیده، روزی یک عدد؛ اگر سرور تاریخچه نداد از این‌ها نمودار ساخته می‌شود.
       فقط قیمت بازار ذخیره می‌شود، نه عددهای کاربر. */
    function readLocal() {
      try { var v = JSON.parse(localStorage.getItem(LOCAL_KEY) || '{}'); return v && typeof v === 'object' ? v : {}; }
      catch (e) { return {}; }
    }
    function remember(price) {
      if (!(price > 1000)) return;
      var d = new Date();
      var key = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
      var h = readLocal();
      if (h[key] === price) return;
      h[key] = price;
      var keys = Object.keys(h).sort();
      while (keys.length > 120) delete h[keys.shift()];
      try { localStorage.setItem(LOCAL_KEY, JSON.stringify(h)); } catch (e) {}
    }
    function localPoints(n) {
      var h = readLocal();
      return Object.keys(h).sort().slice(-n).map(function (k) { return { date: k, close: h[k] }; });
    }

    var jFmt;
    try { jFmt = A.lang === 'en' ? new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }) : new Intl.DateTimeFormat('fa-IR-u-ca-persian', { month: 'long', day: 'numeric' }); } catch (e) { jFmt = null; }
    function dayLabel(p) {
      if (jFmt) { try { return jFmt.format(new Date(p.date + 'T12:00:00Z')); } catch (e) {} }
      return p.jdate || p.date;
    }

    function load(n) {
      if (cache[n] || loading[n] || failed[n]) return;
      loading[n] = true;
      render();
      fetch('api/history?days=' + n, { headers: { accept: 'application/json' } })
        .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
        .then(function (d) {
          if (!d || !d.ok || !Array.isArray(d.points) || d.points.length < 2) throw new Error('empty');
          cache[n] = { points: d.points, source: d.source || 'tgju.org' };
        })
        .catch(function () { failed[n] = true; })
        .then(function () { loading[n] = false; render(); });
    }

    function svgEl(name, attrs) {
      var e = document.createElementNS('http://www.w3.org/2000/svg', name);
      for (var k in attrs) e.setAttribute(k, attrs[k]);
      return e;
    }

    function draw(points, note) {
      var W = 320, H = 150, PAD = 10;
      var min = Infinity, max = -Infinity;
      points.forEach(function (p) { if (p.close < min) min = p.close; if (p.close > max) max = p.close; });
      var span = max - min || 1;
      /* محور زمان مثل نمودارهای بازار از چپ (قدیمی) به راست (جدید) است */
      function x(i) { return points.length === 1 ? W / 2 : 4 + i * (W - 8) / (points.length - 1); }
      function y(v) { return PAD + (H - 2 * PAD) * (1 - (v - min) / span); }

      var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, preserveAspectRatio: 'none', role: 'img',
        'aria-label': t('chart.aria', { n: A.money.format(points.length) }) });
      var defs = svgEl('defs', {});
      var grad = svgEl('linearGradient', { id: 'cFill', x1: '0', y1: '0', x2: '0', y2: '1' });
      grad.appendChild(svgEl('stop', { offset: '0', 'stop-color': 'var(--gold)', 'stop-opacity': '.28' }));
      grad.appendChild(svgEl('stop', { offset: '1', 'stop-color': 'var(--gold)', 'stop-opacity': '0' }));
      defs.appendChild(grad);
      svg.appendChild(defs);
      [0.25, 0.5, 0.75].forEach(function (f) { svg.appendChild(svgEl('line', { x1: 0, x2: W, y1: PAD + (H - 2 * PAD) * f, y2: PAD + (H - 2 * PAD) * f, class: 'c-grid' })); });
      var d = points.map(function (p, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p.close).toFixed(1); }).join(' ');
      svg.appendChild(svgEl('path', { d: d + ' L' + x(points.length - 1).toFixed(1) + ' ' + H + ' L' + x(0).toFixed(1) + ' ' + H + ' Z', fill: 'url(#cFill)' }));
      svg.appendChild(svgEl('path', { d: d, class: 'c-line' }));
      var cursor = svgEl('line', { x1: 0, x2: 0, y1: 0, y2: H, class: 'c-cursor', visibility: 'hidden' });
      svg.appendChild(cursor);
      var last = points.length - 1;
      var dot = svgEl('circle', { cx: x(last), cy: y(points[last].close), r: 3.5, class: 'c-dot' });
      svg.appendChild(dot);

      var tip = document.createElement('div');
      tip.className = 'chart-tip';
      function showTip(i) {
        var p = points[i];
        tip.innerHTML = '<span>' + esc(dayLabel(p)) + '</span><b>' + esc(T(p.close)) + '</b>';
        dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(p.close));
        cursor.setAttribute('x1', x(i)); cursor.setAttribute('x2', x(i));
        cursor.setAttribute('visibility', i === last ? 'hidden' : 'visible');
      }
      function onMove(e) {
        var r = svg.getBoundingClientRect();
        var px = ((e.clientX - r.left) / r.width) * W;
        var i = Math.round((px - 4) / ((W - 8) / Math.max(1, points.length - 1)));
        showTip(Math.max(0, Math.min(last, i)));
      }
      svg.addEventListener('pointermove', onMove);
      svg.addEventListener('pointerdown', onMove);
      svg.addEventListener('pointerleave', function () { showTip(last); });
      showTip(last);

      var axis = document.createElement('div');
      axis.className = 'chart-axis';
      axis.innerHTML = '<span>' + esc(dayLabel(points[last])) + '</span><span>' + esc(dayLabel(points[0])) + '</span>';

      box.innerHTML = '';
      box.appendChild(tip); box.appendChild(svg); box.appendChild(axis);

      var first = points[0].close, now = points[last].close, ch = now - first;
      var pctCh = first ? ch / first * 100 : 0;
      var cls = ch > 0 ? 'gain' : ch < 0 ? 'loss' : '';
      setOut(out,
        '<div class="row"><span>' + esc(t('chart.change', { n: A.money.format(points.length) })) + '</span><b class="' + cls + '">' +
          esc(ch === 0 ? t('chart.flat') : t(ch > 0 ? 'chart.up' : 'chart.down', { p: A.pctFmt.format(Math.abs(pctCh)) })) + '</b></div>' +
        '<div class="row"><span>' + esc(t('chart.high')) + '</span><b>' + esc(T(max)) + '</b></div>' +
        '<div class="row"><span>' + esc(t('chart.low')) + '</span><b>' + esc(T(min)) + '</b></div>' +
        '<div class="row"><span>' + esc(note) + '</span><span></span></div>');
    }

    function message(text) {
      box.innerHTML = '<div class="chart-msg">' + esc(text) + '</div>';
      setOut(out, '');
    }

    function render() {
      if (!tool.open) return;
      var c = cache[days];
      if (c) return draw(c.points, t('chart.source', { src: c.source }));
      if (loading[days]) return message(t('chart.loading'));
      if (failed[days]) {
        var lp = localPoints(days);
        if (lp.length >= 2) return draw(lp, t('chart.local'));
        return message(t('chart.fail'));
      }
      load(days);
    }

    seg.addEventListener('click', function (e) {
      var b = e.target.closest('[data-days]');
      if (!b) return;
      days = Number(b.getAttribute('data-days'));
      Array.prototype.forEach.call(seg.querySelectorAll('[data-days]'), function (x) {
        x.classList.toggle('is-active', x === b);
        x.setAttribute('aria-pressed', String(x === b));
      });
      A.repaint();
      render();
    });
    tool.addEventListener('toggle', function () { A.repaint(); render(); });
    A.onPaint(function () { var l = A.live(); if (l.status === 'ok') remember(l.price); });
  })();

  /* ── قیمت سکه و بازار ── */
  (function () {
    var tool = $id('toolCoins'), box = $id('coins'), out = $id('coinsOut');
    if (!tool) return;
    var ORDER = ['sekee', 'sekeb', 'nim', 'rob', 'gerami', 'mesghal', 'geram24', 'ons'];
    var TTL = 5 * 60 * 1000;
    var data = null, at = 0, loading = false, failed = false;
    var usd = new Intl.NumberFormat(A.locale, { maximumFractionDigits: 2 });

    function load() {
      if (loading || (data && Date.now() - at < TTL)) return;
      loading = true; failed = false;
      render();
      fetch('api/market', { headers: { accept: 'application/json' } })
        .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
        .then(function (d) {
          if (!d || !d.ok || !d.items) throw new Error('empty');
          data = d; at = Date.now();
        })
        .catch(function () { failed = true; })
        .then(function () { loading = false; render(); });
    }

    function per18() {
      var l = A.live();
      if (l.status === 'ok' && l.price > 0) return l.price;
      var g24 = data && data.items.geram24;
      return g24 ? Math.round(g24.toman * 0.75) : 0;
    }

    function render() {
      if (!tool.open) return;
      if (!data) {
        box.innerHTML = '<div class="chart-msg">' + esc(t(failed ? 'coin.fail' : 'coin.loading')) + '</div>';
        return setOut(out, '');
      }
      var p18 = per18();
      var html = '';
      ORDER.forEach(function (k) {
        var it = data.items[k];
        if (!it) return;
        var isUsd = k === 'ons';
        var price = isUsd ? usd.format(it.usd) + ' ' + t('unit.usd') : T(it.toman);
        var chCls = it.pct > 0 ? 'gain' : it.pct < 0 ? 'loss' : '';
        var ch = it.pct ? t(it.pct > 0 ? 'chart.up' : 'chart.down', { p: A.pctFmt.format(Math.abs(it.pct)) }) : '';
        var sub = '';
        var b = !isUsd && G.coinBubble(k, it.toman, p18);
        if (b) sub = t(b.bubble >= 0n ? 'coin.bubble' : 'coin.below', { a: A.tomans(b.bubble < 0n ? -b.bubble : b.bubble), p: A.pctFmt.format(Math.abs(b.pct)) });
        html += '<div class="coin" data-k="' + k + '">' +
          '<span class="coin-name">' + esc(t('coin.' + k)) + '</span>' +
          '<span class="coin-price">' + esc(price) + '</span>' +
          '<span class="coin-sub">' + esc(sub) + '</span>' +
          '<span class="coin-ch ' + chCls + '">' + esc(ch) + '</span></div>';
      });
      setOut(box, html);
      setOut(out, esc(t('coin.note')) + '<br>' + esc(t('chart.source', { src: data.source || 'tgju.org' })) + (failed ? ' · ' + esc(t('coin.stale')) : ''));
    }

    tool.addEventListener('toggle', function () { if (tool.open) { render(); load(); } });
    A.onPaint(function () { if (data) render(); });
  })();

  /* ── محاسبه‌ی برعکس از فاکتور ── */
  (function () {
    var input = $id('invoice'), out = $id('reverseOut');
    if (!input) return;
    function update() {
      var raw = input.value;
      var r = G.reverseInvoice(A.opts(), raw);
      A.setFieldError(input, raw.trim() ? (r.errors || {}).invoice : '', true);
      if (!raw.trim()) return setOut(out, '');
      if (!r.ready) return setOut(out, (r.errors || {}).invoice ? '' : needInputs());
      if (r.below) return setOut(out, '<span class="warn">' + esc(t(r.melted ? 'rev.belowMelted' : 'rev.below')) + '</span>');
      var html;
      if (r.melted) {
        html = '<div class="row"><span>' + esc(t('rev.commission')) + '</span><b>' + esc(A.pctFmt.format(r.pct) + t('unit.pct')) + '</b></div>' +
               '<div class="row"><span>' + esc(t('rev.commissionAmt')) + '</span><b>' + esc(T(r.amount)) + '</b></div>';
      } else {
        html = '<div class="row"><span>' + esc(t('rev.wagePct')) + '</span><b>' + esc(A.pctFmt.format(r.pct) + t('unit.pct')) + '</b></div>' +
               '<div class="row"><span>' + esc(t('rev.wageAmt')) + '</span><b>' + esc(T(r.wageAmt)) + '</b></div>' +
               '<div class="row"><span>' + esc(t('rev.perGram')) + '</span><b>' + esc(T(r.perGram)) + '</b></div>';
      }
      setOut(out, html);
    }
    amountField(input, update);
    onClear(function () { input.value = ''; A.repaint(); });
    A.onPaint(update);
  })();

  /* ── با این پول چقدر طلا می‌شود؟ ── */
  (function () {
    var input = $id('budget'), out = $id('budgetOut'), use = $id('budgetUse');
    if (!input) return;
    var last = null;
    function update() {
      var raw = input.value;
      var opts = A.opts();
      var r = G.budgetWeight(opts, raw);
      A.setFieldError(input, raw.trim() ? (r.errors || {}).budget : '', true);
      last = null;
      use.hidden = true;
      if (!raw.trim()) return setOut(out, '');
      if (!r.ready) return setOut(out, (r.errors || {}).budget ? '' : esc(t('budget.needPrice')));
      if (r.weight <= 0) return setOut(out, '<span class="warn">' + esc(t('budget.tooLow')) + '</span>');
      var unit = t(opts.unit === 'mithqal' ? 'unit.mithqal' : 'unit.gram');
      last = String(r.weight);
      use.hidden = false;
      setOut(out,
        '<div class="row"><span>' + esc(A.purityName(opts.karat)) + '</span><b>' + esc(A.gramFmt.format(r.weight) + ' ' + unit) + '</b></div>' +
        '<div class="row"><span>' + esc(t('budget.invoice')) + '</span><b>' + esc(T(r.sell)) + '</b></div>' +
        '<div class="row"><span>' + esc(t('budget.left')) + '</span><b>' + esc(T(r.left)) + '</b></div>');
    }
    use.addEventListener('click', function () {
      if (!last) return;
      A.setWeight(last);
      document.querySelector('.out').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    amountField(input, update);
    onClear(function () { input.value = ''; A.repaint(); });
    A.onPaint(update);
  })();

  /* ── مقایسه‌ی پیشنهاد فروشنده‌ها ── */
  (function () {
    var box = $id('offers'), addBtn = $id('offerAdd'), out = $id('compareOut');
    if (!box) return;
    var MAX = 4, offers = [];

    function field(cls, labelKey, mode) {
      var lab = document.createElement('label');
      lab.className = cls;
      var span = document.createElement('span');
      span.setAttribute('data-k', labelKey);
      span.textContent = t(labelKey);
      var inp = document.createElement('input');
      inp.type = 'text';
      inp.autocomplete = 'off';
      inp.setAttribute('inputmode', mode);
      lab.appendChild(span);
      lab.appendChild(inp);
      return lab;
    }

    function addOffer() {
      if (offers.length >= MAX) return;
      var n = offers.length + 1;
      var row = document.createElement('div');
      row.className = 'offer';
      var name = field('o-name', 'cmp.name', 'text');
      name.querySelector('input').placeholder = t('cmp.shop', { n: A.money.format(n) });
      var wage = field('o-wage', 'cmp.wage', 'decimal');
      var profit = field('o-profit', 'cmp.profit', 'decimal');
      var res = document.createElement('div');
      res.className = 'offer-res';
      row.appendChild(name); row.appendChild(wage); row.appendChild(profit); row.appendChild(res);
      box.appendChild(row);
      var o = { row: row, name: name.querySelector('input'), wage: wage.querySelector('input'), wageLab: wage,
                profit: profit.querySelector('input'), profitLab: profit.querySelector('span'), res: res };
      [o.name, o.wage, o.profit].forEach(function (inp) { inp.addEventListener('input', A.repaint); });
      offers.push(o);
      addBtn.hidden = offers.length >= MAX;
    }

    function update() {
      /* اجرت پیشنهادها همیشه درصدی است، حتی اگر فرم بالا روی «تومان» باشد */
      var opts = Object.assign(A.opts(), { wageMode: 'pct' });
      var melted = opts.type === 'melted';
      var r = G.compareOffers(opts, offers.map(function (o) {
        return { wage: melted ? '' : o.wage.value, profit: o.profit.value };
      }));
      var base = G.calculate(Object.assign({}, opts, { wage: '', profit: '' }));
      var baseReady = !Object.keys(base.errors).filter(function (k) { return k !== 'wage' && k !== 'profit'; }).length && base.ready;

      offers.forEach(function (o, i) {
        var row = r.rows[i];
        o.row.classList.toggle('is-melted', melted);
        o.wageLab.hidden = melted;
        var pk = melted ? 'cmp.commission' : 'cmp.profit';
        if (o.profitLab.getAttribute('data-k') !== pk) { o.profitLab.setAttribute('data-k', pk); o.profitLab.textContent = t(pk); }
        o.wage.setAttribute('aria-invalid', row.errors.wage && !melted ? 'true' : 'false');
        o.profit.setAttribute('aria-invalid', row.errors.profit ? 'true' : 'false');
        var isBest = r.ready && r.best === i;
        o.row.classList.toggle('is-best', isBest);
        var html = '';
        if (row.filled && (row.errors.wage && !melted || row.errors.profit)) html = '<span class="bad">' + esc(t('cmp.invalid')) + '</span>';
        else if (row.ready) {
          var tag = isBest ? '<span class="tag">' + esc(t('cmp.best')) + '</span>'
            : r.ready && row.extra > 0n ? '<span class="more">' + esc(t('cmp.more', { a: T(row.extra) })) + '</span>'
            : r.ready ? '<span class="tag">' + esc(t('cmp.same')) + '</span>' : '<span></span>';
          html = tag + '<b>' + esc(T(row.sell)) + '</b>';
        }
        setOut(o.res, html);
      });

      var anyFilled = r.rows.some(function (x) { return x.filled; });
      if (anyFilled && !baseReady) return setOut(out, needInputs());
      if (anyFilled && !r.ready) return setOut(out, esc(t('cmp.needTwo')));
      if (!r.ready) return setOut(out, '');
      var bestOffer = offers[r.best];
      var bestName = bestOffer.name.value.trim() || bestOffer.name.placeholder;
      var maxExtra = 0n;
      r.rows.forEach(function (x) { if (x.ready && x.extra > maxExtra) maxExtra = x.extra; });
      setOut(out, maxExtra > 0n
        ? esc(t('cmp.summary', { name: bestName, a: T(maxExtra) }))
        : esc(t('cmp.allSame')));
    }

    addBtn.addEventListener('click', function () { addOffer(); A.repaint(); offers[offers.length - 1].wage.focus(); });
    onClear(function () {
      offers.forEach(function (o) { o.name.value = ''; o.wage.value = ''; o.profit.value = ''; });
      A.repaint();
    });
    addOffer(); addOffer();
    A.onPaint(update);
  })();

  /* ── سود و زیان ── */
  (function () {
    var paid = $id('paid'), deduct = $id('deduct'), out = $id('pnlOut');
    if (!paid) return;
    function update() {
      var opts = A.opts();
      var r = G.profitLoss(opts, paid.value, deduct.value);
      var e = r.errors || {};
      A.setFieldError(paid, paid.value.trim() ? e.paid : '', true);
      A.setFieldError(deduct, e.deduct);
      if (!paid.value.trim()) return setOut(out, '');
      if (!r.ready) return setOut(out, e.paid || e.deduct ? '' : needInputs());
      var cls = r.pnl > 0n ? 'gain' : r.pnl < 0n ? 'loss' : '';
      var abs = r.pnl < 0n ? -r.pnl : r.pnl;
      var label = t(r.pnl > 0n ? 'pnl.gain' : r.pnl < 0n ? 'pnl.loss' : 'pnl.even');
      var pctText = A.pctFmt.format(Math.abs(r.pct)) + t('unit.pct');
      var html =
        '<div class="row"><span>' + esc(t('pnl.sale')) + '</span><b>' + esc(T(r.sale)) + '</b></div>' +
        (r.deductAmt > 0n ? '<div class="row"><span>' + esc(t('pnl.deduct')) + '</span><b>' + esc(T(r.deductAmt)) + '</b></div>' : '') +
        '<div class="row"><span>' + esc(label) + '</span><b class="' + cls + '">' + esc(r.pnl === 0n ? A.tomans(0) : T(abs) + ' (' + pctText + ')') + '</b></div>';
      if (r.pnl < 0n && r.breakeven18 > 0n) {
        html += '<div class="row"><span>' + esc(t('pnl.breakeven')) + '</span><b>' + esc(T(r.breakeven18)) + '</b></div>';
      }
      setOut(out, html);
    }
    amountField(paid, update);
    deduct.addEventListener('input', A.repaint);
    onClear(function () { paid.value = ''; deduct.value = ''; A.repaint(); });
    A.onPaint(update);
  })();
})();
