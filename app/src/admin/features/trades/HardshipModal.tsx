// Grant a hardship override on a locked lot: find the investor, pick the lot,
// give the reason. Calls trading.grantHardship.

import { useMemo, useState } from 'react';
import { Button, Modal, SearchInput, Textarea } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { cn } from '@/lib/cn';
import { currentShareRules, lotStateOn, trading, usePlatform, type Lot } from '@/data';
import { InfoBanner, propertyLabel, useFmt, useRunAction, useStaff } from '@/admin/features/shared';

export function HardshipModal({ open, onClose, initialLotId }: { open: boolean; onClose: () => void; initialLotId?: string }) {
  const { t, lang } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const { staffId } = useStaff();
  const run = useRunAction();
  const [q, setQ] = useState('');
  const [lotId, setLotId] = useState<string | null>(initialLotId ?? null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const rules = currentShareRules(s);

  const investors = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (needle.length < 2) return [];
    return Object.values(s.users).filter((u) => u.name.toLowerCase().includes(needle) || u.phone.includes(needle) || u.email.toLowerCase().includes(needle)).slice(0, 6);
  }, [q, s.users]);

  const lotsFor = (userId: string): Lot[] => Object.values(s.lots).filter((l) => l.userId === userId && l.status === 'active' && lotStateOn(l, undefined, rules).state === 'locked');
  const initialLot = initialLotId ? s.lots[initialLotId] : undefined;
  const selected = lotId ? s.lots[lotId] : undefined;
  const selectedUser = selected ? s.users[selected.userId] : undefined;
  const candidates: Lot[] = initialLot ? [initialLot] : investors.flatMap((u) => lotsFor(u.id));

  const submit = () => {
    if (!staffId || !lotId) return;
    setBusy(true);
    const data = run(trading.grantHardship(staffId, lotId, note.trim()), { title: t('adminA.trades.hardshipGrantedToast'), description: t('adminA.trades.hardshipGrantedHint') });
    setBusy(false);
    if (data) {
      setNote('');
      setLotId(null);
      setQ('');
      onClose();
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={t('adminA.trades.grantHardship')} description={t('adminA.trades.grantHardshipHint', { days: fmt.num(rules.minHoldDays) })} size="md" footer={<><Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button><Button variant="primary" onClick={submit} loading={busy} disabled={!lotId || !note.trim()}>{t('adminA.trades.grant')}</Button></>}>
      <div className="flex flex-col gap-4">
        {!initialLot && <SearchInput value={q} onChange={setQ} placeholder={t('adminA.trades.findInvestor')} debounce={120} />}
        {!initialLot && q.trim().length >= 2 && candidates.length === 0 && <p className="text-xs text-text-3">{t('adminA.trades.noLockedLots')}</p>}
        {candidates.length > 0 && (
          <ul className="flex max-h-56 flex-col gap-1 overflow-y-auto scroll-thin" aria-label={t('adminA.trades.lockedLots')}>
            {candidates.map((l) => {
              const u = s.users[l.userId];
              const info = lotStateOn(l, undefined, rules);
              const active = l.id === lotId;
              return (
                <li key={l.id}>
                  <button type="button" onClick={() => setLotId(l.id)} className={cn('flex w-full items-center justify-between gap-2 rounded-md border px-3 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:shadow-focus', active ? 'border-brand bg-brand-soft/60' : 'border-line hover:bg-surface-2')}>
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-text">{u ? (lang === 'bn' && u.nameBn ? u.nameBn : u.name) : l.userId}</span>
                      <span className="block truncate text-xs text-text-2">{propertyLabel(s.properties[l.propertyId], lang)} · {fmt.num(l.shares)} {t('adminA.shared.shares').toLowerCase()} · {fmt.date(l.purchasedAt)}</span>
                    </span>
                    <span className="shrink-0 text-xs text-text-3">{t('adminA.trades.unlocksIn', { days: fmt.num(info.daysToUnlock) })}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {selected && selectedUser && <InfoBanner tone="info" title={t('adminA.trades.hardshipSelected', { name: selectedUser.name, lot: selected.id })}>{t('adminA.trades.hardshipFlow')}</InfoBanner>}
        <Textarea label={t('adminA.shared.reason')} value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder={t('adminA.trades.hardshipReasonPlaceholder')} showCount maxLength={400} />
      </div>
    </Modal>
  );
}
