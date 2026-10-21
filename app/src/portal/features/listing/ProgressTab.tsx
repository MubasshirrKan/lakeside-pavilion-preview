import { useMemo } from 'react';
import { HardHat } from 'lucide-react';
import { ProgressBar, ProgressRing } from '@/components/ui/ProgressRing';
import { Stepper, type StepperStep } from '@/components/ui/Stepper';
import { useT } from '@/i18n/useT';
import { selectProgress, usePlatform, type Property } from '@/data';
import { useFmt } from '@/portal/lib/dataAdapter';
import { resolveImage } from '@/portal/lib/images';

export function ProgressTab({ property: p }: { property: Property }) {
  const { t, lang } = useT();
  const f = useFmt();
  const s = usePlatform();
  const overall = selectProgress(p);
  const steps: StepperStep[] = p.milestones.map((m) => ({
    id: m.id,
    title: m.name,
    description: `${t('portalA.listing.weight')} ${f.pct(m.weightPct, 0)} · ${f.pct(m.progressPct, 0)} ${t('common.done').toLowerCase()}${m.completedAt ? ` · ${f.date(m.completedAt)}` : m.startedAt ? ` · ${t('portalA.listing.started')} ${f.date(m.startedAt)}` : ''}`,
    status: m.progressPct >= 100 ? 'done' : m.progressPct > 0 ? 'current' : 'upcoming',
    content: (
      <div className="mt-2 flex flex-col gap-2">
        <ProgressBar value={m.progressPct} size="sm" tone={m.progressPct >= 100 ? 'success' : 'brand'} />
        {m.photos.length > 0 && (
          <div className="flex gap-2 overflow-x-auto scroll-thin">
            {m.photos.slice(0, 4).map((ph, i) => (
              <figure key={i} className="w-36 shrink-0">
                <img src={resolveImage(ph.url, m.name)} alt={ph.caption} loading="lazy" className="aspect-[4/3] w-full rounded-md object-cover" />
                <figcaption className="mt-1 truncate text-2xs text-text-3">
                  {ph.caption} · {f.date(ph.takenAt, 'short')}
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </div>
    ),
  }));

  const updates = useMemo(
    () =>
      s.news
        .filter((n) => n.propertyId === p.id || (!n.propertyId && n.source === 'maintenance'))
        .slice(0, 6),
    [s.news, p.id],
  );
  const latestPhoto = p.milestones.flatMap((m) => m.photos.map((ph) => ({ ...ph, milestone: m.name }))).sort((a, b) => b.takenAt.localeCompare(a.takenAt))[0];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col items-center gap-5 rounded-xl border border-line bg-surface-2/50 p-5 sm:flex-row">
        <ProgressRing value={overall} size={112} strokeWidth={10} showValue tone={overall >= 100 ? 'success' : 'brand'} aria-label={t('portalA.listing.overallProgress')} />
        <div className="flex-1 text-center sm:text-left">
          <p className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-text-3">
            <HardHat className="size-3.5" /> {t('portalA.listing.overallProgress')}
          </p>
          <p className="mt-1 font-display text-xl font-semibold text-text">{t('portalA.listing.progressHeadline', { pct: f.pct(overall, 0) })}</p>
          <p className="mt-1 text-sm text-text-2">{t('portalA.listing.progressHint')}</p>
          {latestPhoto && (
            <p className="mt-2 text-xs text-text-3">
              {t('portalA.listing.latestPhoto')}: {latestPhoto.milestone} · {f.date(latestPhoto.takenAt)}
            </p>
          )}
        </div>
      </div>
      <Stepper steps={steps} orientation="vertical" showCounter />
      <div>
        <h3 className="mb-2 text-sm font-medium text-text">{t('portalA.listing.latestUpdates')}</h3>
        {updates.length === 0 ? (
          <p className="text-sm text-text-3">{t('common.noResults')}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line rounded-lg border border-line">
            {updates.map((n) => (
              <li key={n.id} className="flex gap-3 p-3 text-sm">
                <span className="w-20 shrink-0 text-xs text-text-3 tabular">{f.date(n.at, 'short')}</span>
                <span className="text-text-2">{lang === 'bn' && n.textBn ? n.textBn : n.text}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
