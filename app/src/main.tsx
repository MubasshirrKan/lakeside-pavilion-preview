import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { initData } from '@/data';
import { resyncDataSession, switchRole } from '@/lib/session';
import { importLandingLeads } from '@/lib/leadImport';
import { appPath, appRoute } from '@/lib/config';

// Demo entry from the landing site: `?as=investor|owner|admin` opens the platform already signed in
// (Rahim Uddin / Nasrin Akter / Farhana Karim) and lands on that role's home instead of registration.
function demoRoleFromUrl(): void {
  try {
    const url = new URL(window.location.href);
    const as = url.searchParams.get('as');
    if (as !== 'investor' && as !== 'owner' && as !== 'admin') return;
    switchRole(as);
    url.searchParams.delete('as');
    const authPaths = ['/login', '/register'];
    let path = appRoute(url.pathname);
    if (authPaths.includes(path) || path === '/') path = as === 'admin' ? '/admin' : as === 'owner' ? '/owner' : '/';
    const qs = url.searchParams.toString();
    window.history.replaceState(null, '', appPath(path) + (qs ? `?${qs}` : '') + url.hash);
  } catch { /* ignore */ }
}

const root = createRoot(document.getElementById('root')!);
demoRoleFromUrl();
initData().finally(() => {
  // The router session is the identity source; mirror it into the data layer now that the store is booted.
  resyncDataSession();
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  // Landing-site leads arrive through the API server; pull anything new once per boot (Admin → Leads polls every 60 s).
  void importLandingLeads();
});
