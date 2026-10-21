// Admin agent B: re-exports of the shared console pieces plus B-specific helpers.

export { useStaff, useFmt, useRunAction, useAudit, selectAudit, personName, propertyLabel, hoursSince, type AuditFilter, type AdminFmt } from '../shared/useAdmin';
export { RoleGate, useCan } from '../shared/RoleGate';
export { QueueTable, type QueueTableProps } from '../shared/QueueTable';
export { ReviewDrawer, DecisionPanel, type DecisionOption } from '../shared/ReviewDrawer';
export { AuditTrail, AuditEntryRow, actionLabel } from '../shared/AuditTrail';
export { StatusChip, AgeBadge, SlaBar, NoteModal, PageLoading, Row, DetailList, InfoBanner, Flag } from '../shared/bits';
export * from './helpers';
export { UserPicker, type UserPickerProps } from './UserPicker';
