'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { rupee } from '@/lib/site';
import { checkoutStatus, matchesOrderPayment, paymentStatus } from '@/lib/order-status';
import { matchesOrderDate } from '@/lib/combo-sales';
import OrderBadge from '@/components/OrderBadge';
import { configuredCombos, orderLines } from '@/lib/combos';
import AdminCombos, { ProductEligibility } from '@/components/AdminCombos';
import { BusinessCosts, ComboAnalytics, Fulfilment } from '@/components/AdminBusiness';
import AdminShipping from '@/components/AdminShipping';

const BusinessOverview = dynamic(() => import('@/components/BusinessOverview'), { loading: () => <p role="status">Loading business overview…</p> });
const AdminTraffic = dynamic(() => import('@/components/AdminTraffic'), { loading: () => <p role="status">Loading traffic report…</p> });

const STATUSES = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
const TABS = { Orders: 'orders', 'Business Overview': 'business', 'Traffic & Purchases': 'session', Products: 'catalogue',
  'Combo Offers': 'catalogue', 'Combo Analytics': 'orders', Settings: 'settings' };
const ORDERS_PER_PAGE = 20;
const api = (body) => fetch('/api/admin/data', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

export default function AdminApp() {
  const [views, setViews] = useState({}), [auth, setAuth] = useState(null), [pw, setPw] = useState(''), [err, setErr] = useState(''), [tab, setTab] = useState('Orders'), [flash, setFlash] = useState('');
  const [loadError, setLoadError] = useState({});
  const requests = useRef({});
  const view = TABS[tab], data = views[view];
  const signedOut = auth === false;
  const section = auth === null ? 'session' : view === 'session' ? null : view;
  const load = useCallback(async (section, signal) => {
    const request = Symbol(section);
    requests.current[section] = request;
    const current = () => !signal?.aborted && requests.current[section] === request;
    setLoadError(previous => ({ ...previous, [section]: '' }));
    try {
      const response = await fetch('/api/admin/data?view=' + section, { signal, cache: 'no-store' });
      if (!current()) return;
      if (response.status === 401) { requests.current = {}; setViews({}); setAuth(false); return; }
      if (!response.ok) throw new Error('Could not load this section. Please try again.');
      const result = await response.json();
      if (current()) { setViews(previous => ({ ...previous, [section]: result })); setAuth(true); }
    } catch {
      if (current()) setLoadError(previous => ({ ...previous, [section]: 'Could not load this section. Please try again.' }));
    }
  }, []);
  useEffect(() => {
    if (signedOut || !section) return;
    const controller = new AbortController();
    load(section, controller.signal);
    return () => controller.abort();
  }, [section, signedOut, load]);
  const reload = () => {
    setViews(previous => ({ ...previous, business: undefined }));
    return load(view);
  };
  const note = (m) => { setFlash(m); setTimeout(() => setFlash(''), 2500); };

  async function login(e) {
    e.preventDefault(); setErr('');
    const r = await fetch('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: pw }) });
    if (r.ok) { setPw(''); setAuth(true); } else setErr((await r.json()).error);
  }
  async function logout() {
    const response = await fetch('/api/admin/login', { method: 'DELETE' });
    if (!response.ok) { note('Could not log out. Please try again.'); return; }
    requests.current = {};
    setViews({});
    setAuth(false);
  }

  const loading = loadError[section]
    ? <div role="alert" className="space-y-2"><p>{loadError[section]}</p><button type="button" className="btn-outline" onClick={() => load(section)}>Retry</button></div>
    : <p role="status">{auth === null ? 'Checking admin session…' : `Loading ${tab.toLowerCase()}…`}</p>;

  if (auth === null) return <div className="wrap py-10">{loading}</div>;
  if (!auth) return (
    <form onSubmit={login} className="wrap max-w-sm space-y-3 py-16"><h1 className="text-3xl">Admin login</h1>
      <label className="label" htmlFor="pw">Password</label><input id="pw" type="password" className="input" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" />
      {err && <p className="err" role="alert">{err}</p>}<button className="btn-primary w-full">Log in</button></form>
  );
  return (
    <div className="wrap py-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl">Admin dashboard</h1><button onClick={logout} className="btn-outline">Log out</button></div>
      <nav aria-label="Admin sections" className="mb-5 flex gap-2 overflow-x-auto p-1 md:flex-wrap">
        {Object.keys(TABS).map(t => <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)} className={(tab === t ? 'btn-primary' : 'btn-outline') + ' shrink-0 whitespace-nowrap'}>{t}</button>)}
      </nav>
      {flash && <p className="fixed right-4 top-20 z-50 rounded-lg bg-forest px-4 py-2 text-cream shadow-lg" role="status">{flash}</p>}
      {view !== 'session' && (!data || loadError[view]) && loading}
      {tab === 'Orders' && data && <Orders orders={data.orders} reload={reload} note={note} />}
      {tab === 'Business Overview' && data && <BusinessOverview days={data.days} />}
      {tab === 'Traffic & Purchases' && <AdminTraffic />}
      {tab === 'Products' && data && <Products products={data.products} settings={data.settings} reload={reload} note={note} />}
      {tab === 'Combo Offers' && data && <AdminCombos settings={data.settings} products={data.products} api={api} reload={reload} note={note} />}
      {tab === 'Combo Analytics' && data && <ComboAnalytics orders={data.orders} />}
      {tab === 'Settings' && data && <div className="space-y-4"><AdminShipping settings={data.settings} api={api} reload={reload} note={note} /><Settings settings={data.settings} reload={reload} note={note} /><BusinessCosts business={data.settings.business} api={api} reload={reload} note={note} /></div>}
    </div>
  );
}

function Orders({ orders, reload, note }) {
  const [filter, setFilter] = useState('All'), [rng, setRng] = useState({ from: '', to: '' });
  const [payment, setPayment] = useState('all');
  const [page, setPage] = useState(1);
  const list = useMemo(() => orders.filter(order =>
    (filter === 'All' || order.status === filter) &&
    matchesOrderPayment(order, payment) &&
    matchesOrderDate(order, rng.from, rng.to)
  ), [orders, filter, payment, rng]);
  const pageCount = Math.ceil(list.length / ORDERS_PER_PAGE);
  const currentPage = Math.min(page, pageCount || 1);
  const pageStart = (currentPage - 1) * ORDERS_PER_PAGE;
  const visibleOrders = list.slice(pageStart, pageStart + ORDERS_PER_PAGE);
  const exportQuery = new URLSearchParams({ format: 'shadowfax', status: filter, payment, ...rng });
  const change = async (id, status) => { const r = await api({ kind: 'order', id, status }); if (r.ok) { note('Status updated'); reload(); } else note((await r.json()).error || 'Could not update order'); };
  return (<div>
    <div className="mb-3 flex flex-wrap gap-2 text-sm" role="group" aria-label="Delivery status filter">{['All', ...STATUSES].map((s) => <button key={s} aria-pressed={filter === s} onClick={() => { setFilter(s); setPage(1); }} className={`rounded-full px-3 py-1 ${filter === s ? 'bg-forest text-cream' : 'bg-cream'}`}>{s}</button>)}</div>
    <div className="mb-4 flex flex-wrap items-end gap-3 rounded-xl bg-cream p-3 text-sm">
      <label><span className="label">Payment filter</span>
        <select className="input" value={payment} onChange={event => { setPayment(event.target.value); setPage(1); }}>
          <option value="all">All payment types</option>
          <option value="cod">Cash on Delivery (COD)</option>
          <option value="online-paid">Online Paid</option>
          <option value="payment-awaiting">Payment Awaiting</option>
        </select>
      </label>
      <div><label className="label" htmlFor="df">From date</label><input id="df" type="date" className="input" value={rng.from} onChange={e => { setRng({ ...rng, from: e.target.value }); setPage(1); }} /></div>
      <div><label className="label" htmlFor="dt2">To date</label><input id="dt2" type="date" className="input" value={rng.to} onChange={e => { setRng({ ...rng, to: e.target.value }); setPage(1); }} /></div>
      {payment === 'payment-awaiting'
        ? <p className="text-sm">Shadowfax export is available for COD and paid orders.</p>
        : <a className="btn-accent" href={'/api/admin/export?' + exportQuery}>⬇ Download orders (Shadowfax Excel)</a>}
    </div>
    {!list.length && <p>No orders match these filters.</p>}
    {pageCount > 1 && <nav aria-label="Order pages" className="mb-4 flex flex-wrap items-center gap-2 text-sm">
      <span role="status">Orders {pageStart + 1}–{pageStart + visibleOrders.length} of {list.length}</span>
      <button className="btn-outline" type="button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Previous</button>
      <button className="btn-outline" type="button" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}>Next</button>
    </nav>}
    <div className="space-y-4">{visibleOrders.map((o) => (
      <article key={o.id} className="card p-4 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2"><div><b className="text-base">{o.id}</b><div className="text-xs">{new Date(o.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</div></div>
          <div className="flex flex-wrap items-center gap-2">
            <OrderBadge status={checkoutStatus(o)} />
            <span className="text-xs font-semibold">{o.payment.method === 'cod' ? 'COD' : 'Online'}</span>
            {checkoutStatus(o).label !== paymentStatus(o.payment).label && <OrderBadge status={paymentStatus(o.payment)} />}
            <label className="flex items-center gap-2 text-xs">
              Delivery status
              <select className="input !w-auto" value={o.status} onChange={(e) => change(o.id, e.target.value)}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
            </label>
          </div>
        </div>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          <div><b>Customer</b><br />{o.customer.name}<br />{o.customer.mobile}</div>
          <div><b>Delivery address</b><br />{o.customer.house}, {o.customer.street}<br />{o.customer.area}, {o.customer.city}<br />{o.customer.state}<br /><b>Pincode {o.customer.pincode}</b></div>
          <div><b>Products ordered</b>
            <ul className="my-1 divide-y divide-brown/10">{orderLines(o).map((i, index) => (
              <li key={i.slug + index} className="flex flex-wrap justify-between gap-x-2 py-1">
                <span>{i.name} ({i.weight}){i.contents && <small className="block">{i.contents.map(p => p.name + ' ×' + p.qty).join(' · ')} · Save {rupee(i.savings)} per combo</small>}</span>
                <span><b>Qty {i.qty}</b> · {rupee(i.price * i.qty)}</span>
              </li>
            ))}</ul>
            <div>Product revenue: {rupee(o.subtotal)}</div><div>Delivery: {rupee(o.deliveryCharge)}</div><div className="font-bold">Total: {rupee(o.total)}</div></div></div>
        <Fulfilment order={o} api={api} note={note} reload={reload} />
      </article>))}</div></div>);
}

function Products({ products, settings, reload, note }) {
  const [drafts, setDrafts] = useState({});
  const combos = configuredCombos(settings);
  const rows = products.map(p => ({ ...p, manufacturingCost: settings.business?.productCosts?.[p.slug], ...drafts[p.slug] }));
  const up = (slug, key, value) => setDrafts(current => ({ ...current, [slug]: {
    ...current[slug], [key]: value,
    ...(key === 'comboSlugs' && { comboEligibility: 'selected' }),
  } }));
  const save = async () => {
    const r = await api({ kind: 'products', products: Object.entries(drafts).map(([slug, patch]) => ({ slug, ...patch })) });
    if (r.ok) { await reload(); setDrafts({}); note('Products saved'); } else note((await r.json()).error || 'Could not save products');
  };
  return (<div className="space-y-6">
    <section className="card p-4">
      <h2 className="mb-3 text-xl">Existing products</h2>
      <div className="divide-y divide-brown/10">
        {rows.map(p => (
          <div key={p.slug} className="grid grid-cols-2 items-end gap-3 py-4 md:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))_auto]">
            <h3 className="col-span-2 self-center font-semibold md:col-span-1">{p.name} <span className="text-xs">({p.weight})</span></h3>
            {[
              ['originalPrice', 'Original price (₹)', 0],
              ['price', 'Selling price (₹)', 1],
              ['stock', 'Stock', 0],
            ].map(([key, label, min]) => (
              <label key={key} className="min-w-0">
                <span className="label">{label}</span>
                <input aria-label={p.name + ' ' + label} className="input" type="number" min={min} value={p[key] ?? ''} onChange={e => up(p.slug, key, e.target.value)} />
              </label>
            ))}
            <label className="flex min-h-11 items-center gap-2">
              <input type="checkbox" checked={p.active} onChange={e => up(p.slug, 'active', e.target.checked)} aria-label={p.name + ' active'} /> {p.active ? 'Active' : 'Inactive'}
            </label>
            <label><span className="label">Manufacturing cost per pack (₹)</span><input className="input" type="number" min="0" step="0.01"
              aria-label={p.name + ' manufacturing cost'} value={p.manufacturingCost ?? ''} onChange={e => up(p.slug, 'manufacturingCost', e.target.value)} /></label>
            <div className="col-span-2 md:col-span-4"><ProductEligibility product={p} combos={combos} update={(key, value) => up(p.slug, key, value)} /></div>
            <details className="col-span-2 rounded-lg bg-cream p-3 text-sm md:col-span-4">
              <summary className="cursor-pointer font-semibold text-forest">Product details and images</summary>
              <div className="mt-3 space-y-2">
                {p.description && <p>{p.description}</p>}
                {p.ingredients && <p><b>Ingredients</b> · {p.ingredients}</p>}
                {p.usage?.length > 0 && <ul className="list-disc pl-5">{p.usage.map(step => <li key={step}>{step}</li>)}</ul>}
                {p.storage && <p><b>Storage</b> · {p.storage}</p>}
                <div className="flex flex-wrap gap-2">{p.images.map((src, index) => <a key={src} href={src} target="_blank" rel="noreferrer">
                  <img src={src} alt={`${p.name} – image ${index + 1}`} width="96" height="112" loading="lazy" className="h-28 w-24 rounded-lg bg-white object-contain" />
                </a>)}</div>
              </div>
            </details>
          </div>
        ))}
      </div>
      <button onClick={save} className="btn-primary mt-3">Save changes</button>
    </section>
    <AddProduct combos={combos} reload={reload} note={note} />
  </div>);
}

const EMPTY = { name: '', tamilName: '', originalPrice: '', price: '', weight: '100g', stock: '', badge: '', short: '', description: '', ingredients: '', usage: '', storage: '', images: [] };
function AddProduct({ combos, reload, note }) {
  const [f, setF] = useState(EMPTY), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function upload(e) {
    setErr(''); const urls = [];
    for (const file of e.target.files) {
      const fd = new FormData(); fd.append('file', file);
      const r = await fetch('/api/admin/upload', { method: 'POST', body: fd }); const j = await r.json();
      if (!r.ok) { setErr(j.error); break; } urls.push(j.url);
    }
    setF((x) => ({ ...x, images: [...x.images, ...urls] })); e.target.value = '';
  }
  async function submit(e) {
    e.preventDefault(); setErr(''); setBusy(true);
    const r = await api({ kind: 'addProduct', product: f }); const j = await r.json(); setBusy(false);
    if (!r.ok) return setErr(j.error);
    note('Product added: /products/' + j.slug); setF(EMPTY); reload();
  }
  const T = (k, l, extra = {}) => <div className={extra.wide ? 'sm:col-span-2' : ''}><label className="label" htmlFor={'n-' + k}>{l}</label>{extra.area ? <textarea id={'n-' + k} rows={3} className="input" value={f[k]} onChange={set(k)} /> : <input id={'n-' + k} type={extra.type || 'text'} className="input" value={f[k] ?? ''} step={k === 'manufacturingCost' ? '0.01' : undefined} onChange={set(k)} />}</div>;
  return (
    <form onSubmit={submit} className="card space-y-4 p-5"><h2 className="text-xl">Add new product</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {T('name', 'Product name *')}{T('tamilName', 'Tamil name (optional)')}
        {T('originalPrice', 'Original price (₹)', { type: 'number' })}{T('price', 'Selling price (₹) *', { type: 'number' })}{T('weight', 'Weight (e.g. 100g)')}
        {T('stock', 'Stock quantity', { type: 'number' })}{T('badge', 'Badge (e.g. New)')}
        {T('short', 'Short description (1 line)', { wide: true })}
        {T('description', 'Full description', { wide: true, area: true })}
        {T('ingredients', 'Ingredients (as printed on pack)', { wide: true, area: true })}
        {T('usage', 'How to use (one point per line)', { wide: true, area: true })}
        {T('storage', 'Storage instructions (blank = default)', { wide: true })}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {T('manufacturingCost', 'Manufacturing cost per pack (₹)', { type: 'number' })}
        <ProductEligibility product={f} combos={combos} update={(key, value) => setF(current => ({ ...current, [key]: value }))} />
      </div>
      <div><label className="label" htmlFor="imgs">Product images * (first image = main pouch photo; JPG/PNG/WEBP, max 5MB each)</label>
        <input id="imgs" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={upload} className="max-w-full text-sm" />
        <div className="mt-2 flex flex-wrap gap-2">{f.images.map((u) => <div key={u} className="relative"><img src={u} alt="" className="h-20 w-16 rounded-lg object-cover ring-1 ring-brown/20" /><button type="button" aria-label="Remove image" onClick={() => setF({ ...f, images: f.images.filter((x) => x !== u) })} className="absolute -right-1 -top-1 grid h-5 w-5 place-items-center rounded-full bg-red-700 text-xs text-white">×</button></div>)}</div></div>
      <p className="text-xs">Only enter ingredients and claims that are true for this product.</p>
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn-primary" disabled={busy}>{busy ? 'Adding…' : 'Add product'}</button>
    </form>);
}

function Settings({ settings, reload, note }) {
  const [s, setS] = useState(settings);
  const set = (k) => (e) => setS({ ...s, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const save = async (e) => {
    e.preventDefault();
    const { chennaiPinMin, chennaiPinMax, deliveryTime, whatsappNumber, codEnabled } = s;
    const r = await api({ kind: 'settings', settings: { chennaiPinMin, chennaiPinMax, deliveryTime, whatsappNumber, codEnabled } });
    if (r.ok) { note('Settings saved'); reload(); }
  };
  const N = ([k, l]) => <div key={k}><label className="label" htmlFor={k}>{l}</label><input id={k} type="number" min="0" className="input" value={s[k]} onChange={set(k)} /></div>;
  return (<form onSubmit={save} className="card max-w-xl space-y-4 p-5"><h2 className="text-xl">Delivery area and store settings</h2>
    <div className="grid gap-3 sm:grid-cols-2">{[['chennaiPinMin', 'Chennai pincode from'], ['chennaiPinMax', 'Chennai pincode to']].map(N)}</div>
    <div><label className="label" htmlFor="dt">Delivery time text</label><input id="dt" className="input" value={s.deliveryTime} onChange={set('deliveryTime')} /></div>
    <div><label className="label" htmlFor="wa">WhatsApp Business number (digits, with country code, e.g. 91XXXXXXXXXX)</label><input id="wa" className="input" value={s.whatsappNumber} onChange={set('whatsappNumber')} /></div>
    <label className="flex items-center gap-2"><input type="checkbox" checked={s.codEnabled} onChange={set('codEnabled')} /> Cash on Delivery enabled</label>
    <button className="btn-primary">Save settings</button></form>);
}
