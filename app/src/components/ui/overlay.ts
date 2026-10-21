import { useEffect, useRef, useSyncExternalStore, type RefObject } from 'react';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

let lockCount = 0;
const overlayListeners = new Set<() => void>();
const notifyOverlay = () => overlayListeners.forEach((l) => l());

/** Locks body scroll while `active`. Supports nested overlays (drawers, modals, mobile chat). */
export function useLockBodyScroll(active: boolean) {
  useEffect(() => {
    if (!active) return;
    lockCount += 1;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.body.dataset.overlayOpen = 'true';
    notifyOverlay();
    return () => {
      lockCount -= 1;
      if (lockCount === 0) {
        document.body.style.overflow = prev;
        delete document.body.dataset.overlayOpen;
      }
      notifyOverlay();
    };
  }, [active]);
}

const subscribeOverlay = (l: () => void) => {
  overlayListeners.add(l);
  return () => overlayListeners.delete(l);
};

/** True while any scroll-locking overlay (Drawer, Modal, …) is open. */
export function useOverlayOpen(): boolean {
  return useSyncExternalStore(subscribeOverlay, () => lockCount > 0, () => false);
}

/** Traps Tab focus inside `ref`, restores focus on close, closes on Escape. */
export function useFocusTrap(ref: RefObject<HTMLElement | null>, active: boolean, onClose?: () => void) {
  const restoreRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!active) return;
    const root = ref.current;
    if (!root) return;
    restoreRef.current = document.activeElement as HTMLElement | null;
    const focusables = () => Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null || el === document.activeElement);
    const first = root.querySelector<HTMLElement>('[data-autofocus]') ?? focusables()[0] ?? root;
    window.setTimeout(() => first.focus({ preventScroll: true }), 10);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose?.();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = focusables();
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const firstEl = items[0];
      const lastEl = items[items.length - 1];
      if (e.shiftKey && document.activeElement === firstEl) {
        e.preventDefault();
        lastEl.focus();
      } else if (!e.shiftKey && document.activeElement === lastEl) {
        e.preventDefault();
        firstEl.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      restoreRef.current?.focus?.({ preventScroll: true });
    };
  }, [ref, active, onClose]);
}
