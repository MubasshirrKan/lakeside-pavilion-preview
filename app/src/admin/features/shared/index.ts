// Shared console pieces. Admin pages import from '@/admin/features/shared'.

export { useStaff, useFmt, useRunAction, useAudit, useMediaQuery, todayLocal, selectAudit, personName, propertyLabel, hoursSince, type StaffContext, type AdminFmt, type AuditFilter } from './useAdmin';
export { RoleGate, useCan, type RoleGateProps } from './RoleGate';
export { QueueTable, type QueueTableProps } from './QueueTable';
export { ReviewDrawer, DecisionPanel, type ReviewDrawerProps, type DecisionPanelProps, type DecisionOption, type DecisionTone } from './ReviewDrawer';
export { AuditTrail, AuditEntryRow, actionLabel, type AuditTrailProps } from './AuditTrail';
export { MakerCheckerBadge, makerCheckerState, type MakerCheckerBadgeProps, type MakerCheckerState } from './MakerCheckerBadge';
export { StatusChip, AgeBadge, SlaBar, NoteModal, PageLoading, Row, DetailList, InfoBanner, Flag, type NoteModalProps } from './bits';
