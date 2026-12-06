'use client';

import { useEffect, useState } from 'react';
import { saleDate } from '@/lib/combo-sales';

const day = 86400000;
const format = value => Number(value).toLocaleString('en-IN');
const metrics = [
  ['visitors', 'Website visitors'],
  ['paidVisitors', 'Visitors from ads'],
  ['placed', 'Orders placed'],
  ['purchases', 'Paid purchases'],
  ['paidPurchases', 'Paid purchases from ads'],
  ['cod_pending', 'COD awaiting collection'],
  ['awaiting', 'Online payment awaiting'],
];

export default function AdminTraffic() {
  const [range, setRange] = useState(() => lastDays(7));
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setReport(null);
    setError('');
    if (!range.from || !range.to || range.from > range.to) {
      setError('Choose a start date and an end date.');
      return;
    }
    (async () => {
      try {
        const response = await fetch('/api/admin/traffic?' + new URLSearchParams(range), { signal: controller.signal, cache: 'no-store' });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Could not load traffic reporting.');
        if (!controller.signal.aborted) setReport(result);
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message);
      }
    })();
    return () => controller.abort();
  }, [range, refresh]);

  return <section className="space-y-4">
    <h2 className="text-2xl">Traffic &amp; Purchases</h2>
    <div className="flex flex-wrap items-end gap-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Quick reporting date ranges">
        {[[1, 'Today'], [7, 'Last 7 days'], [30, 'Last 30 days']].map(([days, label]) => (
          <button key={days} type="button" className="btn-outline" onClick={() => setRange(lastDays(days))}>{label}</button>
        ))}
      </div>
      <label><span className="label">From (IST)</span><input className="input" type="date" value={range.from} onChange={e => setRange(value => ({ ...value, from: e.target.value }))} /></label>
      <label><span className="label">To (IST)</span><input className="input" type="date" value={range.to} onChange={e => setRange(value => ({ ...value, to: e.target.value }))} /></label>
      <button type="button" className="btn-outline" onClick={() => setRefresh(value => value + 1)}>Refresh report</button>
    </div>
    {error ? <p className="err" role="alert">{error}</p> : !report ? <p role="status">Loading traffic report…</p> : <>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {metrics.map(([key, label]) => <div className="card p-3 sm:p-4" key={key}>
          <dt className="text-sm">{label}</dt>
          <dd className="mt-1 text-2xl font-bold text-forest">{format(report[key])}</dd>
        </div>)}
      </dl>
      <p className="text-sm">{report.trackingSince ? 'Visitor tracking began on ' + report.trackingSince + '.' : 'No website visits have been recorded yet.'} Visitors are distinct browsers within the selected dates. Purchases count paid online orders and collected COD, grouped by order date.</p>
      <p className="text-sm">For campaign reporting, use <code>utm_source</code>, <code>utm_medium</code> and <code>utm_campaign</code> in ad links. Use <code>cpc</code> or <code>paid_social</code> for ads. A browser can appear in multiple campaign rows.</p>
      <div className="card overflow-x-auto p-3" role="region" aria-label="Traffic by campaign" tabIndex={0}>
        <table className="w-full text-left text-sm">
          <thead><tr className="border-b border-brown/20">
            {['Source', 'Medium', 'Campaign', 'Visitors', 'Orders placed', 'Paid purchases', 'COD pending', 'Payment awaiting'].map(label => <th key={label} className="whitespace-nowrap p-2" scope="col">{label}</th>)}
          </tr></thead>
          <tbody>
            {report.campaigns.map(row => <tr className="border-b border-brown/10" key={JSON.stringify([row.source, row.medium, row.campaign])}>
              <th scope="row" className="p-2">{row.source === 'an' ? 'ad' : row.source}</th><td className="p-2">{row.medium || '—'}</td><td className="p-2">{row.campaign || '—'}</td>
              {[row.visitors, row.placed, row.purchases, row.cod_pending, row.awaiting].map((count, index) => <td className="p-2" key={index}>{format(count)}</td>)}
            </tr>)}
            {report.campaigns.length === 0 && <tr><td className="p-2" colSpan={8}>No traffic or orders for this date range.</td></tr>}
          </tbody>
        </table>
      </div>
    </>}
  </section>;
}

function lastDays(days) {
  const now = Date.now();
  return { from: saleDate(new Date(now - (days - 1) * day)), to: saleDate(new Date(now)) };
}
