// Permission gate for console actions. `mode="hide"` renders nothing for a
// role that lacks the permission; the default shows a short notice instead.

import type { ReactNode } from 'react';
import { Lock } from 'lucide-react';
import { useT } from '@/i18n/useT';
import { cn } from '@/lib/cn';
import type { Permission } from '@/data';
import { useStaff } from './useAdmin';

export interface RoleGateProps {
  permission: Permission | Permission[];
  /** Require all permissions (default) or any one of them. */
  match?: 'all' | 'any';
  children: ReactNode;
  mode?: 'message' | 'hide';
  fallback?: ReactNode;
  className?: string;
}

export function useCan(permission: Permission | Permission[], match: 'all' | 'any' = 'all'): boolean {
  const { can } = useStaff();
  const list = Array.isArray(permission) ? permission : [permission];
  return match === 'all' ? list.every((p) => can(p)) : list.some((p) => can(p));
}

export function RoleGate({ permission, match = 'all', children, mode = 'message', fallback, className }: RoleGateProps) {
  const { t } = useT();
  const { role } = useStaff();
  const allowed = useCan(permission, match);
  if (allowed) return <>{children}</>;
  if (mode === 'hide') return null;
  if (fallback !== undefined) return <>{fallback}</>;
  const list = Array.isArray(permission) ? permission : [permission];
  return (
    <div role="note" className={cn('flex items-start gap-2 rounded-md border border-line bg-surface-2/70 px-3 py-2 text-xs text-text-2', className)}>
      <Lock className="mt-0.5 size-3.5 shrink-0 text-text-3" aria-hidden />
      <span>
        {t('adminA.shared.noPermission', { role: role ? t(`admin.roles.${role}`) : t('adminA.shared.noRole'), permission: list.join(', ') })}
      </span>
    </div>
  );
}
