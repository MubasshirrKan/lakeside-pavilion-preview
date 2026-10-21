// Option lists for the KYC wizard. Labels are i18n keys under portalA.kyc.opts.*

import type { KycProfile, PayoutAccount } from '@/data/types';

export const OCCUPATIONS = ['salaried', 'business', 'professional', 'government', 'retired', 'student', 'homemaker', 'expatriate', 'other'] as const;
export type Occupation = (typeof OCCUPATIONS)[number];

export const INCOME_BANDS: NonNullable<KycProfile['incomeBand']>[] = ['<25k', '25-50k', '50-100k', '100-250k', '250k+'];

export const SOURCES_OF_FUNDS = ['salary', 'business_income', 'savings', 'remittance', 'inheritance', 'property_sale', 'investment_returns', 'other'] as const;
export type SourceOfFunds = (typeof SOURCES_OF_FUNDS)[number];

export const RELATIONS = ['spouse', 'son', 'daughter', 'father', 'mother', 'brother', 'sister', 'other'] as const;
export type Relation = (typeof RELATIONS)[number];

export const PAYOUT_TYPES: PayoutAccount['type'][] = ['bank', 'bkash', 'nagad', 'rocket', 'upay'];

export const BANKS = [
  'BRAC Bank',
  'Dutch-Bangla Bank',
  'Eastern Bank',
  'City Bank',
  'Prime Bank',
  'Islami Bank Bangladesh',
  'Standard Chartered Bangladesh',
  'HSBC Bangladesh',
  'Sonali Bank',
  'Janata Bank',
  'Agrani Bank',
  'Pubali Bank',
  'Mutual Trust Bank',
  'Bank Asia',
  'Dhaka Bank',
  'Southeast Bank',
  'United Commercial Bank',
  'Trust Bank',
  'Jamuna Bank',
  'Other',
];

/** Six questions; each option carries a score 1-4. Total 6-24 is mapped to 1-10. */
export interface RiskQuestion {
  id: string;
  options: { id: string; score: number }[];
}

export const RISK_QUESTIONS: RiskQuestion[] = [
  { id: 'horizon', options: [{ id: 'a', score: 1 }, { id: 'b', score: 2 }, { id: 'c', score: 3 }, { id: 'd', score: 4 }] },
  { id: 'experience', options: [{ id: 'a', score: 1 }, { id: 'b', score: 2 }, { id: 'c', score: 3 }, { id: 'd', score: 4 }] },
  { id: 'drop', options: [{ id: 'a', score: 1 }, { id: 'b', score: 2 }, { id: 'c', score: 3 }, { id: 'd', score: 4 }] },
  { id: 'portion', options: [{ id: 'a', score: 1 }, { id: 'b', score: 2 }, { id: 'c', score: 3 }, { id: 'd', score: 4 }] },
  { id: 'liquidity', options: [{ id: 'a', score: 1 }, { id: 'b', score: 2 }, { id: 'c', score: 3 }, { id: 'd', score: 4 }] },
  { id: 'goal', options: [{ id: 'a', score: 1 }, { id: 'b', score: 2 }, { id: 'c', score: 3 }, { id: 'd', score: 4 }] },
];

/** Map answers to a 1-10 score. */
export function riskScoreFrom(answers: Record<string, number>): number {
  const total = RISK_QUESTIONS.reduce((a, q) => a + (answers[q.id] ?? 0), 0);
  const min = RISK_QUESTIONS.length;
  const max = RISK_QUESTIONS.length * 4;
  return Math.max(1, Math.min(10, Math.round(1 + ((total - min) / (max - min)) * 9)));
}

export function riskBand(score: number): 'conservative' | 'balanced' | 'growth' {
  return score <= 4 ? 'conservative' : score <= 7 ? 'balanced' : 'growth';
}

// ---------- validation helpers ----------

export function isValidNid(nid: string): boolean {
  const d = nid.replace(/\D/g, '');
  return d.length === 10 || d.length === 13 || d.length === 17;
}

export function isValidPassport(p: string): boolean {
  return /^[A-Z0-9]{6,9}$/i.test(p.trim());
}

export function isValidBdMobile(phone: string): boolean {
  const d = phone.replace(/[^\d+]/g, '');
  return /^(\+8801|8801|01)[3-9]\d{8}$/.test(d);
}

export function isValidIntlPhone(phone: string): boolean {
  const d = phone.replace(/[^\d+]/g, '');
  return /^\+?\d{10,15}$/.test(d);
}

export function isValidEmail(email: string): boolean {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim());
}

export function isValidTin(tin: string): boolean {
  return /^\d{12}$/.test(tin.replace(/\D/g, ''));
}

export function isAdult(dobIso: string): boolean {
  if (!dobIso) return false;
  const dob = new Date(dobIso);
  if (Number.isNaN(dob.getTime())) return false;
  const now = new Date();
  const age = now.getFullYear() - dob.getFullYear() - (now < new Date(now.getFullYear(), dob.getMonth(), dob.getDate()) ? 1 : 0);
  return age >= 18 && age <= 110;
}

export function passwordStrength(pw: string): 0 | 1 | 2 | 3 | 4 {
  let s = 0;
  if (pw.length >= 8) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return s as 0 | 1 | 2 | 3 | 4;
}
