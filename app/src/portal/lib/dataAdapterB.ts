// Thin adapter between Portal agent B pages and the data layer.
// Everything that the data layer already provides is re-used directly; the
// helpers below only fill gaps (marked `TODO(data)`) or bind formatting to the
// viewer's language/currency preferences. Nothing here mutates src/data.

import { useCallback, useMemo } from 'react';
import {
  DEFAULT_SETTINGS,
  format,
  isWithinCoolOff,
  coolOffExpiry,
  selectDocuments,
  selectPendingActions,
  selectSettings,
  selectUnits,
  useReady,
  useStore,
  canTrade as canTradeUser,
  type ID,
  type ISODate,
  type Money,
  type NotificationLog,
  type Order,
  type PaymentMethod,
  type PermanentPurchase,
  type PlatformSettings,
  type PlatformState,
  type Property,
  type Report,
  type Result,
  type User,
  type ShareRules,
  type UserDocument,
  type UserDocumentStatus,
  type PendingAction as DataPendingAction,
} from '@/data';
import { useSession as useAuthSession } from '@/lib/session';
import { usePrefs } from '@/i18n/prefs';
import { useToast } from '@/components/ui/Toast';
import type { Currency, Lang } from '@/data/types';

// ---------------------------------------------------------------------------
// Boot + current user
// ---------------------------------------------------------------------------

export interface PortalUser {
  ready: boolean;
  user?: User;
  userId?: ID;
  /** Registration approved + KYC approved. */
  canTrade: boolean;
  kycApproved: boolean;
  kycLevel: 0 | 1 | 2;
}

/**
 * The signed-in portal user with the derived trading gates. The router session
 * (src/lib/session.ts) is the single source of identity; it carries seed ids.
 */
export function usePortalUser(): PortalUser {
  const ready = useReady();
  const { userId } = useAuthSession();
  const user = useStore((st) => (userId ? st.state.users[userId] : undefined));
  return useMemo(
    () => ({
      ready,
      user,
      userId: user?.id,
      canTrade: canTradeUser(user),
      kycApproved: user?.kyc.status === 'approved',
      kycLevel: user?.kyc.level ?? 0,
    }),
    [ready, user],
  );
}

// ---------------------------------------------------------------------------
// Formatting bound to viewer preferences
// ---------------------------------------------------------------------------

export interface Fmt {
  lang: Lang;
  currency: Currency;
  money: (amount: Money, opts?: { short?: boolean; signed?: boolean; decimals?: number; bare?: boolean }) => string;
  /** Always BDT regardless of toggle (for bank instructions, exact amounts to pay). */
  bdt: (amount: Money, opts?: { short?: boolean; signed?: boolean }) => string;
  num: (n: number, decimals?: number) => string;
  pct: (n: number, decimals?: number, signed?: boolean) => string;
  date: (iso: ISODate | Date | undefined | null, style?: 'short' | 'medium' | 'long' | 'numeric' | 'month') => string;
  dateTime: (iso: ISODate | Date | undefined | null) => string;
  relative: (iso: ISODate | Date) => string;
  days: (n: number) => string;
  digits: (s: string | number) => string;
}

export function useFmt(): Fmt {
  const { lang, currency } = usePrefs();
  return useMemo<Fmt>(
    () => ({
      lang,
      currency,
      money: (amount, opts) => format.money(amount, currency, lang, opts),
      bdt: (amount, opts) => format.money(amount, 'BDT', lang, opts),
      num: (n, decimals = 0) => format.number(n, { decimals, lang }),
      pct: (n, decimals = 1, signed = false) => format.pct(n, lang, decimals, signed),
      date: (iso, style) => format.date(iso, lang, style),
      dateTime: (iso) => format.dateTime(iso, lang),
      relative: (iso) => format.relativeTime(iso, lang),
      days: (n) => format.daysLabel(n, lang),
      digits: (s) => format.localiseDigits(s, lang),
    }),
    [lang, currency],
  );
}

/** Property display name in the viewer's language. */
export function propertyName(p: Property | undefined, lang: Lang): string {
  if (!p) return '—';
  return lang === 'bn' && p.nameBn ? p.nameBn : p.name;
}

// ---------------------------------------------------------------------------
// Result -> toast
// ---------------------------------------------------------------------------

/** Run a data action result through the toast system. Returns data on success. */
export function useRunAction() {
  const toast = useToast();
  return useCallback(
    <T,>(result: Result<T>, success?: { title: string; description?: string }): T | undefined => {
      if (result.ok) {
        if (success) toast.success(success.title, success.description);
        return result.data;
      }
      toast.error(result.error);
      return undefined;
    },
    [toast],
  );
}

// ---------------------------------------------------------------------------
// Trading helpers
// ---------------------------------------------------------------------------

/** Per-investor holding cap maths lives in the data layer (orders.holdingsCap). */
export { holdingsCap } from '@/data';
export type { CapInfo } from '@/data';

export function spreadPct(p: Property): number {
  return p.sharePrice ? ((p.sharePrice - p.buyBackPrice) / p.sharePrice) * 100 : 0;
}

/** Cool-off state for a pending order. */
export function coolOff(o: Order, rules: ShareRules): { within: boolean; expiresAt: ISODate } {
  return { within: o.status === 'pending_payment' && isWithinCoolOff(o.createdAt, new Date().toISOString(), rules), expiresAt: coolOffExpiry(o.createdAt, rules) };
}

// ---------------------------------------------------------------------------
// Payment channel details
// ---------------------------------------------------------------------------

export type PaymentGroup = 'mfs' | 'gateway' | 'bank' | 'offline';

export interface PaymentChannel {
  method: PaymentMethod;
  group: PaymentGroup;
  /** Wallet / merchant number or bank account shown to the payer. */
  accountLabel?: string;
  accountNumber?: string;
  bankName?: string;
  branch?: string;
  routingNumber?: string;
  /** USSD code for MFS wallets. */
  ussd?: string;
  /** Per-transaction cap (BDT) when the channel has one. */
  maxPerTxn?: number;
  /** Typical verification time in hours (shown as an estimate). */
  etaHours: number;
  needs: 'reference' | 'slip' | 'either' | 'gateway';
}

const CHANNEL_SHAPE: Record<PaymentMethod, { group: PaymentGroup; needs: PaymentChannel['needs'] }> = {
  bkash: { group: 'mfs', needs: 'reference' },
  nagad: { group: 'mfs', needs: 'reference' },
  rocket: { group: 'mfs', needs: 'reference' },
  upay: { group: 'mfs', needs: 'reference' },
  card: { group: 'gateway', needs: 'gateway' },
  netbanking: { group: 'gateway', needs: 'gateway' },
  bank_transfer: { group: 'bank', needs: 'either' },
  deposit_slip: { group: 'offline', needs: 'slip' },
  pay_order: { group: 'offline', needs: 'either' },
  cash_office: { group: 'offline', needs: 'reference' },
};

/** Structured payee details per channel from PlatformSettings.paymentChannels (admin-editable). */
export function paymentChannelsFrom(settings: PlatformSettings): Record<PaymentMethod, PaymentChannel> {
  const pc = selectSettings({ settings }).paymentChannels;
  const mfs = (m: 'bkash' | 'nagad' | 'rocket' | 'upay'): PaymentChannel => ({ method: m, ...CHANNEL_SHAPE[m], accountLabel: pc[m].accountLabel, accountNumber: pc[m].number, ussd: pc[m].ussd, maxPerTxn: pc[m].maxPerTxn, etaHours: pc.etaHours[m] });
  const bank = (m: 'bank_transfer' | 'deposit_slip', branch = pc.bank.branch): PaymentChannel => ({ method: m, ...CHANNEL_SHAPE[m], accountLabel: pc.bank.accountName, accountNumber: pc.bank.accountNumber, bankName: pc.bank.bankName, branch, routingNumber: pc.bank.routingNumber, etaHours: pc.etaHours[m] });
  return {
    bkash: mfs('bkash'),
    nagad: mfs('nagad'),
    rocket: mfs('rocket'),
    upay: mfs('upay'),
    card: { method: 'card', ...CHANNEL_SHAPE.card, etaHours: pc.etaHours.card },
    netbanking: { method: 'netbanking', ...CHANNEL_SHAPE.netbanking, etaHours: pc.etaHours.netbanking },
    bank_transfer: bank('bank_transfer'),
    deposit_slip: bank('deposit_slip', 'Any branch'),
    pay_order: { method: 'pay_order', ...CHANNEL_SHAPE.pay_order, accountLabel: pc.payOrderPayee, etaHours: pc.etaHours.pay_order },
    cash_office: { method: 'cash_office', ...CHANNEL_SHAPE.cash_office, etaHours: pc.etaHours.cash_office },
  };
}

/** Channels for the current state (settings-aware). */
export function paymentChannels(s: Pick<PlatformState, 'settings'>): Record<PaymentMethod, PaymentChannel> {
  return paymentChannelsFrom(selectSettings(s));
}

/** Fallback defaults (DEFAULT_SETTINGS); prefer paymentChannels(state) in pages. */
export const PAYMENT_CHANNELS: Record<PaymentMethod, PaymentChannel> = paymentChannelsFrom(DEFAULT_SETTINGS);

export const PAYMENT_GROUPS: PaymentGroup[] = ['mfs', 'gateway', 'bank', 'offline'];

export function methodsInGroup(group: PaymentGroup): PaymentMethod[] {
  return (Object.keys(CHANNEL_SHAPE) as PaymentMethod[]).filter((m) => CHANNEL_SHAPE[m].group === group);
}

/** Bank rail guidance (BEFTN / NPSB / RTGS) from settings. */
export function bankRails(s: Pick<PlatformState, 'settings'>): { beftn: string; npsb: string; rtgs: string } {
  return selectSettings(s).paymentChannels.bankRails;
}

/** Fallback office hours (DEFAULT_SETTINGS); prefer office(state).hours. */
export const OFFICE_HOURS = DEFAULT_SETTINGS.office!.hours;

/** Sales office details from settings (address, hours, phone, WhatsApp). */
export function office(s: Pick<PlatformState, 'settings'>) {
  return selectSettings(s).office;
}

export function officeAddress(s: Pick<PlatformState, 'settings'>): string {
  const o = office(s);
  return o.name ? `${o.name}, ${o.address}` : o.address;
}

/** What a /payments/:id route id refers to. */
export type PaymentTarget =
  | { kind: 'payment'; paymentId: ID }
  | { kind: 'order'; order: Order }
  | { kind: 'installment'; purchase: PermanentPurchase; index: number }
  | { kind: 'missing' };

export function resolvePaymentTarget(s: PlatformState, id: string | undefined, installmentParam: string | null): PaymentTarget {
  if (!id) return { kind: 'missing' };
  if (s.payments[id]) return { kind: 'payment', paymentId: id };
  const order = s.orders[id];
  if (order) {
    if (order.paymentId && s.payments[order.paymentId]) return { kind: 'payment', paymentId: order.paymentId };
    return { kind: 'order', order };
  }
  const purchase = s.purchases[id];
  if (purchase) {
    const index = installmentParam === null ? -1 : Number(installmentParam);
    if (index >= 0) {
      const inst = purchase.installments[index];
      if (inst?.paymentId && s.payments[inst.paymentId]) return { kind: 'payment', paymentId: inst.paymentId };
    }
    return { kind: 'installment', purchase, index: Number.isFinite(index) ? index : -1 };
  }
  return { kind: 'missing' };
}

// ---------------------------------------------------------------------------
// Permanent-purchase unit inventory (derived)
// ---------------------------------------------------------------------------

export interface UnitOffer {
  /** Unit id (state.units); passed to purchases.bookUnit({ unitId }). */
  id: string;
  propertyId: ID;
  /** "Tower A · Level 12 · Suite 1204" */
  label: string;
  /** Label as stored on PermanentPurchase.unitLabel ("Tower A, Level 12, Suite 1204"). */
  storedLabel: string;
  level: number;
  areaSqft: number;
  price: Money;
  view: 'lake' | 'city' | 'garden';
  booked: boolean;
  status: 'available' | 'booked' | 'sold';
}

/**
 * Units offered for outright purchase on a property, from the `units` inventory
 * (selectUnits derives the deterministic plan when a snapshot has no inventory).
 */
export function deriveUnits(s: PlatformState, property: Property): UnitOffer[] {
  return selectUnits(s, property.id).map((u) => ({
    id: u.id,
    propertyId: u.propertyId,
    label: unitDisplayLabel(u.label),
    storedLabel: u.label,
    level: u.level ?? 0,
    areaSqft: u.areaSqft,
    price: u.price,
    view: u.view ?? 'lake',
    booked: u.status !== 'available',
    status: u.status,
  }));
}

export function unitDisplayLabel(storedLabel: string): string {
  return storedLabel.replace(/,\s*/g, ' · ');
}

/** Paperwork step explainer key by step order (1..10). Copy lives in i18n portalB.buyUnit.explain.* */
export const STEP_EXPLAINER_KEYS = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9', 's10'] as const;

// ---------------------------------------------------------------------------
// Paperwork centre: aggregated documents + e-signatures
// ---------------------------------------------------------------------------

export type PaperDocStatus = UserDocumentStatus;
/** Documents come from the data layer (selectDocuments); e-signatures are step uploads written by paperwork.signDocument. */
export type PaperDoc = UserDocument;

/** Every document relevant to the user (see selectDocuments in src/data). */
export function collectDocuments(s: PlatformState, userId: ID | undefined): PaperDoc[] {
  return userId ? selectDocuments(s, userId) : [];
}

/** Allotment confirmation as a printable HTML document (client-side). */
export function allotmentHtml(s: PlatformState, orderId: ID, propertyId: ID, user: User | undefined): string {
  const o = s.orders[orderId];
  const p = s.properties[propertyId];
  const line = o?.lines.find((l) => l.propertyId === propertyId);
  const lots = Object.values(s.lots).filter((l) => l.orderId === orderId && l.propertyId === propertyId);
  const esc = (v: string | number | undefined) => String(v ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c] ?? c);
  return `<!doctype html><html><head><meta charset="utf-8"><title>Allotment confirmation ${esc(orderId)}</title>
<style>body{font-family:-apple-system,Segoe UI,Roboto,sans-serif;color:#173A43;margin:40px;max-width:720px}h1{font-size:22px;margin:0 0 4px}.meta{color:#6b7c80;font-size:12px;margin-bottom:20px}table{border-collapse:collapse;width:100%;font-size:13px}td,th{border-bottom:1px solid #DCE5E6;padding:8px;text-align:left}.foot{margin-top:28px;font-size:11px;color:#6b7c80}@media print{body{margin:14mm}}</style></head><body>
<h1>Lakeside Pavilion — Share allotment confirmation</h1>
<div class="meta">Order ${esc(orderId)} · Confirmed ${esc(o?.updatedAt.slice(0, 10))}${user ? ` · Holder ${esc(user.name)}` : ''}</div>
<table><tbody>
<tr><th>Property</th><td>${esc(p?.name)}</td></tr>
<tr><th>Shares allotted</th><td>${esc(line?.shares)}</td></tr>
<tr><th>Price per share</th><td>৳${esc(line?.unitPrice.toLocaleString('en-IN'))}</td></tr>
<tr><th>Lot reference${lots.length > 1 ? 's' : ''}</th><td>${esc(lots.map((l) => l.id).join(', ') || '—')}</td></tr>
<tr><th>Maturity</th><td>${esc(lots[0]?.maturesAt.slice(0, 10) ?? '—')}</td></tr>
</tbody></table>
<p class="foot">Shares are sold by and bought back only by Lakeside Management at the published price. Appreciation figures are projections, not guarantees. Lakeside Pavilion Ltd, Purbachal New Town, Dhaka.</p>
</body></html>`;
}

// ---------------------------------------------------------------------------
// Reports delivery
// ---------------------------------------------------------------------------

/** Notification log entries written when a report was generated (linked by NotificationLog.reportId). */
export function reportDeliveryLogs(s: PlatformState, report: Report): NotificationLog[] {
  if (!report.userId) return [];
  const linked = s.notifications.filter((n) => n.reportId === report.id);
  if (linked.length) return linked;
  // older entries without reportId: same transaction clock
  const t = new Date(report.generatedAt).getTime();
  return s.notifications.filter((n) => n.userId === report.userId && n.templateKey === 'report_ready' && !n.reportId && Math.abs(new Date(n.sentAt).getTime() - t) < 2000);
}

/** Open an HTML string in a new window for printing / saving as PDF. */
export function openPrintWindow(html: string, autoPrint = false): boolean {
  const win = window.open('', '_blank', 'noopener,noreferrer,width=960,height=800');
  if (!win) return false;
  win.document.open();
  win.document.write(html + (autoPrint ? '<script>window.addEventListener("load",()=>setTimeout(()=>window.print(),300))</script>' : ''));
  win.document.close();
  return true;
}

/** Trigger a browser download of text content. */
export function downloadText(content: string, fileName: string, type: string): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// ---------------------------------------------------------------------------
// Misc selectors
// ---------------------------------------------------------------------------

export function tradesFor(s: PlatformState, propertyId?: ID, limit = 40) {
  const list = propertyId ? s.trades.filter((t) => t.propertyId === propertyId) : s.trades;
  return list.slice(0, limit);
}

export function userPurchases(s: PlatformState, userId: ID | undefined): PermanentPurchase[] {
  if (!userId) return [];
  return Object.values(s.purchases).filter((p) => p.userId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Pending items for the paperwork centre's action list (see selectPendingActions in src/data). */
export type PendingAction = DataPendingAction;

export function pendingActions(s: PlatformState, userId: ID | undefined): PendingAction[] {
  return userId ? selectPendingActions(s, userId) : [];
}
