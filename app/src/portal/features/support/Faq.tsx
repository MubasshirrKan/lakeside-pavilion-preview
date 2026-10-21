import { useState } from 'react';
import { ChevronDown, HelpCircle } from 'lucide-react';
import { currentAffiliateRules, currentShareRules, usePlatform } from '@/data';
import { Card } from '@/components/ui/Card';
import { SearchInput } from '@/components/ui/SearchInput';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';
import { useFmt } from '../shared/usePortal';

const FAQ_KEYS = ['minInvestment', 'maturity', 'earlyExit', 'buyBack', 'payments', 'kyc', 'affiliate', 'wholeUnit', 'vr'] as const;

export function Faq() {
  const { t } = useT();
  const fmt = useFmt();
  const state = usePlatform();
  const share = currentShareRules(state);
  const aff = currentAffiliateRules(state);
  const minShares = Math.min(...Object.values(state.properties).map((p) => p.minShares), 10);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(FAQ_KEYS[0]);

  const vars = {
    minShares: fmt.number(minShares),
    months: share.maturityMonths,
    holdDays: share.minHoldDays,
    p1: fmt.digits(share.penaltyTiers[0]?.penaltyPct ?? 0),
    p2: fmt.digits(share.penaltyTiers[1]?.penaltyPct ?? 0),
    inviter: fmt.digits(aff.inviterBonusPct),
    invitee: fmt.digits(aff.inviteeBonusPct),
    cap: fmt.money(aff.capPerReferral),
  };
  const items = FAQ_KEYS.map((k) => ({ key: k, q: t(`portalC.faq.${k}.q`), a: t(`portalC.faq.${k}.a`, vars) })).filter((i) => !q || `${i.q} ${i.a}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <Card as="section" aria-labelledby="faq-h">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 id="faq-h" className="flex items-center gap-2 font-display text-base font-semibold">
          <HelpCircle className="size-4 text-brand" aria-hidden />
          {t('portalC.faq.title')}
        </h2>
        <SearchInput value={q} onChange={setQ} placeholder={t('portalC.faq.search')} size="sm" wrapperClassName="sm:w-64" />
      </div>
      <div className="mt-3 divide-y divide-line">
        {items.length === 0 && <p className="py-4 text-sm text-text-3">{t('common.noResults')}</p>}
        {items.map((i) => {
          const isOpen = open === i.key;
          return (
            <div key={i.key}>
              <button type="button" className="flex w-full items-center justify-between gap-3 py-3 text-left text-sm font-medium focus-visible:outline-none focus-visible:shadow-focus" aria-expanded={isOpen} aria-controls={`faq-${i.key}`} onClick={() => setOpen(isOpen ? null : i.key)}>
                {i.q}
                <ChevronDown className={cn('size-4 shrink-0 text-text-3 transition-transform', isOpen && 'rotate-180')} aria-hidden />
              </button>
              <div id={`faq-${i.key}`} hidden={!isOpen} className="pb-3 text-sm leading-relaxed text-text-2">
                {i.a}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
