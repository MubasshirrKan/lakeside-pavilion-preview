// VR View button. Detects WebXR, stays disabled for now (tooltip "VR view
// coming soon") and reports clicks to the parent as `vrRequested`. Enabling a
// real immersive session later means flipping VR_ENABLED and keeping the
// render-loop hand-over in `enter()` — nothing else in the UI has to change.

export const VR_ENABLED = false;

export function createVR({ renderer, scene, camera, button, onRequest, onSessionStart, onSessionEnd, toast } = {}) {
  const state = { supported: null, checking: true, session: null, enabled: VR_ENABLED };
  const label = button?.querySelector('span') || button;

  async function detect() {
    state.checking = true;
    try {
      const xr = navigator.xr;
      state.supported = !!xr?.isSessionSupported && await xr.isSessionSupported('immersive-vr');
    } catch { state.supported = false; }
    state.checking = false;
    render();
    return state.supported;
  }

  function render() {
    if (!button) return;
    const ready = state.enabled && state.supported && !state.session;
    const hint = state.session ? 'Exit VR' : !state.enabled ? 'VR view coming soon' : state.checking ? 'Checking for a VR headset…' : state.supported ? 'Enter VR' : 'No VR headset detected';
    button.setAttribute('aria-disabled', ready || state.session ? 'false' : 'true');
    button.classList.toggle('is-disabled', !(ready || state.session));
    button.title = hint;
    button.dataset.xr = state.checking ? 'checking' : state.supported ? 'supported' : 'unsupported';
    if (label && label !== button) label.textContent = state.session ? 'Exit VR' : 'VR View';
    button.setAttribute('aria-label', `${state.session ? 'Exit VR' : 'VR View'} — ${hint}`);
  }

  // The real session path, kept small and isolated. Post-processing is not
  // available in XR, so the caller swaps to a plain render while a session runs.
  async function enter() {
    if (!state.enabled || !state.supported || state.session) return false;
    try {
      const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor'] });
      renderer.xr.enabled = true;
      await renderer.xr.setSession(session);
      state.session = session;
      session.addEventListener('end', () => { state.session = null; renderer.xr.enabled = false; onSessionEnd?.(); render(); });
      onSessionStart?.(session);
      render();
      return true;
    } catch (e) {
      console.warn('[viewer] VR session failed', e);
      toast?.('Could not start the VR session.');
      return false;
    }
  }
  function exit() { state.session?.end(); }

  button?.addEventListener('click', async () => {
    onRequest?.({ supported: state.supported, enabled: state.enabled });
    if (state.session) return exit();
    if (!state.enabled) { toast?.('VR view coming soon.'); return; }
    if (!state.supported) { toast?.('No VR headset detected in this browser.'); return; }
    await enter();
  });

  render();
  detect();
  return { state, detect, enter, exit, render, get active() { return !!state.session; } };
}
