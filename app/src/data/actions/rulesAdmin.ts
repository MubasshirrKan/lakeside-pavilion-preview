// Versioned rule management: publish a new share-rules or affiliate-rules version.

import { currentAffiliateRules, currentShareRules } from '../rules.ts';
import { runTx, type Result, type Tx } from '../store.ts';
import type { AffiliateRules, ID, ShareRules } from '../types.ts';
import { audit, requireStaff } from './admin.ts';

export type ShareRulesPatch = Partial<Omit<ShareRules, 'version' | 'changedBy'>>;
export type AffiliateRulesPatch = Partial<Omit<AffiliateRules, 'version'>>;

export function validateShareRules(r: ShareRules): string[] {
  const errors: string[] = [];
  if (r.maturityMonths < 1 || r.maturityMonths > 60) errors.push('Maturity must be between 1 and 60 months.');
  if (r.minHoldDays < 0 || r.minHoldDays > r.maturityMonths * 31) errors.push('Minimum hold must be within the maturity period.');
  const tiers = [...r.penaltyTiers].sort((a, b) => a.fromDay - b.fromDay);
  for (let i = 0; i < tiers.length; i++) {
    const t = tiers[i];
    if (t.fromDay >= t.toDay) errors.push(`Penalty tier ${i + 1}: from-day must be before to-day.`);
    if (t.penaltyPct < 0 || t.penaltyPct > 50) errors.push(`Penalty tier ${i + 1}: percent must be 0-50.`);
    if (i > 0 && t.fromDay < tiers[i - 1].toDay) errors.push(`Penalty tiers ${i} and ${i + 1} overlap.`);
  }
  if (tiers.length && tiers[0].fromDay < r.minHoldDays) errors.push('First penalty tier cannot start before the minimum hold.');
  for (const w of r.buyBackWindows) {
    if (w.month < 1 || w.month > 12) errors.push('Buy-back window month must be 1-12.');
    if (w.days[0] < 1 || w.days[1] > 31 || w.days[0] > w.days[1]) errors.push('Buy-back window days are invalid.');
  }
  if (r.coolOffHours < 0 || r.coolOffHours > 168) errors.push('Cool-off must be 0-168 hours.');
  if (r.maxSharesPerInvestorPct <= 0 || r.maxSharesPerInvestorPct > 100) errors.push('Holding cap percent must be 1-100.');
  return errors;
}

export function validateAffiliateRules(r: AffiliateRules): string[] {
  const errors: string[] = [];
  if (r.inviterBonusPct < 0 || r.inviterBonusPct > 20) errors.push('Inviter bonus must be 0-20%.');
  if (r.inviteeBonusPct < 0 || r.inviteeBonusPct > 20) errors.push('Invitee bonus must be 0-20%.');
  if (r.capPerReferral < 0) errors.push('Cap cannot be negative.');
  if (!r.tiers.length) errors.push('At least one tier is required.');
  const sorted = [...r.tiers].sort((a, b) => a.minReferrals - b.minReferrals);
  if (sorted[0].minReferrals !== 0) errors.push('The first tier must start at 0 referrals.');
  for (const t of r.tiers) if (t.bonusMultiplier < 1 || t.bonusMultiplier > 5) errors.push(`${t.name}: multiplier must be 1-5.`);
  if (r.clawbackOnEarlyExitDays < 0 || r.clawbackOnEarlyExitDays > 730) errors.push('Clawback period must be 0-730 days.');
  return errors;
}

/** Publish a new share-rules version (append-only; the last entry is current). */
export function publishShareRules(actorId: ID, patch: ShareRulesPatch, note?: string): Result<ShareRules> {
  return runTx(
    'rules.publish',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'rules.publish');
      const current = currentShareRules(tx.s);
      const next: ShareRules = { ...current, ...patch, version: current.version + 1, effectiveFrom: patch.effectiveFrom ?? tx.now, changedBy: actorId, note: note ?? patch.note };
      const errors = validateShareRules(next);
      if (errors.length) tx.fail('INVALID', errors.join(' '));
      tx.setArray('shareRules', [...tx.s.shareRules, next]);
      audit.log(tx, { actorId, action: 'rules.publish', targetType: 'share_rules', targetId: `v${next.version}`, before: current, after: next, note });
      tx.push('news', { id: tx.id('news'), text: `Share rules v${next.version} published${note ? `: ${note}` : ''}.`, textBn: `শেয়ার নিয়ম সংস্করণ ${next.version} প্রকাশিত।`, source: 'admin', at: tx.now, importance: 'high' }, 'start');
      return next;
    },
    { actorId },
  );
}

export function publishAffiliateRules(actorId: ID, patch: AffiliateRulesPatch, note?: string): Result<AffiliateRules> {
  return runTx(
    'affiliate_rules.publish',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'rules.publish');
      const current = currentAffiliateRules(tx.s);
      const next: AffiliateRules = { ...current, ...patch, version: current.version + 1, effectiveFrom: patch.effectiveFrom ?? tx.now };
      const errors = validateAffiliateRules(next);
      if (errors.length) tx.fail('INVALID', errors.join(' '));
      tx.setArray('affiliateRules', [...tx.s.affiliateRules, next]);
      audit.log(tx, { actorId, action: 'affiliate_rules.publish', targetType: 'affiliate_rules', targetId: `v${next.version}`, before: current, after: next, note });
      return next;
    },
    { actorId },
  );
}
