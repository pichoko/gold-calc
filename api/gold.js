/**
 * قیمت لحظه‌ای هر گرم طلای ۱۸ عیار به تومان
 *
 * منبع اصلی: ArzDigital. کلید در متغیر محیطی ARZDIGITAL_API_KEY روی Vercel است، نه در کد.
 * پشتیبان: tgju.org، با پارامتر یکتا تا کش خود tgju دور زده شود.
 *
 * سقف رایگان ArzDigital ۳۰۰ درخواست در روز است، پس پاسخش ۵ دقیقه در حافظه‌ی همین نمونه کش می‌شود.
 */

const ARZ_URL = 'https://api.arzdigital.com/v1/prices?slugs=gold-gerami-18';
const ARZ_SLUG = 'gold-gerami-18';
const ARZ_TTL = 5 * 60 * 1000;
const ARZ_STALE_OK = 30 * 60 * 1000;

const HEADERS = {
  accept: 'application/json, text/plain, */*',
  'accept-language': 'fa-IR,fa;q=0.9,en;q=0.8',
  referer: 'https://www.tgju.org/',
  'user-agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'
};

const TGJU_NOCACHE = { 'cache-control': 'no-cache', pragma: 'no-cache' };

const WIDGET = 'https://api.tgju.org/v1/widget/tmp?keys=Geram18&lang=fa&response_type=json';
const TABLE = 'https://api.tgju.org/v1/market/indicator/summary-table-data/geram18';

const clock = new Intl.DateTimeFormat('fa-IR', {
  timeZone: 'Asia/Tehran',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23'
});

let arzCache = null; // { at, quote }

const toNumber = (value) => parseInt(String(value == null ? '' : value).replace(/[^\d]/g, ''), 10) || 0;

async function getJson(url, timeout, extraHeaders, bust) {
  const target = bust ? url + (url.indexOf('?') === -1 ? '?' : '&') + '_=' + Date.now() : url;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(target, {
      headers: { ...HEADERS, ...(extraHeaders || {}) },
      signal: controller.signal,
      redirect: 'follow',
      cache: 'no-store'
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function fromArz(json) {
  let item = null;
  if (json && json[ARZ_SLUG] && typeof json[ARZ_SLUG] === 'object') {
    item = json[ARZ_SLUG];
  } else {
    const list = Array.isArray(json) ? json : (json && (json.data || json.prices)) || [];
    if (Array.isArray(list)) {
      item = list.find((x) => x && (x.slug === ARZ_SLUG || x.symbol === ARZ_SLUG)) || (list.length === 1 ? list[0] : null);
    } else if (list && list[ARZ_SLUG]) {
      item = list[ARZ_SLUG];
    }
  }
  if (!item) return null;

  const toman = Math.round(Number(item.price_irt));
  if (!(toman > 1000)) return null;

  const when = item.updated_at ? new Date(item.updated_at) : null;
  const valid = when && !Number.isNaN(when.getTime());
  return {
    toman,
    time: valid ? clock.format(when) : null,
    updatedAt: valid ? when.toISOString() : null,
    source: 'ArzDigital'
  };
}

async function getArz() {
  const key = process.env.ARZDIGITAL_API_KEY;
  if (!key) return null;
  if (arzCache && Date.now() - arzCache.at < ARZ_TTL) return arzCache.quote;

  try {
    const quote = fromArz(await getJson(ARZ_URL, 8000, { 'x-api-key': key, accept: 'application/json' }, false));
    if (quote) arzCache = { at: Date.now(), quote };
    return quote;
  } catch (e) {
    if (arzCache && Date.now() - arzCache.at < ARZ_STALE_OK) return arzCache.quote;
    throw e;
  }
}

function fromWidget(data) {
  const item = data && data.response && data.response.indicators && data.response.indicators[0];
  if (!item) return null;
  const rial = toNumber(item.p);
  if (rial < 1000) return null;
  return {
    toman: Math.round(rial / 10),
    time: item.t || null,
    updatedAt: item.updated_at || null,
    source: 'tgju.org'
  };
}

function fromTable(data) {
  const row = data && data.data && data.data[0];
  if (!row) return null;
  const rial = toNumber(row[0]);
  if (rial < 1000) return null;
  return { toman: Math.round(rial / 10), time: null, updatedAt: null, source: 'tgju.org' };
}

module.exports = async function handler(req, res) {
  /* ?fresh=1 یعنی دکمه‌ی بروزرسانی: کش CDN دور زده شود */
  const fresh = Boolean(req.query && String(req.query.fresh) === '1');

  let quote = null;

  try {
    quote = await getArz();
  } catch (e) {
    quote = null;
  }

  if (!quote) {
    try {
      quote = fromWidget(await getJson(WIDGET, 8000, TGJU_NOCACHE, true));
    } catch (e) {
      quote = null;
    }
  }

  if (!quote) {
    try {
      quote = fromTable(await getJson(TABLE, 12000, TGJU_NOCACHE, true));
    } catch (e) {
      quote = null;
    }
  }

  if (!quote) {
    res.setHeader('cache-control', 'no-store');
    res.status(502).json({ ok: false, error: 'upstream_unavailable' });
    return;
  }

  res.setHeader('cache-control', fresh ? 'no-store' : 'public, s-maxage=300, stale-while-revalidate=600');
  res.status(200).json({
    ok: true,
    toman: quote.toman,
    time: quote.time,
    updatedAt: quote.updatedAt,
    source: quote.source
  });
};
