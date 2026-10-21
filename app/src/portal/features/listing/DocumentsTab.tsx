import { Download, FileText, Lock } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useT } from '@/i18n/useT';
import { canTrade } from '@/data';
import type { Property, PropertyDocument, User } from '@/data/types';
import { useFmt } from '@/portal/lib/dataAdapter';

/** Trigger a download. External/data URLs open directly; otherwise a summary sheet is generated client-side. */
export function downloadDocument(doc: PropertyDocument, property: Property): void {
  const isReal = /^(https?:|data:|blob:)/.test(doc.url);
  if (isReal) {
    const a = document.createElement('a');
    a.href = doc.url;
    a.download = doc.title;
    a.target = '_blank';
    a.rel = 'noreferrer';
    a.click();
    return;
  }
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(doc.title)}</title><style>body{font-family:Manrope,system-ui,sans-serif;max-width:720px;margin:48px auto;padding:0 24px;color:#173A43}h1{font-size:22px}table{border-collapse:collapse;width:100%}td{padding:6px 0;border-bottom:1px solid #DCE5E6;font-size:14px}td:first-child{color:#5b7378;width:40%}</style></head><body><h1>${esc(doc.title)}</h1><p>${esc(property.name)} · Lakeside Pavilion</p><table><tr><td>Document type</td><td>${esc(doc.kind)}</td></tr><tr><td>Published</td><td>${esc(doc.publishedAt.slice(0, 10))}</td></tr><tr><td>Location</td><td>${esc(property.location.label)}</td></tr><tr><td>Area</td><td>${property.areaSqft.toLocaleString()} sq ft</td></tr><tr><td>Valuation</td><td>BDT ${property.valuation.toLocaleString()} (${esc(property.valuationDate.slice(0, 10))})</td></tr><tr><td>Share price</td><td>BDT ${property.sharePrice.toLocaleString()}</td></tr><tr><td>Buy-back price</td><td>BDT ${property.buyBackPrice.toLocaleString()}</td></tr></table><p style="margin-top:32px;font-size:12px;color:#5b7378">This sheet was generated on ${new Date().toISOString().slice(0, 10)}. Figures are indicative; the signed offer documents prevail.</p></body></html>`;
  const blob = new Blob([html], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${doc.title.replace(/[^\w.-]+/g, '-')}.html`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
}

const ORDER: PropertyDocument['kind'][] = ['brochure', 'floor_plan', 'approval', 'valuation', 'legal', 'report', 'other'];

export function DocumentsTab({ property: p, user, onGatedBrochure }: { property: Property; user?: User; onGatedBrochure: (doc: PropertyDocument) => void }) {
  const { t } = useT();
  const f = useFmt();
  const docs = [...p.documents].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || b.publishedAt.localeCompare(a.publishedAt));
  const unlocked = !!user && canTrade(user);

  if (!docs.length) return <p className="py-10 text-center text-sm text-text-3">{t('common.noResults')}</p>;

  return (
    <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
      {docs.map((d) => {
        const locked = !d.public && !unlocked;
        return (
          <li key={d.id} className="flex items-center gap-3 p-3 sm:p-4">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-surface-2 text-text-2">{locked ? <Lock className="size-4" /> : <FileText className="size-4" />}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-text">{d.title}</p>
              <p className="text-xs text-text-3 tabular">
                {t(`portalA.listing.docKind.${d.kind}`)} · {f.date(d.publishedAt)} · {f.digits(d.sizeKb >= 1024 ? `${(d.sizeKb / 1024).toFixed(1)} MB` : `${d.sizeKb} KB`)}
              </p>
            </div>
            {locked ? (
              <Badge tone="neutral" icon={<Lock className="size-3" />}>
                {t('portalA.listing.investorsOnly')}
              </Badge>
            ) : d.kind === 'brochure' ? (
              <Button size="sm" variant="secondary" icon={<Download />} onClick={() => onGatedBrochure(d)}>
                {t('common.download')}
              </Button>
            ) : (
              <Button size="sm" variant="secondary" icon={<Download />} onClick={() => downloadDocument(d, p)}>
                {t('common.download')}
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
