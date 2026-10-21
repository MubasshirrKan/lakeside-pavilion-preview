// News ticker publishing: composer (EN + BN), ticker preview and list with delete.

import { useMemo, useState } from 'react';
import { Newspaper, Send, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, ConfirmModal, Select, Textarea, Ticker, type Column, type TickerItem } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { community, usePlatform, useProperties, type NewsItem } from '@/data';
import { AuditTrail, InfoBanner, PageGate, QueueTable, Section, useActor, useFmt, useRunAction, propertyLabel } from '../sharedB';

const SOURCES: NewsItem['source'][] = ['maintenance', 'property_management', 'market', 'admin'];
const IMPORTANCE: NewsItem['importance'][] = ['low', 'normal', 'high'];

function tickerTone(n: NewsItem): TickerItem['tone'] {
  if (n.importance === 'high') return 'accent';
  if (n.source === 'market') return 'info';
  return 'default';
}

export function NewsManager() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const props = useProperties();
  const { actorId, can } = useActor();
  const run = useRunAction();
  const publish = can('news.publish');
  const [text, setText] = useState('');
  const [textBn, setTextBn] = useState('');
  const [source, setSource] = useState<NewsItem['source']>('property_management');
  const [propertyId, setPropertyId] = useState('');
  const [importance, setImportance] = useState<NewsItem['importance']>('normal');
  const [q, setQ] = useState('');
  const [filterSource, setFilterSource] = useState<'' | NewsItem['source']>('');
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return s.news.filter((n) => (!filterSource || n.source === filterSource) && (!needle || n.text.toLowerCase().includes(needle) || (n.textBn ?? '').includes(needle)));
  }, [s.news, q, filterSource]);

  const previewItems: TickerItem[] = useMemo(() => {
    const draft: NewsItem | null = text.trim() ? { id: 'draft', text: text.trim(), textBn: textBn.trim() || undefined, source, propertyId: propertyId || undefined, at: new Date().toISOString(), importance } : null;
    const list = [...(draft ? [draft] : []), ...s.news.slice(0, 8)];
    return list.map((n) => ({ id: n.id, tone: tickerTone(n), content: <><Badge tone={n.importance === 'high' ? 'accent' : 'neutral'} size="sm" variant="outline">{t(`community.noticeFrom.${n.source}`)}</Badge><span>{lang === 'bn' && n.textBn ? n.textBn : n.text}</span></> }));
  }, [text, textBn, source, propertyId, importance, s.news, lang, t]);

  const submit = () => {
    if (!text.trim()) return;
    const res = run(community.publishNews(actorId, { text: text.trim(), textBn: textBn.trim() || undefined, source, propertyId: propertyId || undefined, importance }), { title: t('adminB.news.published') });
    if (res) {
      setText('');
      setTextBn('');
    }
  };

  const columns: Column<NewsItem>[] = [
    { key: 'at', header: t('adminB.news.col.when'), width: 150, sortable: true, sortValue: (n) => n.at, cell: (n) => <span className="text-xs" title={fmt.dateTime(n.at)}>{fmt.relative(n.at)}</span> },
    {
      key: 'text',
      header: t('adminB.news.col.text'),
      cell: (n) => (
        <div className="flex min-w-0 flex-col">
          <span className="text-sm text-text">{n.text}</span>
          {n.textBn && <span className="text-xs text-text-3">{n.textBn}</span>}
        </div>
      ),
    },
    { key: 'source', header: t('adminB.news.col.source'), hideBelow: 'md', cell: (n) => <Badge tone="neutral" size="sm">{t(`community.noticeFrom.${n.source}`)}</Badge> },
    { key: 'property', header: t('adminB.news.col.property'), hideBelow: 'lg', cell: (n) => (n.propertyId ? propertyLabel(s.properties[n.propertyId], lang) : <span className="text-text-3">—</span>) },
    { key: 'importance', header: t('adminB.news.col.importance'), hideBelow: 'sm', cell: (n) => <Badge tone={n.importance === 'high' ? 'accent' : n.importance === 'low' ? 'neutral' : 'brand'} size="sm">{t(`adminB.news.importance.${n.importance}`)}</Badge> },
    { key: 'actions', header: '', align: 'right', cell: (n) => <Button size="xs" variant="ghost" iconOnly icon={<Trash2 />} className="text-danger" aria-label={t('common.delete')} disabled={!publish} onClick={() => setDeleteId(n.id)} /> },
  ];

  return (
    <PageGate permission="news.publish" title={t('admin.news')}>
      <PageHeader title={t('admin.news')} subtitle={t('adminB.news.subtitle')} />
      <Section title={t('adminB.news.preview')} padding="sm" className="mb-6">
        <Ticker items={previewItems} leading={<span className="inline-flex items-center gap-1 text-xs font-semibold text-text"><Newspaper className="size-3.5" /> {t('admin.news')}</span>} />
      </Section>
      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        <Section title={t('adminB.news.composer')} className="lg:sticky lg:top-20 lg:self-start">
          {!publish && <InfoBanner tone="warn">{t('adminB.shared.readOnly')}</InfoBanner>}
          <Textarea label={t('adminB.news.textEn')} rows={3} value={text} onChange={(e) => setText(e.target.value)} maxLength={200} showCount disabled={!publish} required />
          <Textarea label={t('adminB.news.textBn')} rows={3} value={textBn} onChange={(e) => setTextBn(e.target.value)} maxLength={200} showCount disabled={!publish} optionalText={t('common.optional')} />
          <div className="grid grid-cols-2 gap-3">
            <Select label={t('adminB.news.col.source')} value={source} onChange={(v) => setSource(v as NewsItem['source'])} disabled={!publish} options={SOURCES.map((v) => ({ value: v, label: t(`community.noticeFrom.${v}`) }))} />
            <Select label={t('adminB.news.col.importance')} value={importance} onChange={(v) => setImportance(v as NewsItem['importance'])} disabled={!publish} options={IMPORTANCE.map((v) => ({ value: v, label: t(`adminB.news.importance.${v}`) }))} />
          </div>
          <Select label={t('adminB.news.col.property')} value={propertyId} onChange={setPropertyId} disabled={!publish} placeholder={t('adminB.news.allProperties')} options={props.map((p) => ({ value: p.id, label: propertyLabel(p, lang) }))} />
          <Button icon={<Send />} onClick={submit} disabled={!publish || !text.trim()}>
            {t('adminB.news.publish')}
          </Button>
        </Section>
        <div className="flex flex-col gap-6">
          <QueueTable<NewsItem>
            title={t('adminB.news.list')}
            rows={rows}
            columns={columns}
            rowKey={(n) => n.id}
            search={{ value: q, onChange: setQ }}
            filters={<Select size="sm" aria-label={t('adminB.news.col.source')} value={filterSource} onChange={(v) => setFilterSource(v as '' | NewsItem['source'])} options={[{ value: '', label: t('common.all') }, ...SOURCES.map((v) => ({ value: v, label: t(`community.noticeFrom.${v}`) }))]} />}
            pageSize={12}
            emptyTitle={t('adminB.news.empty')}
          />
          <AuditTrail actionPrefix="news." initial={6} compact />
        </div>
      </div>
      <ConfirmModal open={deleteId !== null} onClose={() => setDeleteId(null)} danger title={t('adminB.news.deleteTitle')} description={t('adminB.news.deleteHint')} confirmLabel={t('common.delete')} onConfirm={() => {
        if (deleteId) run(community.deleteNews(actorId, deleteId), { title: t('adminB.news.deleted') });
        setDeleteId(null);
      }} />
    </PageGate>
  );
}
