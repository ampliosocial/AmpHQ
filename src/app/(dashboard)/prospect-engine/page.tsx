import type { Metadata } from 'next';
import ProspectEngineView from '@/components/prospectEngine/ProspectEngineView';

export const metadata: Metadata = {
  title: 'Prospect Engine',
};

export const dynamic = 'force-dynamic';

// Importing a large seed playlist reads many YouTube pages in one Server Action.
export const maxDuration = 300;

export default function ProspectEnginePage() {
  return <ProspectEngineView />;
}
