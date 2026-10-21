import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';
import { CurrencyToggle, LangToggle, ThemeToggle } from '@/components/ui/Toggles';
import { BrandMark } from './Brand';
import { SITE_URL } from '@/lib/config';

export interface AuthShellProps {
  title?: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  /** Wider card for multi-step registration */
  wide?: boolean;
  /** Content above the card (e.g. stepper) */
  above?: ReactNode;
  className?: string;
}

/** Centered card over a soft lake gradient. Used for login / register. */
export function AuthShell({ title, subtitle, children, footer, wide, above, className }: AuthShellProps) {
  const { t } = useT();
  return (
    <div className="relative flex min-h-svh flex-col" style={{ background: 'var(--bg-gradient)' }}>
      {/* soft orbs */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-24 top-10 size-72 rounded-full bg-brand/10 blur-3xl" />
        <div className="absolute -right-20 bottom-10 size-80 rounded-full bg-gold/20 blur-3xl" />
      </div>
      <header className="relative z-10 flex items-center justify-between px-4 py-4 sm:px-8">
        <a href={SITE_URL} className="inline-flex items-center gap-2.5 hover:no-underline" title={t('auth.backToSite')}>
          <BrandMark />
          <span className="flex flex-col leading-none">
            <span className="font-display text-[15px] font-bold tracking-tight text-text">{t('app.name')}</span>
            <span className="mt-1 text-2xs font-medium uppercase tracking-[0.14em] text-accent">{t('app.tagline')}</span>
          </span>
        </a>
        <div className="flex items-center gap-1.5">
          <LangToggle size="sm" />
          <CurrencyToggle size="sm" className="hidden sm:inline-flex" />
          <ThemeToggle size="sm" />
        </div>
      </header>
      <main className="relative z-10 flex flex-1 flex-col items-center justify-center px-4 pb-10 pt-2 sm:px-6">
        {above && <div className={cn('mb-5 w-full', wide ? 'max-w-2xl' : 'max-w-md')}>{above}</div>}
        <div className={cn('w-full rounded-xl border border-line bg-surface/95 p-6 shadow-lg backdrop-blur sm:p-8 lp-fade-up', wide ? 'max-w-2xl' : 'max-w-md', className)}>
          {(title || subtitle) && (
            <div className="mb-6">
              {title && <h1 className="font-display text-2xl font-semibold tracking-tight text-text">{title}</h1>}
              {subtitle && <p className="mt-1.5 text-sm text-text-3">{subtitle}</p>}
            </div>
          )}
          {children}
        </div>
        {footer && <div className={cn('mt-5 w-full text-center text-sm text-text-3', wide ? 'max-w-2xl' : 'max-w-md')}>{footer}</div>}
      </main>
      <footer className="relative z-10 px-4 pb-5 text-center text-2xs text-text-3">
        © {new Date().getFullYear()} {t('app.name')}
      </footer>
    </div>
  );
}
