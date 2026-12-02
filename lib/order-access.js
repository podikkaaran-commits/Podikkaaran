export function orderCookieName(id) {
  return 'pk_order_' + id.toUpperCase();
}

export function rememberOrderMobile(response, req, id, mobile) {
  response.cookies.set(orderCookieName(id), mobile, {
    httpOnly: true,
    secure: new URL(req.url).protocol === 'https:',
    sameSite: 'lax',
    maxAge: 30 * 24 * 60 * 60,
    path: '/api/orders/' + id.toUpperCase(),
  });
  return response;
}
