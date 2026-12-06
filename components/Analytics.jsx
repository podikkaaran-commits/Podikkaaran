import Script from 'next/script';

const container = process.env.NEXT_PUBLIC_GTM_ID || 'GTM-N73VZF2W';
const gtm = /^GTM-[A-Z0-9]+$/.test(container) ? container : null;
const pixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID || '1042658601418982';
const px = /^\d+$/.test(pixelId) ? pixelId : null;

export function GoogleTagFallback() {
  if (!gtm) return null;
  return <noscript>
    <iframe src={`https://www.googletagmanager.com/ns.html?id=${gtm}`} height="0" width="0"
      style={{ display: 'none', visibility: 'hidden' }} title="Google Tag Manager" referrerPolicy="no-referrer" />
  </noscript>;
}

export function MetaPixelFallback() {
  if (!px) return null;
  return <noscript>
    {/* Meta's no-script tracking endpoint must be requested directly by the browser. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={`https://www.facebook.com/tr?id=${px}&ev=PageView&noscript=1`} height="1" width="1"
      alt="" style={{ display: 'none' }} referrerPolicy="no-referrer" />
  </noscript>;
}

export default function Analytics() {
  const ga = process.env.NEXT_PUBLIC_GA4_ID;
  const directGA = ga && !gtm; // avoid double-counting when GA4 is also configured inside GTM
  return (
    <>
      {gtm && <Script id="gtm" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];(function(w,d,s,l,i){w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtm}');`}</Script>}
      {directGA && <>
        <Script src={`https://www.googletagmanager.com/gtag/js?id=${ga}`} strategy="afterInteractive" />
        <Script id="ga4" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.gtag=gtag;window.__pkGA=true;gtag('js',new Date());gtag('config','${ga}');`}</Script>
      </>}
      {px && <Script id="meta-pixel" strategy="afterInteractive">{`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${px}');fbq('track','PageView');`}</Script>}
    </>
  );
}
