import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.mjs';
test('Worker routes demo API without credentials',async()=>{
 const r=await worker.fetch(new Request('https://market.example/api/market',{method:'POST',body:JSON.stringify({action:'config'})}),{});
 assert.equal((await r.json()).data.mode,'demo');
});
test('Worker serves assets and declines unknown API routes',async()=>{
 const r=await worker.fetch(new Request('https://market.example/'),{ASSETS:{fetch:()=>new Response('market')}});
 assert.equal(await r.text(),'market');
 assert.equal((await worker.fetch(new Request('https://market.example/api/unknown'),{})).status,404);
 assert.equal((await worker.fetch(new Request('https://market.example/api/whatsapp'),{})).status,403);
});


test('public API rejects every staff action even when a bearer key is presented', async()=>{
 for(const action of ['adminList','listingStatus','createOrder','advanceOrder']){
   const r=await worker.fetch(new Request('https://market.example/api/market',{method:'POST',headers:{Authorization:'Bearer fake'},body:JSON.stringify({action})}),{});
   assert.equal(r.status,400);
 }
});
test('staff API rejects public actions and fails closed without database credentials',async()=>{
 const req=action=>new Request('https://market.example/api/admin',{method:'POST',body:JSON.stringify({action})});
 assert.equal((await worker.fetch(req('list'),{})).status,400);
 assert.equal((await worker.fetch(req('adminList'),{})).status,503);
});
test('staff API requires valid staff key before dispatching a database request',async()=>{
 const keys=['SHEETS_WEB_APP_URL','SHEETS_API_SECRET','OPERATIONS_KEY'];
 const old=keys.map(k=>process.env[k]);
 try {
  process.env.SHEETS_WEB_APP_URL='https://script.google.com/macros/s/test/exec';
  process.env.SHEETS_API_SECRET='a'.repeat(40);
  process.env.OPERATIONS_KEY='b'.repeat(24);
  const r=await worker.fetch(new Request('https://market.example/api/admin',{method:'POST',body:JSON.stringify({action:'adminList'}),headers:{Authorization:'Bearer wrong'}}),{});
  assert.equal(r.status,401);
 }finally{keys.forEach((k,i)=>old[i]===undefined?delete process.env[k]:process.env[k]=old[i]);}
});
test('dedicated staff Worker forwards only staff routes',async()=>{
 const staff=(await import('./admin-worker.mjs')).default;
 const env={MARKET:{fetch:request=>new Response(new URL(request.url).pathname)}};
 assert.equal(await (await staff.fetch(new Request('https://staff.example/'),env)).text(),'/admin/');
 assert.equal((await staff.fetch(new Request('https://staff.example/api/market'),env)).status,404);
 assert.equal(await (await staff.fetch(new Request('https://staff.example/api/admin',{method:'POST',body:'{}'}),env)).text(),'/api/admin');
});

test('listing route serves public shell and social metadata',async()=>{const r=await worker.fetch(new Request('https://market.example/listing/NF-123'),{ASSETS:{fetch:()=>new Response('<html><head><title>Market</title></head><body></body></html>')}});assert.equal(r.status,200);assert.match(await r.text(),/og:title/);});
test('listing route rejects invalid identifiers',async()=>{const r=await worker.fetch(new Request('https://market.example/listing/a%2Fb'),{});assert.equal(r.status,400);});
