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
