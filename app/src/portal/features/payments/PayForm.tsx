import { useState } from 'react';
import { Building2, Copy, CreditCard, Landmark, Smartphone, Wallet, Check, ExternalLink } from 'lucide-react';
import { Button, FileUpload, Input, RadioGroup, Select, Tabs, useToast, type UploadedFile } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { referenceCode, usePlatform, type Money, type PaymentMethod } from '@/data';
import { Row } from '@/portal/features/shared';
import { PAYMENT_GROUPS, methodsInGroup, office, officeAddress, paymentChannels, useFmt, type PaymentGroup } from '@/portal/lib/dataAdapterB';

export interface PaySubmission {
  method: PaymentMethod;
  reference?: string;
  slipDataUrl?: string;
}

const groupIcon: Record<PaymentGroup, React.ReactNode> = { mfs: <Smartphone />, gateway: <CreditCard />, bank: <Landmark />, offline: <Building2 /> };

function CopyValue({ label, value, mono = true }: { label: string; value: string; mono?: boolean }) {
  const { t } = useT();
  const toast = useToast();
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setDone(true);
      toast.success(t('common.copied'));
      setTimeout(() => setDone(false), 1500);
    } catch {
      toast.error(t('common.errorTitle'));
    }
  };
  return (
    <div className="flex items-center justify-between gap-2 py-1.5 text-sm">
      <span className="text-text-3">{label}</span>
      <span className="flex items-center gap-1">
        <span className={mono ? 'font-mono text-xs text-text' : 'text-text'}>{value}</span>
        <Button variant="ghost" size="xs" iconOnly aria-label={`${t('common.copy')} ${label}`} icon={done ? <Check /> : <Copy />} onClick={() => void copy()} />
      </span>
    </div>
  );
}

export function PayForm({ amount, allowMfs = true, onSubmit, busy }: { amount: Money; allowMfs?: boolean; onSubmit: (s: PaySubmission) => void; busy?: boolean }) {
  const { t } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const [group, setGroup] = useState<PaymentGroup>(allowMfs && amount <= 500_000 ? 'mfs' : 'bank');
  const [method, setMethod] = useState<PaymentMethod>(allowMfs && amount <= 500_000 ? 'bkash' : 'bank_transfer');
  const [reference, setReference] = useState('');
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [bankChannel, setBankChannel] = useState<'beftn' | 'npsb' | 'rtgs'>(amount >= 100_000 ? 'rtgs' : 'beftn');
  const [gatewayRef, setGatewayRef] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  const channels = paymentChannels(s);
  const ch = channels[method];
  const officeHours = office(s).hours;
  const mfsTooLarge = ch.group === 'mfs' && ch.maxPerTxn !== undefined && amount > ch.maxPerTxn * 20;
  const slip = files[0]?.dataUrl;
  const needRef = ch.needs === 'reference';
  const needSlip = ch.needs === 'slip';
  const needEither = ch.needs === 'either';
  const refValue = ch.needs === 'gateway' ? gatewayRef ?? '' : reference.trim();
  let error: string | undefined;
  if (needRef && !refValue) error = t('portalB.payments.refRequired');
  else if (needSlip && !slip) error = t('portalB.payments.slipRequired');
  else if (needEither && !refValue && !slip) error = t('portalB.payments.proofRequired');
  else if (ch.needs === 'gateway' && !gatewayRef) error = t('portalB.payments.gatewayPending');
  else if (mfsTooLarge) error = t('portalB.payments.mfsLimit');
  else if (slip && slip.length > 600_000) error = t('portalB.payments.slipTooLarge');

  const selectGroup = (g: PaymentGroup) => {
    setGroup(g);
    setMethod(methodsInGroup(g)[0]);
    setGatewayRef(null);
    setTouched(false);
  };

  const submit = () => {
    setTouched(true);
    if (error) return;
    onSubmit({ method, reference: refValue || undefined, slipDataUrl: slip });
  };

  const simulateGateway = () => {
    // Gateway placeholder: a real integration redirects to SSLCommerz/aamarPay and returns a reference.
    setGatewayRef(referenceCode(method === 'card' ? 'SSL' : 'NPSB'));
  };

  return (
    <div className="flex flex-col gap-5">
      <Tabs<PaymentGroup>
        variant="pills"
        size="sm"
        aria-label={t('payments.method')}
        value={group}
        onChange={selectGroup}
        items={PAYMENT_GROUPS.map((g) => ({ value: g, label: t(`portalB.payments.groups.${g}`), icon: groupIcon[g], disabled: g === 'mfs' && !allowMfs }))}
      />
      <RadioGroup<PaymentMethod>
        variant="cards"
        label={t('payments.method')}
        value={method}
        onChange={(m) => {
          setMethod(m);
          setGatewayRef(null);
          setTouched(false);
        }}
        options={methodsInGroup(group).map((m) => ({
          value: m,
          label: t(`payments.methods.${m}`),
          description: t(`portalB.payments.methodHint.${m}`),
          icon: <Wallet />,
        }))}
      />

      <div className="rounded-lg border border-line bg-surface-2/50 p-4">
        <Row label={t('portalB.payments.amountToPay')} value={<span className="text-base font-semibold">{fmt.bdt(amount)}</span>} />
        {fmt.currency === 'USD' && <p className="mt-1 text-right text-xs text-text-3">≈ {fmt.money(amount)}</p>}
        <p className="mt-2 text-xs text-text-3">{t('portalB.payments.payExact')}</p>
      </div>

      {ch.group === 'mfs' && (
        <div className="flex flex-col gap-3">
          <div className="rounded-lg border border-line p-4">
            <CopyValue label={t('portalB.payments.walletNumber')} value={ch.accountNumber ?? ''} />
            <CopyValue label={t('portalB.payments.accountName')} value={ch.accountLabel ?? ''} mono={false} />
            {ch.ussd && <CopyValue label={t('portalB.payments.ussd')} value={ch.ussd} />}
            <ol className="mt-3 list-decimal space-y-1 pl-5 text-xs text-text-2">
              <li>{t('portalB.payments.mfsStep1', { ussd: ch.ussd ?? '', wallet: t(`payments.methods.${method}`) })}</li>
              <li>{t('portalB.payments.mfsStep2', { number: ch.accountNumber ?? '' })}</li>
              <li>{t('portalB.payments.mfsStep3', { amount: fmt.bdt(amount) })}</li>
              <li>{t('portalB.payments.mfsStep4')}</li>
            </ol>
            {ch.maxPerTxn && <p className="mt-2 text-2xs text-text-3">{t('portalB.payments.mfsCap', { cap: fmt.bdt(ch.maxPerTxn) })}</p>}
          </div>
          <Input label={t('payments.reference')} required placeholder="e.g. 9H7K2P1QX" value={reference} onChange={(e) => setReference(e.target.value.toUpperCase())} error={touched && error} hint={t('portalB.payments.refHint')} autoComplete="off" />
        </div>
      )}

      {ch.group === 'gateway' && (
        <div className="flex flex-col gap-3 rounded-lg border border-line p-4">
          <p className="text-sm text-text-2">{t('portalB.payments.gatewayIntro', { gateway: method === 'card' ? 'SSLCommerz' : 'NPSB' })}</p>
          {gatewayRef ? (
            <div className="rounded-md border border-success/40 bg-success-soft/50 p-3">
              <p className="text-sm font-medium text-text">{t('portalB.payments.gatewayReturned')}</p>
              <CopyValue label={t('portalB.payments.gatewayRef')} value={gatewayRef} />
            </div>
          ) : (
            <Button variant="secondary" icon={<ExternalLink />} onClick={simulateGateway}>
              {t('portalB.payments.continueGateway')}
            </Button>
          )}
          {touched && error && <p role="alert" className="text-xs text-danger">{error}</p>}
        </div>
      )}

      {ch.group === 'bank' && (
        <div className="flex flex-col gap-3">
          <Select<'beftn' | 'npsb' | 'rtgs'>
            label={t('portalB.payments.bankChannel')}
            value={bankChannel}
            onChange={setBankChannel}
            options={[
              { value: 'beftn', label: t('portalB.payments.beftn') },
              { value: 'npsb', label: t('portalB.payments.npsb') },
              { value: 'rtgs', label: t('portalB.payments.rtgs') },
            ]}
            hint={bankChannel === 'rtgs' ? t('portalB.payments.rtgsHint') : bankChannel === 'npsb' ? t('portalB.payments.npsbHint') : t('portalB.payments.beftnHint')}
          />
          <div className="rounded-lg border border-line p-4">
            <CopyValue label={t('portalB.payments.accountName')} value={ch.accountLabel ?? ''} mono={false} />
            <CopyValue label={t('portalB.payments.accountNumber')} value={ch.accountNumber ?? ''} />
            <CopyValue label={t('portalB.payments.bank')} value={`${ch.bankName}, ${ch.branch}`} mono={false} />
            <CopyValue label={t('portalB.payments.routing')} value={ch.routingNumber ?? ''} />
          </div>
          <Input label={t('portalB.payments.bankRef')} value={reference} onChange={(e) => setReference(e.target.value)} hint={t('portalB.payments.bankRefHint')} error={touched && error} />
          <FileUpload label={t('portalB.payments.adviceUpload')} accept="image/*,application/pdf" maxSize={450 * 1024} value={files} onChange={setFiles} compact hint={t('portalB.payments.optionalProof')} />
        </div>
      )}

      {method === 'deposit_slip' && (
        <div className="flex flex-col gap-3">
          <div className="rounded-lg border border-line p-4">
            <p className="mb-1 text-sm text-text-2">{t('portalB.payments.depositIntro')}</p>
            <CopyValue label={t('portalB.payments.accountName')} value={ch.accountLabel ?? ''} mono={false} />
            <CopyValue label={t('portalB.payments.accountNumber')} value={ch.accountNumber ?? ''} />
            <CopyValue label={t('portalB.payments.bank')} value={ch.bankName ?? ''} mono={false} />
          </div>
          <FileUpload label={t('payments.uploadSlip')} accept="image/*,application/pdf" maxSize={450 * 1024} value={files} onChange={setFiles} capture="environment" error={touched && error} hint={t('portalB.payments.slipHint')} />
          <Input label={t('portalB.payments.slipRef')} optionalText={t('common.optional')} value={reference} onChange={(e) => setReference(e.target.value)} />
        </div>
      )}

      {method === 'pay_order' && (
        <div className="flex flex-col gap-3">
          <p className="rounded-lg border border-line p-4 text-sm text-text-2">{t('portalB.payments.payOrderIntro', { payee: ch.accountLabel ?? '' })}</p>
          <Input label={t('portalB.payments.instrumentNo')} value={reference} onChange={(e) => setReference(e.target.value)} error={touched && error} hint={t('portalB.payments.instrumentHint')} />
          <FileUpload label={t('portalB.payments.instrumentPhoto')} accept="image/*,application/pdf" maxSize={450 * 1024} value={files} onChange={setFiles} compact hint={t('portalB.payments.optionalProof')} />
        </div>
      )}

      {method === 'cash_office' && (
        <div className="flex flex-col gap-3">
          <div className="rounded-lg border border-line p-4 text-sm">
            <p className="font-medium text-text">{t('portalB.payments.officeTitle')}</p>
            <p className="mt-1 text-text-2">{officeAddress(s)}</p>
            <p className="mt-1 text-xs text-text-3">{t('portalB.payments.officeHours', { days: officeHours.days, open: officeHours.open, close: officeHours.close })}</p>
            <p className="mt-2 text-xs text-text-3">{t('portalB.payments.cashNote')}</p>
          </div>
          <Input label={t('portalB.payments.receiptNo')} required value={reference} onChange={(e) => setReference(e.target.value.toUpperCase())} error={touched && error} hint={t('portalB.payments.receiptHint')} />
        </div>
      )}

      <div className="rounded-lg border border-info/30 bg-info-soft/50 p-3 text-xs text-text-2">
        <p className="font-medium text-text">{t('status.awaiting_verification')}</p>
        <p className="mt-0.5">{t('payments.awaitingHint')} {t('portalB.payments.etaLine', { hours: ch.etaHours })}</p>
      </div>
      <Button fullWidth loading={busy} onClick={submit} disabled={!!error && touched}>
        {t('portalB.payments.submitPayment')}
      </Button>
    </div>
  );
}
