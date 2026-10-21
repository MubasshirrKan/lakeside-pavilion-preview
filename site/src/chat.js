// Text chat panel for the landing page: streams /api/chat (SSE) into a small
// bottom-right card. Reply language follows the user's latest message (system
// prompt). Lead capture with the same phone heuristic as the voice guide.

import './voice.css';
import { chatSystem } from './knowledge.js';
import { getAttribution, track } from './track.js';
import { PREVIEW_ONLY } from './config.js';

const PHONE_RE = /(\+?88)?0?1[3-9]\d{2}[\s-]?\d{6}|\+\d{10,15}/;
const NAME_RE = /(?:my name is|this is|i am|i'm|আমার নাম)\s+([A-Za-zঀ-৿][A-Za-zঀ-৿ .'-]{1,40})/i;
const SERVER_DOWN = 'Start the local server (node server/index.mjs) and try again.';
const newId = (p) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const hasBangla = (s) => /[ঀ-৿]/.test(s || '');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Minimal markdown: paragraphs, "- " bullets, **bold**, and #anchor links only. */
export function renderMarkdown(src) {
  const inline = (s) => esc(s)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\((#[A-Za-z0-9_-]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\[([^\]]+)\]\((?!#)[^)]*\)/g, '$1'); // strip non-anchor links to text
  const blocks = src.replace(/\r/g, '').trim().split(/\n{2,}/);
  return blocks.map((b) => {
    const ls = b.split('\n');
    if (ls.every((l) => /^\s*([-*•]|\d+[.)])\s+/.test(l))) return `<ul>${ls.map((l) => `<li>${inline(l.replace(/^\s*([-*•]|\d+[.)])\s+/, ''))}</li>`).join('')}</ul>`;
    // mixed block: paragraph lines + bullet run
    let out = '', list = [];
    const flush = () => { if (list.length) { out += `<ul>${list.map((x) => `<li>${inline(x)}</li>`).join('')}</ul>`; list = []; } };
    for (const l of ls) { const m = /^\s*([-*•]|\d+[.)])\s+(.*)$/.exec(l); if (m) list.push(m[2]); else { flush(); out += `<p>${inline(l.replace(/^#{1,6}\s+/, ''))}</p>`; } }
    flush();
    return out;
  }).join('');
}

export function initChat() {
  if (window.__lpChat) return window.__lpChat;
  let panel = null, ui = null;
  let messages = [];       // { role, content } for the API (last 20)
  let started = false, leadDone = false, busy = false, abort = null;

  function build() {
    if (panel) return;
    panel = el('section', 'chat'); panel.id = 'chat-panel'; panel.hidden = true; panel.setAttribute('aria-label', 'Ask the Lakeside Pavilion guide');
    const head = el('div', 'chat__head');
    const left = el('div', 'chat__head-left');
    left.append(el('p', 'chat__eyebrow', 'AI Guide'), el('h2', 'chat__title', 'Ask anything'));
    const right = el('div', 'chat__head-right');
    const talk = el('button', 'chat__btn chat__btn--small', 'Talk instead'); talk.type = 'button';
    const x = el('button', 'chat__btn chat__x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Close chat');
    right.append(talk, x); head.append(left, right);
    const list = el('div', 'chat__list'); list.setAttribute('aria-live', 'polite');
    const lead = el('p', 'chat__lead'); lead.hidden = true;
    const form = el('form', 'chat__form');
    const input = el('input', 'chat__input'); input.type = 'text'; input.name = 'q'; input.autocomplete = 'off'; input.placeholder = 'Ask about shares, payments, KYC…'; input.setAttribute('aria-label', 'Your question');
    const send = el('button', 'chat__btn', 'Send'); send.type = 'submit';
    form.append(input, send);
    const hint = el('p', 'chat__hint', 'Answers come from the published facts on this page. No returns are guaranteed; not legal or tax advice.');
    panel.append(head, list, lead, form, hint);
    document.body.appendChild(panel);
    ui = { list, lead, form, input, send, x, talk };
    x.addEventListener('click', close);
    talk.addEventListener('click', () => { close(); window.dispatchEvent(new CustomEvent('lp:open-voice', { cancelable: true, detail: { lang: document.documentElement.lang, source: 'chat' } })); });
    form.addEventListener('submit', (e) => { e.preventDefault(); const t = input.value.trim(); if (!t || busy) return; input.value = ''; send(t); });
    addMessage('assistant', 'Hello. Ask me about Lakeside Pavilion, how shares work, payments or KYC. / লেকসাইড প্যাভিলিয়ন, শেয়ার, পেমেন্ট বা KYC নিয়ে প্রশ্ন করুন।');
  }

  function addMessage(role, text, opts = {}) {
    const node = el('div', `chat__msg chat__msg--${role}`);
    node.dataset.id = opts.id || newId('m');
    setText(node, text, role);
    if (opts.streaming) node.classList.add('is-streaming');
    ui.list.appendChild(node);
    ui.list.scrollTop = ui.list.scrollHeight;
    return node;
  }
  function setText(node, text, role) {
    if (role === 'assistant') node.innerHTML = renderMarkdown(text || '');
    else node.textContent = text;
    node.classList.toggle('is-bn', hasBangla(text));
  }

  function heuristicLead(userText) {
    if (leadDone) return;
    const all = messages.filter((m) => m.role === 'user').map((m) => m.content).join('\n') + '\n' + userText;
    const phoneM = PHONE_RE.exec(all); if (!phoneM) return;
    const nameM = NAME_RE.exec(all);
    const name = nameM?.[1]?.trim().split(/\s+(?:and|,|phone|number|আমার)/i)[0] || 'Chat visitor';
    const lang = hasBangla(all) ? 'bn' : (document.documentElement.lang || 'en');
    const transcript = messages.map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`).join('\n');
    const lead = { id: newId('lead'), ts: new Date().toISOString(), name, phone: phoneM[0].replace(/[\s-]/g, ''), source: 'chatbot', transcript, lang, attribution: getAttribution() };
    try { const arr = JSON.parse(localStorage.getItem('lp:leads') || '[]'); arr.push(lead); localStorage.setItem('lp:leads', JSON.stringify(arr)); } catch {}
    leadDone = true;
    window.dispatchEvent(new CustomEvent('lp:lead', { detail: lead }));
    track('lead_submitted', { source: 'chatbot' });
    ui.lead.textContent = `Saved for a call-back: ${name}, ${lead.phone}.`; ui.lead.hidden = false;
  }

  async function send(text) {
    if (!started) { started = true; track('ai_chat_started', {}); }
    busy = true; ui.send.disabled = true;
    addMessage('user', text);
    heuristicLead(text);
    messages = [...messages, { role: 'user', content: text }].slice(-20);
    const node = addMessage('assistant', '', { streaming: true });
    const ctl = new AbortController(); abort = ctl;
    let reply = '', err = null;
    try {
      if (PREVIEW_ONLY) throw new Error('AI chat is not connected in this frontend preview. You can explore the pages and demo accounts.');
      const res = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' }, body: JSON.stringify({ messages, system: chatSystem(), context: 'public', maxTokens: 700 }), signal: ctl.signal });
      if (!res.ok || !res.body) { let msg = `HTTP ${res.status}`; try { const j = await res.json(); msg = j.error || j.message || msg; } catch {} throw new Error(msg); }
      const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = '';
      for (;;) {
        const { value, done } = await reader.read(); if (done) break;
        buf += dec.decode(value, { stream: true });
        let i; while ((i = buf.indexOf('\n\n')) >= 0) {
          const chunk = buf.slice(0, i); buf = buf.slice(i + 2);
          const data = chunk.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trimStart()).join('\n');
          if (!data) continue;
          let ev; try { ev = JSON.parse(data); } catch { continue; }
          if (ev.type === 'text') { reply += ev.text; setText(node, reply, 'assistant'); ui.list.scrollTop = ui.list.scrollHeight; }
          else if (ev.type === 'error') err = ev.message || 'Error';
        }
      }
      if (err) throw new Error(err);
      messages = [...messages, { role: 'assistant', content: reply || '(no reply)' }].slice(-20);
    } catch (e) {
      if (!ctl.signal.aborted) {
        const msg = /failed to fetch|networkerror|load failed/i.test(e?.message || '') ? SERVER_DOWN : (e?.message || 'Request failed');
        node.classList.add('is-error'); setText(node, reply ? `${reply}\n\n${msg}` : msg, 'assistant');
        if (messages[messages.length - 1]?.role === 'user') messages = messages.slice(0, -1);
      }
    } finally {
      node.classList.remove('is-streaming');
      busy = false; ui.send.disabled = false; if (abort === ctl) abort = null;
      ui.input.focus({ preventScroll: true });
    }
    return reply;
  }

  function open() { build(); panel.hidden = false; fab.hidden = true; ui.input.focus({ preventScroll: true }); }
  function close() { if (!panel) return; panel.hidden = true; fab.hidden = false; }
  function toggle() { if (!panel || panel.hidden) open(); else close(); }

  const fab = el('button', 'chatfab', 'Ask anything'); fab.type = 'button'; fab.setAttribute('aria-label', 'Open the text chat');
  document.body.appendChild(fab);
  fab.addEventListener('click', toggle);
  document.addEventListener('click', (e) => { const t = e.target.closest?.('[data-open-chat]'); if (t) { e.preventDefault(); open(); } });
  window.addEventListener('lp:open-chat', open);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && panel && !panel.hidden) close(); });

  const api = { open, close, toggle, send, get messages() { return messages; } };
  window.lp = window.lp || {}; window.lp.chat = api; window.__lpChat = api;
  return api;
}
