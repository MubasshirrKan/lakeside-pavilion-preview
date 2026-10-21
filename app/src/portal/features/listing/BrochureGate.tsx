import { Modal } from '@/components/ui/Modal';
import { useT } from '@/i18n/useT';
import type { Property, PropertyDocument, User } from '@/data/types';
import { downloadDocument } from './DocumentsTab';
import { LeadForm } from './LeadForm';

export function BrochureGate({ property, doc, user, open, onClose }: { property: Property; doc: PropertyDocument | null; user?: User; open: boolean; onClose: () => void }) {
  const { t } = useT();
  return (
    <Modal open={open} onClose={onClose} title={t('portalA.listing.brochure.title')} description={t('portalA.listing.brochure.desc', { name: property.name })} size="sm">
      <LeadForm
        property={property}
        source="brochure"
        user={user}
        compact
        onDone={() => {
          if (doc) downloadDocument(doc, property);
          onClose();
        }}
      />
    </Modal>
  );
}
