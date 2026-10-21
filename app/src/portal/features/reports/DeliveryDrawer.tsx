import { Mail, MessageSquare } from 'lucide-react';
import { Badge, Drawer, EmptyState } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { usePlatform, type Report } from '@/data';
import { reportDeliveryLogs, useFmt } from '@/portal/lib/dataAdapterB';

/** Shows the rendered email and SMS written to the notification log for a report. */
export function DeliveryDrawer({ report, open, onClose }: { report?: Report; open: boolean; onClose: () => void }) {
  const { t } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const logs = report ? reportDeliveryLogs(s, report) : [];
  const email = logs.find((l) => l.channel === 'email');
  const sms = logs.find((l) => l.channel === 'sms');
  const inApp = logs.find((l) => l.channel === 'in_app');
  return (
    <Drawer open={open} onClose={onClose} title={t('portalB.reports.deliveryTitle')} description={report ? `${t(`reports.${report.kind}`)} · ${fmt.dateTime(report.generatedAt)}` : undefined} size="lg">
      {logs.length === 0 ? (
        <EmptyState size="sm" title={t('portalB.reports.noDelivery')} description={t('portalB.reports.noDeliveryHint')} />
      ) : (
        <div className="flex flex-col gap-5">
          <section>
            <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-text">
              <Mail className="size-4 text-brand" aria-hidden />
              {t('notifications.email')}
              {email ? <Badge tone="success" size="sm">{t(`status.${email.status}`)}</Badge> : <Badge tone="neutral" size="sm">{t('portalB.reports.notSent')}</Badge>}
            </h3>
            {email ? (
              <div className="overflow-hidden rounded-lg border border-line">
                <div className="border-b border-line bg-surface-2 px-4 py-2 text-xs text-text-3">
                  <p><span className="font-medium text-text-2">{t('portalB.reports.subject')}:</span> {email.subject}</p>
                  <p><span className="font-medium text-text-2">{t('portalB.reports.sentAt')}:</span> {fmt.dateTime(email.sentAt)}</p>
                </div>
                <pre className="whitespace-pre-wrap px-4 py-3 font-sans text-sm text-text">{email.body}</pre>
              </div>
            ) : (
              <p className="text-xs text-text-3">{t('portalB.reports.channelOff')}</p>
            )}
          </section>
          <section>
            <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-text">
              <MessageSquare className="size-4 text-brand" aria-hidden />
              {t('notifications.sms')}
              {sms ? <Badge tone="success" size="sm">{t(`status.${sms.status}`)}</Badge> : <Badge tone="neutral" size="sm">{t('portalB.reports.notSent')}</Badge>}
            </h3>
            {sms ? (
              <div className="max-w-xs rounded-2xl rounded-bl-sm bg-surface-2 px-4 py-2.5 text-sm text-text">
                <p>{sms.body}</p>
                <p className="mt-1 text-right text-2xs text-text-3">{fmt.dateTime(sms.sentAt)}</p>
              </div>
            ) : (
              <p className="text-xs text-text-3">{t('portalB.reports.channelOff')}</p>
            )}
            <p className="mt-2 text-xs text-text-3">{t('portalB.reports.smsPolicy')}</p>
          </section>
          {inApp && (
            <section>
              <h3 className="mb-1 text-sm font-semibold text-text">{t('notifications.inApp')}</h3>
              <p className="text-sm text-text-2">{inApp.subject}: {inApp.body}</p>
            </section>
          )}
        </div>
      )}
    </Drawer>
  );
}
