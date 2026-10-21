import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShoppingCart, Zap } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { NumberField } from '@/components/ui/NumberField';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import { useT } from '@/i18n/useT';
import { canTrade, usePlatform, useProperties } from '@/data';
import type { User } from '@/data/types';
import { addToCart, previewLines, useFmt } from '@/portal/lib/dataAdapter';

export function QuickBuyCard({ user }: { user: User }) {
  const { t, lang } = useT();
  const f = useFmt();
  const toast = useToast();
  const navigate = useNavigate();
  const s = usePlatform();
  const properties = useProperties().filter((p) => p.status !== 'sold_out' && !p.tradingFrozen && p.sharesAvailable > 0);
  const [propertyId, setPropertyId] = useState(properties[0]?.id ?? '');
  const property = s.properties[propertyId] ?? properties[0];
  const [shares, setShares] = useState<number | null>(property?.minShares ?? 1);
  const [busy, setBusy] = useState<'cart' | 'buy' | null>(null);
  const allowed = canTrade(user);

  const preview = useMemo(() => (property && shares ? previewLines(s, [{ propertyId: property.id, shares, unitPrice: property.sharePrice }]) : null), [s, property, shares]);
  const qtyError = property && shares !== null ? (shares < property.minShares ? t('trading.minShares', { n: f.digits(property.minShares) }) : shares > property.sharesAvailable ? t('portalA.market.onlyAvailable', { n: f.number(property.sharesAvailable) }) : undefined) : undefined;

  const go = (mode: 'cart' | 'buy') => {
    if (!property || !shares || qtyError) return;
    setBusy(mode);
    const res = addToCart(user.id, property.id, shares);
    setBusy(null);
    if (!res.ok) {
      toast.error(t('common.errorTitle'), res.error);
      return;
    }
    toast.success(t('portalA.market.addedToCart'), `${f.number(shares)} × ${lang === 'bn' && property.nameBn ? property.nameBn : property.name}`);
    if (mode === 'buy') navigate('/cart');
  };

  return (
    <Card padding="md" tone="brand" className="flex flex-col gap-4">
      <CardHeader title={t('portalA.dash.quickBuy')} subtitle={allowed ? t('portalA.dash.quickBuyHint') : t('kyc.noTradingUntilApproved')} icon={<Zap className="size-4" />} />
      <Select label={t('portalA.dash.property')} value={property?.id ?? ''} onChange={(v) => { setPropertyId(v); setShares(s.properties[v]?.minShares ?? 1); }} options={properties.map((p) => ({ value: p.id, label: lang === 'bn' && p.nameBn ? p.nameBn : p.name }))} disabled={!allowed} />
      <div className="grid grid-cols-2 gap-3">
        <NumberField label={t('trading.shares')} value={shares} onChange={setShares} min={property?.minShares ?? 1} max={property?.sharesAvailable} stepper disabled={!allowed} error={qtyError} />
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-text">{t('trading.total')}</span>
          <div className="flex h-10 items-center rounded-md border border-line bg-surface px-3 text-sm font-semibold tabular text-text">{preview ? f.money(preview.total) : '—'}</div>
          <span className="text-2xs text-text-3 tabular">
            {property ? `${f.money(property.sharePrice)} / ${t('trading.share').toLowerCase()}` : ''}
            {preview && preview.fees ? ` + ${t('trading.fees').toLowerCase()} ${f.money(preview.fees)}` : ''}
          </span>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" icon={<ShoppingCart />} disabled={!allowed || !!qtyError || !property} loading={busy === 'cart'} onClick={() => go('cart')}>
          {t('trading.addToCart')}
        </Button>
        <Button variant="accent" disabled={!allowed || !!qtyError || !property} loading={busy === 'buy'} onClick={() => go('buy')}>
          {t('portalA.market.buyNow')}
        </Button>
      </div>
    </Card>
  );
}
