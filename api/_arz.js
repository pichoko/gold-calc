/**
 * درخواست به API ارزدیجیتال با همان کلید ARZDIGITAL_API_KEY روی Vercel (کلید هرگز به مرورگر نمی‌رسد).
 * فایل‌هایی که با _ شروع می‌شوند در Vercel مسیر API نمی‌سازند.
 */

const BASE = 'https://api.arzdigital.com/v1';

function hasKey() {
  return Boolean(process.env.ARZDIGITAL_API_KEY);
}

async function arzGet(path, timeout) {
  const key = process.env.ARZDIGITAL_API_KEY;
  if (!key) throw new Error('no_key');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout || 8000);
  try {
    const res = await fetch(BASE + path, {
      headers: { 'x-api-key': key, accept: 'application/json' },
      signal: controller.signal,
      cache: 'no-store'
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const json = await res.json();
    if (json && json.status && json.status !== 'success') throw new Error('arz_error');
    return json;
  } finally {
    clearTimeout(timer);
  }
}

/* تاریخ روز به وقت تهران، مثل 2026-12-23 */
const tehranDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit' });
function dayOf(unixSeconds) {
  return tehranDay.format(new Date(unixSeconds * 1000));
}

module.exports = { arzGet, hasKey, dayOf };
