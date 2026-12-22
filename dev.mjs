import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import market from './api/market.mjs';
import whatsapp from './api/whatsapp.mjs';
const port=Number(process.env.PORT||3000);
http.createServer(async (req,res)=>{
 try{
 const url=new URL(req.url,'http://localhost:'+port);
 if(['/api/market','/api/admin','/api/whatsapp'].includes(url.pathname)){
  const chunks=[];for await(const chunk of req)chunks.push(chunk);
  const input=new Request(url,{method:req.method,headers:req.headers,...(req.method==='GET'||req.method==='HEAD'?{}:{body:Buffer.concat(chunks)})});
  const r=await (url.pathname==='/api/whatsapp'?whatsapp:market).fetch(input,url.pathname==='/api/admin'?'staff':'public');res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));return;
 }
 const name=url.pathname==='/'?'index.html':['/admin','/admin/'].includes(url.pathname)?'admin/index.html':url.pathname.slice(1);
 if(!['index.html','admin/index.html','admin/staff.js','app.js','nthaka-market-logo.svg','fonts/inter-regular.woff','fonts/inter-bold.woff','fonts/manrope-bold.woff','fonts/inter-OFL.txt','fonts/manrope-OFL.txt'].includes(name)){res.writeHead(404);res.end('Not found');return;}
 res.writeHead(200,{'Content-Type':name.endsWith('.js')?'application/javascript':name.endsWith('.svg')?'image/svg+xml':name.endsWith('.woff')?'font/woff':name.endsWith('.txt')?'text/plain; charset=utf-8':'text/html; charset=utf-8'});res.end(await fs.readFile(path.join('public',name)));
 }catch{res.writeHead(500);res.end('Request failed');}
}).listen(port,'0.0.0.0',()=>console.log('NTHAKA preview listening on '+port));
