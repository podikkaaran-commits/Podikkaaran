import { recordVisit } from '@/lib/db';
import { saleDate } from '@/lib/combo-sales';
import { trafficCampaign, VISITOR_ID } from '@/lib/traffic';

export async function POST(req) {
  if (req.headers.get('sec-fetch-site') === 'cross-site') return new Response(null, { status: 403 });
  const input = await req.json().catch(() => null);
  if (typeof input?.visitor !== 'string' || !VISITOR_ID.test(input.visitor)) return new Response(null, { status: 400 });
  try {
    await recordVisit({ day: saleDate(new Date()), visitor: input.visitor.toLowerCase(), ...trafficCampaign(input) });
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
