import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { AuthShell } from '@/components/layout/AuthShell';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ProgressBar } from '@/components/ui/ProgressRing';
import { SkeletonCard } from '@/components/ui/Skeleton';
import { Stepper, type StepperStep } from '@/components/ui/Stepper';
import { useToast } from '@/components/ui/Toast';
import { useT } from '@/i18n/useT';
import { auth } from '@/data';
import { OtpStep } from '@/portal/features/auth/OtpStep';
import { StepAccount } from '@/portal/features/kyc/StepAccount';
import { KYC_STEPS, KycWizard } from '@/portal/features/kyc/KycWizard';
import { SubmittedScreen } from '@/portal/features/kyc/SubmittedScreen';
import { isValidIntlPhone, isValidBdMobile } from '@/portal/features/kyc/kycOptions';
import { requestOtp, useDataReady, usePortalUser, userByPhone } from '@/portal/lib/dataAdapter';
import { WIZARD_STEPS, getPendingRegistration, savePendingRegistration, useKycDraft, type WizardStepId } from '@/portal/lib/kycDraft';
import { captureAcquisition } from '@/lib/acquisition';

type PreStage = 'phone' | 'otp' | 'account';

export default function RegisterPage() {
  const { t } = useT();
  const toast = useToast();
  const ready = useDataReady();
  const user = usePortalUser();
  const { draft, update } = useKycDraft(user?.id);

  // ---- landing attribution (?ref=&utm_*) kept for the whole wizard ----
  useEffect(() => {
    captureAcquisition();
  }, []);

  // ---- pre-account stages ----
  const pending = useMemo(() => getPendingRegistration(), []);
  const [pre, setPre] = useState<PreStage>(pending?.phoneVerifiedAt ? 'account' : 'phone');
  const [phone, setPhone] = useState(pending?.phone ?? '');
  const [phoneError, setPhoneError] = useState<string | undefined>();
  const [devCode, setDevCode] = useState<string | undefined>();

  // ---- post-account step ----
  const editable = !!user && (user.kyc.status === 'draft' || user.kyc.status === 'needs_changes');
  const [kycStep, setKycStep] = useState<WizardStepId>(() => (draft?.step && KYC_STEPS.includes(draft.step) ? draft.step : 'identity'));
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (user && draft?.step && KYC_STEPS.includes(draft.step)) setKycStep(draft.step);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const goStep = (s: WizardStepId) => {
    setKycStep(s);
    update({ step: s });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const sendCode = () => {
    setPhoneError(undefined);
    if (!(isValidBdMobile(phone) || isValidIntlPhone(phone))) {
      setPhoneError(t('portalA.auth.invalidPhone'));
      return;
    }
    if (userByPhone(phone)) {
      setPhoneError(t('portalA.auth.phoneExists'));
      return;
    }
    const res = requestOtp(phone);
    if (!res.ok) {
      setPhoneError(res.error);
      return;
    }
    setDevCode(auth.otpCodeFor(phone));
    savePendingRegistration({ phone: res.data.phone });
    setPre('otp');
    toast.info(t('portalA.auth.codeSent'));
  };

  const verify = (code: string): string | undefined => {
    if (!/^\d{6}$/.test(code)) return t('portalA.auth.invalidCode');
    // Any well-formed 6-digit code is accepted for registration in this build.
    savePendingRegistration({ ...(getPendingRegistration() ?? { phone }), phone, phoneVerifiedAt: new Date().toISOString() });
    setPre('account');
    return undefined;
  };

  // ---- stepper model ----
  const activeId: WizardStepId = !user ? (pre === 'phone' ? 'account' : pre === 'otp' ? 'otp' : 'account') : editable && (user.kyc.status === 'draft' || editing) ? kycStep : 'submitted';
  const activeIdx = WIZARD_STEPS.indexOf(activeId);
  const steps: StepperStep[] = WIZARD_STEPS.map((id, i) => ({
    id,
    title: t(`kyc.steps.${id}`),
    status: i < activeIdx ? 'done' : i === activeIdx ? 'current' : 'upcoming',
  }));
  const pct = Math.round((activeIdx / (WIZARD_STEPS.length - 1)) * 100);

  if (user?.role === 'admin') return <Navigate to="/admin" replace />;

  let body: React.ReactNode;
  if (!ready) {
    body = <SkeletonCard />;
  } else if (!user) {
    if (pre === 'phone') {
      body = (
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            sendCode();
          }}
        >
          <div>
            <h2 className="font-display text-xl font-semibold tracking-tight text-text">{t('portalA.auth.registerPhoneTitle')}</h2>
            <p className="mt-1 text-sm text-text-3">{t('portalA.auth.registerPhoneDesc')}</p>
          </div>
          <Input label={t('auth.phone')} type="tel" inputMode="tel" placeholder="+8801XXXXXXXXX" value={phone} onChange={(e) => { setPhone(e.target.value); if (phoneError) setPhoneError(undefined); }} error={phoneError} hint={t('portalA.auth.phoneHint')} autoComplete="tel" required />
          <Button type="submit" size="lg" fullWidth>
            {t('auth.sendOtp')}
          </Button>
        </form>
      );
    } else if (pre === 'otp') {
      body = <OtpStep phone={phone} devCode={devCode} onVerify={verify} onResend={() => void requestOtp(phone)} onChangePhone={() => setPre('phone')} />;
    } else {
      body = (
        <StepAccount
          phone={phone}
          onBack={() => setPre('phone')}
          onCreated={() => {
            toast.success(t('portalA.kyc.account.created'), t('portalA.kyc.account.createdHint'));
            setKycStep('identity');
          }}
        />
      );
    }
  } else if (editable && (user.kyc.status === 'draft' || editing)) {
    body = (
      <KycWizard
        user={user}
        step={kycStep}
        onStepChange={goStep}
        onSubmitted={() => {
          update({ step: 'submitted' });
          setEditing(false);
        }}
      />
    );
  } else {
    body = (
      <SubmittedScreen
        user={user}
        onEdit={() => {
          setEditing(true);
          goStep('identity');
        }}
      />
    );
  }

  return (
    <AuthShell
      wide
      title={user ? t('kyc.title') : t('auth.register')}
      subtitle={t('kyc.noTradingUntilApproved')}
      above={
        <div className="flex flex-col gap-2">
          <div className="hidden lg:block">
            <Stepper steps={steps} size="sm" showCounter={false} labels="current" />
          </div>
          <div className="lg:hidden">
            <ProgressBar value={pct} size="sm" label={t('common.stepOf', { n: activeIdx + 1, total: WIZARD_STEPS.length })} showValue />
          </div>
        </div>
      }
      footer={
        !user ? (
          <span>
            {t('auth.haveAccount')}{' '}
            <Link to="/login" className="font-medium">
              {t('auth.login')}
            </Link>
          </span>
        ) : (
          <span>
            {t('portalA.kyc.resumeNote')}{' '}
            <Link to="/" className="font-medium">
              {t('nav.dashboard')}
            </Link>
          </span>
        )
      }
    >
      {body}
    </AuthShell>
  );
}
