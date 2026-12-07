'use client';

import DeliveryChecker from '@/components/DeliveryChecker';
import { useCart } from '@/components/CartProvider';
import { rupee } from '@/lib/site';
import { deliveryTotals } from '@/lib/shipping';

export default function DeliveryEstimate({ subtotal, className = '' }) {
  const { deliveryResult } = useCart();
  const rule = deliveryResult?.rule;
  const estimate = deliveryTotals(rule, subtotal);

  return <section className={'space-y-2 rounded-xl bg-cream p-4 text-sm ' + className} aria-label="Delivery estimate">
    <DeliveryChecker placeholder="Enter 6-digit pincode" />
    <div aria-live="polite">
      {estimate && <>
        <dl className="space-y-1">
          <div className="flex justify-between gap-3"><dt>Delivery charge</dt><dd>{estimate.charge === 0 ? 'FREE' : rupee(estimate.charge)}</dd></div>
          <div className="flex justify-between gap-3 font-semibold text-forest"><dt>Estimated total for this selection</dt><dd>{rupee(estimate.total)}</dd></div>
        </dl>
        <p className="mt-1 text-xs">{rule.deliveryTime} · {rule.cod ? 'Cash on Delivery available' : 'Cash on Delivery unavailable'}</p>
      </>}
    </div>
  </section>;
}
