// Landing ↔ platform links (tasks/track-a/GAPS.md "Landing ↔ platform linking").
// Override at build/dev time with VITE_PLATFORM_URL / VITE_VIEWER_URL (site/.env or the shell).
const env = (import.meta.env || {});
export const PREVIEW_ONLY = env.VITE_PREVIEW_ONLY === '1';
const strip = u => String(u || '').replace(/\/+$/, '');
export const PLATFORM_URL = strip(env.VITE_PLATFORM_URL) || (PREVIEW_ONLY ? '/app' : 'http://127.0.0.1:5173');
export const VIEWER_URL = strip(env.VITE_VIEWER_URL) || (PREVIEW_ONLY ? '/viewer' : 'http://127.0.0.1:4173');
// Platform paths used on the landing page.
export const PLATFORM_PATHS = {
  register: '/register', login: '/login', market: '/market', property: '/market/hotel-suites-tower-a',
  community: '/community', leaderboard: '/leaderboard', guide: '/support/guide', contact: '/contact', support: '/support',
};
export const platformUrl = (path = '') => PLATFORM_URL + (path.startsWith('/') ? path : '/' + path);
