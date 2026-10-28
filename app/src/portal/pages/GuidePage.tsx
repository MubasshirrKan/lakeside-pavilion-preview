import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Building2, CreditCard, FileDown, Image as ImageIcon, ShoppingCart, Undo2, UserCheck } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card } from '@/components/ui/Card';
import { PillNav } from '@/components/ui/PillNav';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';
import { SupportNav } from '@/portal/features/support/SupportNav';
import { useFmt } from '@/portal/features/shared/usePortal';

const GUIDES = [
  { key: 'register', icon: UserCheck, steps: 6, to: '/register' },
  { key: 'buy', icon: ShoppingCart, steps: 5, to: '/market' },
  { key: 'pay', icon: CreditCard, steps: 5, to: '/payments' },
  { key: 'sell', icon: Undo2, steps: 5, to: '/holdings' },
  { key: 'unit', icon: Building2, steps: 5, to: '/buy-unit' },
  { key: 'reports', icon: FileDown, steps: 4, to: '/reports' },
] as const;

type GuideKey = (typeof GUIDES)[number]['key'];

export default function GuidePage() {
  const { t } = useT();
  const fmt = useFmt();
  const [active, setActive] = useState<GuideKey>('register');
  const guide = GUIDES.find((g) => g.key === active) ?? GUIDES[0];
  const steps = Array.from({ length: guide.steps }, (_, i) => i + 1);

  return (
    <>
      <PageHeader title={t('nav.guide')} subtitle={t('portalC.guide.subtitle')}>
        <SupportNav />
      </PageHeader>
      <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <div className="lg:hidden">
            <PillNav aria-label={t('nav.guide')} size="sm" value={active} onChange={setActive} items={GUIDES.map((g) => ({ value: g.key, label: t(`portalC.guide.${g.key}.title`) }))} />
          </div>
          <Card padding="sm" className="hidden lg:block">
            <ul className="space-y-0.5" role="list">
              {GUIDES.map((g) => (
                <li key={g.key}>
                  <button
                    type="button"
                    onClick={() => setActive(g.key)}
                    aria-current={g.key === active ? 'true' : undefined}
                    className={cn('flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:shadow-focus', g.key === active ? 'bg-brand-soft font-medium text-brand' : 'text-text-2 hover:bg-surface-2 hover:text-text')}
                  >
                    <g.icon className="size-4 shrink-0" aria-hidden />
                    <span className="min-w-0 flex-1">{t(`portalC.guide.${g.key}.title`)}</span>
                    <span className="text-2xs text-text-3">{t('portalC.guide.stepCount', { n: g.steps })}</span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        </aside>

        <article className="flex flex-col gap-4">
          <Card tone="brand">
            <div className="flex items-start gap-3">
              <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-md bg-surface text-brand shadow-xs">
                <guide.icon className="size-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-xl font-semibold">{t(`portalC.guide.${guide.key}.title`)}</h2>
                <p className="mt-1 text-sm text-text-2">{t(`portalC.guide.${guide.key}.intro`)}</p>
              </div>
            </div>
          </Card>
          <ol className="flex flex-col gap-3" aria-label={t(`portalC.guide.${guide.key}.title`)}>
            {steps.map((n) => (
              <li key={n}>
                <Card as="section" className="grid gap-4 md:grid-cols-[1fr_240px]">
                  <div className="flex gap-3">
                    <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-semibold text-on-brand tabular">{fmt.number(n)}</span>
                    <div className="min-w-0">
                      <h3 className="font-display text-base font-semibold">{t(`portalC.guide.${guide.key}.s${n}.title`)}</h3>
                      <p className="mt-1 text-sm leading-relaxed text-text-2">{t(`portalC.guide.${guide.key}.s${n}.body`)}</p>
                    </div>
                  </div>
                  <figure className="flex aspect-video items-center justify-center rounded-md border border-dashed border-line-strong bg-surface-2 text-text-3" aria-label={t('portalC.guide.screenshot')}>
                    <figcaption className="flex flex-col items-center gap-1 text-xs">
                      <ImageIcon className="size-5" aria-hidden />
                      {t('portalC.guide.screenshot')} {fmt.number(n)}
                    </figcaption>
                  </figure>
                </Card>
              </li>
            ))}
          </ol>
          <Link to={guide.to} className="inline-flex items-center gap-1 self-end text-sm font-medium">
            {t('portalC.guide.goTo', { page: t(`portalC.guide.${guide.key}.title`) })}
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </article>
      </div>
    </>
  );
}
