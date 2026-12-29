import { Dashboard } from '@/components/dashboard';
import { TopBar } from '@/components/top-bar';
import { readLayout } from '@/server/layout';
import { snapshot } from '@/server/snapshot';

export const dynamic = 'force-dynamic';

export default function Page() {
  const data = snapshot();
  return <div className="frame"><TopBar snapshot={data} /><Dashboard snapshot={data} initialLayout={readLayout()} /></div>;
}
