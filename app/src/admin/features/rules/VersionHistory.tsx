// Version history table with a field-by-field diff between two chosen versions.
// Generic over share rules and affiliate rules.

import { useMemo, useState } from 'react';
import { GitCompare } from 'lucide-react';
import { Badge, Button, Card, Select } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { cn } from '@/lib/cn';
import { usePlatform } from '@/data';
import { personName, useFmt } from '@/admin/features/shared';

export interface VersionedRules {
  version: number;
  effectiveFrom: string;
  changedBy?: string;
  note?: string;
}

export interface VersionHistoryProps<T extends VersionedRules> {
  versions: T[];
  /** Field renderers: key -> label + formatter. Keys not listed are JSON-stringified. */
  fields: { key: keyof T & string; label: string; format?: (v: T[keyof T & string], all: T) => string }[];
  title?: string;
}

export function VersionHistory<T extends VersionedRules>({ versions, fields, title }: VersionHistoryProps<T>) {
  const { t, lang } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const sorted = useMemo(() => [...versions].sort((a, b) => b.version - a.version), [versions]);
  const [a, setA] = useState<string>(String(sorted[1]?.version ?? sorted[0]?.version ?? 1));
  const [b, setB] = useState<string>(String(sorted[0]?.version ?? 1));
  const va = sorted.find((v) => String(v.version) === a) ?? sorted[0];
  const vb = sorted.find((v) => String(v.version) === b) ?? sorted[0];
  const show = (f: VersionHistoryProps<T>['fields'][number], v: T) => {
    const raw = v[f.key];
    if (f.format) return f.format(raw, v);
    return typeof raw === 'object' ? JSON.stringify(raw) : String(raw);
  };
  const options = sorted.map((v) => ({ value: String(v.version), label: `v${fmt.num(v.version)} · ${fmt.date(v.effectiveFrom)}` }));

  return (
    <Card padding="md">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-text">
          <GitCompare className="size-4 text-text-3" aria-hidden />
          {title ?? t('adminA.rules.history')}
        </h3>
        <Badge tone="neutral" size="sm" className="tabular">{t('adminA.rules.versionsCount', { count: fmt.num(versions.length) })}</Badge>
      </div>

      <div className="overflow-x-auto scroll-thin rounded-md border border-line">
        <table className="w-full text-sm">
          <thead className="bg-surface-2 text-xs uppercase tracking-wide text-text-3">
            <tr>
              <th className="px-3 py-2 text-left font-semibold">{t('adminA.rules.version')}</th>
              <th className="px-3 py-2 text-left font-semibold">{t('adminA.rules.effectiveFrom')}</th>
              <th className="hidden px-3 py-2 text-left font-semibold md:table-cell">{t('adminA.rules.changedBy')}</th>
              <th className="hidden px-3 py-2 text-left font-semibold lg:table-cell">{t('adminA.shared.note')}</th>
              <th className="px-3 py-2 text-right font-semibold">{t('adminA.rules.compare')}</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((v, i) => {
              const current = i === 0;
              const future = new Date(v.effectiveFrom).getTime() > Date.now();
              return (
                <tr key={v.version} className="border-t border-line">
                  <td className="px-3 py-2">
                    <span className="flex items-center gap-1.5">
                      <span className="font-mono">v{fmt.num(v.version)}</span>
                      {current && <Badge tone={future ? 'warn' : 'success'} size="sm">{future ? t('adminA.rules.scheduled') : t('adminA.rules.current')}</Badge>}
                    </span>
                  </td>
                  <td className="px-3 py-2 tabular text-text-2">{fmt.dateTime(v.effectiveFrom)}</td>
                  <td className="hidden px-3 py-2 text-text-2 md:table-cell">{v.changedBy ? personName(s, v.changedBy, lang) : t('adminA.rules.system')}</td>
                  <td className="hidden max-w-xs truncate px-3 py-2 text-xs text-text-2 lg:table-cell" title={v.note}>{v.note ?? '—'}</td>
                  <td className="px-3 py-2 text-right">
                    <Button size="xs" variant="ghost" onClick={() => { setA(String(v.version)); setB(String(sorted[0].version)); }}>{t('adminA.rules.diffWithCurrent')}</Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {sorted.length > 1 && va && vb && (
        <div className="mt-4">
          <div className="mb-2 flex flex-wrap items-end gap-2">
            <Select size="sm" label={t('adminA.rules.from')} value={a} onChange={setA} options={options} wrapperClassName="w-56" />
            <Select size="sm" label={t('adminA.rules.to')} value={b} onChange={setB} options={options} wrapperClassName="w-56" />
          </div>
          <div className="overflow-x-auto scroll-thin rounded-md border border-line">
            <table className="w-full text-xs">
              <thead className="bg-surface-2 text-text-3">
                <tr>
                  <th className="px-3 py-1.5 text-left font-medium">{t('adminA.audit.field')}</th>
                  <th className="px-3 py-1.5 text-left font-medium">v{fmt.num(va.version)}</th>
                  <th className="px-3 py-1.5 text-left font-medium">v{fmt.num(vb.version)}</th>
                </tr>
              </thead>
              <tbody>
                {fields.map((f) => {
                  const x = show(f, va);
                  const y = show(f, vb);
                  const changed = x !== y;
                  return (
                    <tr key={f.key} className={cn('border-t border-line', changed && 'bg-warn-soft/40')}>
                      <td className="px-3 py-1.5 font-medium text-text">{f.label}</td>
                      <td className="px-3 py-1.5 text-text-2">{x}</td>
                      <td className={cn('px-3 py-1.5', changed ? 'font-semibold text-text' : 'text-text-2')}>{y}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Card>
  );
}
