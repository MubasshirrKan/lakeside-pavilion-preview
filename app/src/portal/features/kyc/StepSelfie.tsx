import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { FileUpload, type UploadedFile } from '@/components/ui/FileUpload';
import { useToast } from '@/components/ui/Toast';
import { useT } from '@/i18n/useT';
import { cn } from '@/lib/cn';
import { addKycDocument, removeKycDocument } from '@/portal/lib/dataAdapter';
import { useKycDraft } from '@/portal/lib/kycDraft';
import { captureFrame, shrinkImage } from './imageUtil';
import { StepShell, type StepProps } from './StepShell';

type Prompt = 'center' | 'left' | 'right' | 'ready';
const SEQUENCE: Prompt[] = ['center', 'left', 'right', 'ready'];

export function StepSelfie({ user, onNext, onBack }: StepProps) {
  const { t } = useT();
  const toast = useToast();
  const { update } = useKycDraft(user.id);
  const selfie = user.kyc.documents.find((d) => d.kind === 'selfie' && d.status !== 'rejected');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [camState, setCamState] = useState<'idle' | 'starting' | 'live' | 'denied' | 'unsupported'>('idle');
  const [promptIdx, setPromptIdx] = useState(0);
  const [error, setError] = useState<string | undefined>();

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
  }, []);

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamState('unsupported');
      return;
    }
    setCamState('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 960 } }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      setCamState('live');
      setPromptIdx(0);
    } catch {
      setCamState('denied');
    }
  }, []);

  useEffect(() => () => stop(), [stop]);

  // cycle the liveness prompts while the camera is live
  useEffect(() => {
    if (camState !== 'live') return;
    if (promptIdx >= SEQUENCE.length - 1) return;
    const id = window.setTimeout(() => setPromptIdx((i) => Math.min(SEQUENCE.length - 1, i + 1)), 2200);
    return () => window.clearTimeout(id);
  }, [camState, promptIdx]);

  const save = async (dataUrl: string, fileName: string) => {
    try {
      const small = await shrinkImage(dataUrl, 900);
      const res = addKycDocument(user.id, { kind: 'selfie', fileName, dataUrl: small });
      if (!res.ok) {
        toast.error(t('common.errorTitle'), res.error);
        return;
      }
      update({ livenessPassed: true });
      setError(undefined);
      stop();
      setCamState('idle');
    } catch {
      toast.error(t('common.errorTitle'), t('portalA.kyc.err.imageRead'));
    }
  };

  const capture = () => {
    const v = videoRef.current;
    if (!v) return;
    const frame = captureFrame(v);
    if (!frame) return;
    void save(frame, `selfie-${Date.now()}.jpg`);
  };

  const onUpload = (files: UploadedFile[]) => {
    const f = files[0];
    if (f) void save(f.dataUrl, f.name);
  };

  const retake = () => {
    if (selfie) removeKycDocument(user.id, selfie.id);
    void start();
  };

  const submit = () => {
    if (!selfie) {
      setError(t('portalA.kyc.err.selfieRequired'));
      return;
    }
    onNext();
  };

  const prompt = SEQUENCE[promptIdx];

  return (
    <StepShell title={t('portalA.kyc.selfie.title')} description={t('portalA.kyc.selfie.desc')} onBack={onBack} onSubmit={submit} nextDisabled={!selfie}>
      {selfie?.dataUrl ? (
        <div className="flex flex-col items-center gap-4 sm:flex-row">
          <img src={selfie.dataUrl} alt={t('kyc.selfie')} className="size-44 rounded-xl object-cover ring-4 ring-success/30" />
          <div className="flex flex-col items-center gap-2 text-center sm:items-start sm:text-left">
            <p className="inline-flex items-center gap-1.5 text-sm font-medium text-success">
              <CheckCircle2 className="size-4" /> {t('portalA.kyc.selfie.captured')}
            </p>
            <p className="text-xs text-text-3">{t('portalA.kyc.selfie.capturedHint')}</p>
            <Button type="button" variant="secondary" size="sm" icon={<RefreshCw />} onClick={retake}>
              {t('portalA.kyc.selfie.retake')}
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div className="relative mx-auto aspect-[3/4] w-full max-w-xs overflow-hidden rounded-2xl bg-ink">
            <video ref={videoRef} playsInline muted className={cn('size-full object-cover -scale-x-100', camState !== 'live' && 'opacity-0')} />
            {/* face guide */}
            <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className={cn('h-[62%] w-[70%] rounded-[50%] border-2 transition-colors', camState === 'live' ? (prompt === 'ready' ? 'border-success' : 'border-white/80') : 'border-white/30')} />
            </div>
            {camState === 'live' && (
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-4 text-center text-sm font-medium text-white" aria-live="polite">
                {t(`portalA.kyc.selfie.prompt.${prompt}`)}
              </div>
            )}
            {camState !== 'live' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-white">
                <Camera className="size-8 opacity-80" />
                <p className="text-sm opacity-90">
                  {camState === 'denied' ? t('portalA.kyc.selfie.denied') : camState === 'unsupported' ? t('portalA.kyc.selfie.unsupported') : camState === 'starting' ? t('portalA.kyc.selfie.starting') : t('portalA.kyc.selfie.idle')}
                </p>
                {(camState === 'idle' || camState === 'denied') && (
                  <Button type="button" variant="accent" size="sm" icon={<Camera />} onClick={() => void start()}>
                    {t('portalA.kyc.selfie.startCamera')}
                  </Button>
                )}
              </div>
            )}
          </div>
          {camState === 'live' && (
            <div className="flex justify-center">
              <Button type="button" size="lg" icon={<Camera />} onClick={capture} disabled={prompt !== 'ready'}>
                {prompt === 'ready' ? t('portalA.kyc.selfie.capture') : t('portalA.kyc.selfie.followPrompt')}
              </Button>
            </div>
          )}
          <div className="rounded-lg border border-dashed border-line p-3">
            <p className="mb-2 text-xs font-medium text-text-2">{t('portalA.kyc.selfie.fallback')}</p>
            <FileUpload compact accept="image/*" capture="user" maxSize={6 * 1024 * 1024} onChange={onUpload} />
          </div>
        </>
      )}
      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
      <ul className="grid gap-1 text-xs text-text-3 sm:grid-cols-3">
        <li>• {t('portalA.kyc.selfie.tip1')}</li>
        <li>• {t('portalA.kyc.selfie.tip2')}</li>
        <li>• {t('portalA.kyc.selfie.tip3')}</li>
      </ul>
    </StepShell>
  );
}
