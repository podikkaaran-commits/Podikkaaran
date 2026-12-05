export function checkoutCompleted(order) {
  return order.status !== 'Cancelled' && (order.payment.method === 'cod' || order.payment.status === 'paid');
}

export function checkoutStatus(order) {
  if (order.status === 'Cancelled') return { label: 'Cancelled', tone: 'cancelled' };
  if (checkoutCompleted(order)) return { label: 'Completed', tone: 'success' };
  return { label: 'Awaiting payment', tone: 'pending' };
}

export function paymentStatus(payment) {
  if (['paid', 'cod_collected'].includes(payment.status)) return { label: 'Payment done', tone: 'success' };
  if (payment.method === 'cod') return { label: 'Pay on delivery', tone: 'pending' };
  return { label: 'Awaiting payment', tone: 'pending' };
}

export function matchesOrderPayment(order, filter) {
  const { method, status } = order.payment;
  switch (filter) {
    case 'cod': return method === 'cod';
    case 'online-paid': return method === 'razorpay' && status === 'paid';
    case 'payment-awaiting': return method === 'razorpay' && status === 'awaiting_payment' && order.status !== 'Cancelled';
    default: return !filter || filter === 'all';
  }
}
