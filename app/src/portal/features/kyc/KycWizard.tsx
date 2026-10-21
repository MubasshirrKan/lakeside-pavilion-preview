import type { User } from '@/data/types';
import type { WizardStepId } from '@/portal/lib/kycDraft';
import { StepAddress } from './StepAddress';
import { StepIdentity } from './StepIdentity';
import { StepNominee } from './StepNominee';
import { StepPayout } from './StepPayout';
import { StepProfile } from './StepProfile';
import { StepRisk } from './StepRisk';
import { StepSelfie } from './StepSelfie';
import { StepTerms } from './StepTerms';

/** Ordered KYC steps once an account exists. */
export const KYC_STEPS: WizardStepId[] = ['identity', 'selfie', 'address', 'profile', 'nominee', 'payout', 'risk', 'terms'];

export interface KycWizardProps {
  user: User;
  step: WizardStepId;
  onStepChange: (step: WizardStepId) => void;
  onSubmitted: () => void;
}

export function KycWizard({ user, step, onStepChange, onSubmitted }: KycWizardProps) {
  const idx = Math.max(0, KYC_STEPS.indexOf(step));
  const current = KYC_STEPS[idx];
  const onBack = idx > 0 ? () => onStepChange(KYC_STEPS[idx - 1]) : undefined;
  const onNext = () => {
    if (idx < KYC_STEPS.length - 1) onStepChange(KYC_STEPS[idx + 1]);
    else onSubmitted();
  };
  const props = { user, onNext, onBack };
  switch (current) {
    case 'identity':
      return <StepIdentity key={user.id} {...props} />;
    case 'selfie':
      return <StepSelfie key={user.id} {...props} />;
    case 'address':
      return <StepAddress key={user.id} {...props} />;
    case 'profile':
      return <StepProfile key={user.id} {...props} />;
    case 'nominee':
      return <StepNominee key={user.id} {...props} />;
    case 'payout':
      return <StepPayout key={user.id} {...props} />;
    case 'risk':
      return <StepRisk key={user.id} {...props} />;
    case 'terms':
      return <StepTerms key={user.id} {...props} />;
    default:
      return null;
  }
}
