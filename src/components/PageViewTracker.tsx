'use client';

import {useEffect} from 'react';
import {usePathname} from 'next/navigation';
import {trackEvent} from '@/lib/analytics';

export function PageViewTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname || pathname.startsWith('/admin') || pathname.startsWith('/ur/admin')) return;
    trackEvent('page_view');
    const machineMatch = pathname.match(/^\/(?:ur\/)?machines\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/);
    if (machineMatch) trackEvent('machine_view', {label: machineMatch[1]});
  }, [pathname]);

  return null;
}
