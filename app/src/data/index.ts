// Public surface of the data layer. Portal/admin/AI agents import from '@/data'.

export * from './types.ts';

// state & persistence
export { useStore, getState, getSession, runTx, ok, err, TxError, currentUser, currentStaff, roleOf, ALL_ADMIN_ROLES, EMPTY_STATE } from './store.ts';
export type { RootStore, Session, Result, Tx, TxOptions, CommitSource, RecordKeys, ArrayKeys } from './store.ts';
export { boot, resetToSeed, flush, scheduleSave, isPersistAvailable, serializedSize, TAB_ID } from './persist.ts';

// seed
export { seedState, stateCounts, SCHEMA_VERSION, DEFAULT_SEED, DEMO_IDS, PAYMENT_METHODS } from './seed.ts';
export type { SeedOptions } from './seed.ts';
export { PROPERTY_SPECS, MILESTONE_TEMPLATE, PAPERWORK_TEMPLATE, TEMPLATE_SPECS, NEWS_POOL, LOCATION, PURBACHAL_TRAVEL } from './seed-content.ts';
export type { PropertySpec, PaperworkStepSpec, TemplateSpec, NewsLine } from './seed-content.ts';

// rules & formatting
export * from './rules.ts';
export * from './format.ts';

// selectors + hooks
export * from './selectors.ts';

// live engine
export { engine, start as startEngine, stop as stopEngine, setSpeed as setEngineSpeed, step as engineStep, status as engineStatus } from './engine.ts';
export type { EngineStatus } from './engine.ts';

// events
export { events, createEmitter } from '../lib/events.ts';
export type { AppEvents, Emitter, Listener } from '../lib/events.ts';
export { newId, referenceCode, randomToken } from '../lib/id.ts';

// actions (namespaced to avoid name clashes; also re-exported flat where unambiguous)
export * as auth from './actions/auth.ts';
export * as kyc from './actions/kyc.ts';
export * as orders from './actions/orders.ts';
export * as payments from './actions/payments.ts';
export * as trading from './actions/trading.ts';
export * as pricing from './actions/pricing.ts';
export * as paymentConfirmations from './actions/paymentConfirmations.ts';
export * as rulesAdmin from './actions/rulesAdmin.ts';
export * as properties from './actions/properties.ts';
export * as paperwork from './actions/paperwork.ts';
export * as purchases from './actions/purchases.ts';
export * as owner from './actions/owner.ts';
export * as affiliate from './actions/affiliate.ts';
export * as community from './actions/community.ts';
export * as leads from './actions/leads.ts';
export * as notifications from './actions/notifications.ts';
export * as reports from './actions/reports.ts';
export * as tickets from './actions/tickets.ts';
export * as admin from './actions/admin.ts';

export { audit, can, permissionsOf, requireStaff, requireUser } from './actions/admin.ts';
export type { Permission } from './actions/admin.ts';
export { notify, sendNotification, renderTemplate } from './actions/notifications.ts';
export { PAYMENT_METHOD_INFO } from './actions/payments.ts';
export { previewLines, holdingsCap } from './actions/orders.ts';
export type { CapInfo } from './actions/orders.ts';
export type { SignDocumentInput } from './actions/paperwork.ts';
export type { BookUnitInput } from './actions/purchases.ts';
export { deriveUnitsForProperty, deriveAllUnits, normaliseUnitLabel, unitIdFor, unitStatusForPurchase, UNIT_PLAN } from './units.ts';
export { previewSellBack } from './actions/trading.ts';
export { validateKyc } from './actions/kyc.ts';
export { buildReportData, toCsv, toHtml, REPORT_TITLES } from './actions/reports.ts';
export type { ReportData, ReportRow, GeneratedReport } from './actions/reports.ts';

import { boot } from './persist.ts';
import { start as startEngine, setSpeed } from './engine.ts';
import { useStore } from './store.ts';
import { settingsOf } from './rules.ts';

/**
 * One-call bootstrap for main.tsx: load state (IndexedDB or seed), then start the
 * live engine if enabled in settings. Resolves when the store is ready.
 */
export async function initData(options: { engine?: boolean } = {}): Promise<void> {
  const state = await boot();
  const settings = settingsOf(state);
  const enabled = options.engine ?? settings.engine.enabled;
  if (enabled && typeof window !== 'undefined') {
    setSpeed(settings.engine.speed);
    startEngine();
  }
  void useStore;
}
