// Design-system gallery: every primitive in light/dark × EN/BN. Route: /_gallery
import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import dayjs from 'dayjs';
import { Bell, Building2, CreditCard, Download, Plus, Search, ShieldCheck, TrendingUp, Wallet, Zap } from 'lucide-react';
import { cn } from '@/lib/cn';
import { LangOverrideContext, usePrefs } from '@/i18n/prefs';
import { useT } from '@/i18n/useT';
import type { Lang } from '@/data/types';
import {
  AreaChart,
  Avatar,
  AvatarGroup,
  Badge,
  Button,
  CandleChart,
  Card,
  CardHeader,
  Checkbox,
  ConfirmModal,
  Countdown,
  CurrencyToggle,
  DateRangePicker,
  DocumentViewer,
  Drawer,
  EmptyState,
  ErrorState,
  FileUpload,
  Input,
  KpiTile,
  LangToggle,
  Modal,
  NumberField,
  PillNav,
  ProgressBar,
  ProgressRing,
  RadioGroup,
  SearchInput,
  SectionHeader,
  Select,
  Skeleton,
  SkeletonCard,
  SkeletonTable,
  Sparkline,
  StatGrid,
  Stepper,
  Switch,
  Table,
  Tabs,
  Textarea,
  ThemeToggle,
  Ticker,
  Tooltip,
  defaultPresets,
  formatMoney,
  statusTone,
  useToast,
  type Candle,
  type Column,
  type DateRange,
  type UploadedFile,
} from '@/components/ui';
import { formatCompact } from '@/components/ui/money';
import { PageHeader } from '@/components/layout/PageHeader';

// ---------- sample data ----------
const spark = [102, 104, 103, 107, 110, 108, 112, 115, 114, 118, 121, 120];
const sparkDown = [121, 119, 120, 116, 114, 115, 111, 109, 110, 106, 104, 103];

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeCandles(n = 40): Candle[] {
  const rnd = seeded(7);
  let price = 12500;
  const out: Candle[] = [];
  for (let i = 0; i < n; i++) {
    const open = price;
    const change = (rnd() - 0.45) * 300;
    const close = Math.round(open + change);
    const high = Math.round(Math.max(open, close) + rnd() * 120);
    const low = Math.round(Math.min(open, close) - rnd() * 120);
    out.push({ date: dayjs().subtract(n - i, 'day').format('YYYY-MM-DD'), open, high, low, close, volume: Math.round(50 + rnd() * 400) });
    price = close;
  }
  return out;
}

function makeArea(n = 30) {
  const rnd = seeded(3);
  let v = 1_000_000;
  let b = 900_000;
  return Array.from({ length: n }, (_, i) => {
    v += (rnd() - 0.4) * 30_000;
    b += (rnd() - 0.4) * 20_000;
    return { date: dayjs().subtract(n - i, 'day').format('MMM D'), value: Math.round(v), invested: Math.round(b) };
  });
}

interface Row {
  id: string;
  property: string;
  side: 'buy' | 'sell';
  shares: number;
  amount: number;
  status: string;
  at: string;
}
const statuses = ['confirmed', 'verifying', 'pending_payment', 'rejected', 'cancelled'];
const rows: Row[] = Array.from({ length: 23 }, (_, i) => ({
  id: `ORD-${1040 + i}`,
  property: ['Lakeside Suites', 'Marina Retail', 'Pavilion Apartments', 'Skyline Café'][i % 4],
  side: i % 3 === 0 ? 'sell' : 'buy',
  shares: 5 + ((i * 7) % 40),
  amount: (5 + ((i * 7) % 40)) * 12500,
  status: statuses[i % statuses.length],
  at: dayjs().subtract(i, 'day').toISOString(),
}));

const sampleImage =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><rect width="640" height="400" fill="#DCE5E6"/><rect x="40" y="40" width="560" height="320" rx="12" fill="#FAFDFC" stroke="#276E6B" stroke-width="3"/><text x="70" y="110" font-family="sans-serif" font-size="28" fill="#173A43">National ID Card</text><rect x="70" y="140" width="140" height="170" rx="8" fill="#E7C990"/><rect x="240" y="150" width="300" height="18" rx="4" fill="#DCE5E6"/><rect x="240" y="185" width="240" height="18" rx="4" fill="#DCE5E6"/><rect x="240" y="220" width="280" height="18" rx="4" fill="#DCE5E6"/><rect x="240" y="255" width="200" height="18" rx="4" fill="#DCE5E6"/></svg>`,
  );

// ---------- helpers ----------
function Section({ id, title, children, hint }: { id: string; title: string; children: ReactNode; hint?: string }) {
  return (
    <section id={id} className="scroll-mt-24">
      <SectionHeader title={title} subtitle={hint} size="sm" className="mb-3" as="h3" />
      <div className="flex flex-col gap-4">{children}</div>
    </section>
  );
}

function Row2({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('flex flex-wrap items-center gap-2', className)}>{children}</div>;
}

const swatches: { name: string; v: string; text?: boolean }[] = [
  { name: 'bg', v: 'bg-bg' },
  { name: 'surface', v: 'bg-surface' },
  { name: 'surface-2', v: 'bg-surface-2' },
  { name: 'surface-3', v: 'bg-surface-3' },
  { name: 'brand', v: 'bg-brand' },
  { name: 'brand-soft', v: 'bg-brand-soft' },
  { name: 'accent', v: 'bg-accent' },
  { name: 'gold', v: 'bg-gold' },
  { name: 'success', v: 'bg-success' },
  { name: 'warn', v: 'bg-warn' },
  { name: 'danger', v: 'bg-danger' },
  { name: 'info', v: 'bg-info' },
  { name: 'ink', v: 'bg-ink' },
  { name: 'line', v: 'bg-line' },
];

// ---------- the showcase (rendered once per variant) ----------
function Showcase() {
  const { t, lang } = useT();
  const { currency } = usePrefs();
  const toast = useToast();
  const [tab, setTab] = useState<'overview' | 'holdings' | 'orders'>('overview');
  const [pill, setPill] = useState('all');
  const [check, setCheck] = useState(true);
  const [sw, setSw] = useState(true);
  const [radio, setRadio] = useState<'bkash' | 'nagad' | 'bank'>('bkash');
  const [num, setNum] = useState<number | null>(125000);
  const [qty, setQty] = useState<number | null>(10);
  const [q, setQ] = useState('');
  const [range, setRange] = useState<DateRange>(defaultPresets()[1].range());
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [modal, setModal] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [drawer, setDrawer] = useState<'left' | 'right' | 'bottom' | null>(null);
  const [sel, setSel] = useState<'suite' | 'retail' | 'apartment' | ''>('');

  const candles = useMemo(() => makeCandles(), []);
  const area = useMemo(() => makeArea(), []);
  const money = (n: number) => formatMoney(n, { currency, lang });

  const columns: Column<Row>[] = [
    { key: 'id', header: 'ID', sortable: true, cell: (r) => <span className="font-medium">{r.id}</span> },
    { key: 'property', header: t('admin.properties'), sortable: true, hideBelow: 'md' },
    { key: 'side', header: t('trading.buy') + '/' + t('trading.sell'), cell: (r) => <Badge tone={r.side === 'buy' ? 'success' : 'accent'} size="sm">{r.side === 'buy' ? t('trading.buy') : t('trading.sell')}</Badge> },
    { key: 'shares', header: t('trading.shares'), align: 'right', numeric: true, sortable: true },
    { key: 'amount', header: t('trading.total'), align: 'right', numeric: true, sortable: true, cell: (r) => money(r.amount) },
    { key: 'status', header: 'Status', cell: (r) => <Badge tone={statusTone(r.status)} dot size="sm">{t(`status.${r.status}`)}</Badge> },
    { key: 'at', header: t('payments.submittedAt'), hideBelow: 'lg', sortable: true, sortValue: (r) => new Date(r.at), cell: (r) => <span className="text-text-3 tabular">{dayjs(r.at).format('DD MMM')}</span> },
  ];

  const tickerItems = [
    { id: '1', content: <><TrendingUp className="size-3.5" /> Lakeside Suites {money(12800)} +1.2%</>, tone: 'up' as const },
    { id: '2', content: <>Marina Retail {money(9400)} −0.4%</>, tone: 'down' as const },
    { id: '3', content: <>R. Hasan {t('trading.buy').toLowerCase()} 25 {t('trading.shares').toLowerCase()} · Pavilion Apartments</> },
    { id: '4', content: <>{t('community.noticeFrom.maintenance')}: Podium slab pour complete</>, tone: 'info' as const },
    { id: '5', content: <>Skyline Café {money(7200)} +0.8%</>, tone: 'up' as const },
  ];

  return (
    <div className="flex flex-col gap-10">
      {/* Colours */}
      <Section id="colors" title="Tokens">
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
          {swatches.map((s) => (
            <div key={s.name} className="flex flex-col gap-1">
              <div className={cn('h-10 rounded-md border border-line', s.v)} />
              <span className="text-2xs text-text-3">{s.name}</span>
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-1">
          <p className="font-display text-3xl font-semibold tracking-tight">{t('app.name')}</p>
          <p className="font-display text-xl font-semibold">{t('app.tagline')}</p>
          <p className="text-base text-text-2">DM Sans body — {t('payments.awaitingHint')}</p>
          <p className="text-sm text-text-3">Small text · {t('leaderboard.privacy')}</p>
          <p className="tabular text-lg font-semibold">{money(12_34_567)} · {money(1_05_00_000)} · {money(-4_250)}</p>
        </div>
      </Section>

      {/* Buttons */}
      <Section id="buttons" title="Button">
        <Row2>
          <Button>{t('common.save')}</Button>
          <Button variant="secondary">{t('common.cancel')}</Button>
          <Button variant="ghost">{t('common.view')}</Button>
          <Button variant="danger">{t('common.delete')}</Button>
          <Button variant="accent">{t('trading.buy')}</Button>
          <Button variant="link">{t('common.learnMore')}</Button>
        </Row2>
        <Row2>
          <Button size="xs" icon={<Plus />}>{t('common.add')}</Button>
          <Button size="sm" icon={<Download />}>{t('common.download')}</Button>
          <Button size="md" loading>{t('common.saving')}</Button>
          <Button size="lg" iconRight={<Zap />}>{t('trading.placeOrder')}</Button>
          <Button iconOnly aria-label="Search" icon={<Search />} variant="secondary" />
          <Button disabled>{t('common.submit')}</Button>
        </Row2>
        <Row2>
          <LangToggle />
          <CurrencyToggle />
          <ThemeToggle variant="segmented" />
          <ThemeToggle />
          <LangToggle variant="icon" />
          <CurrencyToggle variant="icon" />
        </Row2>
      </Section>

      {/* Forms */}
      <Section id="forms" title="Form controls">
        <div className="grid gap-4 md:grid-cols-2">
          <Input label={t('auth.phone')} placeholder="+8801XXXXXXXXX" hint="OTP will be sent to this number" leading={<CreditCard />} required />
          <Input label={t('auth.email')} type="email" placeholder="you@example.com" error="Please enter a valid email" defaultValue="rafiq@" />
          <Select label={t('kyc.division')} placeholder={t('common.select')} value={sel} onChange={setSel} options={[{ value: 'suite', label: 'Dhaka' }, { value: 'retail', label: 'Chattogram' }, { value: 'apartment', label: 'Sylhet' }]} optionalText={t('common.optional')} />
          <NumberField label={t('payments.amount')} currency={currency} value={num} onChange={setNum} min={0} hint="BDT uses lakh / crore grouping" />
          <NumberField label={t('trading.quantity')} value={qty} onChange={setQty} min={1} max={500} stepper suffix={t('trading.shares')} />
          <SearchInput value={q} onChange={setQ} placeholder={t('admin.globalSearch')} shortcutHint="⌘K" />
          <Textarea label={t('kyc.reviewNote')} placeholder="…" maxLength={200} showCount value={q} onChange={(e) => setQ(e.target.value)} wrapperClassName="md:col-span-2" />
          <div className="flex flex-col gap-3">
            <Checkbox label={t('kyc.pep')} hint="Required by Bangladesh Bank" checked={check} onChange={(e) => setCheck(e.target.checked)} />
            <Checkbox label="Indeterminate" indeterminate />
            <Checkbox label="Disabled" disabled />
            <Switch checked={sw} onChange={setSw} label={t('user.twoFactor')} description="SMS code at sign-in" />
            <Switch checked={!sw} onChange={(v) => setSw(!v)} label={t('notifications.sms')} size="sm" labelFirst />
          </div>
          <RadioGroup
            label={t('payments.method')}
            value={radio}
            onChange={setRadio}
            variant="cards"
            options={[
              { value: 'bkash', label: t('payments.methods.bkash'), description: 'Instant' },
              { value: 'nagad', label: t('payments.methods.nagad'), description: 'Instant' },
              { value: 'bank', label: t('payments.methods.bank_transfer'), description: 'BEFTN / RTGS', icon: <Building2 /> },
            ]}
          />
          <DateRangePicker label={t('reports.period')} value={range} onChange={setRange} presets={defaultPresets()} className="md:col-span-2" />
          <FileUpload label={t('kyc.nidFront')} accept="image/*,application/pdf" maxSize={2 * 1024 * 1024} value={files} onChange={setFiles} hint="JPG, PNG or PDF" />
          <FileUpload label={t('payments.slip')} accept="image/*" compact value={[]} onChange={() => undefined} />
        </div>
      </Section>

      {/* Nav */}
      <Section id="tabs" title="Tabs · PillNav">
        <Tabs items={[{ value: 'overview', label: t('admin.overview') }, { value: 'holdings', label: t('nav.holdings'), count: 12 }, { value: 'orders', label: t('nav.orders'), count: 3 }]} value={tab} onChange={setTab} />
        <Tabs variant="pills" size="sm" items={[{ value: 'overview', label: t('trading.day') }, { value: 'holdings', label: t('trading.week') }, { value: 'orders', label: t('trading.month') }]} value={tab} onChange={setTab} />
        <Tabs variant="segmented" items={[{ value: 'overview', label: t('trading.buy') }, { value: 'holdings', label: t('trading.sell') }, { value: 'orders', label: t('trading.all'), disabled: true }]} value={tab} onChange={setTab} fullWidth className="max-w-sm" />
        <PillNav value={pill} onChange={setPill} items={[{ value: 'all', label: t('common.all'), count: 48 }, { value: 'buy', label: t('trading.buy') }, { value: 'sell', label: t('trading.sell') }, { value: 'pending', label: t('status.pending'), icon: <Bell /> }]} />
      </Section>

      {/* Badges */}
      <Section id="badges" title="Badge · Avatar · Tooltip">
        <Row2>
          {['approved', 'under_review', 'needs_changes', 'rejected', 'awaiting_verification', 'confirmed', 'frozen', 'sold_out', 'draft'].map((s) => (
            <Badge key={s} tone={statusTone(s)} dot pulse={s === 'awaiting_verification'}>
              {t(`status.${s}`)}
            </Badge>
          ))}
        </Row2>
        <Row2>
          <Badge tone="brand" variant="solid">{t('common.live')}</Badge>
          <Badge tone="gold" variant="solid">Tier 2</Badge>
          <Badge tone="accent" variant="outline">{t('user.roles.owner')}</Badge>
          <Badge tone="danger" variant="outline" size="sm">PEP</Badge>
          <Badge tone="neutral" icon={<ShieldCheck />}>{t('kyc.level2')}</Badge>
        </Row2>
        <Row2>
          <Avatar name="Rafiq Hasan" size="xs" />
          <Avatar name="Nusrat Jahan" size="sm" status="online" />
          <Avatar name="Tanvir Ahmed" size="md" status="away" />
          <Avatar name="Mahmuda Khatun" size="lg" square />
          <Avatar name="Broken Image" src="/nope.png" size="xl" />
          <AvatarGroup people={[{ name: 'A B' }, { name: 'C D' }, { name: 'E F' }, { name: 'G H' }, { name: 'I J' }, { name: 'K L' }]} />
          <Tooltip content={t('trading.projection')}>
            <Button variant="secondary" size="sm">Hover me</Button>
          </Tooltip>
        </Row2>
      </Section>

      {/* KPIs */}
      <Section id="kpi" title="KpiTile · Sparkline · StatGrid · Progress · Countdown">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <KpiTile label={t('trading.portfolioValue')} value={money(48_75_000)} delta={4.2} deltaLabel="7D" sparkline={<Sparkline data={spark} />} icon={<Wallet />} />
          <KpiTile label={t('trading.invested')} value={money(42_00_000)} delta={0} hint={t('common.today')} icon={<CreditCard />} />
          <KpiTile label={t('trading.appreciation')} value={money(6_75_000)} delta={-1.1} sparkline={<Sparkline data={sparkDown} />} tone="brand" />
          <KpiTile label={t('admin.kyc')} value="128" delta={12} deltaFormat="raw" deltaLabel="pending" tone="inverse" icon={<ShieldCheck />} />
          <KpiTile label={t('common.loading')} value="" loading />
          <KpiTile label="Clickable" value="৳1.2 Cr" size="sm" onClick={() => toast.info('KPI clicked')} />
        </div>
        <StatGrid items={[{ label: t('trading.sellPrice'), value: money(12800), tone: 'brand' }, { label: t('trading.buyBackPrice'), value: money(12200) }, { label: t('trading.spread'), value: '4.7%', tone: 'down' }, { label: t('trading.available'), value: '1,240' }]} />
        <StatGrid variant="inline" size="sm" items={[{ label: t('trading.high'), value: money(13100), tone: 'up' }, { label: t('trading.low'), value: money(12050), tone: 'down' }, { label: t('trading.volume'), value: '3,420' }, { label: t('trading.change'), value: '+1.2%', tone: 'up' }]} />
        <Row2 className="gap-6">
          <ProgressRing value={72} label={t('trading.progress')} />
          <ProgressRing value={38} size={48} strokeWidth={5} tone="accent" />
          <ProgressRing value={100} size={56} tone="success" />
          <ProgressRing value={64} size={80} tone="gold" strokeWidth={8}>
            <span className="text-xs font-semibold">64/100</span>
          </ProgressRing>
          <div className="flex min-w-60 flex-col gap-3">
            <ProgressBar value={72} label="Tower floors" showValue />
            <ProgressBar value={30} tone="warn" size="sm" label="Façade" showValue />
          </div>
        </Row2>
        <Row2 className="gap-6">
          <Countdown to={dayjs().add(142, 'day').add(5, 'hour').toISOString()} />
          <Countdown to={dayjs().add(142, 'day').add(5, 'hour').toISOString()} variant="tiles" />
          <Countdown to={dayjs().add(3, 'hour').add(12, 'minute').toISOString()} variant="tiles" size="sm" />
          <Countdown to={dayjs().subtract(1, 'day').toISOString()} />
        </Row2>
      </Section>

      {/* Charts */}
      <Section id="charts" title="AreaChart · CandleChart">
        <Card>
          <CardHeader title={t('trading.priceHistory')} subtitle="Lakeside Suites · 30D" actions={<Badge tone="success" dot>{t('common.live')}</Badge>} />
          <AreaChart data={area} xKey="date" series={[{ key: 'value', label: t('trading.portfolioValue') }, { key: 'invested', label: t('trading.invested'), dashed: true }]} yFormatter={(v) => formatCompact(v, { currency, lang })} tooltipFormatter={(v) => money(v)} showLegend height={220} />
        </Card>
        <Card>
          <CardHeader title={t('trading.sellPrice')} subtitle={`${t('trading.buyBackPrice')} overlaid`} />
          <CandleChart data={candles} height={260} xFormatter={(d) => dayjs(d).format('D MMM')} yFormatter={(v) => money(v)} showVolume overlay={{ key: 'bb', label: t('trading.buyBackPrice'), data: Object.fromEntries(candles.map((c) => [c.date, Math.round(c.close * 0.955)])) }} />
        </Card>
      </Section>

      {/* Table */}
      <Section id="table" title="Table" hint="Sortable, paginated, row click, responsive column hiding">
        <Table columns={columns} rows={rows} rowKey={(r) => r.id} pageSize={8} defaultSort={{ key: 'at', direction: 'desc' }} onRowClick={(r) => toast.success(`${r.id}`, r.property)} caption="Orders" footer={<span>{rows.length} orders</span>} />
        <div className="grid gap-4 md:grid-cols-2">
          <Table columns={columns.slice(0, 4)} rows={[]} rowKey={(r) => r.id} emptyTitle={t('common.noResults')} />
          <Table columns={columns.slice(0, 4)} rows={[]} rowKey={(r) => r.id} loading />
        </div>
      </Section>

      {/* Stepper */}
      <Section id="stepper" title="Stepper">
        <Stepper steps={[{ id: '1', title: t('kyc.steps.account'), status: 'done' }, { id: '2', title: t('kyc.steps.otp'), status: 'done' }, { id: '3', title: t('kyc.steps.identity'), status: 'current', description: 'NID front and back' }, { id: '4', title: t('kyc.steps.selfie'), status: 'upcoming' }, { id: '5', title: t('kyc.steps.address'), status: 'blocked' }]} onStepClick={() => undefined} />
        <Card>
          <Stepper
            orientation="vertical"
            steps={[
              { id: '1', title: 'Booking + allotment letter', status: 'done', meta: '12 Aug', description: t('paperwork.actor.developer') },
              { id: '2', title: 'Title verification (khatian, bia dalil, DCR, namjari)', status: 'done', meta: '28 Aug' },
              { id: '3', title: 'Registered sale agreement (bainanama)', status: 'current', description: t('status.awaiting_buyer'), content: <Button size="sm" variant="secondary" icon={<Download />}>{t('common.upload')}</Button> },
              { id: '4', title: 'Sale deed (saf-kabala) + stamp duty', status: 'waiting', description: `${t('paperwork.fee')}: ${money(185000)}` },
              { id: '5', title: 'Registration at Sub-Registry Office', status: 'upcoming' },
              { id: '6', title: 'Mutation + handover', status: 'error', description: t('status.blocked') },
            ]}
          />
        </Card>
      </Section>

      {/* Ticker */}
      <Section id="ticker" title="Ticker">
        <Ticker items={tickerItems} leading={<><span className="size-1.5 rounded-full bg-danger animate-pulse" /> {t('common.live')}</>} />
      </Section>

      {/* Cards & headers */}
      <Section id="cards" title="Card · SectionHeader · PageHeader">
        <PageHeader title={t('nav.holdings')} subtitle={t('trading.projection')} breadcrumbs={[{ label: t('nav.dashboard'), to: '/' }, { label: t('nav.holdings') }]} meta={<Badge tone="success" dot>{t('status.active')}</Badge>} actions={<><Button variant="secondary" icon={<Download />}>{t('common.export')}</Button><Button icon={<Plus />}>{t('trading.buy')}</Button></>} compact />
        <div className="grid gap-3 md:grid-cols-3">
          <Card><CardHeader title="Default" subtitle="Surface card" icon={<Building2 />} />Body</Card>
          <Card tone="muted" elevated><CardHeader title="Muted + elevated" />Body</Card>
          <Card tone="brand" interactive tabIndex={0}><CardHeader title="Brand, interactive" />Body</Card>
          <Card tone="accent"><CardHeader title="Accent" />Body</Card>
          <Card tone="inverse"><p className="font-display text-lg font-semibold">Inverse</p><p className="text-sm opacity-70">For hero KPIs</p></Card>
          <Card padding="sm"><SectionHeader eyebrow="Eyebrow" title="SectionHeader" subtitle="With eyebrow and actions" actions={<Button size="xs" variant="ghost">{t('common.seeAll')}</Button>} size="sm" /></Card>
        </div>
      </Section>

      {/* States */}
      <Section id="states" title="EmptyState · ErrorState · Skeleton">
        <div className="grid gap-3 md:grid-cols-2">
          <EmptyState action={<Button size="sm">{t('trading.buy')}</Button>} secondaryAction={<Button size="sm" variant="ghost">{t('common.learnMore')}</Button>} />
          <ErrorState onRetry={() => toast.warning('Retrying…')} error={new Error('Network request failed: 503')} showDetails />
          <EmptyState size="sm" title={t('notifications.empty')} icon={<Bell />} />
          <div className="flex flex-col gap-3">
            <SkeletonCard />
            <div className="flex items-center gap-3">
              <Skeleton variant="circle" width={40} height={40} />
              <Skeleton variant="text" lines={2} className="flex-1" />
            </div>
            <SkeletonTable rows={3} cols={3} />
          </div>
        </div>
      </Section>

      {/* Overlays */}
      <Section id="overlays" title="Modal · Drawer · Toast">
        <Row2>
          <Button variant="secondary" onClick={() => setModal(true)}>Modal</Button>
          <Button variant="secondary" onClick={() => setConfirm(true)}>ConfirmModal</Button>
          <Button variant="secondary" onClick={() => setDrawer('right')}>Drawer right</Button>
          <Button variant="secondary" onClick={() => setDrawer('left')}>Drawer left</Button>
          <Button variant="secondary" onClick={() => setDrawer('bottom')}>Drawer bottom</Button>
          <Button variant="ghost" onClick={() => toast.success(t('status.verified'), t('payments.awaitingHint'))}>Toast success</Button>
          <Button variant="ghost" onClick={() => toast.error(t('common.errorTitle'), t('common.errorHint'))}>Toast error</Button>
          <Button variant="ghost" onClick={() => toast.toast({ title: 'Report ready', description: 'Portfolio statement Q3', tone: 'info', action: { label: t('common.download'), onClick: () => undefined } })}>Toast action</Button>
        </Row2>
        <Modal open={modal} onClose={() => setModal(false)} title={t('trading.orderPreview')} description={t('trading.coolOff', { hours: 24 })} footer={<><Button variant="secondary" onClick={() => setModal(false)}>{t('common.cancel')}</Button><Button onClick={() => setModal(false)}>{t('trading.placeOrder')}</Button></>}>
          <StatGrid columns={2} items={[{ label: t('trading.subtotal'), value: money(125000) }, { label: t('trading.fees'), value: money(1250) }, { label: t('trading.penalty'), value: money(0) }, { label: t('trading.total'), value: money(126250), tone: 'brand' }]} />
          <p className="mt-4 text-sm text-text-3">{t('payments.awaitingHint')}</p>
        </Modal>
        <ConfirmModal open={confirm} onClose={() => setConfirm(false)} onConfirm={() => setConfirm(false)} title={t('common.reject')} description="This action is recorded in the audit log." danger confirmLabel={t('common.reject')} />
        <Drawer open={drawer !== null} onClose={() => setDrawer(null)} side={drawer ?? 'right'} title={t('nav.cart')} description="3 items" footer={<Button fullWidth>{t('trading.checkout')}</Button>}>
          <div className="flex flex-col gap-3">
            {[1, 2, 3].map((i) => (
              <Card key={i} padding="sm" className="flex items-center justify-between">
                <span className="text-sm">Lakeside Suites × {i * 5}</span>
                <span className="tabular text-sm font-semibold">{money(i * 5 * 12800)}</span>
              </Card>
            ))}
          </div>
        </Drawer>
      </Section>

      {/* Document viewer */}
      <Section id="docs" title="DocumentViewer">
        <div className="grid gap-4 lg:grid-cols-2">
          <DocumentViewer src={sampleImage} title={t('kyc.nidFront')} fileName="nid-front.svg" height={300} actions={<><Button size="sm" variant="ghost" className="text-danger">{t('common.reject')}</Button><Button size="sm">{t('common.approve')}</Button></>} />
          <DocumentViewer title="Empty" height={300} />
        </div>
      </Section>
    </div>
  );
}

// ---------- page ----------
type Variant = { theme: 'light' | 'dark'; lang: Lang };
const VARIANTS: Variant[] = [
  { theme: 'light', lang: 'en' },
  { theme: 'dark', lang: 'en' },
  { theme: 'light', lang: 'bn' },
  { theme: 'dark', lang: 'bn' },
];

export default function GalleryPage() {
  const { t } = useT();
  // ?variants=light-en,dark-bn preselects variants
  const [enabled, setEnabled] = useState<Record<string, boolean>>(() => {
    const param = new URLSearchParams(window.location.search).get('variants');
    const picked = param ? param.split(',').map((s) => s.trim()) : ['light-en', 'dark-en'];
    return Object.fromEntries(VARIANTS.map((v) => [`${v.theme}-${v.lang}`, picked.includes(`${v.theme}-${v.lang}`)]));
  });
  const active = VARIANTS.filter((v) => enabled[`${v.theme}-${v.lang}`]);
  const sections = ['colors', 'buttons', 'forms', 'tabs', 'badges', 'kpi', 'charts', 'table', 'stepper', 'ticker', 'cards', 'states', 'overlays', 'docs'];

  return (
    <div className="min-h-svh bg-bg">
      <header className="sticky top-0 z-40 border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1800px] flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
          <div className="mr-auto">
            <h1 className="font-display text-lg font-semibold">{t('gallery.title')}</h1>
            <p className="text-xs text-text-3">{t('gallery.subtitle')}</p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {VARIANTS.map((v) => {
              const k = `${v.theme}-${v.lang}`;
              return (
                <button key={k} type="button" aria-pressed={enabled[k]} onClick={() => setEnabled((e) => ({ ...e, [k]: !e[k] }))} className={cn('h-8 rounded-pill border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:shadow-focus', enabled[k] ? 'border-brand bg-brand text-on-brand' : 'border-line text-text-2 hover:border-line-strong')}>
                  {v.theme === 'light' ? t('common.light') : t('common.dark')} · {v.lang === 'en' ? 'EN' : 'বাং'}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-1.5">
            <LangToggle size="sm" />
            <ThemeToggle size="sm" />
            <Link to="/" className="text-xs">Portal →</Link>
            <Link to="/admin" className="text-xs">Admin →</Link>
          </div>
        </div>
        <nav aria-label="Sections" className="mx-auto flex max-w-[1800px] gap-1 overflow-x-auto scroll-thin px-4 pb-2 sm:px-6">
          {sections.map((s) => (
            <a key={s} href={`#${s}`} className="shrink-0 rounded-pill px-2.5 py-1 text-xs text-text-3 hover:bg-surface-2 hover:text-text hover:no-underline">
              {s}
            </a>
          ))}
        </nav>
      </header>

      <main className={cn('mx-auto grid max-w-[1800px] gap-6 p-4 sm:p-6', active.length > 1 && 'xl:grid-cols-2')}>
        {active.length === 0 && <EmptyState title="Pick a variant above" />}
        {active.map((v) => (
          <LangOverrideContext.Provider key={`${v.theme}-${v.lang}`} value={v.lang}>
            <div lang={v.lang} className={cn('rounded-xl border border-line p-4 sm:p-6', v.theme === 'dark' && 'theme-dark', 'bg-bg text-text')} style={{ colorScheme: v.theme }}>
              <div className="mb-6 flex items-center justify-between">
                <Badge tone={v.theme === 'dark' ? 'gold' : 'brand'} variant="solid">
                  {v.theme} · {v.lang}
                </Badge>
              </div>
              <Showcase />
            </div>
          </LangOverrideContext.Provider>
        ))}
      </main>
    </div>
  );
}
