'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { saleDate } from '@/lib/combo-sales';
import { getBrowserCampaign, VISITOR_ID } from '@/lib/traffic';

const sent = new Set();
let visitor;

export default function StoreTraffic() {
  const pathname = usePathname();
  useEffect(() => {
    function record() {
      if (!pathname || pathname.startsWith('/admin') || document.visibilityState === 'hidden') return;
      const campaign = getBrowserCampaign();
      if (!campaign) return;
      try {
        visitor ||= localStorage.getItem('pk_visitor');
        if (!VISITOR_ID.test(visitor || '')) {
          visitor = crypto.randomUUID();
          localStorage.setItem('pk_visitor', visitor);
        }
      } catch {
        visitor ||= crypto.randomUUID();
      }
      const key = JSON.stringify([saleDate(new Date()), visitor, campaign]);
      if (sent.has(key)) return;
      sent.add(key);
      fetch('/api/traffic', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true,
        body: JSON.stringify({ visitor, ...campaign }),
      }).then(response => {
        if (!response.ok) sent.delete(key);
      }).catch(() => sent.delete(key));
    }
    record();
    document.addEventListener('visibilitychange', record);
    return () => document.removeEventListener('visibilitychange', record);
  }, [pathname]);
  return null;
}
