import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { useT } from '@/i18n/useT';

export default function NotFoundPage() {
  const { t } = useT();
  return (
    <div className="flex min-h-[60svh] items-center justify-center">
      <EmptyState
        size="lg"
        className="w-full max-w-lg"
        icon={<Compass />}
        title={t('common.notFound')}
        description={t('common.notFoundHint')}
        action={
          <Button variant="primary">
            <Link to="/" className="text-inherit hover:no-underline">
              {t('common.goHome')}
            </Link>
          </Button>
        }
      />
    </div>
  );
}
