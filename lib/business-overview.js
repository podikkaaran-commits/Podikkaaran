import { orderProfit } from './combos';
import { periodKey, saleDate } from './combo-sales';

const emptyTotals = () => ({
  orders: 0, sales: 0, productCost: 0, costOrders: 0, razorpay: 0, codCollected: 0, codPending: 0,
  estimatedProfit: 0, estimatedOrders: 0, recordedProfit: 0, recordedOrders: 0,
  shippingCharges: 0, shippingCollected: 0, actualCourier: 0, shippingProfit: 0, courierOrders: 0,
});

function addMetrics(target, values) {
  for (const [metric, value] of Object.entries(values)) target[metric] += value;
}

function groupedReport(totals, groups) {
  return { totals, rows: [...groups].sort(([a], [b]) => b.localeCompare(a)).map(([key, values]) => ({ key, ...values })) };
}

export function reportFromDays(days, { from, to, period }) {
  const totals = emptyTotals();
  const groups = new Map();
  for (const { key: date, ...values } of days) {
    if ((from && date < from) || (to && date > to)) continue;
    addMetrics(totals, values);
    if (period === 'all') continue;
    const key = periodKey(date, period);
    const group = groups.get(key) || emptyTotals();
    addMetrics(group, values);
    groups.set(key, group);
  }
  return groupedReport(totals, groups);
}

export function businessOverview(orders, { from, to, period }) {
  const totals = emptyTotals();
  const groups = new Map();

  function record(at, values) {
    if (!Number.isFinite(Date.parse(at))) return;
    const date = saleDate(at);
    if ((from && date < from) || (to && date > to)) return;
    const key = periodKey(date, period);
    const group = period === 'all' ? null : groups.get(key) || emptyTotals();
    if (group) groups.set(key, group);
    addMetrics(totals, values);
    if (group) addMetrics(group, values);
  }

  for (const order of orders) {
    const { method, status, paidAt } = order.payment;
    const cod = method === 'cod';
    const activeSale = order.status !== 'Cancelled' && (cod || status === 'paid');
    if (activeSale) {
      const cost = order.expenses?.manufacturing;
      const estimate = orderProfit(order);
      const actual = orderProfit(order, true);
      const deliveryCharge = order.deliveryCharge ?? 0;
      const courier = order.fulfilment?.actualCourier;
      record(order.createdAt, {
        orders: 1, sales: order.total,
        shippingCharges: deliveryCharge,
        ...(Number.isFinite(courier) && { actualCourier: courier, shippingProfit: deliveryCharge - courier, courierOrders: 1 }),
        ...(Number.isFinite(cost) && { productCost: cost, costOrders: 1 }),
        ...(estimate !== null && { estimatedProfit: estimate, estimatedOrders: 1 }),
        ...(actual !== null && { recordedProfit: actual, recordedOrders: 1 }),
        ...(cod && status !== 'cod_collected' && { codPending: order.total }),
      });
    }

    if (method === 'razorpay' && status === 'paid') {
      record(paidAt || order.createdAt, { razorpay: order.total, shippingCollected: order.deliveryCharge ?? 0 });
    }
    if (cod && status === 'cod_collected') {
      const delivered = order.statusHistory?.find(entry => entry.status === 'Delivered');
      record(delivered?.at || order.createdAt, { codCollected: order.total, shippingCollected: order.deliveryCharge ?? 0 });
    }
  }

  return groupedReport(totals, groups);
}
