// Measurement plumbing (PLAN.md §7b). Nothing here is visible on the page.
const KEY_EVENTS = 'lp:events';
const KEY_ATTR = 'lp:attribution';
const ATTR_DAYS = 90;
const UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'ref'];

function readCookie(name) {
  return document.cookie.split('; ').find(c => c.startsWith(name + '='))?.split('=').slice(1).join('=') || null;
}
function writeCookie(name, value, days) {
  const exp = new Date(Date.now() + days * 864e5).toUTCString();
  document.cookie = `${name}=${encodeURIComponent(value)}; expires=${exp}; path=/; SameSite=Lax`;
}
function safeJSON(s, fallback) { try { return s ? JSON.parse(s) : fallback; } catch { return fallback; } }

export function captureAttribution() {
  const params = new URLSearchParams(location.search);
  const fresh = {};
  for (const k of UTM) if (params.get(k)) fresh[k] = params.get(k).slice(0, 120);
  let attr = safeJSON(localStorage.getItem(KEY_ATTR), null) || safeJSON(decodeURIComponent(readCookie(KEY_ATTR) || ''), null);
  if (Object.keys(fresh).length || !attr) {
    attr = { ...(attr || {}), ...fresh, first_landing: attr?.first_landing || location.pathname + location.search, referrer: attr?.referrer || document.referrer || '', first_seen: attr?.first_seen || new Date().toISOString(), lang: document.documentElement.lang };
    try { localStorage.setItem(KEY_ATTR, JSON.stringify(attr)); } catch {}
    writeCookie(KEY_ATTR, JSON.stringify(attr), ATTR_DAYS);
  }
  return attr;
}
export function getAttribution() { return safeJSON(localStorage.getItem(KEY_ATTR), {}) || {}; }

export function decorateUrl(url) {
  try {
    const u = new URL(url, location.href);
    const a = getAttribution();
    for (const k of UTM) if (a[k] && !u.searchParams.has(k)) u.searchParams.set(k, a[k]);
    return u.toString();
  } catch { return url; }
}

export function track(event, props = {}) {
  const payload = { event, ts: new Date().toISOString(), page: location.pathname, lang: document.documentElement.lang, ...getAttribution(), ...props };
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push(payload);
  try {
    const list = safeJSON(localStorage.getItem(KEY_EVENTS), []) || [];
    list.push(payload); if (list.length > 500) list.splice(0, list.length - 500);
    localStorage.setItem(KEY_EVENTS, JSON.stringify(list));
  } catch {}
  window.dispatchEvent(new CustomEvent('lp:track', { detail: payload }));
  return payload;
}

// No cookie banner and no third-party pixels on this page (client decision): only the first-party track() above.

export function initScrollDepth() {
  const marks = [25, 50, 75, 100]; const fired = new Set();
  const check = () => {
    const h = document.documentElement; const depth = Math.round(((h.scrollTop + innerHeight) / h.scrollHeight) * 100);
    for (const m of marks) if (depth >= m && !fired.has(m)) { fired.add(m); track('scroll_depth', { depth: m }); }
  };
  addEventListener('scroll', check, { passive: true }); check();
}
