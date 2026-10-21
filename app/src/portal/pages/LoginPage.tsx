import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Building2, ShieldCheck, Wallet } from 'lucide-react';
import { AuthShell } from '@/components/layout/AuthShell';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { SITE_URL } from '@/lib/config';
import { STAFF_ACCOUNTS } from '@/lib/session';
import { useToast } from '@/components/ui/Toast';
import { useT } from '@/i18n/useT';
import type { UserRole } from '@/data/types';
import { auth } from '@/data';
import { enterAs, enterDemo, loginWithPhone, requestOtp, useDataReady, userByPhone } from '@/portal/lib/dataAdapter';
import { OtpStep } from '@/portal/features/auth/OtpStep';
import { isValidIntlPhone } from '@/portal/features/kyc/kycOptions';

type Stage = 'phone' | 'otp';

export default function LoginPage() {
  const { t } = useT();
  const navigate = useNavigate();
  const toast = useToast();
  const location = useLocation() as { state?: { from?: string } };
  const ready = useDataReady();
  const [stage, setStage] = useState<Stage>('phone');
  const [phone, setPhone] = useState('');
  const [phoneError, setPhoneError] = useState<string | undefined>();
  const [devCode, setDevCode] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [staffId, setStaffId] = useState(STAFF_ACCOUNTS[0].userId);

  const go = (role: UserRole) => {
    const from = location.state?.from;
    navigate(role === 'admin' ? '/admin' : from && from !== '/login' && from !== '/register' ? from : role === 'owner' ? '/owner' : '/', { replace: true });
  };

  const enter = (role: UserRole) => {
    const r = enterDemo(role);
    if (!r.ok) {
      toast.error(t('common.errorTitle'), r.error);
      return;
    }
    go(r.user.role);
  };

  /** Staff picker: signs in with the real staff id so permissions and the data-layer actor match the role. */
  const enterStaff = () => {
    const r = enterAs(staffId);
    if (!r.ok) {
      toast.error(t('common.errorTitle'), r.error);
      return;
    }
    toast.success(t('portalA.auth.signedIn', { name: r.user.name }));
    navigate('/admin', { replace: true });
  };

  const sendCode = () => {
    setPhoneError(undefined);
    if (!isValidIntlPhone(phone)) {
      setPhoneError(t('portalA.auth.invalidPhone'));
      return;
    }
    if (!userByPhone(phone)) {
      setPhoneError(t('portalA.auth.noAccountForPhone'));
      return;
    }
    const res = requestOtp(phone);
    if (!res.ok) {
      setPhoneError(res.error);
      return;
    }
    setDevCode(auth.otpCodeFor(phone));
    setStage('otp');
    toast.info(t('portalA.auth.codeSent'));
  };

  const verify = (code: string): string | undefined => {
    setBusy(true);
    const r = loginWithPhone(phone, code);
    setBusy(false);
    if (!r.ok) return r.code === 'INVALID_OTP' ? t('portalA.auth.invalidCode') : r.error;
    toast.success(t('portalA.auth.signedIn', { name: r.user.name }));
    go(r.user.role);
    return undefined;
  };

  return (
    <AuthShell
      title={t('auth.welcomeBack')}
      subtitle={t('auth.subtitle')}
      footer={
        <span className="flex flex-col items-center gap-2">
          <span>
            {t('auth.noAccount')}{' '}
            <Link to="/register" className="font-medium">
              {t('auth.register')}
            </Link>
          </span>
          <a href={SITE_URL} className="inline-flex items-center gap-1.5 text-xs font-medium text-text-3 hover:text-text">
            <ArrowLeft className="size-3.5" aria-hidden />
            {t('auth.backToSite')}
          </a>
        </span>
      }
    >
      {stage === 'phone' ? (
        <form
          className="flex flex-col gap-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            sendCode();
          }}
        >
          <Input
            label={t('auth.phone')}
            type="tel"
            inputMode="tel"
            placeholder="+8801XXXXXXXXX"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              setPhoneError(undefined);
            }}
            autoComplete="tel"
            error={phoneError}
            hint={t('portalA.auth.phoneHint')}
            required
          />
          <Button type="submit" size="lg" fullWidth disabled={!ready} loading={!ready}>
            {t('auth.sendOtp')}
          </Button>
        </form>
      ) : (
        <OtpStep phone={phone} devCode={devCode} busy={busy} onVerify={verify} onResend={() => void requestOtp(phone)} onChangePhone={() => setStage('phone')} />
      )}

      <div className="my-6 flex items-center gap-3 text-2xs uppercase tracking-wider text-text-3">
        <span className="h-px flex-1 bg-line" />
        {t('user.devSwitcher')}
        <span className="h-px flex-1 bg-line" />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Button variant="secondary" icon={<Wallet />} disabled={!ready} onClick={() => enter('investor')}>
          {t('user.roles.investor')}
        </Button>
        <Button variant="secondary" icon={<Building2 />} disabled={!ready} onClick={() => enter('owner')}>
          {t('user.roles.owner')}
        </Button>
        <Button variant="secondary" icon={<ShieldCheck />} disabled={!ready} onClick={() => enter('admin')}>
          {t('user.roles.admin')}
        </Button>
      </div>

      <div className="mt-5 rounded-lg border border-line bg-surface-2/60 p-3" data-testid="staff-picker">
        <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-text-3">{t('auth.staffPicker')}</p>
        <p className="mt-0.5 text-xs text-text-3">{t('auth.staffPickerHint')}</p>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Select
              aria-label={t('auth.staffPicker')}
              size="sm"
              value={staffId}
              onChange={(v) => setStaffId(v)}
              options={STAFF_ACCOUNTS.map((s) => ({ value: s.userId, label: `${s.name} — ${t(`admin.roles.${s.adminRole}`)} (${s.userId})` }))}
            />
          </div>
          <Button variant="primary" size="sm" icon={<ShieldCheck />} disabled={!ready} onClick={enterStaff}>
            {t('app.console')}
          </Button>
        </div>
      </div>
    </AuthShell>
  );
}
