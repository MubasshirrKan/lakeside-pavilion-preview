// Milestones tab: weighted progress per milestone, photo updates with caption,
// overall progress ring and a "publish progress update" news action.

import { useMemo, useState } from 'react';
import { Camera, Megaphone, Save } from 'lucide-react';
import { Badge, Button, FileUpload, Input, ProgressRing, Textarea, type UploadedFile } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { MILESTONE_TEMPLATE, community, properties as propertiesApi, selectProgress, type Milestone, type Property } from '@/data';
import { resolveImage } from '@/portal/lib/images';
import { InfoBanner, RoleGate, Section, Stat, useActor, useFmt, useRunAction } from '../sharedB';

export function MilestonesTab({ property, editable }: { property: Property; editable: boolean }) {
  const { t, lang } = useT();
  const fmt = useFmt();
  const { actorId, can } = useActor();
  const run = useRunAction();
  const overall = selectProgress(property);
  const done = property.milestones.filter((m) => m.progressPct === 100).length;
  const active = property.milestones.find((m) => m.progressPct > 0 && m.progressPct < 100);

  const publish = () => {
    const text = `${property.name}: construction ${overall}% complete${active ? `, ${active.name} under way` : ''}.`;
    const textBn = property.nameBn ? `${property.nameBn}: নির্মাণ ${fmt.digits(overall)}% সম্পন্ন।` : undefined;
    run(community.publishNews(actorId, { text, textBn, source: 'property_management', propertyId: property.id, importance: 'normal' }), { title: t('adminB.properties.milestones.published') });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
      <div className="flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
        <Section title={t('adminB.properties.milestones.overall')}>
          <div className="flex items-center gap-4">
            <ProgressRing value={overall} size={96} strokeWidth={8} showValue tone={overall === 100 ? 'success' : 'brand'} />
            <div className="grid flex-1 gap-2">
              <Stat label={t('adminB.properties.milestones.done')} value={`${fmt.num(done)} / ${fmt.num(property.milestones.length)}`} />
              <Stat label={t('adminB.properties.milestones.current')} value={<span className="text-sm">{active ? milestoneLabel(active, lang) : '—'}</span>} />
            </div>
          </div>
          <RoleGate permission="news.publish">
            <Button icon={<Megaphone />} onClick={publish} disabled={!can('news.publish')} fullWidth>
              {t('adminB.properties.milestones.publish')}
            </Button>
          </RoleGate>
          <p className="text-xs text-text-3">{t('adminB.properties.milestones.publishHint')}</p>
        </Section>
        {!editable && <InfoBanner tone="warn">{t('adminB.shared.readOnly')}</InfoBanner>}
      </div>
      <ol className="flex flex-col gap-4">
        {property.milestones.map((m, i) => (
          <MilestoneCard key={m.id} index={i} milestone={m} property={property} editable={editable} />
        ))}
      </ol>
    </div>
  );
}

function milestoneLabel(m: Milestone, lang: 'en' | 'bn'): string {
  if (lang === 'bn') return MILESTONE_TEMPLATE.find((x) => x.name === m.name)?.nameBn ?? m.name;
  return m.name;
}

function MilestoneCard({ index, milestone: m, property, editable }: { index: number; milestone: Milestone; property: Property; editable: boolean }) {
  const { t, lang } = useT();
  const fmt = useFmt();
  const { actorId } = useActor();
  const run = useRunAction();
  const [pct, setPct] = useState(m.progressPct);
  const [note, setNote] = useState('');
  const [caption, setCaption] = useState('');
  const [photo, setPhoto] = useState<UploadedFile | null>(null);
  const [error, setError] = useState<string | undefined>();
  const dirty = pct !== m.progressPct || !!photo;
  const reducing = pct < m.progressPct;
  const tone = m.progressPct === 100 ? 'success' : m.progressPct > 0 ? 'brand' : 'neutral';
  const photos = useMemo(() => [...m.photos].reverse(), [m.photos]);

  const save = () => {
    if (reducing && !note.trim()) {
      setError(t('adminB.properties.milestones.noteRequired'));
      return;
    }
    if (photo && !caption.trim()) {
      setError(t('adminB.properties.milestones.captionRequired'));
      return;
    }
    setError(undefined);
    const res = run(propertiesApi.updateMilestone(actorId, property.id, m.id, { progressPct: pct, note: note.trim() || undefined, photo: photo ? { url: photo.dataUrl, caption: caption.trim() } : undefined }), { title: t('adminB.properties.milestones.saved') });
    if (res) {
      setNote('');
      setCaption('');
      setPhoto(null);
    }
  };

  return (
    <li className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={tone} variant={m.progressPct === 100 ? 'solid' : 'soft'} size="sm" className="tabular">
          {fmt.num(index + 1)}
        </Badge>
        <h3 className="min-w-0 flex-1 text-sm font-semibold text-text">{milestoneLabel(m, lang)}</h3>
        <Badge tone="neutral" size="sm">
          {t('adminB.properties.milestones.weight', { pct: fmt.num(m.weightPct) })}
        </Badge>
        <span className="tabular text-sm font-semibold text-text">{fmt.pct(m.progressPct, 0)}</span>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-2xs text-text-3">
        {m.startedAt && <span>{t('adminB.properties.milestones.started', { date: fmt.date(m.startedAt) })}</span>}
        {m.completedAt && <span>{t('adminB.properties.milestones.completed', { date: fmt.date(m.completedAt) })}</span>}
        <span>{t('adminB.properties.milestones.photos', { n: fmt.num(m.photos.length) })}</span>
      </div>
      <div className="flex items-center gap-3">
        <input type="range" min={0} max={100} step={1} value={pct} disabled={!editable} onChange={(e) => setPct(Number(e.target.value))} className="flex-1 accent-[var(--brand)]" aria-label={t('adminB.properties.milestones.progress')} />
        <Input type="number" min={0} max={100} value={pct} size="sm" disabled={!editable} wrapperClassName="w-20" aria-label={t('adminB.properties.milestones.progress')} onChange={(e) => setPct(Math.max(0, Math.min(100, Number(e.target.value) || 0)))} />
      </div>
      {editable && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Textarea label={reducing ? t('adminB.properties.milestones.noteReducing') : t('adminB.shared.note')} value={note} onChange={(e) => setNote(e.target.value)} rows={2} optionalText={reducing ? undefined : t('common.optional')} />
          <div className="flex flex-col gap-2">
            <FileUpload accept="image/*" maxSize={400 * 1024} compact value={photo} onChange={(f) => setPhoto(f[0] ?? null)} label={t('adminB.properties.milestones.photo')} />
            {photo && <Input size="sm" placeholder={t('adminB.properties.milestones.caption')} value={caption} onChange={(e) => setCaption(e.target.value)} aria-label={t('adminB.properties.milestones.caption')} />}
          </div>
        </div>
      )}
      {error && <p className="text-xs text-danger">{error}</p>}
      {editable && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" icon={<Save />} onClick={save} disabled={!dirty}>
            {t('adminB.properties.milestones.save')}
          </Button>
          {dirty && (
            <Button size="sm" variant="ghost" onClick={() => { setPct(m.progressPct); setPhoto(null); setCaption(''); setError(undefined); }}>
              {t('common.reset')}
            </Button>
          )}
        </div>
      )}
      {photos.length > 0 && (
        <ul className="flex gap-2 overflow-x-auto pb-1">
          {photos.slice(0, 8).map((p, i) => (
            <li key={`${p.takenAt}-${i}`} className="w-36 shrink-0">
              <div className="aspect-[4/3] overflow-hidden rounded-md bg-surface-3">
                <img src={resolveImage(p.url, m.name)} alt={p.caption} className="size-full object-cover" loading="lazy" />
              </div>
              <p className="mt-1 truncate text-2xs text-text-2" title={p.caption}>
                <Camera className="mr-1 inline size-3 text-text-3" aria-hidden />
                {p.caption}
              </p>
              <p className="text-2xs text-text-3">{fmt.date(p.takenAt)}</p>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
