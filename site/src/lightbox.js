// Lightbox for the interior photographs (opened from the glass caption cards in "Come inside").
import { track } from './track.js';
import { VIDEO_OK } from './video.js';
export function initLightbox() {
  const dlg = document.getElementById('lightbox'); if (!dlg || !dlg.showModal) return;
  const img = document.getElementById('lightbox-img'), cap = document.getElementById('lightbox-cap'), idx = document.getElementById('lightbox-index');
  const vid = document.getElementById('lightbox-video'); const useVideo = VIDEO_OK && vid && vid.dataset.src;
  const pics = [...document.querySelectorAll('#wall-grid picture'), ...document.querySelectorAll('.gallery__tile picture')];   // wall first: index 0 is the lobby video
  const items = pics.map(p => { const i = p.querySelector('img'); const webp = [...p.querySelectorAll('source')].find(s => s.type === 'image/webp'); const best = webp ? webp.srcset.split(',').map(s => s.trim().split(' ')).sort((a, b) => Number(b[1]) - Number(a[1]))[0][0] : i.currentSrc || i.src; return { src: best, alt: i.alt }; });
  let cur = 0;
  const show = n => {
    if (!items.length) return; cur = (n + items.length) % items.length;
    const video = useVideo && cur === 0;   // lobby card → lobby.mp4
    if (video) { if (!vid.src) { vid.src = vid.dataset.src; vid.load(); } vid.hidden = false; img.hidden = true; vid.play().catch(() => {}); }
    else { if (vid) { vid.hidden = true; vid.pause(); } img.hidden = false; img.src = items[cur].src; img.alt = items[cur].alt; }
    cap.textContent = items[cur].alt; idx.textContent = `${String(cur + 1).padStart(2, '0')} / ${String(items.length).padStart(2, '0')}`;
  };
  dlg.addEventListener('close', () => { if (vid) vid.pause(); });
  document.querySelectorAll('[data-lightbox]').forEach(b => b.addEventListener('click', () => { show(Number(b.dataset.lightbox) || 0); dlg.showModal(); track('lightbox_opened', { index: cur }); }));
  document.getElementById('lightbox-close').addEventListener('click', () => dlg.close());
  document.getElementById('lightbox-prev').addEventListener('click', () => show(cur - 1));
  document.getElementById('lightbox-next').addEventListener('click', () => show(cur + 1));
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') show(cur - 1); if (e.key === 'ArrowRight') show(cur + 1); });
}
