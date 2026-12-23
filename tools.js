/* محاسبه‌گر طلا — ابزارهای پایین صفحه؛ از ورودی‌های فرم اصلی استفاده می‌کنند */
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
        html = '<div class="row"><span>' + esc(t('rev.commission')) + '</span><b>' + esc(A.pctFmt.format(r.pct)) + '٪</b></div>' +
               '<div class="row"><span>' + esc(t('rev.commissionAmt')) + '</span><b>' + esc(T(r.amount)) + '</b></div>';
      } else {
        html = '<div class="row"><span>' + esc(t('rev.wagePct')) + '</span><b>' + esc(A.pctFmt.format(r.pct)) + '٪</b></div>' +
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
      var pctText = A.pctFmt.format(Math.abs(r.pct)) + '٪';
      var html =
        '<div class="row"><span>' + esc(t('pnl.sale')) + '</span><b>' + esc(T(r.sale)) + '</b></div>' +
        (r.deductAmt > 0n ? '<div class="row"><span>' + esc(t('pnl.deduct')) + '</span><b>' + esc(T(r.deductAmt)) + '</b></div>' : '') +
        '<div class="row"><span>' + esc(label) + '</span><b class="' + cls + '">' + esc(r.pnl === 0n ? '۰' : T(abs) + ' (' + pctText + ')') + '</b></div>';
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
