import market from './api/market.mjs';
import whatsapp from './api/whatsapp.mjs';
export default {
  async fetch(request, env) {
    const pathname = new URL(request.url).pathname;
    if (pathname === '/api/market') return market.fetch(request, 'public');
    if (pathname === '/api/admin') return market.fetch(request, 'staff');
    if (pathname === '/api/whatsapp') return whatsapp.fetch(request);
    if (pathname.startsWith('/api/')) return new Response('Not found', {status:404});
    if (pathname.startsWith('/listing/')) {
      let id; try { id=decodeURIComponent(pathname.slice(9).replace(/\/$/,'')); } catch { return new Response('Invalid listing',{status:400}); }
      if (!/^[A-Za-z0-9_-]{1,100}$/.test(id)) return new Response('Invalid listing',{status:400});
      const url=new URL(request.url);
      const home=await env.ASSETS.fetch(new Request(new URL('/index.html',url),request));
      let title='NTHAKA Farmers Market', description='View this wholesale produce listing on NTHAKA Farmers Market.';
      let status=200;
      try {
        const response=await market.fetch(new Request(new URL('/api/market',url),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'list'})}),'public');
        const result=await response.json();
        if(result.ok && Array.isArray(result.data)){
          const r=result.data.find(x=>x.id===id && Number(x.quantity)>Number(x.reserved||0));
          if(r){title=r.product+' | '+(r.type==='sell'?'Supply offer':'Purchase request')+' | NTHAKA';description=[r.location,(Number(r.quantity)-Number(r.reserved||0))+' '+r.unit,r.price==null||r.price===''?'Negotiable':'KSh '+r.price+'/'+r.unit].join(' · ');}
          else {status=404;title='Listing unavailable | NTHAKA';}
        }
      } catch {}
      const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
      const tags='<meta property="og:type" content="website"><meta property="og:title" content="'+esc(title)+'"><meta property="og:description" content="'+esc(description)+'"><meta property="og:url" content="'+esc(url.origin+pathname)+'"><meta property="og:image" content="'+esc(url.origin+'/nthaka-market-logo.svg')+'">';
      const html=(await home.text()).replace(/<title>.*?<\/title>/i,'<title>'+esc(title)+'</title>').replace('</head>',tags+'</head>');
      return new Response(html,{status,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
    }
    return env.ASSETS.fetch(request);
  }
};

