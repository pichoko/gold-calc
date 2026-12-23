/**
 * تاریخچه‌ی روزانه‌ی قیمت هر گرم طلای ۱۸ عیار (تومان) برای نمودار
 * منبع اصلی: نمودار ArzDigital با همان کلید ARZDIGITAL_API_KEY (یک نقطه در روز، حدود ۱ اعتبار برای هر درخواست).
 * اگر جواب نداد یا داده‌ی کافی نداشت: جدول تاریخچه‌ی tgju.org. پاسخ یک ساعت کش می‌شود چون داده روزانه است.
 */

const { arzGet, hasKey, dayOf } = require('./_arz.js');
const ARZ_SLUG = 'gold-gerami-18';
const ARZ_TTL = 60 * 60 * 1000;
const arzCache = {}; // days → { at, points }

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

/* نقاط نمودار ArzDigital: { time (ثانیه‌ی یونیکس), price_irt یا price_usd × irt_rate } → یک قیمت پایانی برای هر روز به وقت تهران */
function parseArz(json, days) {
  const rows = (json && Array.isArray(json.data)) ? json.data : [];
  const byDay = {};
  for (const r of rows) {
    if (!r || !(Number(r.time) > 0)) continue;
    let toman = Number(r.price_irt);
    if (!(toman > 0)) toman = Number(r.price_usd) * Number(r.irt_rate);
    toman = Math.round(toman);
    if (!(toman > 1000)) continue;
    const date = dayOf(Number(r.time));
    const d = byDay[date];
    if (!d) byDay[date] = { date, jdate: '', close: toman, high: toman, low: toman, t: Number(r.time) };
    else {
      if (Number(r.time) >= d.t) { d.close = toman; d.t = Number(r.time); }
      d.high = Math.max(d.high, toman);
      d.low = Math.min(d.low, toman);
    }
  }
  return Object.keys(byDay).sort().map((k) => {
    const p = byDay[k];
    return { date: p.date, jdate: p.jdate, close: p.close, high: p.high, low: p.low };
  }).slice(-Math.max(1, Math.min(MAX_DAYS, days || 30)));
}

async function fromArz(days) {
  if (!hasKey()) return null;
  const hit = arzCache[days];
  if (hit && Date.now() - hit.at < ARZ_TTL) return hit.points;
  try {
    const to = Math.floor(Date.now() / 1000);
    const from = to - (days + 2) * 86400;
    const json = await arzGet('/assets/' + ARZ_SLUG + '/chart?from=' + from + '&to=' + to + '&interval=1d', 8000);
    const points = parseArz(json, days);
    if (points.length < 2) return null;
    arzCache[days] = { at: Date.now(), points };
    return points;
  } catch (e) {
    return hit ? hit.points : null;
  }
}

async function fromTgju(days) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const r = await fetch(TABLE + '?start=0&length=' + (days + 10), { headers: HEADERS, signal: controller.signal, cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const points = parse(await r.json(), days);
    return points.length >= 2 ? points : null;
  } catch (e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/* اول ArzDigital، بعد tgju */
async function getHistory(days, sources) {
  const arz = await sources.arz(days);
  if (arz) return { source: 'ArzDigital', points: arz };
  const tg = await sources.tgju(days);
  if (tg) return { source: 'tgju.org', points: tg };
  return null;
}

async function handler(req, res) {
  const days = Math.max(2, Math.min(MAX_DAYS, parseInt(req.query && req.query.days, 10) || 30));
  const data = await getHistory(days, { arz: fromArz, tgju: fromTgju });
  if (!data) {
    res.setHeader('cache-control', 'no-store');
    res.status(502).json({ ok: false, error: 'upstream_unavailable' });
    return;
  }
  res.setHeader('cache-control', 'public, s-maxage=3600, stale-while-revalidate=21600');
  res.status(200).json({ ok: true, source: data.source, points: data.points });
}

module.exports = handler;
module.exports.parse = parse;
module.exports.parseArz = parseArz;
module.exports.getHistory = getHistory;
