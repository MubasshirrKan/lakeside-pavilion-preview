// Fixed site navigation: section links on wide screens, full-screen menu on narrow ones. The menu toggle locks
// scrolling while open; Escape, a link or the toggle closes it. The current section is highlighted in both.
export function initNav() {
  const toggle = document.getElementById('nav-toggle'), panel = document.getElementById('nav-panel'); if (!toggle || !panel) return;
  const links = [...document.querySelectorAll('[data-nav-link]')];
  const setOpen = open => {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    document.body.classList.toggle('nav-open', open);
    const lenis = window.lp?.lenis;
    if (lenis) open ? lenis.stop() : lenis.start();
  };
  toggle.addEventListener('click', () => setOpen(panel.hidden));
  panel.addEventListener('click', e => { if (e.target.closest('a')) setOpen(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) { setOpen(false); toggle.focus(); } });
  matchMedia('(min-width: 1100px)').addEventListener('change', e => { if (e.matches) setOpen(false); });

  const main = document.getElementById('lang-toggle'), alt = document.getElementById('lang-toggle-menu');
  if (main && alt) {
    alt.addEventListener('click', () => main.click());
    const sync = () => { alt.textContent = main.textContent; alt.setAttribute('aria-label', main.getAttribute('aria-label')); };
    addEventListener('lp:lang', sync); sync();
  }

  const io = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) {
      links.forEach(a => {
        const on = a.getAttribute('href') === `#${e.target.id}`;
        a.classList.toggle('is-active', on);
        if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      });
    }
  }, { rootMargin: '-45% 0px -45% 0px' });
  document.querySelectorAll('[data-chapter-name]').forEach(s => io.observe(s));
}
