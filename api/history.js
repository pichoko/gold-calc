/**
 * تاریخچه‌ی روزانه‌ی قیمت هر گرم طلای ۱۸ عیار (تومان) برای نمودار
 * منبع: جدول تاریخچه‌ی tgju.org. پاسخ یک ساعت در CDN کش می‌شود چون داده روزانه است.
 */

const TABLE = 'https://api.tgju.org/v1/market/indicator/summary-table-data/geram18';

const HEADERS = {
  accept: 'application/json, text/plain, */*',
  'accept-language': 'fa-IR,fa;q=0.9,en;q=0.8',
  referer: 'https://www.tgju.org/',
  'user-agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'
};

const MAX_DAYS = 90;

const toNumber = (value) => parseInt(String(value == null ? '' : value).replace(/<[^>]*>/g, '').replace(/[^\d]/g, ''), 10) || 0;

/* هر ردیف: [باز, کمینه, بیشینه, پایانی, تغییر, درصد, تاریخ میلادی, تاریخ شمسی] به ریال؛ جدیدترین اول */
function parse(json, days) {
  const rows = (json && Array.isArray(json.data)) ? json.data : [];
  const out = [];
  for (const row of rows) {
    if (!Array.isArray(row) || row.length < 8) continue;
    const close = Math.round(toNumber(row[3]) / 10);
    const date = String(row[6] || '').replace(/\//g, '-');
    if (!(close > 1000) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    out.push({
      date,
      jdate: String(row[7] || ''),
      close,
      high: Math.round(toNumber(row[2]) / 10) || close,
      low: Math.round(toNumber(row[1]) / 10) || close
    });
  }
  out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const unique = out.filter((p, i) => i === 0 || p.date !== out[i - 1].date);
  return unique.slice(-Math.max(1, Math.min(MAX_DAYS, days || 30)));
}

async function handler(req, res) {
  const days = Math.max(2, Math.min(MAX_DAYS, parseInt(req.query && req.query.days, 10) || 30));
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const r = await fetch(TABLE + '?start=0&length=' + (days + 10), { headers: HEADERS, signal: controller.signal, cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const points = parse(await r.json(), days);
    if (points.length < 2) throw new Error('empty');
    res.setHeader('cache-control', 'public, s-maxage=3600, stale-while-revalidate=21600');
    res.status(200).json({ ok: true, source: 'tgju.org', points });
  } catch (e) {
    res.setHeader('cache-control', 'no-store');
    res.status(502).json({ ok: false, error: 'upstream_unavailable' });
  } finally {
    clearTimeout(timer);
  }
}

module.exports = handler;
module.exports.parse = parse;
