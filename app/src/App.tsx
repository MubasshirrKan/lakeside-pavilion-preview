import { RouterProvider } from 'react-router-dom';
import { PrefsProvider } from '@/i18n/prefs';
import { ToastProvider } from '@/components/ui/Toast';
import { router } from '@/router';
import { AIProvider } from '@/ai/AIProvider';

export default function App() {
  return (
    <PrefsProvider>
      <ToastProvider>
        <RouterProvider router={router} />
        <AIProvider />
      </ToastProvider>
    </PrefsProvider>
  );
}
