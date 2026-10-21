import { useEffect, useState } from 'react';
import { Camera } from 'lucide-react';
import { auth, type Currency, type Lang, type User } from '@/data';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FileUpload, type UploadedFile } from '@/components/ui/FileUpload';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { usePrefs } from '@/i18n/prefs';
import { useT } from '@/i18n/useT';
import { resolveImage } from '@/portal/lib/images';
import { useResult } from '../shared/usePortal';

export function ProfileForm({ user }: { user: User }) {
  const { t } = useT();
  const run = useResult();
  const prefs = usePrefs();
  const [name, setName] = useState(user.name);
  const [nameBn, setNameBn] = useState(user.nameBn ?? '');
  const [email, setEmail] = useState(user.email);
  const [lang, setLang] = useState<Lang>(user.lang);
  const [currency, setCurrency] = useState<Currency>(user.currency);
  const [avatar, setAvatar] = useState<UploadedFile[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setName(user.name);
    setNameBn(user.nameBn ?? '');
    setEmail(user.email);
    setLang(user.lang);
    setCurrency(user.currency);
  }, [user.id, user.name, user.nameBn, user.email, user.lang, user.currency]);

  const dirty = name !== user.name || nameBn !== (user.nameBn ?? '') || email !== user.email || lang !== user.lang || currency !== user.currency || avatar.length > 0;
  const preview = avatar[0]?.dataUrl ?? resolveImage(user.avatarUrl, user.name);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 3) return setError(t('portalC.settings.nameTooShort'));
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return setError(t('portalC.settings.emailInvalid'));
    if (avatar[0] && avatar[0].dataUrl.length > 400_000) return setError(t('portalC.settings.avatarTooLarge'));
    setBusy(true);
    const res = auth.updateProfile(user.id, { name: name.trim(), nameBn: nameBn.trim() || undefined, email: email.trim(), lang, currency, ...(avatar[0] ? { avatarUrl: avatar[0].dataUrl } : {}) });
    setBusy(false);
    if (run(res, t('portalC.settings.profileSaved'))) {
      setAvatar([]);
      if (lang !== prefs.lang) prefs.setLang(lang);
      if (currency !== prefs.currency) prefs.setCurrency(currency);
    }
  };

  return (
    <Card as="section" aria-labelledby="profile-h">
      <h2 id="profile-h" className="font-display text-base font-semibold">
        {t('user.profile')}
      </h2>
      <form onSubmit={submit} className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="flex items-center gap-4 sm:col-span-2">
          <Avatar name={name || user.name} src={preview} size="xl" />
          <FileUpload compact accept="image/*" maxSize={2 * 1024 * 1024} value={avatar} onChange={setAvatar} label={t('portalC.settings.avatar')} hint={t('portalC.settings.avatarHint')} className="flex-1" capture="user" />
        </div>
        <Input label={t('portalC.settings.fullName')} value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />
        <Input label={t('portalC.settings.nameBn')} value={nameBn} onChange={(e) => setNameBn(e.target.value)} optionalText={t('common.optional')} className="font-bn" />
        <Input label={t('auth.email')} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        <Input label={t('auth.phone')} value={user.phone} readOnly hint={t('portalC.settings.phoneHint')} />
        <Select<Lang> label={t('common.language')} value={lang} onChange={setLang} options={[{ value: 'en', label: t('common.english') }, { value: 'bn', label: t('common.bangla') }]} />
        <Select<Currency> label={t('common.currency')} value={currency} onChange={setCurrency} options={[{ value: 'BDT', label: t('common.bdt') }, { value: 'USD', label: t('common.usd') }]} />
        {error && (
          <p role="alert" className="text-sm text-danger sm:col-span-2">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button type="submit" loading={busy} disabled={!dirty} icon={<Camera className="hidden" />}>
            {t('common.save')}
          </Button>
        </div>
      </form>
    </Card>
  );
}
