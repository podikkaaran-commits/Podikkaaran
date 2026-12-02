import { NextResponse } from 'next/server';
import { getOrder } from '@/lib/db';
import { publicOrder } from '@/lib/orders';
import { orderCookieName, rememberOrderMobile } from '@/lib/order-access';

export const dynamic = 'force-dynamic';

export async function GET(req, { params }) {
  const id = params.id.toUpperCase();
  const supplied = new URL(req.url).searchParams.get('mobile');
  const mobile = (supplied ?? req.cookies.get(orderCookieName(id))?.value ?? '').replace(/\D/g, '').slice(-10);
  const o = await getOrder(id);
  if (!o || o.customer.mobile !== mobile) return NextResponse.json({ error: 'Order not found. Check the order ID and mobile number.' }, { status: 404 });
  const response = NextResponse.json(publicOrder(o), { headers: { 'Cache-Control': 'private, no-store' } });
  return supplied ? rememberOrderMobile(response, req, id, mobile) : response;
}
