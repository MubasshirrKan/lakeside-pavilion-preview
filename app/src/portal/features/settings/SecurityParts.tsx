import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, LogOut, Monitor, ShieldCheck, ShieldOff, Smartphone } from 'lucide-react';
import { auth, type User } from '@/data';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { ConfirmModal, Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { useT } from '@/i18n/useT';
import { signOut, useSession } from '@/lib/session';
import { QrCode } from '../shared/QrCode';
import { otpauthUrl, randomBase32Secret, verifyTotp } from '../shared/totp';
import { useFmt, useResult } from '../shared/usePortal';

// ---------- two-factor ----------

export function TwoFactorCard({ user }: { user: User }) {
  const { t } = useT();
  const run = useResult();
  const [setup, setSetup] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);
  const [secret, setSecret] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const start = () => {
    setSecret(randomBase32Secret());
    setCode('');
    setError(null);
    setSetup(true);
  };
  const url = useMemo(() => (secret ? otpauthUrl(t('app.name'), user.email, secret) : ''), [secret, user.email, t]);

  const confirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const ok = await verifyTotp(secret, code);
    setBusy(false);
    if (!ok) return setError(t('portalC.security.codeInvalid'));
    if (run(auth.setTwoFactor(user.id, true), t('portalC.security.enabled'))) setSetup(false);
  };
  const disable = () => {
    if (run(auth.setTwoFactor(user.id, false), t('portalC.security.disabled'))) setConfirmOff(false);
  };

  return (
    <Card as="section">
      <div className="flex items-start gap-3">
        <span className={`inline-flex size-10 shrink-0 items-center justify-center rounded-md ${user.twoFactor ? 'bg-success-soft text-success' : 'bg-warn-soft text-warn'}`}>
          {user.twoFactor ? <ShieldCheck className="size-5" aria-hidden /> : <ShieldOff className="size-5" aria-hidden />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-base font-semibold">{t('user.twoFactor')}</h2>
            <Badge tone={user.twoFactor ? 'success' : 'warn'} size="sm">
              {user.twoFactor ? t('portalC.security.on') : t('portalC.security.off')}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-text-3">{t('portalC.security.twoFactorHint')}</p>
        </div>
        {user.twoFactor ? (
          <Button variant="secondary" size="sm" onClick={() => setConfirmOff(true)}>
            {t('portalC.security.turnOff')}
          </Button>
        ) : (
          <Button size="sm" onClick={start}>
            {t('portalC.security.setUp')}
          </Button>
        )}
      </div>

      <Modal open={setup} onClose={() => setSetup(false)} title={t('portalC.security.setupTitle')} description={t('portalC.security.setupHint')} size="md">
        <form onSubmit={confirm} className="flex flex-col gap-4 pb-2">
          <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start">
            {url && <QrCode value={url} size={168} label={t('portalC.security.setupTitle')} className="border border-line p-1" />}
            <ol className="list-decimal space-y-2 pl-5 text-sm text-text-2">
              <li>{t('portalC.security.step1')}</li>
              <li>{t('portalC.security.step2')}</li>
              <li>{t('portalC.security.step3')}</li>
            </ol>
          </div>
          <div className="rounded-md bg-surface-2 p-3">
            <p className="text-xs text-text-3">{t('portalC.security.manualKey')}</p>
            <p className="mt-1 break-all font-mono text-sm tracking-wider">{secret.replace(/(.{4})/g, '$1 ').trim()}</p>
          </div>
          <Input
            label={t('portalC.security.enterCode')}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            error={error}
            className="font-mono text-lg tracking-[0.4em]"
            required
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setSetup(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" loading={busy} disabled={code.length !== 6}>
              {t('portalC.security.confirmEnable')}
            </Button>
          </div>
        </form>
      </Modal>
      <ConfirmModal open={confirmOff} onClose={() => setConfirmOff(false)} onConfirm={disable} title={t('portalC.security.turnOffTitle')} description={t('portalC.security.turnOffHint')} confirmLabel={t('portalC.security.turnOff')} danger />
    </Card>
  );
}

// ---------- devices ----------

function describeUa(ua: string): { browser: string; os: string; mobile: boolean } {
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) && !/Chrome/.test(ua) ? 'Safari' : /Firefox\//.test(ua) ? 'Firefox' : 'Browser';
  const os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : '';
  return { browser, os, mobile: /Mobi|Android|iPhone/.test(ua) };
}

export function DevicesCard() {
  const { t } = useT();
  const fmt = useFmt();
  const { session } = useSession();
  const ua = useMemo(() => describeUa(navigator.userAgent), []);
  const Icon = ua.mobile ? Smartphone : Monitor;
  return (
    <Card as="section">
      <h2 className="font-display text-base font-semibold">{t('portalC.security.devices')}</h2>
      <p className="mt-1 text-sm text-text-3">{t('portalC.security.devicesHint')}</p>
      <ul className="mt-4 divide-y divide-line" role="list">
        <li className="flex items-center gap-3 py-3">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-md bg-surface-2 text-text-2">
            <Icon className="size-4" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
              {ua.browser}
              {ua.os ? ` · ${ua.os}` : ''}
              <Badge tone="success" size="sm" dot>
                {t('portalC.security.thisDevice')}
              </Badge>
            </p>
            <p className="text-xs text-text-3">
              {t('portalC.security.signedInAt')}: {session?.signedInAt ? fmt.dateTime(session.signedInAt) : '—'}
            </p>
          </div>
        </li>
      </ul>
    </Card>
  );
}

// ---------- password ----------

export function ChangePasswordCard() {
  const { t } = useT();
  const toast = useToast();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const strength = useMemo(() => {
    let s = 0;
    if (next.length >= 8) s++;
    if (/[A-Z]/.test(next) && /[a-z]/.test(next)) s++;
    if (/\d/.test(next)) s++;
    if (/[^A-Za-z0-9]/.test(next)) s++;
    return s;
  }, [next]);
  useEffect(() => setError(null), [current, next, confirm]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!current) return setError(t('portalC.security.currentRequired'));
    if (next.length < 8) return setError(t('portalC.security.tooShort'));
    if (next !== confirm) return setError(t('portalC.security.mismatch'));
    if (next === current) return setError(t('portalC.security.sameAsOld'));
    toast.success(t('portalC.security.passwordUpdated'), t('portalC.security.passwordUpdatedHint'));
    setCurrent('');
    setNext('');
    setConfirm('');
  };
  const bars = [0, 1, 2, 3];
  return (
    <Card as="section">
      <h2 className="flex items-center gap-2 font-display text-base font-semibold">
        <KeyRound className="size-4 text-brand" aria-hidden />
        {t('portalC.security.changePassword')}
      </h2>
      <form onSubmit={submit} className="mt-4 flex flex-col gap-3">
        <Input label={t('portalC.security.currentPassword')} type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
        <Input label={t('portalC.security.newPassword')} type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required minLength={8} hint={t('portalC.security.passwordHint')} />
        <div className="flex gap-1" aria-hidden>
          {bars.map((i) => (
            <span key={i} className={`h-1 flex-1 rounded-pill ${i < strength ? (strength <= 1 ? 'bg-danger' : strength === 2 ? 'bg-warn' : 'bg-success') : 'bg-surface-3'}`} />
          ))}
        </div>
        <Input label={t('portalC.security.confirmPassword')} type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required error={error} />
        <div className="flex justify-end">
          <Button type="submit" variant="secondary">
            {t('portalC.security.updatePassword')}
          </Button>
        </div>
      </form>
    </Card>
  );
}

// ---------- logout everywhere ----------

export function LogoutEverywhereCard() {
  const { t } = useT();
  const navigate = useNavigate();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const doLogout = () => {
    auth.logout('all');
    signOut();
    toast.info(t('portalC.security.loggedOutAll'));
    navigate('/login', { replace: true });
  };
  return (
    <Card as="section" className="border-danger/30">
      <div className="flex items-start gap-3">
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-danger-soft text-danger">
          <LogOut className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-base font-semibold">{t('portalC.security.logoutAll')}</h2>
          <p className="mt-1 text-sm text-text-3">{t('portalC.security.logoutAllHint')}</p>
        </div>
        <Button variant="danger" size="sm" onClick={() => setOpen(true)}>
          {t('portalC.security.logoutAll')}
        </Button>
      </div>
      <ConfirmModal open={open} onClose={() => setOpen(false)} onConfirm={doLogout} title={t('portalC.security.logoutAll')} description={t('portalC.security.logoutAllConfirm')} confirmLabel={t('auth.logout')} danger />
    </Card>
  );
}
