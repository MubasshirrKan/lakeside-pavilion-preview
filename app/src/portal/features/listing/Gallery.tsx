import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Expand, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useLockBodyScroll } from '@/components/ui/overlay';
import { useT } from '@/i18n/useT';
import { cn } from '@/lib/cn';
import { format } from '@/data';

export function Gallery({ images, name }: { images: string[]; name: string }) {
  const { t, lang } = useT();
  const [idx, setIdx] = useState(0);
  const [open, setOpen] = useState(false);
  const n = images.length;
  const prev = useCallback(() => setIdx((i) => (i - 1 + n) % n), [n]);
  const next = useCallback(() => setIdx((i) => (i + 1) % n), [n]);
  useLockBodyScroll(open);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
      if (e.key === 'ArrowLeft') prev();
      if (e.key === 'ArrowRight') next();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, prev, next]);

  return (
    <>
      <div className="grid gap-2 sm:grid-cols-4 sm:grid-rows-2">
        <button type="button" onClick={() => setOpen(true)} className="group relative aspect-[16/10] overflow-hidden rounded-xl bg-surface-2 focus-visible:outline-none focus-visible:shadow-focus sm:col-span-3 sm:row-span-2 sm:aspect-auto" aria-label={t('portalA.listing.openGallery')}>
          <img src={images[idx]} alt={`${name} ${idx + 1}`} className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.02]" />
          <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-pill bg-black/55 px-2.5 py-1 text-xs font-medium text-white backdrop-blur">
            <Expand className="size-3.5" /> {format.localiseDigits(idx + 1, lang)} / {format.localiseDigits(n, lang)}
          </span>
        </button>
        <div className="flex gap-2 overflow-x-auto scroll-thin sm:contents">
          {images.slice(0, 4).map((src, i) => (
            <button
              key={src + i}
              type="button"
              onClick={() => setIdx(i)}
              className={cn('relative aspect-[16/10] w-24 shrink-0 overflow-hidden rounded-lg bg-surface-2 focus-visible:outline-none focus-visible:shadow-focus sm:w-auto', i === idx ? 'ring-2 ring-brand' : 'opacity-85 hover:opacity-100')}
              aria-label={`${name} ${i + 1}`}
              aria-current={i === idx}
            >
              <img src={src} alt="" className="size-full object-cover" loading="lazy" />
              {i === 3 && n > 4 && <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-sm font-semibold text-white">+{format.localiseDigits(n - 4, lang)}</span>}
            </button>
          ))}
        </div>
      </div>

      {open && (
        <div role="dialog" aria-modal="true" aria-label={name} className="fixed inset-0 z-[70] flex flex-col bg-black/95 text-white">
          <div className="flex items-center justify-between p-3">
            <span className="text-sm tabular opacity-80">
              {format.localiseDigits(idx + 1, lang)} / {format.localiseDigits(n, lang)}
            </span>
            <Button variant="ghost" iconOnly aria-label={t('common.close')} icon={<X />} onClick={() => setOpen(false)} className="text-white hover:bg-white/10" />
          </div>
          <div className="relative flex flex-1 items-center justify-center px-12">
            <img src={images[idx]} alt={`${name} ${idx + 1}`} className="max-h-full max-w-full object-contain" />
            {n > 1 && (
              <>
                <button type="button" onClick={prev} aria-label={t('common.back')} className="absolute left-2 inline-flex size-11 items-center justify-center rounded-full bg-white/10 hover:bg-white/20">
                  <ChevronLeft className="size-6" />
                </button>
                <button type="button" onClick={next} aria-label={t('common.next')} className="absolute right-2 inline-flex size-11 items-center justify-center rounded-full bg-white/10 hover:bg-white/20">
                  <ChevronRight className="size-6" />
                </button>
              </>
            )}
          </div>
          <div className="flex gap-2 overflow-x-auto p-3 scroll-thin">
            {images.map((src, i) => (
              <button key={src + i} type="button" onClick={() => setIdx(i)} className={cn('h-14 w-20 shrink-0 overflow-hidden rounded-md', i === idx ? 'ring-2 ring-white' : 'opacity-60 hover:opacity-100')} aria-label={`${name} ${i + 1}`}>
                <img src={src} alt="" className="size-full object-cover" />
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
