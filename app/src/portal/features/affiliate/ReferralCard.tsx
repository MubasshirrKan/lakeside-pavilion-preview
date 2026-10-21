import { useState } from 'react';
import { Check, Copy, Globe, MessageCircle, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { useT } from '@/i18n/useT';
import { QrCode } from '../shared/QrCode';

export function ReferralCard({ link, code }: { link: string; code: string }) {
  const { t } = useT();
  const toast = useToast();
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      toast.success(t('common.copied'));
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(t('common.errorTitle'));
    }
  };
  const shareText = t('portalC.affiliate.shareText', { link });
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  const facebook = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`;
  const nativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: t('app.name'), text: shareText, url: link });
      } catch {
        /* dismissed */
      }
    } else void copy();
  };

  return (
    <Card>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg font-semibold">{t('affiliate.referralLink')}</h2>
          <p className="mt-1 text-sm text-text-3">{t('portalC.affiliate.subtitle')}</p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <Input readOnly value={link} aria-label={t('affiliate.referralLink')} className="font-mono text-xs" wrapperClassName="flex-1" onFocus={(e) => e.currentTarget.select()} />
            <Button onClick={copy} icon={copied ? <Check /> : <Copy />} variant="secondary">
              {copied ? t('common.copied') : t('common.copy')}
            </Button>
          </div>
          <p className="mt-2 text-xs text-text-3">
            {t('user.referralCode')}: <span className="font-mono font-semibold text-text">{code}</span>
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" icon={<MessageCircle />} onClick={() => window.open(whatsapp, '_blank', 'noopener')}>
              {t('portalC.affiliate.shareWhatsapp')}
            </Button>
            <Button variant="secondary" size="sm" icon={<Globe />} onClick={() => window.open(facebook, '_blank', 'noopener,width=600,height=500')}>
              {t('portalC.affiliate.shareFacebook')}
            </Button>
            <Button variant="ghost" size="sm" icon={<Share2 />} onClick={nativeShare}>
              {t('common.share')}
            </Button>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-center gap-2 self-center sm:self-start">
          <QrCode value={link} size={148} label={t('affiliate.qr')} className="border border-line p-1" />
          <span className="text-xs text-text-3">{t('portalC.affiliate.scanHint')}</span>
        </div>
      </div>
    </Card>
  );
}
