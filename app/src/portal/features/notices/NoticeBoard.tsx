// Management notice board for the investor dashboard and the owner portal.
// Replaces the scrolling live ticker: notices sit still, open on click as a
// letterhead sheet, and can be saved as PDF before returning to the board.

import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ChevronRight, Download, Megaphone, Pin } from 'lucide-react';
import { selectNotices, usePlatform, type Notice } from '@/data';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';
import { useSeenNotices } from '@/portal/features/community/useSeenNotices';
import { useFmt, usePortalUser } from '@/portal/features/shared/usePortal';
import { NoticeLetter, noticeRef, noticeText } from './NoticeLetter';
import { downloadElementAsPdf } from './noticePdf';

const SOURCE_TONE: Record<Notice['source'], 'warn' | 'info' | 'brand'> = { maintenance: 'warn', property_management: 'info', admin: 'brand' };

export interface NoticeBoardProps {
  /** 'grid' for the wide dashboard row, 'list' for a side column. */
  layout?: 'grid' | 'list';
  limit?: number;
  className?: string;
}

export function NoticeBoard({ layout = 'grid', limit = 6, className }: NoticeBoardProps) {
  const { t, lang } = useT();
  const fmt = useFmt();
  const toast = useToast();
  const state = usePlatform();
  const user = usePortalUser();
  const { seen, markSeen } = useSeenNotices(user?.id);
  const notices = useMemo(() => selectNotices(state).slice(0, limit), [state, limit]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);
  const open = openId ? state.notices[openId] : undefined;

  const show = (n: Notice) => {
    setOpenId(n.id);
    if (!seen.has(n.id)) markSeen([n.id]);
  };

  const download = async () => {
    if (!open || !printRef.current) return;
    setBusy(true);
    try {
      await downloadElementAsPdf(printRef.current, `${noticeRef(open).replace(/[^\w-]+/g, '-')}.pdf`);
      toast.toast({ tone: 'success', title: t('board.downloaded') });
    } catch (e) {
      console.error('[notice pdf]', e);
      toast.toast({ tone: 'error', title: t('board.failed') });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card padding="none" className={cn('overflow-hidden', className)}>
      <div className="flex items-center justify-between gap-3 border-b border-line bg-gradient-to-r from-brand-soft/70 to-transparent px-4 py-3 sm:px-5">
        <CardHeader className="mb-0" title={t('board.title')} subtitle={t('board.subtitle')} icon={<Megaphone className="size-4 text-brand" />} />
        <Link to="/community/notices" className="shrink-0 text-sm font-medium">
          {t('board.viewAll')}
        </Link>
      </div>

      {notices.length === 0 ? (
        <p className="p-5 text-sm text-text-3">{t('board.empty')}</p>
      ) : (
        <ul className={cn('grid gap-3 p-3 sm:p-4', layout === 'grid' ? (limit >= 4 ? 'sm:grid-cols-2 xl:grid-cols-4' : 'sm:grid-cols-2 xl:grid-cols-3') : 'grid-cols-1')} role="list">
          {notices.map((n) => {
            const { title, body } = noticeText(n, lang);
            const unread = !seen.has(n.id);
            return (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => show(n)}
                  className="group relative flex h-full w-full flex-col gap-2 rounded-lg border border-line bg-surface p-3.5 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-md focus-visible:outline-none focus-visible:shadow-focus motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                >
                  <span className={cn('absolute inset-y-3 left-0 w-1 rounded-r', n.pinned ? 'bg-accent' : 'bg-brand/40')} aria-hidden />
                  <span className="flex flex-wrap items-center gap-1.5 pl-1.5">
                    {n.pinned && <Badge tone="accent" size="sm" icon={<Pin />}>{t('board.pinned')}</Badge>}
                    <Badge tone={SOURCE_TONE[n.source]} size="sm" variant="soft">{t(`community.noticeFrom.${n.source}`)}</Badge>
                    {unread && <Badge tone="danger" size="sm" dot>{t('board.new')}</Badge>}
                    <span className="ml-auto text-2xs tabular text-text-3">{fmt.date(n.publishedAt, 'short')}</span>
                  </span>
                  <span className={cn('pl-1.5 font-display text-sm leading-snug text-text', unread ? 'font-semibold' : 'font-medium')}>{title}</span>
                  <span className="line-clamp-2 pl-1.5 text-xs leading-relaxed text-text-2">{body}</span>
                  <span className="mt-auto inline-flex items-center gap-1 pl-1.5 text-xs font-medium text-brand">
                    {t('board.open')}
                    <ChevronRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <Modal
        open={!!open}
        onClose={() => setOpenId(null)}
        title={open ? noticeText(open, lang).title : ''}
        description={open ? `${t('board.ref')}: ${noticeRef(open)}` : undefined}
        size="lg"
        bodyClassName="bg-surface-2"
        footer={
          <>
            <Button variant="secondary" icon={<ArrowLeft />} onClick={() => setOpenId(null)}>
              {t('board.back')}
            </Button>
            <Button icon={<Download />} loading={busy} onClick={download}>
              {busy ? t('board.preparing') : t('board.download')}
            </Button>
          </>
        }
      >
        {open && (
          <>
            <div className="mx-auto max-w-[794px] overflow-hidden rounded-md shadow-lg ring-1 ring-black/5">
              <NoticeLetter notice={open} lang={lang} />
            </div>
            {/* Off-screen A4-width copy used for the PDF */}
            <div style={{ position: 'fixed', left: -10000, top: 0 }} aria-hidden>
              <NoticeLetter ref={printRef} notice={open} lang={lang} fixedWidth={794} />
            </div>
          </>
        )}
      </Modal>
    </Card>
  );
}
