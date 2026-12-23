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
})();
