import market from './api/market.mjs';
import whatsapp from './api/whatsapp.mjs';
export default {
  async fetch(request, env) {
    const pathname = new URL(request.url).pathname;
    if (pathname === '/api/market') return market.fetch(request);
    if (pathname === '/api/whatsapp') return whatsapp.fetch(request);
    if (pathname.startsWith('/api/')) return new Response('Not found', {status:404});
    return env.ASSETS.fetch(request);
  }
};
