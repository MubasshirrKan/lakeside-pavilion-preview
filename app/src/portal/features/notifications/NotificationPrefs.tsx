import { Bell, Mail, MessageSquare } from 'lucide-react';
import { notifications, type User } from '@/data';
import { Card } from '@/components/ui/Card';
import { Switch } from '@/components/ui/Switch';
import { useT } from '@/i18n/useT';
import { useResult } from '../shared/usePortal';

export function NotificationPrefs({ user }: { user: User }) {
  const { t } = useT();
  const run = useResult();
  const set = (patch: Partial<User['notificationPrefs']>) => run(notifications.updatePreferences(user.id, patch), t('portalC.notifications.prefsSaved'));
  const rows = [
    { key: 'inApp' as const, icon: Bell, label: t('notifications.inApp'), hint: t('portalC.notifications.inAppHint') },
    { key: 'email' as const, icon: Mail, label: t('notifications.email'), hint: t('portalC.notifications.emailHint') },
    { key: 'sms' as const, icon: MessageSquare, label: t('notifications.sms'), hint: t('portalC.notifications.smsHint') },
  ];
  return (
    <Card as="section" aria-labelledby="notif-prefs">
      <h2 id="notif-prefs" className="font-display text-base font-semibold">
        {t('portalC.notifications.prefsTitle')}
      </h2>
      <p className="mt-1 text-sm text-text-3">{t('portalC.notifications.prefsHint')}</p>
      <ul className="mt-4 divide-y divide-line" role="list">
        {rows.map((r) => (
          <li key={r.key} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-md bg-surface-2 text-text-2">
              <r.icon className="size-4" aria-hidden />
            </span>
            <Switch className="flex-1" labelFirst checked={user.notificationPrefs[r.key]} onChange={(v) => set({ [r.key]: v })} label={r.label} description={r.hint} />
          </li>
        ))}
      </ul>
    </Card>
  );
}
