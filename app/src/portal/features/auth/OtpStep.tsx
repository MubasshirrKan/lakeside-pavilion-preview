import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react';
import { RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useT } from '@/i18n/useT';
import { cn } from '@/lib/cn';
import { format } from '@/data';

const RESEND_SECONDS = 60;

export interface OtpStepProps {
  phone: string;
  /** Called with the 6-digit code; return an error message to show, or undefined when ok. */
  onVerify: (code: string) => string | undefined | Promise<string | undefined>;
  onResend: () => void;
  onChangePhone?: () => void;
  /** Dev hint shown under the boxes in development builds. */
  devCode?: string;
  busy?: boolean;
}

export function useResendTimer(seconds = RESEND_SECONDS) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    if (left <= 0) return;
    const id = window.setInterval(() => setLeft((v) => Math.max(0, v - 1)), 1000);
    return () => window.clearInterval(id);
  }, [left]);
  return { left, reset: () => setLeft(seconds) };
}

export function OtpStep({ phone, onVerify, onResend, onChangePhone, devCode, busy }: OtpStepProps) {
  const { t, lang } = useT();
  const [digits, setDigitsState] = useState<string[]>(Array(6).fill(''));
  const digitsRef = useRef<string[]>(digits);
  const [error, setError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const { left, reset } = useResendTimer();

  const setDigits = (next: string[]) => {
    digitsRef.current = next;
    setDigitsState(next);
  };

  useEffect(() => {
    refs.current[0]?.focus();
  }, []);

  const code = digits.join('');

  const submit = async (c: string) => {
    if (c.length !== 6 || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    const err = await onVerify(c);
    submittingRef.current = false;
    setSubmitting(false);
    if (err) {
      setError(err);
      setDigits(Array(6).fill(''));
      refs.current[0]?.focus();
    }
  };

  /** Write a run of digits starting at box i (handles fast typing, autofill and paste). */
  const write = (i: number, raw: string) => {
    const chars = raw.replace(/\D/g, '');
    const next = [...digitsRef.current];
    if (!chars) {
      next[i] = '';
      setDigits(next);
      return;
    }
    let j = i;
    for (const ch of chars) {
      if (j > 5) break;
      next[j] = ch;
      j++;
    }
    setDigits(next);
    setError(undefined);
    refs.current[Math.min(5, j)]?.focus();
    const joined = next.join('');
    if (joined.length === 6) void submit(joined);
  };

  const onKey = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      const next = [...digitsRef.current];
      if (next[i]) {
        next[i] = '';
        setDigits(next);
      } else if (i > 0) {
        next[i - 1] = '';
        setDigits(next);
        refs.current[i - 1]?.focus();
      }
      return;
    }
    if (e.key === 'ArrowLeft' && i > 0) refs.current[i - 1]?.focus();
    if (e.key === 'ArrowRight' && i < 5) refs.current[i + 1]?.focus();
  };

  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!text) return;
    e.preventDefault();
    write(0, text);
  };

  const resend = () => {
    onResend();
    reset();
    setDigits(Array(6).fill(''));
    setError(undefined);
    refs.current[0]?.focus();
  };

  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-text-2">
        {t('portalA.auth.otpSentTo')} <span className="font-medium text-text tabular">{format.maskPhone(phone)}</span>
        {onChangePhone && (
          <>
            {' · '}
            <button type="button" onClick={onChangePhone} className="font-medium text-link hover:underline">
              {t('portalA.auth.changeNumber')}
            </button>
          </>
        )}
      </p>

      <div role="group" aria-label={t('auth.otp')} className="flex justify-between gap-2">
        {digits.map((d, i) => (
          <input
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            inputMode="numeric"
            autoComplete={i === 0 ? 'one-time-code' : 'off'}
            pattern="[0-9]*"
            aria-label={`${t('auth.otp')} ${i + 1}`}
            aria-invalid={!!error}
            value={d}
            disabled={busy || submitting}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, '');
              // a full box receiving another digit: keep the new digit and move on
              write(i, d && v.length > 1 ? v.replace(d, '') || v.slice(-1) : v);
            }}
            onKeyDown={(e) => onKey(i, e)}
            onPaste={onPaste}
            onFocus={(e) => e.target.select()}
            className={cn(
              'h-14 w-full min-w-0 rounded-md border bg-surface text-center font-display text-xl font-semibold tabular text-text outline-none transition-colors focus:shadow-focus',
              error ? 'border-danger' : d ? 'border-brand' : 'border-line',
            )}
          />
        ))}
      </div>

      {error && (
        <p role="alert" className="-mt-2 text-xs text-danger">
          {error}
        </p>
      )}

      {import.meta.env.DEV && devCode && (
        <p className="rounded-md bg-surface-2 px-3 py-2 text-xs text-text-3">
          {t('portalA.auth.devCodeHint')} <span className="font-mono font-semibold tabular text-text">{devCode}</span>
        </p>
      )}

      <Button type="button" size="lg" fullWidth loading={submitting || busy} disabled={code.length !== 6} onClick={() => void submit(code)}>
        {t('portalA.auth.verifyCode')}
      </Button>

      <div className="flex items-center justify-between text-sm">
        <span className="text-text-3 tabular">{left > 0 ? t('portalA.auth.resendIn', { s: format.localiseDigits(String(left).padStart(2, '0'), lang) }) : t('portalA.auth.didNotGet')}</span>
        <Button type="button" variant="link" size="sm" icon={<RotateCcw />} disabled={left > 0} onClick={resend}>
          {t('auth.resend')}
        </Button>
      </div>
    </div>
  );
}
