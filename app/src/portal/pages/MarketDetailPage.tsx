import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Box, Calculator, Download, FileText, HardHat, Info, LineChart, MapPin, MessageSquare, Share2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, statusTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { Skeleton, SkeletonCard } from '@/components/ui/Skeleton';
import { Tabs } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';
import { useT } from '@/i18n/useT';
import { useFabOffset, useMaxWidth } from '@/lib/fab';
import { selectPriceChange, selectProgress, usePlatform, useProperty } from '@/data';
import type { Property, PropertyDocument, User } from '@/data/types';
import { useDataReady, useFmt, usePortalUser } from '@/portal/lib/dataAdapter';
import { galleryFor } from '@/portal/lib/images';
import { BrochureGate } from '@/portal/features/listing/BrochureGate';
import { BuyPanel } from '@/portal/features/listing/BuyPanel';
import { CalculatorTab } from '@/portal/features/listing/CalculatorTab';
import { ContactStrip } from '@/portal/features/listing/ContactStrip';
import { DocumentsTab } from '@/portal/features/listing/DocumentsTab';
import { Gallery } from '@/portal/features/listing/Gallery';
import { LeadForm } from '@/portal/features/listing/LeadForm';
import { LocationTab } from '@/portal/features/listing/LocationTab';
import { OverviewTab } from '@/portal/features/listing/OverviewTab';
import { PriceHistoryTab } from '@/portal/features/listing/PriceHistoryTab';
import { ProgressTab } from '@/portal/features/listing/ProgressTab';
import { ViewerTab } from '@/portal/features/listing/ViewerTab';

type Tab = 'overview' | 'viewer' | 'progress' | 'prices' | 'documents' | 'location' | 'calculator' | 'enquire';
const TABS: Tab[] = ['overview', 'viewer', 'progress', 'prices', 'documents', 'location', 'calculator', 'enquire'];

export default function MarketDetailPage() {
  // Below lg the fixed buy bar sits above the bottom nav; push the AI launcher up by its height.
  const belowLg = useMaxWidth(1023);
  useFabOffset(72, belowLg);
  const { t, lang } = useT();
  const f = useFmt();
  const toast = useToast();
  const { slug } = useParams<{ slug: string }>();
  const [params, setParams] = useSearchParams();
  const ready = useDataReady();
  const user = usePortalUser();
  const s = usePlatform();
  const p = useProperty(slug);
  const tabParam = params.get('tab') as Tab | null;
  const tab: Tab = tabParam && TABS.includes(tabParam) ? tabParam : 'overview';
  const setTab = (v: Tab) => {
    const next = new URLSearchParams(params);
    if (v === 'overview') next.delete('tab');
    else next.set('tab', v);
    setParams(next, { replace: true });
  };
  const [shares, setShares] = useState<number | null>(null);
  const [callback, setCallback] = useState(false);
  const [brochure, setBrochure] = useState<PropertyDocument | null>(null);
  const [brochureOpen, setBrochureOpen] = useState(false);

  useEffect(() => {
    if (p && shares === null) setShares(p.minShares);
  }, [p, shares]);

  const images = useMemo(() => (p ? galleryFor(p.images, p.name) : []), [p]);

  if (!ready) {
    return (
      <div className="flex flex-col gap-4" aria-busy>
        <Skeleton variant="text" width={320} height={28} />
        <Skeleton variant="rect" height={320} />
        <SkeletonCard />
      </div>
    );
  }
  if (!p) {
    return <EmptyState title={t('portalA.listing.notFound')} description={t('portalA.listing.notFoundHint')} action={<Link to="/market"><Button>{t('nav.market')}</Button></Link>} />;
  }

  const name = lang === 'bn' && p.nameBn ? p.nameBn : p.name;
  const change = selectPriceChange(s, p.id, 'month');
  const progress = selectProgress(p);
  const brochureDoc = p.documents.find((d) => d.kind === 'brochure' && d.public) ?? null;

  const openBrochure = (doc: PropertyDocument | null) => {
    if (!doc) {
      toast.info(t('portalA.listing.brochure.none'));
      return;
    }
    setBrochure(doc);
    setBrochureOpen(true);
  };

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: p.name, text: p.headline, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.success(t('common.copied'));
      }
    } catch {
      /* cancelled */
    }
  };

  const tabItems = [
    { value: 'overview' as Tab, label: t('portalA.listing.tabs.overview'), icon: <Info className="size-4" /> },
    { value: 'viewer' as Tab, label: t('portalA.listing.tabs.viewer'), icon: <Box className="size-4" /> },
    { value: 'progress' as Tab, label: t('portalA.listing.tabs.progress'), icon: <HardHat className="size-4" />, count: `${Math.round(progress)}%` },
    { value: 'prices' as Tab, label: t('portalA.listing.tabs.prices'), icon: <LineChart className="size-4" /> },
    { value: 'documents' as Tab, label: t('portalA.listing.tabs.documents'), icon: <FileText className="size-4" />, count: p.documents.length },
    { value: 'location' as Tab, label: t('portalA.listing.tabs.location'), icon: <MapPin className="size-4" /> },
    { value: 'calculator' as Tab, label: t('portalA.listing.tabs.calculator'), icon: <Calculator className="size-4" /> },
    { value: 'enquire' as Tab, label: t('portalA.listing.tabs.enquire'), icon: <MessageSquare className="size-4" /> },
  ];

  return (
    <div className="flex flex-col gap-5 pb-24 lg:pb-0">
      <PageHeader
        compact
        breadcrumbs={[{ label: t('nav.market'), to: '/market' }, { label: name }]}
        title={name}
        meta={
          <span className="inline-flex flex-wrap gap-1">
            <Badge tone={statusTone(p.status)}>{t(`status.${p.status}`)}</Badge>
            <Badge tone="neutral" variant="outline">
              {t(`portalA.market.type.${p.type}`)}
            </Badge>
          </span>
        }
        subtitle={
          <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" /> {p.location.label}
            </span>
            <span className={`tabular ${change.pct >= 0 ? 'text-up' : 'text-down'}`}>
              {t('portalA.market.change30')}: {f.pct(change.pct, 1, true)}
            </span>
          </span>
        }
        actions={
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" icon={<Download />} onClick={() => openBrochure(brochureDoc)}>
              {t('portalA.listing.downloadBrochure')}
            </Button>
            <Button variant="ghost" size="sm" iconOnly aria-label={t('common.share')} icon={<Share2 />} onClick={() => void share()} />
          </div>
        }
      />

      <Gallery images={images} name={name} />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="flex flex-col gap-5 lg:col-span-2">
          <Card padding="md">
            <Tabs<Tab> items={tabItems} value={tab} onChange={setTab} variant="underline" aria-label={name} className="-mt-1 mb-5" />
            {tab === 'overview' && <OverviewTab property={p} />}
            {tab === 'viewer' && <ViewerTab property={p} />}
            {tab === 'progress' && <ProgressTab property={p} />}
            {tab === 'prices' && <PriceHistoryTab property={p} />}
            {tab === 'documents' && <DocumentsTab property={p} user={user} onGatedBrochure={(d) => openBrochure(d)} />}
            {tab === 'location' && <LocationTab property={p} />}
            {tab === 'calculator' && (
              <CalculatorTab
                property={p}
                onApplyShares={(n) => {
                  setShares(n);
                  toast.info(t('portalA.listing.calc.applied', { n: f.number(n) }));
                }}
              />
            )}
            {tab === 'enquire' && (
              <div className="flex flex-col gap-4">
                <div>
                  <h2 className="font-display text-lg font-semibold text-text">{t('portalA.listing.lead.title')}</h2>
                  <p className="text-sm text-text-3">{t('portalA.listing.lead.desc')}</p>
                </div>
                <LeadForm property={p} source="listing" user={user} />
              </div>
            )}
          </Card>
          <ContactStrip property={p} onCallback={() => setCallback(true)} />
        </div>
        <div className="hidden lg:block">
          <BuyPanel property={p} user={user} shares={shares} onSharesChange={setShares} />
        </div>
      </div>

      {/* mobile sticky buy bar (the AI launcher is raised above it via --fab-offset, see src/lib/fab.ts) */}
      <div className="fixed inset-x-0 bottom-16 z-30 border-t border-line bg-surface/95 p-3 backdrop-blur lg:hidden">
        <MobileBuyBar property={p} user={user} shares={shares} onSharesChange={setShares} name={name} />
      </div>

      <Modal open={callback} onClose={() => setCallback(false)} title={t('portalA.listing.contact.callbackTitle')} description={t('portalA.listing.contact.callbackDesc')} size="md">
        <LeadForm property={p} source="callback" user={user} onDone={() => setCallback(false)} />
      </Modal>
      <BrochureGate property={p} doc={brochure} user={user} open={brochureOpen} onClose={() => setBrochureOpen(false)} />
    </div>
  );
}

function MobileBuyBar({ property: p, user, shares, onSharesChange, name }: { property: Property; user?: User; shares: number | null; onSharesChange: (n: number | null) => void; name: string }) {
  const { t } = useT();
  const f = useFmt();
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-2xs uppercase tracking-wider text-text-3">{t('trading.sharePrice')}</p>
          <p className="font-semibold tabular text-text">{f.money(p.sharePrice)}</p>
        </div>
        <Button variant="accent" onClick={() => setOpen(true)}>
          {t('trading.buy')}
        </Button>
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title={name} size="sm">
        <BuyPanel property={p} user={user} shares={shares} onSharesChange={onSharesChange} />
      </Modal>
    </>
  );
}
