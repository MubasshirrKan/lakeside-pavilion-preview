import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShoppingCart } from 'lucide-react';
import { Badge, statusTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { NumberField } from '@/components/ui/NumberField';
import { useToast } from '@/components/ui/Toast';
import { useT } from '@/i18n/useT';
import { canTrade, usePlatform, type Property } from '@/data';
import type { User } from '@/data/types';
import { addToCart, previewLines, useFmt } from '@/portal/lib/dataAdapter';

export function BuyPanel({ property: p, user, shares, onSharesChange }: { property: Property; user?: User; shares: number | null; onSharesChange: (n: number | null) => void }) {
  const { t, lang } = useT();
  const f = useFmt();
  const s = usePlatform();
  const toast = useToast();
  const navigate = useNavigate();
  const [busy, setBusy] = useState<'cart' | 'buy' | null>(null);
  const allowed = !!user && canTrade(user);
  const sellable = p.status !== 'sold_out' && !p.tradingFrozen && p.sharesAvailable > 0;
  const qty = shares ?? 0;
  const preview = useMemo(() => (qty > 0 ? previewLines(s, [{ propertyId: p.id, shares: qty, unitPrice: p.sharePrice }]) : null), [s, p.id, p.sharePrice, qty]);
  const max = Math.min(p.maxSharesPerInvestor, p.sharesAvailable);
  const error = qty > 0 ? (qty < p.minShares ? t('trading.minShares', { n: f.digits(p.minShares) }) : qty > p.sharesAvailable ? t('portalA.market.onlyAvailable', { n: f.number(p.sharesAvailable) }) : qty > p.maxSharesPerInvestor ? t('trading.maxShares', { n: f.number(p.maxSharesPerInvestor) }) : undefined) : undefined;

  const go = (mode: 'cart' | 'buy') => {
    if (!user || !qty || error) return;
    setBusy(mode);
    const res = addToCart(user.id, p.id, qty);
    setBusy(null);
    if (!res.ok) {
      toast.error(t('common.errorTitle'), res.error);
      return;
    }
    toast.success(t('portalA.market.addedToCart'), `${f.number(qty)} × ${lang === 'bn' && p.nameBn ? p.nameBn : p.name}`);
    if (mode === 'buy') navigate('/cart');
  };

  return (
    <aside className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-4 shadow-sm lg:sticky lg:top-20" aria-label={t('portalA.listing.buyPanel')}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-2xs uppercase tracking-wider text-text-3">{t('trading.sharePrice')}</p>
          <p className="font-display text-2xl font-semibold tabular text-text">{f.money(p.sharePrice)}</p>
          <p className="text-xs text-text-3 tabular">
            {t('trading.buyBackPrice')} {f.money(p.buyBackPrice)}
          </p>
        </div>
        <Badge tone={statusTone(p.status)}>{t(`status.${p.status}`)}</Badge>
      </div>
      <NumberField label={t('trading.shares')} value={shares} onChange={onSharesChange} min={p.minShares} max={max} stepper disabled={!sellable} error={error} hint={`${t('trading.minShares', { n: f.digits(p.minShares) })} · ${t('trading.maxShares', { n: f.number(p.maxSharesPerInvestor) })}`} />
      <dl className="flex flex-col gap-1 text-sm tabular">
        <div className="flex justify-between">
          <dt className="text-text-3">{t('trading.subtotal')}</dt>
          <dd className="text-text">{preview ? f.money(preview.subtotal) : '—'}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-text-3">
            {t('trading.fees')} {preview ? `(${f.pct(preview.feePct, 1)})` : ''}
          </dt>
          <dd className="text-text">{preview ? f.money(preview.fees) : '—'}</dd>
        </div>
        <div className="flex justify-between border-t border-line pt-1 font-semibold">
          <dt className="text-text">{t('trading.total')}</dt>
          <dd className="text-text">{preview ? f.money(preview.total) : '—'}</dd>
        </div>
      </dl>
      {!user ? (
        <Link to="/login" className="hover:no-underline">
          <Button fullWidth>{t('auth.login')}</Button>
        </Link>
      ) : !allowed ? (
        <div className="flex flex-col gap-2">
          <Button fullWidth disabled>
            {t('portalA.market.buyNow')}
          </Button>
          <p className="text-xs text-text-3">{t('kyc.noTradingUntilApproved')}</p>
          <Link to="/register" className="text-xs font-medium text-link hover:underline">
            {user.kyc.status === 'draft' ? t('portalA.dash.kyc.ctaStart') : t('portalA.dash.kyc.ctaStatus')}
          </Link>
        </div>
      ) : !sellable ? (
        <p className="rounded-md bg-warn-soft px-3 py-2 text-xs text-text-2">{p.tradingFrozen ? t('trading.frozen') : t('portalA.market.notAvailable')}</p>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" icon={<ShoppingCart />} disabled={!qty || !!error} loading={busy === 'cart'} onClick={() => go('cart')}>
            {t('trading.addToCart')}
          </Button>
          <Button variant="accent" disabled={!qty || !!error} loading={busy === 'buy'} onClick={() => go('buy')}>
            {t('portalA.market.buyNow')}
          </Button>
        </div>
      )}
      <p className="text-2xs text-text-3 tabular">
        {f.number(p.sharesAvailable)} / {f.number(p.totalShares)} {t('trading.available').toLowerCase()}
      </p>
    </aside>
  );
}
