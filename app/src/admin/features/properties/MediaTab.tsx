// Media tab: image list with upload (data URL), path entry, reorder and hero.

import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, ImagePlus, Save, Star, Trash2, Undo2 } from 'lucide-react';
import { Badge, Button, FileUpload, Input, type UploadedFile } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { properties as propertiesApi, type Property } from '@/data';
import { resolveImage } from '@/portal/lib/images';
import { InfoBanner, Section, useActor, useRunAction } from '../sharedB';

const MAX_IMAGE_BYTES = 400 * 1024;

export function MediaTab({ property, editable }: { property: Property; editable: boolean }) {
  const { t } = useT();
  const { actorId } = useActor();
  const run = useRunAction();
  const [images, setImages] = useState<string[]>(property.images);
  const [path, setPath] = useState('');
  useEffect(() => setImages(property.images), [property.id, property.images]);
  const dirty = JSON.stringify(images) !== JSON.stringify(property.images);

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= images.length) return;
    const next = [...images];
    [next[i], next[j]] = [next[j], next[i]];
    setImages(next);
  };
  const setHero = (i: number) => setImages([images[i], ...images.filter((_, j) => j !== i)]);
  const remove = (i: number) => setImages(images.filter((_, j) => j !== i));
  const onUpload = (files: UploadedFile[]) => {
    const add = files.filter((f) => f.dataUrl && f.dataUrl.length <= MAX_IMAGE_BYTES * 1.4).map((f) => f.dataUrl);
    if (add.length) setImages((cur) => [...cur, ...add]);
  };
  const addPath = () => {
    const p = path.trim();
    if (!p) return;
    setImages((cur) => [...cur, p]);
    setPath('');
  };
  const save = () => run(propertiesApi.setPropertyImages(actorId, property.id, images), { title: t('adminB.properties.mediaSaved') });

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <Section title={t('adminB.properties.media.title')} subtitle={t('adminB.properties.media.hint')}>
        {images.length === 0 && <p className="text-sm text-text-3">{t('adminB.properties.media.empty')}</p>}
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {images.map((src, i) => (
            <li key={`${i}-${src.slice(0, 40)}`} className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-2">
              <div className="relative aspect-[4/3] overflow-hidden rounded-md bg-surface-3">
                <img src={resolveImage(src, property.name)} alt="" className="size-full object-cover" loading="lazy" />
                {i === 0 && (
                  <Badge tone="gold" variant="solid" size="sm" icon={<Star />} className="absolute left-2 top-2">
                    {t('adminB.properties.media.hero')}
                  </Badge>
                )}
              </div>
              <p className="truncate font-mono text-2xs text-text-3" title={src.startsWith('data:') ? t('adminB.properties.media.uploaded') : src}>
                {src.startsWith('data:') ? t('adminB.properties.media.uploaded') : src}
              </p>
              <div className="flex flex-wrap gap-1">
                <Button size="xs" variant="ghost" iconOnly icon={<ArrowUp />} aria-label={t('adminB.properties.media.moveUp')} disabled={!editable || i === 0} onClick={() => move(i, -1)} />
                <Button size="xs" variant="ghost" iconOnly icon={<ArrowDown />} aria-label={t('adminB.properties.media.moveDown')} disabled={!editable || i === images.length - 1} onClick={() => move(i, 1)} />
                <Button size="xs" variant="ghost" icon={<Star />} disabled={!editable || i === 0} onClick={() => setHero(i)}>
                  {t('adminB.properties.media.setHero')}
                </Button>
                <Button size="xs" variant="ghost" iconOnly icon={<Trash2 />} aria-label={t('common.remove')} className="ml-auto text-danger" disabled={!editable} onClick={() => remove(i)} />
              </div>
            </li>
          ))}
        </ul>
      </Section>
      <div className="flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
        <Section title={t('adminB.properties.media.add')}>
          <FileUpload accept="image/*" multiple maxSize={MAX_IMAGE_BYTES} onChange={onUpload} disabled={!editable} label={t('adminB.properties.media.upload')} hint={t('adminB.properties.media.uploadHint')} compact />
          <div className="flex items-end gap-2">
            <Input label={t('adminB.properties.media.path')} placeholder="/renders/… or @assets/…" value={path} onChange={(e) => setPath(e.target.value)} size="sm" disabled={!editable} wrapperClassName="flex-1" onKeyDown={(e) => e.key === 'Enter' && addPath()} />
            <Button size="sm" variant="secondary" icon={<ImagePlus />} disabled={!editable || !path.trim()} onClick={addPath}>
              {t('common.add')}
            </Button>
          </div>
        </Section>
        {!editable && <InfoBanner tone="warn">{t('adminB.shared.readOnly')}</InfoBanner>}
        <div className="flex flex-wrap gap-2">
          <Button icon={<Save />} onClick={save} disabled={!editable || !dirty}>
            {t('common.save')}
          </Button>
          <Button variant="secondary" icon={<Undo2 />} onClick={() => setImages(property.images)} disabled={!dirty}>
            {t('common.reset')}
          </Button>
        </div>
        {dirty && <p className="text-xs text-warn">{t('adminB.shared.unsaved')}</p>}
      </div>
    </div>
  );
}
