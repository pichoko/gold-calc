/**
 * قیمت سکه و چند نرخ مرتبط از tgju.org (تومان؛ انس به دلار)
 * پاسخ ۵ دقیقه در CDN کش می‌شود.
 */

const WIDGET = 'https://api.tgju.org/v1/widget/tmp?lang=fa&response_type=json&keys=';
const KEYS = ['sekee', 'sekeb', 'nim', 'rob', 'gerami', 'mesghal', 'geram24', 'ons'];

const HEADERS = {
  accept: 'application/json, text/plain, */*',
  'accept-language': 'fa-IR,fa;q=0.9,en;q=0.8',
  referer: 'https://www.tgju.org/',
  'user-agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
  'cache-control': 'no-cache',
  pragma: 'no-cache'
};

const digits = (v) => String(v == null ? '' : v).replace(/[^\d.]/g, '');

function parse(json) {
  const list = json && json.response && Array.isArray(json.response.indicators) ? json.response.indicators : [];
  const items = {};
  let updatedAt = null;
  for (const x of list) {
    if (!x || KEYS.indexOf(x.name) === -1) continue;
    const raw = Number(digits(x.p));
    if (!(raw > 0)) continue;
    const isUsd = x.name === 'ons';
    const sign = x.dt === 'low' ? -1 : 1;
    const ch = Number(digits(x.d)) || 0;
    items[x.name] = isUsd
      ? { usd: raw, change: sign * ch, pct: sign * (Number(x.dp) || 0) }
      : { toman: Math.round(raw / 10), change: Math.round(sign * ch / 10), pct: sign * (Number(x.dp) || 0) };
    if (x.updated_at && (!updatedAt || x.updated_at > updatedAt)) updatedAt = x.updated_at;
  }
  return { items, updatedAt };
}

async function handler(req, res) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const r = await fetch(WIDGET + KEYS.join(',') + '&_=' + Date.now(), { headers: HEADERS, signal: controller.signal, cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const data = parse(await r.json());
    if (!Object.keys(data.items).length) throw new Error('empty');
    res.setHeader('cache-control', 'public, s-maxage=300, stale-while-revalidate=900');
    res.status(200).json({ ok: true, source: 'tgju.org', updatedAt: data.updatedAt, items: data.items });
  } catch (e) {
    res.setHeader('cache-control', 'no-store');
    res.status(502).json({ ok: false, error: 'upstream_unavailable' });
  } finally {
    clearTimeout(timer);
  }
}

module.exports = handler;
module.exports.parse = parse;
