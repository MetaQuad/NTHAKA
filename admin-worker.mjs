// Dedicated staff origin; reuse the existing market Worker and its server-side secrets.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const p = url.pathname;
    if (p === '/') url.pathname = '/admin/';
    else if (p !== '/api/admin' && p !== '/admin/' && p !== '/admin/staff.js' &&
             p !== '/nthaka-market-logo.svg' && !/^\/fonts\/[a-z-]+\.(woff|txt)$/.test(p)) {
      return new Response('Not found', {status:404});
    }
    const response = await env.MARKET.fetch(new Request(url, request));
    const out = new Response(response.body, response);
    out.headers.set('Cache-Control', 'no-store');
    out.headers.set('X-Robots-Tag', 'noindex, nofollow');
    out.headers.set('X-Frame-Options', 'DENY');
    return out;
  }
};
