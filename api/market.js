/**
 * قیمت سکه و چند نرخ مرتبط (تومان؛ انس به دلار)
 * منبع اصلی: ArzDigital با همان کلید ARZDIGITAL_API_KEY. هر قیمتی که آنجا نبود، یا اگر ArzDigital جواب نداد، از tgju.org.
 * سقف رایگان ArzDigital محدود است، پس پاسخش ۱۰ دقیقه در حافظه و CDN کش می‌شود.
 */

const { arzGet, hasKey } = require('./_arz.js');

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

/* ── ArzDigital ─────────────────────────────────────────── */

/* شناسه‌های ثابت؛ شناسه‌ی سکه‌ها از فهرست دارایی‌ها پیدا می‌شود و این‌ها فقط حدس پشتیبان‌اند */
const ARZ_FIXED = { geram24: 'gold-gerami-24', mesghal: 'melted-gold-mithqal', ons: 'gold-ounce' };
const ARZ_COIN_GUESS = { sekee: 'emami-gold', sekeb: 'bahar-azadi-gold', nim: 'nim-gold', rob: 'rob-gold', gerami: 'gerami-gold' };
const ARZ_TTL = 10 * 60 * 1000;
const ARZ_STALE_OK = 60 * 60 * 1000;
const SLUGS_TTL = 24 * 60 * 60 * 1000;

let arzCache = null; // { at, items, updatedAt }
let slugCache = null; // { at, map }

/* از روی نام فارسی/انگلیسی و شناسه، هر دارایی را به یکی از سکه‌ها نسبت می‌دهد */
function coinKeyOf(a) {
  const slug = String(a && a.slug || '').toLowerCase();
  if (!slug || /^gold-gerami-\d/.test(slug)) return null;
  const text = [a.display_name, a.name, a.fa_symbol, slug].join(' ').toLowerCase();
  if (/امامی|emami/.test(text)) return 'sekee';
  if (/نیم|half|\bnim\b|-nim-|^nim-/.test(text)) return 'nim';
  if (/ربع|quarter|\brob\b|-rob-|^rob-/.test(text)) return 'rob';
  if (/گرمی|gerami|gram coin/.test(text) && /سکه|coin|gerami-gold|gold-gerami$/.test(text + ' ' + slug)) return 'gerami';
  if (/بهار|تمام|bahar|full|tamam|azadi/.test(text)) return 'sekeb';
  return null;
}

function slugMap(assets) {
  const map = {};
  for (const a of Array.isArray(assets) ? assets : []) {
    const k = coinKeyOf(a);
    if (k && !map[k]) map[k] = a.slug;
  }
  return map;
}

async function coinSlugs() {
  if (slugCache && Date.now() - slugCache.at < SLUGS_TTL) return slugCache.map;
  let found = {};
  try {
    const json = await arzGet('/assets?search=' + encodeURIComponent('سکه') + '&limit=50', 6000);
    found = slugMap(json && json.data);
  } catch (e) {
    found = {};
  }
  const map = Object.assign({}, ARZ_COIN_GUESS, found);
  /* اگر جستجو چیزی پیدا نکرد، فقط کوتاه کش شود تا دوباره امتحان شود */
  slugCache = { at: Object.keys(found).length ? Date.now() : Date.now() - SLUGS_TTL + 30 * 60 * 1000, map };
  return map;
}

/* پاسخ /v1/prices → همان قالب tgju: { toman, change, pct } یا برای انس { usd, change, pct } */
function parseArz(json, slugs) {
  const data = (json && json.data) || {};
  const items = {};
  let updatedAt = null;
  for (const key of Object.keys(slugs)) {
    const x = data[slugs[key]];
    if (!x) continue;
    if (key === 'ons') {
      const usd = Number(x.price);
      if (!(usd > 0)) continue;
      const pct = Number(x.change_24h) || 0;
      items.ons = { usd: Math.round(usd * 100) / 100, change: Math.round((usd - usd / (1 + pct / 100)) * 100) / 100, pct: Math.round(pct * 100) / 100 };
    } else {
      const toman = Math.round(Number(x.price_irt));
      if (!(toman > 1000)) continue;
      const pct = Number(x.change_irt_24h) || 0;
      items[key] = { toman, change: Math.round(toman - toman / (1 + pct / 100)), pct: Math.round(pct * 100) / 100 };
    }
    if (x.updated_at && (!updatedAt || x.updated_at > updatedAt)) updatedAt = x.updated_at;
  }
  return { items, updatedAt };
}

async function fromArz() {
  if (!hasKey()) return null;
  if (arzCache && Date.now() - arzCache.at < ARZ_TTL) return arzCache;
  try {
    const slugs = Object.assign({}, await coinSlugs(), ARZ_FIXED);
    const list = Array.from(new Set(Object.values(slugs))).join(',');
    const data = parseArz(await arzGet('/prices?slugs=' + list, 8000), slugs);
    if (!Object.keys(data.items).length) throw new Error('empty');
    arzCache = { at: Date.now(), items: data.items, updatedAt: data.updatedAt };
    return arzCache;
  } catch (e) {
    if (arzCache && Date.now() - arzCache.at < ARZ_STALE_OK) return arzCache;
    return null;
  }
}

/* ── tgju.org ───────────────────────────────────────────── */

async function fromTgju() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const r = await fetch(WIDGET + KEYS.join(',') + '&_=' + Date.now(), { headers: HEADERS, signal: controller.signal, cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return parse(await r.json());
  } catch (e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/* اول ArzDigital؛ هر قیمتی که نبود از tgju پر می‌شود */
async function getMarket(sources) {
  const arz = await sources.arz();
  const items = Object.assign({}, arz ? arz.items : {});
  const used = [];
  if (arz && Object.keys(arz.items).length) used.push('ArzDigital');
  let updatedAt = arz ? arz.updatedAt : null;
  if (KEYS.some((k) => !items[k])) {
    const tg = await sources.tgju();
    if (tg) {
      let filled = false;
      for (const k of KEYS) if (!items[k] && tg.items[k]) { items[k] = tg.items[k]; filled = true; }
      if (filled) used.push('tgju.org');
      if (!updatedAt) updatedAt = tg.updatedAt;
    }
  }
  if (!Object.keys(items).length) return null;
  return { source: used.join(' + '), updatedAt, items };
}

async function handler(req, res) {
  const data = await getMarket({ arz: fromArz, tgju: fromTgju });
  if (!data) {
    res.setHeader('cache-control', 'no-store');
    res.status(502).json({ ok: false, error: 'upstream_unavailable' });
    return;
  }
  res.setHeader('cache-control', 'public, s-maxage=600, stale-while-revalidate=1800');
  res.status(200).json({ ok: true, source: data.source, updatedAt: data.updatedAt, items: data.items });
}

module.exports = handler;
module.exports.parse = parse;
module.exports.parseArz = parseArz;
module.exports.slugMap = slugMap;
module.exports.getMarket = getMarket;
