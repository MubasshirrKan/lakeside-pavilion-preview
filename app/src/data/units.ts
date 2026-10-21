// Unit inventory helpers: a deterministic unit plan per property (used by the
// seed and as a fallback when a snapshot has no `units` collection) and the
// purchase <-> unit status sync used by the purchase/paperwork actions.

import type { Tx } from './store.ts';
import type { ID, Money, PermanentPurchase, PlatformState, Property, Unit, UnitStatus } from './types.ts';

interface UnitPlan {
  tower: string;
  kind: string;
  levels: number[];
  unitsPerLevel: number;
  baseSqft: number;
  pricePerSqft: Money;
  levelPremiumPct: number;
}

/** Properties sold as whole units; everything else is shares only. */
export const UNIT_PLAN: Record<string, UnitPlan | undefined> = {
  'p-suites-a': { tower: 'Tower A', kind: 'Suite', levels: [5, 8, 12, 15], unitsPerLevel: 3, baseSqft: 420, pricePerSqft: 52_000, levelPremiumPct: 1.2 },
  'p-apartments-b': { tower: 'Tower B', kind: 'Apartment', levels: [4, 9, 11, 14], unitsPerLevel: 3, baseSqft: 980, pricePerSqft: 31_000, levelPremiumPct: 1.0 },
  'p-retail': { tower: 'Podium', kind: 'Unit R-', levels: [1, 2, 3], unitsPerLevel: 2, baseSqft: 650, pricePerSqft: 28_000, levelPremiumPct: -2.5 },
};

/** Normalise a unit label so "Tower A, Level 12, Suite 1204" and "Tower A · Level 12 · Suite 1204" compare equal. */
export function normaliseUnitLabel(label: string): string {
  return label.replace(/\s*[,·|]\s*/g, '|').replace(/\s+/g, ' ').trim().toLowerCase();
}

export function unitIdFor(propertyId: ID, label: string): ID {
  return `inv-${propertyId}-${normaliseUnitLabel(label).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
}

/** Status a purchase implies for its unit (undefined = purchase does not hold the unit). */
export function unitStatusForPurchase(p: Pick<PermanentPurchase, 'status'>): UnitStatus | undefined {
  if (p.status === 'cancelled') return undefined;
  if (p.status === 'registered' || p.status === 'handed_over') return 'sold';
  return 'booked';
}

function parseLevel(label: string): number | undefined {
  const m = /level\s*(\d+)/i.exec(label);
  return m ? Number(m[1]) : undefined;
}

/**
 * Deterministic inventory for a property: the planned units, plus one entry for
 * any live purchase whose label is not in the plan, with booked/sold status taken
 * from the purchases.
 */
export function deriveUnitsForProperty(property: Pick<Property, 'id'>, purchases: PermanentPurchase[]): Unit[] {
  const plan = UNIT_PLAN[property.id];
  const out: Unit[] = [];
  const byLabel = new Map<string, PermanentPurchase>();
  for (const pp of purchases) {
    if (pp.propertyId !== property.id || pp.status === 'cancelled') continue;
    byLabel.set(normaliseUnitLabel(pp.unitLabel), pp);
  }
  if (plan) {
    plan.levels.forEach((level, i) => {
      for (let j = 0; j < plan.unitsPerLevel; j++) {
        const retail = property.id === 'p-retail';
        const num = retail ? `${level}${String(4 + j * 8).padStart(2, '0')}` : `${level}${String(2 + j * 5).padStart(2, '0')}`;
        const kindLabel = retail ? `${plan.kind}${num}` : `${plan.kind} ${num}`;
        const levelLabel = retail ? `Podium Level ${level}` : `Level ${level}`;
        const parts = retail ? [levelLabel, kindLabel] : [plan.tower, levelLabel, kindLabel];
        const label = parts.join(', ');
        const areaSqft = Math.round(plan.baseSqft * (1 + ((i + j) % 2) * 0.18));
        const premium = 1 + (plan.levelPremiumPct * level) / 100;
        const price = Math.round((areaSqft * plan.pricePerSqft * premium) / 10_000) * 10_000;
        const pp = byLabel.get(normaliseUnitLabel(label));
        out.push({
          id: unitIdFor(property.id, label),
          propertyId: property.id,
          label,
          tower: plan.tower,
          level,
          areaSqft,
          price: pp?.price ?? price,
          status: pp ? (unitStatusForPurchase(pp) ?? 'available') : 'available',
          purchaseId: pp?.id,
          view: (i + j) % 3 === 0 ? 'lake' : (i + j) % 3 === 1 ? 'city' : 'garden',
        });
      }
    });
  }
  const known = new Set(out.map((u) => normaliseUnitLabel(u.label)));
  for (const [key, pp] of byLabel) {
    if (known.has(key)) continue;
    const pricePerSqft = plan?.pricePerSqft ?? 40_000;
    out.push({
      id: unitIdFor(property.id, pp.unitLabel),
      propertyId: property.id,
      label: pp.unitLabel,
      tower: plan?.tower,
      level: parseLevel(pp.unitLabel),
      areaSqft: Math.max(300, Math.round(pp.price / pricePerSqft / 10) * 10),
      price: pp.price,
      status: unitStatusForPurchase(pp) ?? 'available',
      purchaseId: pp.id,
    });
  }
  return out.sort((a, b) => (a.level ?? 0) - (b.level ?? 0) || a.label.localeCompare(b.label));
}

/** Build the whole `units` collection for a state (seed, migration, fallback). */
export function deriveAllUnits(s: Pick<PlatformState, 'properties' | 'purchases'>): Record<ID, Unit> {
  const purchases = Object.values(s.purchases);
  const out: Record<ID, Unit> = {};
  for (const p of Object.values(s.properties)) for (const u of deriveUnitsForProperty(p, purchases)) out[u.id] = u;
  return out;
}

/** Find the inventory unit a purchase refers to (by id or label). */
export function findUnitForPurchase(s: Pick<PlatformState, 'units'>, pp: Pick<PermanentPurchase, 'id' | 'propertyId' | 'unitLabel'>): Unit | undefined {
  const units = s.units;
  if (!units) return undefined;
  const byId = units[unitIdFor(pp.propertyId, pp.unitLabel)];
  if (byId) return byId;
  const key = normaliseUnitLabel(pp.unitLabel);
  return Object.values(units).find((u) => u.purchaseId === pp.id) ?? Object.values(units).find((u) => u.propertyId === pp.propertyId && normaliseUnitLabel(u.label) === key);
}

/**
 * Keep the unit's status in line with its purchase (booked / sold / released on
 * cancellation). Creates the unit when the snapshot has an inventory but this
 * label is not in it. No-op when the snapshot has no `units` collection.
 */
export function syncUnitForPurchase(tx: Tx, pp: PermanentPurchase): Unit | undefined {
  if (!tx.s.units) return undefined;
  const status = unitStatusForPurchase(pp);
  const existing = findUnitForPurchase(tx.s, pp);
  if (existing) {
    if (!status) {
      if (existing.purchaseId === pp.id) return tx.patch('units', existing.id, { status: 'available', purchaseId: undefined });
      return existing;
    }
    return tx.patch('units', existing.id, { status, purchaseId: pp.id, price: existing.price || pp.price });
  }
  if (!status) return undefined;
  const plan = UNIT_PLAN[pp.propertyId];
  const unit: Unit = {
    id: unitIdFor(pp.propertyId, pp.unitLabel),
    propertyId: pp.propertyId,
    label: pp.unitLabel,
    tower: plan?.tower,
    level: parseLevel(pp.unitLabel),
    areaSqft: Math.max(300, Math.round(pp.price / (plan?.pricePerSqft ?? 40_000) / 10) * 10),
    price: pp.price,
    status,
    purchaseId: pp.id,
  };
  return tx.put('units', unit);
}
