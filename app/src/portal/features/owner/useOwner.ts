// Owner-view data shaping: units joined with purchases, service-charge status
// (including payments awaiting verification) and document rows for the vault.

import { useMemo } from 'react';
import { selectDocuments, selectOwnedUnits, selectPurchases, usePlatform, type ID, type KycDocument, type OwnedUnit, type PermanentPurchase, type PlatformState, type Property } from '@/data';

export type ChargeStatus = 'paid' | 'due' | 'overdue' | 'verifying';

export interface ChargeRow {
  id: ID;
  unit: OwnedUnit;
  property?: Property;
  period: string;
  amount: number;
  dueAt: string;
  paidAt?: string;
  status: ChargeStatus;
  paymentId?: ID;
}

export interface UnitView {
  unit: OwnedUnit;
  purchase?: PermanentPurchase;
  property?: Property;
  charges: ChargeRow[];
}

export function chargeStatus(s: PlatformState, c: OwnedUnit['serviceCharges'][number], now = Date.now()): { status: ChargeStatus; paymentId?: ID } {
  if (c.paidAt) return { status: 'paid' };
  const pending = Object.values(s.payments).find((p) => p.orderId === c.id && p.status === 'awaiting_verification');
  if (pending) return { status: 'verifying', paymentId: pending.id };
  return { status: new Date(c.dueAt).getTime() < now ? 'overdue' : 'due' };
}

export function useOwnerData(userId: ID | undefined) {
  const s = usePlatform();
  return useMemo(() => {
    if (!userId) return { units: [] as UnitView[], purchases: [] as PermanentPurchase[], charges: [] as ChargeRow[], news: s.news.slice(0, 6) };
    const purchases = selectPurchases(s, userId);
    const units: UnitView[] = selectOwnedUnits(s, userId).map((unit) => {
      const property = s.properties[unit.propertyId];
      const charges: ChargeRow[] = unit.serviceCharges
        .map((c) => ({ id: c.id, unit, property, period: c.period, amount: c.amount, dueAt: c.dueAt, paidAt: c.paidAt, ...chargeStatus(s, c) }))
        .sort((a, b) => b.period.localeCompare(a.period));
      return { unit, purchase: s.purchases[unit.purchaseId], property, charges };
    });
    const charges = units.flatMap((u) => u.charges).sort((a, b) => b.dueAt.localeCompare(a.dueAt));
    const propertyIds = new Set([...units.map((u) => u.unit.propertyId), ...purchases.map((p) => p.propertyId)]);
    const news = s.news.filter((n) => !n.propertyId || propertyIds.has(n.propertyId)).slice(0, 6);
    return { units, purchases, charges, news };
  }, [s, userId]);
}

export interface DocRow {
  id: ID;
  kind: 'upload' | 'property';
  title: string;
  context: string;
  status?: KycDocument['status'];
  at: string;
  url?: string;
  sizeKb?: number;
  purchaseId?: ID;
  stepId?: ID;
  awaitingSignature?: boolean;
  /** UserDocument id (selectDocuments) passed to paperwork.signDocument. */
  documentId?: string;
  signed?: boolean;
}

/**
 * Owner vault rows from the unified document selector (purchase uploads, required
 * documents awaiting signature, deed / handover records, public property documents).
 * `purchaseIds` limits the rows to given purchases (unit detail page).
 */
export function documentRows(s: PlatformState, userId: ID | undefined, lang: 'en' | 'bn', purchaseIds?: ID[]): DocRow[] {
  if (!userId) return [];
  const only = purchaseIds ? new Set(purchaseIds) : undefined;
  const propertyIds = only ? new Set(Array.from(only).map((id) => s.purchases[id]?.propertyId).filter(Boolean)) : undefined;
  const rows: DocRow[] = [];
  for (const d of selectDocuments(s, userId)) {
    if (d.source === 'allotment') continue;
    if (only && d.purchaseId && !only.has(d.purchaseId)) continue;
    if (only && !d.purchaseId && !propertyIds?.has(d.propertyId)) continue;
    const prop = s.properties[d.propertyId];
    const propName = prop ? (lang === 'bn' && prop.nameBn ? prop.nameBn : prop.name) : d.propertyId;
    if (d.source === 'property') {
      rows.push({ id: d.id, kind: 'property', title: d.title, context: propName, at: d.at, url: d.url, sizeKb: d.sizeKb, documentId: d.id });
      continue;
    }
    const unitLabel = d.purchaseId ? s.purchases[d.purchaseId]?.unitLabel ?? '' : '';
    const stepTitle = lang === 'bn' && d.stepTitleBn ? d.stepTitleBn : d.stepTitle;
    rows.push({
      id: d.id,
      kind: 'upload',
      title: d.title,
      context: [unitLabel, stepTitle].filter(Boolean).join(' · ') || propName,
      status: d.upload && !d.signature ? d.upload.status : undefined,
      at: d.at,
      url: d.url,
      purchaseId: d.purchaseId,
      stepId: d.stepId,
      awaitingSignature: d.status === 'awaiting_signature',
      signed: d.status === 'signed',
      documentId: d.id,
    });
  }
  return rows.sort((a, b) => Number(!!b.awaitingSignature) - Number(!!a.awaitingSignature) || b.at.localeCompare(a.at));
}
