// Runtime configuration from Vite env (VITE_*). Import from '@/lib/config'.
export const PREVIEW_ONLY = import.meta.env.VITE_PREVIEW_ONLY === '1';
export const APP_BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
export const appPath = (path = '/') => `${APP_BASE}${path.startsWith('/') ? path : `/${path}`}`;
export const appRoute = (path: string) => APP_BASE && (path === APP_BASE || path.startsWith(`${APP_BASE}/`)) ? path.slice(APP_BASE.length) || '/' : path;

/** Origin of the 3D viewer (Three.js app on its own dev server). Override with VITE_VIEWER_URL. */
export const VIEWER_URL: string = (import.meta.env.VITE_VIEWER_URL as string | undefined)?.replace(/\/$/, '') || (PREVIEW_ONLY ? '/viewer' : 'http://127.0.0.1:4173');

/** Build a viewer URL for a unit (embed=1 hides the viewer chrome for iframes). */
export function viewerUrl(unit?: string, opts: { embed?: boolean; vr?: boolean } = {}): string {
  const u = new URL(`${VIEWER_URL}/`, window.location.origin);
  if (unit) u.searchParams.set('unit', unit);
  if (opts.embed ?? true) u.searchParams.set('embed', '1');
  if (opts.vr) u.searchParams.set('vr', '1');
  return u.toString();
}

/** Origin of the API server used by src/lib/api.ts proxies (chat, realtime). */
export const API_URL: string = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || '';

/** Origin of the marketing landing site (links back from the portal top bar / login). Override with VITE_SITE_URL. */
export const SITE_URL: string = (import.meta.env.VITE_SITE_URL as string | undefined)?.replace(/\/$/, '') || (PREVIEW_ONLY ? '/' : 'http://127.0.0.1:5174');
