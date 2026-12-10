'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useCart } from '@/components/CartProvider';
import { rupee } from '@/lib/site';

export default function CartFeedback() {
  const { cartNotice, setCartNotice, bump, count, subtotal } = useCart();
  const pathname = usePathname();
  const browsing = !['/cart', '/checkout', '/order', '/admin'].includes(pathname);

  useEffect(() => {
    if (!cartNotice) return;
    const timeout = setTimeout(() => setCartNotice(''), 4500);
    return () => clearTimeout(timeout);
  }, [bump, cartNotice, setCartNotice]);

  return <>
    <div className="pointer-events-none fixed inset-x-3 top-20 z-50 flex justify-end sm:left-auto sm:w-80" role="status">
      {browsing && cartNotice && <div className="card fade-in flex w-full items-center gap-3 p-3 text-sm text-forest">
        <span key={bump} className="flex-1 font-semibold">{cartNotice}</span>
        {count > 0 && <Link href="/cart" className="pointer-events-auto hidden shrink-0 rounded-lg px-2 py-2 font-bold underline md:inline-flex">View cart</Link>}
      </div>}
    </div>
    {browsing && count > 0 && <Link href="/cart" className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex min-h-11 items-center justify-between gap-2 rounded-full bg-forest px-5 py-3 text-sm font-semibold text-cream shadow-xl md:hidden">
      <span>View cart · {count} {count === 1 ? 'item' : 'items'}</span><span>{rupee(subtotal)}</span>
    </Link>}
  </>;
}
