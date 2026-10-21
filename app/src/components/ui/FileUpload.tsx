import { useId, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { FileText, Image as ImageIcon, Trash2, UploadCloud } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';
import { Button } from './Button';

export interface UploadedFile {
  name: string;
  size: number;
  type: string;
  dataUrl: string;
  lastModified: number;
}

export interface FileUploadProps {
  /** Accept string, e.g. "image/*,.pdf" */
  accept?: string;
  /** Bytes; default 5 MB */
  maxSize?: number;
  multiple?: boolean;
  value?: UploadedFile[] | UploadedFile | null;
  onChange: (files: UploadedFile[]) => void;
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  disabled?: boolean;
  className?: string;
  /** Compact single-line variant */
  compact?: boolean;
  /** Camera capture hint on mobile */
  capture?: 'user' | 'environment';
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function matchesAccept(file: File, accept?: string): boolean {
  if (!accept) return true;
  const rules = accept.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return rules.some((r) => {
    if (r.startsWith('.')) return name.endsWith(r);
    if (r.endsWith('/*')) return type.startsWith(r.slice(0, -1));
    return type === r;
  });
}

export function FileUpload({ accept, maxSize = 5 * 1024 * 1024, multiple = false, value, onChange, label, hint, error, disabled, className, compact, capture }: FileUploadProps) {
  const { t } = useT();
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const files: UploadedFile[] = Array.isArray(value) ? value : value ? [value] : [];

  const handleFiles = async (list: FileList | File[]) => {
    setLocalError(null);
    const arr = Array.from(list);
    const out: UploadedFile[] = [];
    for (const f of arr) {
      if (!matchesAccept(f, accept)) {
        setLocalError(t('common.fileTypeNotAllowed'));
        continue;
      }
      if (f.size > maxSize) {
        setLocalError(t('common.fileTooLarge', { size: formatBytes(maxSize) }));
        continue;
      }
      out.push({ name: f.name, size: f.size, type: f.type, lastModified: f.lastModified, dataUrl: await readAsDataUrl(f) });
    }
    if (out.length === 0) return;
    onChange(multiple ? [...files, ...out] : [out[0]]);
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (disabled) return;
    if (e.dataTransfer.files?.length) void handleFiles(e.dataTransfer.files);
  };

  const remove = (idx: number) => onChange(files.filter((_, i) => i !== idx));
  const errMsg = error ?? localError;

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-text">
          {label}
        </label>
      )}
      {(multiple || files.length === 0) && (
        <div
          role="button"
          tabIndex={disabled ? -1 : 0}
          aria-disabled={disabled}
          aria-describedby={hint ? `${id}-hint` : undefined}
          onClick={() => !disabled && inputRef.current?.click()}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && !disabled) {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn(
            'flex cursor-pointer items-center justify-center gap-3 rounded-lg border-2 border-dashed text-center transition-colors',
            compact ? 'flex-row px-4 py-3' : 'flex-col px-4 py-8',
            dragging ? 'border-brand bg-brand-soft' : 'border-line hover:border-line-strong bg-surface-2/50',
            errMsg && 'border-danger',
            disabled && 'opacity-50 cursor-not-allowed',
            'focus-visible:outline-none focus-visible:shadow-focus',
          )}
        >
          <span className={cn('inline-flex items-center justify-center rounded-full bg-surface text-brand border border-line', compact ? 'size-9 [&>svg]:size-4' : 'size-12 [&>svg]:size-6')} aria-hidden>
            <UploadCloud />
          </span>
          <div className={cn(compact && 'text-left')}>
            <p className="text-sm text-text">
              {t('common.dragHere')} <span className="font-semibold text-link">{t('common.browse')}</span>
            </p>
            <p className="mt-0.5 text-xs text-text-3">
              {accept ? accept.replace(/image\/\*/g, 'JPG, PNG').replace(/application\/pdf/g, 'PDF').toUpperCase() : ''} {accept ? '· ' : ''}
              {t('common.maxSize', { size: formatBytes(maxSize) })}
            </p>
          </div>
        </div>
      )}
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={accept}
        multiple={multiple}
        capture={capture}
        disabled={disabled}
        className="sr-only"
        onChange={(e) => {
          if (e.target.files?.length) void handleFiles(e.target.files);
          e.target.value = '';
        }}
      />
      {files.length > 0 && (
        <ul className="flex flex-col gap-2">
          {files.map((f, i) => {
            const isImg = f.type.startsWith('image/');
            return (
              <li key={`${f.name}-${i}`} className="flex items-center gap-3 rounded-md border border-line bg-surface p-2 pr-1">
                {isImg ? (
                  <img src={f.dataUrl} alt="" className="size-12 shrink-0 rounded-sm object-cover border border-line" />
                ) : (
                  <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-sm bg-surface-2 text-text-3 [&>svg]:size-5" aria-hidden>
                    {f.type === 'application/pdf' ? <FileText /> : <ImageIcon />}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-text">{f.name}</p>
                  <p className="text-xs text-text-3 tabular">{formatBytes(f.size)}</p>
                </div>
                {!disabled && <Button variant="ghost" size="sm" iconOnly aria-label={t('common.remove')} icon={<Trash2 />} onClick={() => remove(i)} />}
              </li>
            );
          })}
        </ul>
      )}
      {hint && !errMsg && (
        <p id={`${id}-hint`} className="text-xs text-text-3">
          {hint}
        </p>
      )}
      {errMsg && (
        <p role="alert" className="text-xs text-danger">
          {errMsg}
        </p>
      )}
    </div>
  );
}
