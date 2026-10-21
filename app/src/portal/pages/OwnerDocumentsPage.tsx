import { useMemo, useState } from 'react';
import { FileSignature, FileText, FolderOpen } from 'lucide-react';
import { usePlatform } from '@/data';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, statusTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { PillNav } from '@/components/ui/PillNav';
import { SkeletonCard } from '@/components/ui/Skeleton';
import { useT } from '@/i18n/useT';
import { DownloadButton, OwnerNav, SignModal } from '@/portal/features/owner/OwnerParts';
import { documentRows, type DocRow } from '@/portal/features/owner/useOwner';
import { useDataReady, useFmt, usePortalUser } from '@/portal/features/shared/usePortal';

type Filter = 'all' | 'sign' | 'upload' | 'property';

export default function OwnerDocumentsPage() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const ready = useDataReady();
  const user = usePortalUser();
  const state = usePlatform();
  const [filter, setFilter] = useState<Filter>('all');
  const [signing, setSigning] = useState<DocRow | null>(null);
  const rows = useMemo(() => documentRows(state, user?.id, lang), [state, user?.id, lang]);
  const visible = rows.filter((r) => filter === 'all' || (filter === 'sign' ? r.awaitingSignature : r.kind === filter && !r.awaitingSignature));
  const toSign = rows.filter((r) => r.awaitingSignature).length;

  if (!ready || !user) {
    return (
      <>
        <PageHeader title={t('nav.documents')} />
        <div className="grid gap-4" aria-busy>
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader title={t('nav.documents')} subtitle={t('portalC.owner.vaultSubtitle')} meta={toSign ? <Badge tone="warn" dot>{t('portalC.owner.toSign', { n: toSign })}</Badge> : undefined}>
        <OwnerNav />
      </PageHeader>
      <Card padding="none">
        <div className="px-4 pt-4 sm:px-5">
          <PillNav
            aria-label={t('common.filter')}
            size="sm"
            value={filter}
            onChange={setFilter}
            items={[
              { value: 'all', label: t('common.all'), count: rows.length },
              { value: 'sign', label: t('portalC.owner.awaitingSignature'), count: toSign },
              { value: 'upload', label: t('portalC.owner.paperworkDocs'), count: rows.filter((r) => r.kind === 'upload' && !r.awaitingSignature).length },
              { value: 'property', label: t('portalC.owner.propertyDocs'), count: rows.filter((r) => r.kind === 'property').length },
            ]}
          />
        </div>
        {visible.length === 0 ? (
          <EmptyState size="sm" icon={<FolderOpen />} title={t('portalC.owner.noDocs')} description={t('portalC.owner.noDocsHint')} />
        ) : (
          <ul className="mt-3 divide-y divide-line" role="list">
            {visible.map((d) => (
              <li key={d.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <span className={`inline-flex size-9 shrink-0 items-center justify-center rounded-md ${d.awaitingSignature ? 'bg-warn-soft text-warn' : d.kind === 'property' ? 'bg-info-soft text-info' : 'bg-brand-soft text-brand'}`}>
                  {d.awaitingSignature ? <FileSignature className="size-4" aria-hidden /> : <FileText className="size-4" aria-hidden />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{d.title}</p>
                  <p className="truncate text-xs text-text-3">
                    {d.context} · {fmt.date(d.at)}
                    {d.sizeKb ? ` · ${fmt.digits(Math.round(d.sizeKb))} KB` : ''}
                  </p>
                </div>
                {d.status && !d.awaitingSignature && (
                  <Badge tone={statusTone(d.status)} size="sm" className="hidden sm:inline-flex">
                    {t(`status.${d.status}`)}
                  </Badge>
                )}
                {d.awaitingSignature ? (
                  <Button size="xs" icon={<FileSignature />} onClick={() => setSigning(d)}>
                    {t('portalC.owner.sign')}
                  </Button>
                ) : (
                  <DownloadButton row={d} />
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
      <SignModal row={signing} user={user} onClose={() => setSigning(null)} />
    </>
  );
}
