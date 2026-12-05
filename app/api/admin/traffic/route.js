import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { getTrafficReport } from '@/lib/db';

const date = value => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return NaN;
  const ms = Date.parse(value);
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === value ? ms : NaN;
};

export async function GET(req) {
  if (!isAdmin()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const params = new URL(req.url).searchParams;
  const from = params.get('from'), to = params.get('to');
  const length = (date(to) - date(from)) / 86400000;
  if (!Number.isFinite(length) || length < 0 || length > 365) {
    return NextResponse.json({ error: 'Choose a valid date range of up to 366 days.' }, { status: 400 });
  }
  try {
    return NextResponse.json(await getTrafficReport(from, to), { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return NextResponse.json({ error: 'Traffic reporting is unavailable. Confirm that the traffic database migration has been applied.' }, { status: 503 });
  }
}
