import { Drawer } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { currentShareRules, nextBuyBackWindow, usePlatform } from '@/data';
import { useFmt } from '@/portal/lib/dataAdapterB';

/** Early-sale rule explainer: the current ShareRules version, tiers and windows. */
export function RulesDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const rules = currentShareRules(s);
  const next = nextBuyBackWindow(new Date().toISOString(), rules);
  return (
    <Drawer open={open} onClose={onClose} title={t('portalB.holdings.rulesTitle')} description={t('portalB.holdings.rulesVersion', { v: rules.version, date: fmt.date(rules.effectiveFrom) })} size="md">
      <div className="flex flex-col gap-5 text-sm">
        <section>
          <h3 className="mb-2 font-semibold text-text">{t('portalB.holdings.rulesHowItWorks')}</h3>
          <ol className="list-decimal space-y-1.5 pl-5 text-text-2">
            <li>{t('portalB.holdings.rule1', { months: rules.maturityMonths })}</li>
            <li>{t('portalB.holdings.rule2', { days: rules.minHoldDays })}</li>
            <li>{t('portalB.holdings.rule3')}</li>
            <li>{t('portalB.holdings.rule4')}</li>
          </ol>
        </section>
        <section>
          <h3 className="mb-2 font-semibold text-text">{t('portalB.holdings.penaltyTiers')}</h3>
          <table className="w-full text-sm">
            <thead className="text-left text-2xs uppercase tracking-wide text-text-3">
              <tr>
                <th className="py-1.5">{t('portalB.holdings.daysHeld')}</th>
                <th className="py-1.5">{t('portalB.holdings.state')}</th>
                <th className="py-1.5 text-right">{t('trading.penalty')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              <tr>
                <td className="py-2 tabular">{t('portalB.holdings.range', { from: 0, to: rules.minHoldDays })}</td>
                <td className="py-2 text-danger">{t('portalB.lot.locked')}</td>
                <td className="py-2 text-right text-text-3">{t('portalB.holdings.noSale')}</td>
              </tr>
              {rules.penaltyTiers.map((tier) => (
                <tr key={tier.fromDay}>
                  <td className="py-2 tabular">{t('portalB.holdings.range', { from: tier.fromDay, to: tier.toDay })}</td>
                  <td className="py-2 text-warn">{t('portalB.lot.penalty', { pct: tier.penaltyPct })}</td>
                  <td className="py-2 text-right tabular">{fmt.pct(tier.penaltyPct, 1)}</td>
                </tr>
              ))}
              <tr>
                <td className="py-2 tabular">{t('portalB.holdings.afterMaturity', { months: rules.maturityMonths })}</td>
                <td className="py-2 text-success">{t('portalB.lot.free')}</td>
                <td className="py-2 text-right tabular">{fmt.pct(0, 0)}</td>
              </tr>
            </tbody>
          </table>
        </section>
        <section>
          <h3 className="mb-2 font-semibold text-text">{t('portalB.holdings.windows')}</h3>
          <ul className="space-y-1 text-text-2">
            {rules.buyBackWindows.map((w) => (
              <li key={w.month} className="tabular">{t('portalB.holdings.windowLine', { month: new Date(Date.UTC(2026, w.month - 1, 1)).toLocaleString(fmt.lang === 'bn' ? 'bn-BD' : 'en-GB', { month: 'long', timeZone: 'UTC' }), from: w.days[0], to: w.days[1] })}</li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-text-3">{t('portalB.trade.nextWindow', { label: next.label })}</p>
        </section>
        <section>
          <h3 className="mb-2 font-semibold text-text">{t('portalB.holdings.hardshipTitle')}</h3>
          <p className="text-text-2">{t('portalB.holdings.hardshipBody', { days: rules.minHoldDays })}</p>
        </section>
        <section>
          <h3 className="mb-2 font-semibold text-text">{t('portalB.holdings.coolOffTitle')}</h3>
          <p className="text-text-2">{t('portalB.holdings.coolOffBody', { hours: rules.coolOffHours })}</p>
        </section>
        {rules.note && <p className="rounded-md border border-line bg-surface-2/60 p-3 text-xs text-text-3">{rules.note}</p>}
      </div>
    </Drawer>
  );
}
