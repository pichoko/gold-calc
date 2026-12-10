/**
 * قیمت لحظه‌ای هر گرم طلای ۱۸ عیار از tgju.org
 *
 * tgju قیمت‌ها را به «ریال» می‌دهد (۱ تومان = ۱۰ ریال)، پس خروجی این تابع تومان است.
 * دو منبع پشت سر هم امتحان می‌شود تا اگر یکی پاسخ نداد، دیگری جواب بدهد.
 */

const HEADERS = {
  accept: 'application/json, text/plain, */*',
  'accept-language': 'fa-IR,fa;q=0.9,en;q=0.8',
  referer: 'https://www.tgju.org/',
  'user-agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'
};

const WIDGET = 'https://api.tgju.org/v1/widget/tmp?keys=Geram18&lang=fa&response_type=json';
const TABLE = 'https://api.tgju.org/v1/market/indicator/summary-table-data/geram18';

const toNumber = (value) => parseInt(String(value == null ? '' : value).replace(/[^\d]/g, ''), 10) || 0;

async function getJson(url, timeout) {
  /* tgju کش سمت خودش دارد؛ با یک پارامتر یکتا هر بار نسخه‌ی تازه گرفته می‌شود */
  const sep = url.indexOf('?') === -1 ? '?' : '&';
  const busted = url + sep + '_=' + Date.now();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(busted, {
      headers: { ...HEADERS, 'cache-control': 'no-cache', pragma: 'no-cache' },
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

function fromWidget(data) {
  const item = data && data.response && data.response.indicators && data.response.indicators[0];
  if (!item) return null;
  const rial = toNumber(item.p);
  if (rial < 1000) return null;
  return { rial, time: item.t || null, updatedAt: item.updated_at || null };
}

function fromTable(data) {
  const row = data && data.data && data.data[0];
  if (!row) return null;
  const rial = toNumber(row[0]);
  if (rial < 1000) return null;
  return { rial, time: null, updatedAt: null };
}

module.exports = async function handler(req, res) {
  let quote = null;

  try {
    quote = fromWidget(await getJson(WIDGET, 8000));
  } catch (e) {
    quote = null;
  }

  if (!quote) {
    try {
      quote = fromTable(await getJson(TABLE, 12000));
    } catch (e) {
      quote = null;
    }
  }

  if (!quote) {
    res.setHeader('cache-control', 'no-store');
    res.status(502).json({ ok: false, error: 'upstream_unavailable' });
    return;
  }

  /* ?fresh=1 یعنی دکمه‌ی بروزرسانی: کش CDN دور زده شود و قیمت تازه بیاید */
  const fresh = Boolean(req.query && String(req.query.fresh) === '1');

  res.setHeader('cache-control', fresh ? 'no-store' : 'public, s-maxage=60, stale-while-revalidate=300');
  res.status(200).json({
    ok: true,
    toman: Math.round(quote.rial / 10),
    rial: quote.rial,
    time: quote.time,
    updatedAt: quote.updatedAt,
    source: 'tgju.org'
  });
};
