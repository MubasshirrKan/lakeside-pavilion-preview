import { useState } from 'react';
import { PenLine } from 'lucide-react';
import { Button, Checkbox, Input, Modal } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { useFmt, type PaperDoc } from '@/portal/lib/dataAdapterB';

/** Typed-signature modal: the signer types their legal name, which is rendered as the signature. */
export function ESignModal({ doc, signerName, open, onClose, onSign }: { doc?: PaperDoc; signerName: string; open: boolean; onClose: () => void; onSign: (typedName: string) => void }) {
  const { t } = useT();
  const fmt = useFmt();
  const [typed, setTyped] = useState('');
  const [agree, setAgree] = useState(false);
  const matches = typed.trim().toLowerCase() === signerName.trim().toLowerCase();
  const error = typed && !matches ? t('portalB.paperwork.signNameMismatch', { name: signerName }) : undefined;
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('portalB.paperwork.signTitle')}
      description={doc?.title}
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button>
          <Button icon={<PenLine />} disabled={!matches || !agree} onClick={() => onSign(typed.trim())}>{t('portalB.paperwork.signButton')}</Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 py-2">
        <p className="text-sm text-text-2">{t('portalB.paperwork.signIntro')}</p>
        <Input label={t('portalB.paperwork.typeName')} required value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={signerName} error={error} autoComplete="name" />
        <div className="rounded-lg border border-dashed border-line-strong bg-surface-2/50 px-4 py-5">
          <p className="text-2xs uppercase tracking-wide text-text-3">{t('portalB.paperwork.signaturePreview')}</p>
          <p className="mt-1 font-display text-2xl italic text-text" style={{ fontFamily: 'var(--font-display)' }} aria-live="polite">{typed || ' '}</p>
          <p className="mt-1 text-2xs text-text-3 tabular">{fmt.dateTime(new Date())}</p>
        </div>
        <Checkbox label={t('portalB.paperwork.signConsent')} checked={agree} onChange={(e) => setAgree(e.target.checked)} />
        <p className="text-xs text-text-3">{t('portalB.paperwork.signLegalNote')}</p>
      </div>
    </Modal>
  );
}
