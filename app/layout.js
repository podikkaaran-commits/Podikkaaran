import './globals.css';
import Link from 'next/link';
import { SITE, rupee } from '@/lib/site';
import { getProducts, getSettings } from '@/lib/storefront';
import { publicSettings } from '@/lib/db';
import CartProvider from '@/components/CartProvider';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import CartDrawer from '@/components/CartDrawer';
import WhatsApp from '@/components/WhatsApp';
import Analytics, { GoogleTagFallback, MetaPixelFallback } from '@/components/Analytics';
import StoreTraffic from '@/components/StoreTraffic';
import JsonLd from '@/components/JsonLd';
import { orgSchema, localSchema } from '@/lib/schema';

export const dynamic = 'force-dynamic';
const googleVerification = [...new Set([
  'TADuxlrykb1iMJbXQmbb0EnkpNaPLCNLnkBkL7dz3zA',
  process.env.NEXT_PUBLIC_GSC_VERIFICATION?.trim(),
].filter(Boolean))];

export const metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: 'Homemade Podi Online in Chennai | PODIKKAARAN – Amma Samayal Taste', template: '%s | PODIKKAARAN' },
  description: 'Buy homemade South Indian podi online – Curry Leaf, Moringa & Paruppu Podi. Podi delivery in Chennai and across India. COD available.',
  openGraph: { type: 'website', siteName: 'PODIKKAARAN', locale: 'en_IN', images: ['/images/curry-pouch.jpg'] },
  verification: { google: googleVerification },
};
export const viewport = { themeColor: '#174D2B' };

export default async function RootLayout({ children }) {
  const [catalogue, rawSettings] = await Promise.all([getProducts(), getSettings()]);
  const settings = publicSettings(rawSettings);
  const products = catalogue.filter((p) => p.active).map(({ slug, name, price, originalPrice, weight, stock, images, comboEligibility, comboSlugs }) => ({ slug, name, price, originalPrice, weight, stock, images, comboEligibility, comboSlugs }));
  return (
    <html lang="en-IN">
      <head>
        <JsonLd data={orgSchema()} /><JsonLd data={localSchema()} />
      </head>
      <body>
        <GoogleTagFallback />
        <MetaPixelFallback />
        <CartProvider products={products} settings={settings}>
          <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">Skip to content</a>
          {rawSettings.shipping.freeEnabled && <div className="bg-forest px-4 py-2 text-center text-sm font-semibold text-cream">
            <Link href="/policies/shipping-policy" className="hover:underline">Enjoy FREE Delivery on orders of {rupee(rawSettings.shipping.minimums.chennai)} and above in Chennai!</Link>
          </div>}
          <Header />
          <main id="main" className="page-in">{children}</main>
          <Footer whatsapp={settings.whatsappNumber} />
          <CartDrawer /><WhatsApp />
        </CartProvider>
        <Analytics />
        <StoreTraffic />
      </body>
    </html>
  );
}
