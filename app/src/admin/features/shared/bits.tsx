// Small shared console pieces: status chips, queue-age badges, reason modal,
// loading placeholder, detail rows and SLA bar.

import { useEffect, useState, type ReactNode } from 'react';
import { AlertTriangle, Clock, Info } from 'lucide-react';
import { Badge, Button, Modal, ProgressBar, Skeleton, SkeletonCard, Textarea, statusTone, type BadgeTone } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { cn } from '@/lib/cn';
import type { ISODate } from '@/data';
import { hoursSince, useFmt } from './useAdmin';

/** Status chip using the shared statusTone map + i18n status labels. */
export function StatusChip({ status, size = 'md', className, overrides }: { status: string; size?: 'sm' | 'md'; className?: string; overrides?: Record<string, BadgeTone> }) {
  const { t } = useT();
  return (
    <Badge tone={statusTone(status, overrides)} size={size} dot className={className}>
      {t(`status.${status}`)}
    </Badge>
  );
}

/** Time in queue with SLA colouring: ok under `warnHours`, warn until `slaHours`, danger after. */
export function AgeBadge({ since, warnHours = 12, slaHours = 24, size = 'sm', className }: { since: ISODate; warnHours?: number; slaHours?: number; size?: 'sm' | 'md'; className?: string }) {
  const fmt = useFmt();
  const h = hoursSince(since);
  const tone: BadgeTone = h >= slaHours ? 'danger' : h >= warnHours ? 'warn' : 'neutral';
  return (
    <Badge tone={tone} size={size} icon={<Clock />} className={cn('tabular', className)} title={fmt.dateTime(since)}>
      {fmt.relative(since)}
    </Badge>
  );
}

/** Verification SLA bar: elapsed hours against the SLA. */
export function SlaBar({ since, slaHours = 24, className }: { since: ISODate; slaHours?: number; className?: string }) {
  const { t } = useT();
  const fmt = useFmt();
  const h = hoursSince(since);
  const pct = Math.min(100, (h / slaHours) * 100);
  const breached = h >= slaHours;
  const tone = breached ? 'danger' : pct > 60 ? 'warn' : 'success';
  const remaining = Math.max(0, slaHours - h);
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium text-text">{t('adminA.shared.sla')}</span>
        <span className={cn('tabular', breached ? 'text-danger' : 'text-text-2')}>
          {breached ? t('adminA.shared.slaBreached', { hours: fmt.num(Math.round(h)) }) : t('adminA.shared.slaRemaining', { hours: fmt.num(Math.ceil(remaining)) })}
        </span>
      </div>
      <ProgressBar value={pct} tone={tone} size="sm" />
    </div>
  );
}

export interface NoteModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (note: string) => void;
  title: ReactNode;
  description?: ReactNode;
  label?: ReactNode;
  placeholder?: string;
  confirmLabel?: ReactNode;
  danger?: boolean;
  required?: boolean;
  loading?: boolean;
  /** Extra form content above the note. */
  children?: ReactNode;
  initialNote?: string;
}

/** Reason / note modal used by reject, needs-changes, freeze and refund flows. */
export function NoteModal({ open, onClose, onConfirm, title, description, label, placeholder, confirmLabel, danger, required = true, loading, children, initialNote = '' }: NoteModalProps) {
  const { t } = useT();
  const [note, setNote] = useState(initialNote);
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (open) {
      setNote(initialNote);
      setTouched(false);
    }
  }, [open, initialNote]);
  const invalid = required && !note.trim();
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size="md"
      tone={danger ? 'danger' : 'default'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            {t('common.cancel')}
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            loading={loading}
            onClick={() => {
              setTouched(true);
              if (invalid) return;
              onConfirm(note.trim());
            }}
          >
            {confirmLabel ?? t('common.confirm')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {children}
        <Textarea
          label={label ?? t('adminA.shared.note')}
          placeholder={placeholder}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={4}
          optionalText={required ? undefined : t('common.optional')}
          error={touched && invalid ? t('adminA.shared.noteRequired') : undefined}
          showCount
          maxLength={500}
        />
      </div>
    </Modal>
  );
}

/** Loading placeholder for a whole console page. */
export function PageLoading() {
  return (
    <div className="flex flex-col gap-4" aria-busy>
      <Skeleton className="h-8 w-56 rounded-sm" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    </div>
  );
}

/** Definition row for detail panels. */
export function Row({ label, value, strong, mono, className }: { label: ReactNode; value: ReactNode; strong?: boolean; mono?: boolean; className?: string }) {
  return (
    <div className={cn('flex items-baseline justify-between gap-3 py-1.5 text-sm', className)}>
      <dt className="shrink-0 text-text-3">{label}</dt>
      <dd className={cn('min-w-0 break-words text-right tabular', strong ? 'font-semibold text-text' : 'text-text', mono && 'font-mono text-xs')}>{value ?? '—'}</dd>
    </div>
  );
}

export function DetailList({ children, className }: { children: ReactNode; className?: string }) {
  return <dl className={cn('divide-y divide-line', className)}>{children}</dl>;
}

/** Inline banner for warnings and informational notes. */
export function InfoBanner({ tone = 'info', title, children, className, action }: { tone?: 'info' | 'warn' | 'danger' | 'success'; title?: ReactNode; children?: ReactNode; className?: string; action?: ReactNode }) {
  const styles = {
    info: 'border-info/30 bg-info-soft/50 text-info',
    warn: 'border-warn/40 bg-warn-soft/60 text-warn',
    danger: 'border-danger/30 bg-danger-soft/50 text-danger',
    success: 'border-success/40 bg-success-soft/50 text-success',
  }[tone];
  const Icon = tone === 'info' || tone === 'success' ? Info : AlertTriangle;
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cn('flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-start', styles, className)}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1 text-text">
        {title && <p className="text-sm font-medium">{title}</p>}
        {children && <div className="text-xs text-text-2">{children}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/** Flag pill: solid when on; hidden when off unless `showOff` (then outlined neutral). */
export function Flag({ on, label, tone = 'warn', showOff = false }: { on: boolean; label: ReactNode; tone?: BadgeTone; showOff?: boolean }) {
  if (!on && !showOff) return null;
  return (
    <Badge tone={on ? tone : 'neutral'} variant={on ? 'solid' : 'outline'} size="sm">
      {label}
    </Badge>
  );
}
