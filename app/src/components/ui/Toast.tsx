import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { cn } from '@/lib/cn';

export type ToastTone = 'success' | 'error' | 'warning' | 'info' | 'neutral';

export interface ToastOptions {
  title: ReactNode;
  description?: ReactNode;
  tone?: ToastTone;
  /** ms; 0 = sticky */
  duration?: number;
  action?: { label: ReactNode; onClick: () => void };
  id?: string;
}

interface ToastItem extends Required<Pick<ToastOptions, 'id' | 'tone' | 'duration'>> {
  title: ReactNode;
  description?: ReactNode;
  action?: ToastOptions['action'];
}

interface ToastApi {
  toast: (opts: ToastOptions) => string;
  success: (title: ReactNode, description?: ReactNode) => string;
  error: (title: ReactNode, description?: ReactNode) => string;
  warning: (title: ReactNode, description?: ReactNode) => string;
  info: (title: ReactNode, description?: ReactNode) => string;
  dismiss: (id: string) => void;
  clear: () => void;
}

const ToastContext = createContext<ToastApi | null>(null);

let counter = 0;

export function ToastProvider({ children, position = 'bottom-right', max = 4 }: { children: ReactNode; position?: 'bottom-right' | 'top-right' | 'bottom-center' | 'top-center'; max?: number }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const timers = useRef(new Map<string, number>());

  const dismiss = useCallback((id: string) => {
    setItems((list) => list.filter((t) => t.id !== id));
    const tm = timers.current.get(id);
    if (tm) window.clearTimeout(tm);
    timers.current.delete(id);
  }, []);

  const toast = useCallback(
    (opts: ToastOptions) => {
      const id = opts.id ?? `t${++counter}`;
      const item: ToastItem = {
        id,
        title: opts.title,
        description: opts.description,
        tone: opts.tone ?? 'neutral',
        duration: opts.duration ?? (opts.tone === 'error' ? 7000 : 4500),
        action: opts.action,
      };
      setItems((list) => [...list.filter((t) => t.id !== id), item].slice(-max));
      if (item.duration > 0) {
        const tm = window.setTimeout(() => dismiss(id), item.duration);
        timers.current.set(id, tm);
      }
      return id;
    },
    [dismiss, max],
  );

  useEffect(() => {
    const t = timers.current;
    return () => t.forEach((tm) => window.clearTimeout(tm));
  }, []);

  const api = useMemo<ToastApi>(
    () => ({
      toast,
      success: (title, description) => toast({ title, description, tone: 'success' }),
      error: (title, description) => toast({ title, description, tone: 'error' }),
      warning: (title, description) => toast({ title, description, tone: 'warning' }),
      info: (title, description) => toast({ title, description, tone: 'info' }),
      dismiss,
      clear: () => setItems([]),
    }),
    [toast, dismiss],
  );

  const pos = {
    'bottom-right': 'bottom-4 right-4 items-end',
    'top-right': 'top-4 right-4 items-end',
    'bottom-center': 'bottom-4 left-1/2 -translate-x-1/2 items-center',
    'top-center': 'top-4 left-1/2 -translate-x-1/2 items-center',
  }[position];

  return (
    <ToastContext.Provider value={api}>
      {children}
      {typeof document !== 'undefined' &&
        createPortal(
          <div className={cn('pointer-events-none fixed z-[90] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2', pos, 'mb-[env(safe-area-inset-bottom)]')} aria-live="polite" aria-atomic="false">
            {items.map((t) => (
              <ToastCard key={t.id} item={t} onDismiss={() => dismiss(t.id)} />
            ))}
          </div>,
          document.body,
        )}
    </ToastContext.Provider>
  );
}

const toneIcon: Record<ToastTone, ReactNode> = {
  success: <CheckCircle2 className="text-success" />,
  error: <XCircle className="text-danger" />,
  warning: <AlertTriangle className="text-warn" />,
  info: <Info className="text-info" />,
  neutral: <Info className="text-text-3" />,
};

function ToastCard({ item, onDismiss }: { item: ToastItem; onDismiss: () => void }) {
  return (
    <div
      role={item.tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'pointer-events-auto flex w-full items-start gap-3 rounded-lg border border-line bg-surface p-3.5 shadow-lg lp-fade-up',
        item.tone === 'success' && 'border-l-4 border-l-success',
        item.tone === 'error' && 'border-l-4 border-l-danger',
        item.tone === 'warning' && 'border-l-4 border-l-warn',
        item.tone === 'info' && 'border-l-4 border-l-info',
      )}
    >
      <span className="mt-px inline-flex shrink-0 [&>svg]:size-5" aria-hidden>
        {toneIcon[item.tone]}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-text">{item.title}</p>
        {item.description && <p className="mt-0.5 text-xs text-text-2">{item.description}</p>}
        {item.action && (
          <button
            type="button"
            onClick={() => {
              item.action?.onClick();
              onDismiss();
            }}
            className="mt-2 text-xs font-semibold text-link hover:underline focus-visible:outline-none focus-visible:shadow-focus rounded-xs"
          >
            {item.action.label}
          </button>
        )}
      </div>
      <button type="button" onClick={onDismiss} aria-label="Dismiss" className="-mr-1 -mt-1 inline-flex size-7 shrink-0 items-center justify-center rounded-sm text-text-3 hover:bg-surface-2 hover:text-text focus-visible:outline-none focus-visible:shadow-focus">
        <X className="size-4" />
      </button>
    </div>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within <ToastProvider>');
  return ctx;
}
