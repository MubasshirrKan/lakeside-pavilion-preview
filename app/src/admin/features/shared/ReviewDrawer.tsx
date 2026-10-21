// Review drawer + decision panel. The drawer frames a record under review; the
// decision panel renders the approve / request-changes / reject buttons with a
// note field and enforces notes where the data layer requires them.

import { useEffect, useState, type ReactNode } from 'react';
import { Check, MessageSquareWarning, X } from 'lucide-react';
import { Button, Drawer, Textarea, type ButtonVariant } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { cn } from '@/lib/cn';

export interface ReviewDrawerProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  /** Badge / status next to the title */
  meta?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export function ReviewDrawer({ open, onClose, title, subtitle, meta, children, footer, size = 'lg' }: ReviewDrawerProps) {
  return (
    <Drawer
      open={open}
      onClose={onClose}
      size={size}
      title={
        <span className="flex flex-wrap items-center gap-2">
          <span>{title}</span>
          {meta}
        </span>
      }
      description={subtitle}
      footer={footer}
      bodyClassName="flex flex-col gap-5"
    >
      {children}
    </Drawer>
  );
}

export type DecisionTone = 'success' | 'danger' | 'warn';

export interface DecisionOption<K extends string = string> {
  key: K;
  label: ReactNode;
  tone: DecisionTone;
  /** A note must be entered before this decision can be submitted. */
  requiresNote?: boolean;
  disabled?: boolean;
  disabledReason?: ReactNode;
  icon?: ReactNode;
}

export interface DecisionPanelProps<K extends string = string> {
  options: DecisionOption<K>[];
  onDecide: (key: K, note: string) => void | Promise<void>;
  busy?: boolean;
  /** Hide the note field entirely. */
  noNote?: boolean;
  noteLabel?: ReactNode;
  notePlaceholder?: string;
  /** Extra content between the note and the buttons (e.g. a required-changes list). */
  children?: ReactNode;
  className?: string;
  /** Reset the note when this changes (e.g. target id). */
  resetKey?: string;
}

const toneVariant: Record<DecisionTone, ButtonVariant> = { success: 'primary', danger: 'danger', warn: 'secondary' };
const toneIcon: Record<DecisionTone, ReactNode> = { success: <Check />, danger: <X />, warn: <MessageSquareWarning /> };

export function DecisionPanel<K extends string = string>({ options, onDecide, busy, noNote, noteLabel, notePlaceholder, children, className, resetKey }: DecisionPanelProps<K>) {
  const { t } = useT();
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [pending, setPending] = useState<K | null>(null);
  useEffect(() => {
    setNote('');
    setError(undefined);
  }, [resetKey]);

  const decide = async (opt: DecisionOption<K>) => {
    if (opt.requiresNote && !note.trim()) {
      setError(t('adminA.shared.noteRequiredFor', { decision: typeof opt.label === 'string' ? opt.label : '' }));
      return;
    }
    setError(undefined);
    setPending(opt.key);
    try {
      await onDecide(opt.key, note.trim());
    } finally {
      setPending(null);
    }
  };

  return (
    <div className={cn('flex flex-col gap-3 rounded-lg border border-line bg-surface p-4', className)}>
      <p className="text-sm font-semibold text-text">{t('adminA.shared.decision')}</p>
      {!noNote && (
        <Textarea
          label={noteLabel ?? t('adminA.shared.note')}
          placeholder={notePlaceholder ?? t('adminA.shared.notePlaceholder')}
          value={note}
          onChange={(e) => {
            setNote(e.target.value);
            if (error) setError(undefined);
          }}
          rows={3}
          error={error}
          maxLength={600}
          showCount
        />
      )}
      {children}
      <div className="flex flex-wrap items-center gap-2">
        {options.map((opt) => (
          <span key={opt.key} title={opt.disabled && typeof opt.disabledReason === 'string' ? opt.disabledReason : undefined}>
            <Button variant={toneVariant[opt.tone]} icon={opt.icon ?? toneIcon[opt.tone]} disabled={opt.disabled || busy} loading={pending === opt.key} onClick={() => void decide(opt)} className={opt.tone === 'warn' ? 'text-warn' : undefined}>
              {opt.label}
            </Button>
          </span>
        ))}
      </div>
      {options.some((o) => o.disabled && o.disabledReason) && (
        <ul className="flex flex-col gap-1 text-xs text-text-3">
          {options.filter((o) => o.disabled && o.disabledReason).map((o) => (
            <li key={o.key}>{o.disabledReason}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
