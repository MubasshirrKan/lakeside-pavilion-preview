// postMessage contract between the viewer and an embedding page (landing site
// or investment platform). One listener validates `event.origin` against the
// allow-list from `?parentOrigin=` and dispatches to the handlers in main.js.
// Documented in docs/viewer-api.md.

export const SOURCE = 'lakeside-viewer';

export function createEmbedApi({ params, onMessage }) {
  const allowed = (params.get('parentOrigin') || '').split(',').map(s => s.trim()).filter(Boolean);
  const embedded = window.parent && window.parent !== window;
  // Without an explicit allow-list only a same-origin parent may drive the viewer.
  const accepted = allowed.length ? allowed : [location.origin];
  const targets = accepted.filter(o => o !== 'null');
  let warned = false;

  function originAllowed(origin) {
    if (accepted.includes('*')) return true;
    return accepted.includes(origin);
  }
  function post(message) {
    if (!embedded) return;
    for (const origin of targets.length ? targets : ['*']) {
      try { window.parent.postMessage({ source: SOURCE, ...message }, origin); } catch { /* ignore cross-origin failures */ }
    }
  }
  window.addEventListener('message', event => {
    if (!originAllowed(event.origin)) {
      if (!warned) { warned = true; console.warn(`[viewer] postMessage from ${event.origin} ignored; add it to ?parentOrigin=`); }
      return;
    }
    const data = event.data;
    if (!data || typeof data !== 'object' || typeof data.type !== 'string') return;
    try { onMessage(data, event); } catch (e) { console.warn('[viewer] message handler failed', e); }
  });

  return { post, embedded, allowed: accepted, originAllowed };
}
