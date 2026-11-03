import { Suspense } from 'react';
import { Dashboard } from '@/components/Dashboard';
import { Masthead } from '@/components/Masthead';

export default function Page() {
  // A seed vem da URL (?seed=), lida no cliente. Enquanto isso, só o cabeçalho.
  return (
    <Suspense fallback={<Masthead />}>
      <Dashboard />
    </Suspense>
  );
}
