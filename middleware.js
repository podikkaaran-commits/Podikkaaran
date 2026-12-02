import { NextResponse } from 'next/server';
import { rememberOrderMobile } from '@/lib/order-access';

// Old order links used a mobile query parameter. Remove it before serving any page tags.
export function middleware(req) {
  const url = req.nextUrl.clone();
  if (!url.searchParams.has('m')) return NextResponse.next();
  const id = url.searchParams.get('id')?.toUpperCase();
  const mobile = url.searchParams.get('m');
  url.searchParams.delete('m');
  const response = NextResponse.redirect(url);
  response.headers.set('Cache-Control', 'private, no-store');
  response.headers.set('Referrer-Policy', 'no-referrer');
  if (/^PK\d{6}-[A-F0-9]{8}$/.test(id || '') && /^\d{10}$/.test(mobile || '')) {
    rememberOrderMobile(response, req, id, mobile);
  }
  return response;
}

export const config = { matcher: '/order' };
