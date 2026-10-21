import { Link } from 'react-router-dom';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';

export function BrandMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden className={cn('shrink-0', className)}>
      <rect width="40" height="40" rx="11" fill="var(--lp-ink)" />
      {/* stepped façade */}
      <path d="M9 29V19h6v-5h6v-4h6v4h4v15H9z" fill="var(--lp-porcelain)" opacity="0.92" />
      {/* balcony bands */}
      <path d="M15 22h16M15 25.5h16M21 18h10" stroke="var(--lp-ink)" strokeWidth="1.2" opacity="0.5" />
      {/* lake */}
      <path d="M7 32.5c3 0 3-1.5 6-1.5s3 1.5 6 1.5 3-1.5 6-1.5 3 1.5 6 1.5" stroke="var(--lp-gold)" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Brand lockup. `to` is an in-app route; `href` is an external destination (the
 * marketing landing, `SITE_URL`) and wins when both are given.
 */
export function BrandLockup({ to = '/', href, compact = false, subtitle, className }: { to?: string; href?: string; compact?: boolean; subtitle?: string; className?: string }) {
  const { t } = useT();
  const cls = cn('inline-flex items-center gap-2.5 rounded-sm hover:no-underline focus-visible:outline-none focus-visible:shadow-focus', className);
  const inner = (
    <>
      <BrandMark />
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="font-display text-[15px] font-bold tracking-tight text-text">{t('app.name')}</span>
          {subtitle && <span className="mt-1 text-2xs font-medium uppercase tracking-[0.14em] text-accent">{subtitle}</span>}
        </span>
      )}
    </>
  );
  if (href) {
    return (
      <a href={href} className={cls} aria-label={t('app.name')}>
        {inner}
      </a>
    );
  }
  return (
    <Link to={to} className={cls} aria-label={t('app.name')}>
      {inner}
    </Link>
  );
}
