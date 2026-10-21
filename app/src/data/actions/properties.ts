// Properties CMS: create/update listings, milestone progress + photos, documents.

import { events } from '../../lib/events.ts';
import { LOCATION, MILESTONE_TEMPLATE } from '../seed-content.ts';
import { runTx, type Result, type Tx } from '../store.ts';
import type { ID, Milestone, Property, PropertyDocument } from '../types.ts';
import { audit, requireStaff } from './admin.ts';

export type PropertyInput = Partial<Omit<Property, 'id' | 'createdAt' | 'milestones' | 'documents'>> & Pick<Property, 'name' | 'type' | 'sharePrice' | 'totalShares'>;

function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

export function createProperty(actorId: ID, input: PropertyInput): Result<Property> {
  return runTx(
    'property.create',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'properties.manage');
      if (!input.name?.trim()) tx.fail('INVALID', 'Name is required.');
      if (!(input.sharePrice > 0) || !(input.totalShares > 0)) tx.fail('INVALID', 'Share price and total shares must be positive.');
      const slug = input.slug ?? slugify(input.name);
      if (Object.values(tx.s.properties).some((p) => p.slug === slug)) tx.fail('DUPLICATE', 'A property with this slug exists.');
      const id = `p-${slug}`;
      const property: Property = {
        id,
        slug,
        name: input.name,
        nameBn: input.nameBn,
        type: input.type,
        status: input.status ?? 'planning',
        headline: input.headline ?? '',
        description: input.description ?? '',
        location: input.location ?? LOCATION,
        images: input.images ?? [],
        viewer: input.viewer ?? { unit: input.type, vrAvailable: false },
        totalShares: input.totalShares,
        sharesAvailable: input.sharesAvailable ?? input.totalShares,
        sharePrice: input.sharePrice,
        buyBackPrice: input.buyBackPrice ?? Math.round(input.sharePrice * 0.97),
        minShares: input.minShares ?? 1,
        maxSharesPerInvestor: input.maxSharesPerInvestor ?? Math.floor(input.totalShares * 0.05),
        valuation: input.valuation ?? input.sharePrice * input.totalShares,
        valuationDate: input.valuationDate ?? tx.now,
        areaSqft: input.areaSqft ?? 0,
        floors: input.floors,
        amenities: input.amenities ?? [],
        milestones: MILESTONE_TEMPLATE.map((m) => ({ id: tx.id('ms'), name: m.name, weightPct: m.weightPct, progressPct: 0, photos: [] })),
        documents: [],
        tradingFrozen: input.tradingFrozen ?? true,
        createdAt: tx.now,
      };
      tx.put('properties', property);
      tx.setPriceHistory(id, [{ date: tx.now, sell: property.sharePrice, buyBack: property.buyBackPrice }]);
      audit.log(tx, { actorId, action: 'property.create', targetType: 'property', targetId: id, after: { name: property.name, sharePrice: property.sharePrice, totalShares: property.totalShares } });
      return property;
    },
    { actorId },
  );
}

export function updateProperty(actorId: ID, propertyId: ID, patch: Partial<Omit<Property, 'id' | 'createdAt' | 'milestones' | 'documents' | 'sharePrice' | 'buyBackPrice' | 'totalShares' | 'sharesAvailable' | 'tradingFrozen'>>): Result<Property> {
  return runTx(
    'property.update',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'properties.manage');
      const before = tx.s.properties[propertyId];
      if (!before) tx.fail('NOT_FOUND', 'Property not found.');
      const next = tx.patch('properties', propertyId, patch);
      audit.log(tx, { actorId, action: 'property.update', targetType: 'property', targetId: propertyId, before: Object.fromEntries(Object.keys(patch).map((k) => [k, (before as unknown as Record<string, unknown>)[k]])), after: patch });
      return next;
    },
    { actorId, targetId: propertyId },
  );
}

export function setPropertyStatus(actorId: ID, propertyId: ID, status: Property['status'], note?: string): Result<Property> {
  return runTx(
    'property.status',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'properties.manage');
      const before = tx.s.properties[propertyId];
      if (!before) tx.fail('NOT_FOUND', 'Property not found.');
      const next = tx.patch('properties', propertyId, { status });
      audit.log(tx, { actorId, action: 'property.status', targetType: 'property', targetId: propertyId, before: { status: before.status }, after: { status }, note });
      tx.push('news', { id: tx.id('news'), text: `${before.name} is now ${status.replace('_', ' ')}.`, source: 'property_management', propertyId, at: tx.now, importance: 'high' }, 'start');
      return next;
    },
    { actorId, targetId: propertyId },
  );
}

export interface MilestoneUpdate {
  progressPct?: number;
  photo?: { url: string; caption: string };
  note?: string;
}

/** Update milestone progress and/or add a site photo; emits a live milestone event and a news line. */
export function updateMilestone(actorId: ID, propertyId: ID, milestoneId: ID, update: MilestoneUpdate): Result<Milestone> {
  return runTx(
    'milestone.update',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'properties.manage');
      const p = tx.s.properties[propertyId];
      if (!p) tx.fail('NOT_FOUND', 'Property not found.');
      const idx = p.milestones.findIndex((m) => m.id === milestoneId);
      if (idx < 0) tx.fail('NOT_FOUND', 'Milestone not found.');
      const m = p.milestones[idx];
      const progressPct = update.progressPct === undefined ? m.progressPct : Math.max(0, Math.min(100, Math.round(update.progressPct)));
      if (progressPct < m.progressPct && !update.note?.trim()) tx.fail('NOTE_REQUIRED', 'Reducing progress needs a note.');
      const next: Milestone = {
        ...m,
        progressPct,
        startedAt: m.startedAt ?? (progressPct > 0 ? tx.now : undefined),
        completedAt: progressPct === 100 ? (m.completedAt ?? tx.now) : undefined,
        photos: update.photo ? [...m.photos, { ...update.photo, takenAt: tx.now }] : m.photos,
      };
      const milestones = p.milestones.map((x, i) => (i === idx ? next : x));
      tx.patch('properties', propertyId, { milestones });
      audit.log(tx, { actorId, action: 'milestone.update', targetType: 'property', targetId: propertyId, before: { milestone: m.name, progressPct: m.progressPct }, after: { progressPct, photo: update.photo?.url }, note: update.note });
      if (progressPct !== m.progressPct || update.photo) {
        tx.push('news', { id: tx.id('news'), text: update.photo && progressPct === m.progressPct ? `New site photo: ${m.name} (${p.name}).` : `${m.name} at ${progressPct}% on ${p.name}.`, source: 'property_management', propertyId, at: tx.now, importance: progressPct === 100 ? 'high' : 'normal' }, 'start');
        tx.defer(() => events.emit('live', { type: 'milestone', propertyId, milestoneId, progressPct }));
      }
      return next;
    },
    { actorId, targetId: propertyId },
  );
}

export function addPropertyDocument(actorId: ID, propertyId: ID, doc: Omit<PropertyDocument, 'id' | 'publishedAt'> & { publishedAt?: string }): Result<PropertyDocument> {
  return runTx(
    'property.document.add',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'properties.manage');
      const p = tx.s.properties[propertyId];
      if (!p) tx.fail('NOT_FOUND', 'Property not found.');
      const d: PropertyDocument = { ...doc, id: tx.id('doc'), publishedAt: doc.publishedAt ?? tx.now };
      tx.patch('properties', propertyId, { documents: [...p.documents, d] });
      audit.log(tx, { actorId, action: 'property.document.add', targetType: 'property', targetId: propertyId, after: { title: d.title, kind: d.kind, public: d.public } });
      return d;
    },
    { actorId, targetId: propertyId },
  );
}

export function updatePropertyDocument(actorId: ID, propertyId: ID, docId: ID, patch: Partial<Omit<PropertyDocument, 'id'>>): Result<PropertyDocument> {
  return runTx(
    'property.document.update',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'properties.manage');
      const p = tx.s.properties[propertyId];
      if (!p) tx.fail('NOT_FOUND', 'Property not found.');
      const d = p.documents.find((x) => x.id === docId);
      if (!d) tx.fail('NOT_FOUND', 'Document not found.');
      const next: PropertyDocument = { ...d, ...patch, id: d.id };
      tx.patch('properties', propertyId, { documents: p.documents.map((x) => (x.id === docId ? next : x)) });
      audit.log(tx, { actorId, action: 'property.document.update', targetType: 'property', targetId: propertyId, before: d, after: next });
      return next;
    },
    { actorId, targetId: propertyId },
  );
}

export function removePropertyDocument(actorId: ID, propertyId: ID, docId: ID): Result<void> {
  return runTx(
    'property.document.remove',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'properties.manage');
      const p = tx.s.properties[propertyId];
      if (!p) tx.fail('NOT_FOUND', 'Property not found.');
      tx.patch('properties', propertyId, { documents: p.documents.filter((x) => x.id !== docId) });
      audit.log(tx, { actorId, action: 'property.document.remove', targetType: 'property', targetId: propertyId, before: { docId } });
    },
    { actorId, targetId: propertyId },
  );
}

export function setPropertyImages(actorId: ID, propertyId: ID, images: string[]): Result<Property> {
  return runTx(
    'property.images',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'properties.manage');
      if (!tx.s.properties[propertyId]) tx.fail('NOT_FOUND', 'Property not found.');
      const next = tx.patch('properties', propertyId, { images });
      audit.log(tx, { actorId, action: 'property.images', targetType: 'property', targetId: propertyId, after: { count: images.length } });
      return next;
    },
    { actorId, targetId: propertyId },
  );
}
