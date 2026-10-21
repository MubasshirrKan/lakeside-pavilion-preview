// Leaderboard controls: enable/disable, list size, per-user hide, preview.

import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, EyeOff, Minus, Trophy, UserX } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Avatar, Badge, Button, NumberField, Switch } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { admin as adminApi, settingsOf, useLeaderboard, usePlatform } from '@/data';
import { AuditTrail, InfoBanner, PageGate, RoleGate, Section, Stat, UserPicker, displayName, useActor, useFmt, useRunAction } from '../sharedB';

export function LeaderboardControls() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const settings = settingsOf(s);
  const { actorId, can } = useActor();
  const run = useRunAction();
  const manage = can('leaderboard.manage');
  const rows = useLeaderboard(settings.leaderboard.size);
  const [size, setSize] = useState<number | null>(settings.leaderboard.size);
  const [pick, setPick] = useState<string | undefined>();
  const optedOut = useMemo(() => Object.values(s.users).filter((u) => u.leaderboardOptOut), [s.users]);

  return (
    <PageGate permission="leaderboard.manage" title={t('admin.leaderboard')}>
      <PageHeader title={t('admin.leaderboard')} subtitle={t('adminB.leaderboard.subtitle')} meta={<Badge tone={settings.leaderboard.enabled ? 'success' : 'danger'} size="sm" dot>{settings.leaderboard.enabled ? t('adminB.leaderboard.on') : t('adminB.leaderboard.off')}</Badge>} />
      {!manage && <InfoBanner tone="warn" className="mb-4">{t('adminB.shared.readOnly')}</InfoBanner>}
      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <div className="flex flex-col gap-4">
          <Section title={t('adminB.leaderboard.controls')}>
            <Switch checked={settings.leaderboard.enabled} disabled={!manage} onChange={(v) => run(adminApi.setLeaderboardEnabled(actorId, v), { title: v ? t('adminB.leaderboard.enabled') : t('adminB.leaderboard.disabled') })} label={t('adminB.leaderboard.enableLabel')} description={t('adminB.leaderboard.enableHint')} />
            <RoleGate permission="settings.manage" fallback={<p className="text-xs text-text-3">{t('adminB.leaderboard.sizeLocked', { n: fmt.num(settings.leaderboard.size) })}</p>}>
              <div className="flex items-end gap-2">
                <NumberField label={t('adminB.leaderboard.size')} value={size} onChange={setSize} min={5} max={200} stepper wrapperClassName="flex-1" />
                <Button size="md" variant="secondary" disabled={!size || size === settings.leaderboard.size} onClick={() => run(adminApi.updateSettings(actorId, { leaderboard: { size: size ?? settings.leaderboard.size } }, 'Leaderboard size'), { title: t('adminB.leaderboard.sizeSaved') })}>{t('common.save')}</Button>
              </div>
            </RoleGate>
            <InfoBanner tone="info">{t('leaderboard.privacy')}</InfoBanner>
          </Section>
          <Section title={t('adminB.leaderboard.hideUser')} subtitle={t('adminB.leaderboard.hideHint')} icon={<EyeOff className="size-4" />}>
            <UserPicker value={pick} onChange={(id) => setPick(id)} filter={(u) => u.registrationStatus === 'approved'} disabled={!manage} />
            <Button icon={<EyeOff />} disabled={!manage || !pick || settings.leaderboard.hiddenUserIds.includes(pick)} onClick={() => {
              if (!pick) return;
              const res = run(adminApi.setLeaderboardVisibility(actorId, pick, true), { title: t('adminB.leaderboard.userHidden') });
              if (res !== undefined) setPick(undefined);
            }}>
              {t('adminB.leaderboard.hide')}
            </Button>
            <ul className="flex flex-col divide-y divide-line">
              {settings.leaderboard.hiddenUserIds.length === 0 && <li className="py-2 text-xs text-text-3">{t('adminB.leaderboard.noneHidden')}</li>}
              {settings.leaderboard.hiddenUserIds.map((id) => {
                const u = s.users[id];
                return (
                  <li key={id} className="flex items-center gap-2 py-2">
                    <Avatar name={u?.name ?? id} src={u?.avatarUrl} size="xs" />
                    <span className="min-w-0 flex-1 truncate text-sm">{displayName(u, lang)}</span>
                    <Button size="xs" variant="ghost" disabled={!manage} onClick={() => run(adminApi.setLeaderboardVisibility(actorId, id, false), { title: t('adminB.leaderboard.userUnhidden') })}>{t('adminB.leaderboard.unhide')}</Button>
                  </li>
                );
              })}
            </ul>
          </Section>
          <Section title={t('adminB.leaderboard.optOuts', { n: fmt.num(optedOut.length) })} subtitle={t('adminB.leaderboard.optOutsHint')} icon={<UserX className="size-4" />}>
            <ul className="flex max-h-48 flex-col gap-1 overflow-auto text-sm">
              {optedOut.length === 0 && <li className="text-xs text-text-3">{t('common.noResults')}</li>}
              {optedOut.slice(0, 50).map((u) => (
                <li key={u.id} className="flex items-center gap-2">
                  <Avatar name={u.name} src={u.avatarUrl} size="xs" />
                  <span className="truncate">{displayName(u, lang)}</span>
                </li>
              ))}
            </ul>
          </Section>
        </div>
        <div className="flex flex-col gap-6">
          <Section title={t('adminB.leaderboard.preview')} subtitle={t('adminB.leaderboard.previewHint')} icon={<Trophy className="size-4" />}>
            <div className="grid grid-cols-3 gap-2">
              <Stat label={t('adminB.leaderboard.listed')} value={fmt.num(rows.length)} />
              <Stat label={t('adminB.leaderboard.hidden')} value={fmt.num(settings.leaderboard.hiddenUserIds.length)} />
              <Stat label={t('adminB.leaderboard.optedOut')} value={fmt.num(optedOut.length)} />
            </div>
            {!settings.leaderboard.enabled && <InfoBanner tone="warn">{t('adminB.leaderboard.disabledNote')}</InfoBanner>}
            <ol className="divide-y divide-line">
              {rows.map((r) => (
                <li key={r.userId} className="flex items-center gap-3 py-2">
                  <span className="w-8 tabular text-sm font-semibold text-text-2">{fmt.num(r.rank)}</span>
                  <Avatar name={r.name} src={r.avatarUrl} size="sm" />
                  <span className="min-w-0 flex-1 truncate text-sm text-text">{r.name}</span>
                  <span className={`inline-flex items-center gap-1 tabular text-xs ${r.delta > 0 ? 'text-up' : r.delta < 0 ? 'text-down' : 'text-text-3'}`}>
                    {r.delta > 0 ? <ArrowUp className="size-3" /> : r.delta < 0 ? <ArrowDown className="size-3" /> : <Minus className="size-3" />}
                    {r.delta !== 0 ? fmt.num(Math.abs(r.delta)) : ''}
                  </span>
                  <Button size="xs" variant="ghost" iconOnly icon={<EyeOff />} aria-label={t('adminB.leaderboard.hide')} disabled={!manage} onClick={() => run(adminApi.setLeaderboardVisibility(actorId, r.userId, true), { title: t('adminB.leaderboard.userHidden') })} />
                </li>
              ))}
            </ol>
          </Section>
          <AuditTrail actionPrefix="leaderboard." initial={6} compact />
        </div>
      </div>
    </PageGate>
  );
}
