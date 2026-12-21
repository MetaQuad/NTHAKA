import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import handler from './api/market.mjs';
import webhook,{parseCommand} from './api/whatsapp.mjs';
const tabs=new Map(), props=new Map([['MARKET_API_SECRET','a'.repeat(40)]]);
function sheet(){const rows=[];return {rows,getLastRow:()=>rows.length,getRange(r,c,n=1,w=1){return {getValues:()=>Array.from({length:n},(_,i)=>Array.from({length:w},(_,j)=>rows[r+i-1]?.[c+j-1]??'')),setValues(v){for(let i=0;i<n;i++){rows[r+i-1]??=[];for(let j=0;j<w;j++)rows[r+i-1][c+j-1]=v[i][j]}return this},setValue(v){rows[r-1]??=[];rows[r-1][c-1]=v;return this},setBackground(){return this},setFontColor(){return this},setFontWeight(){return this},setWrap(){return this}}},appendRow(v){rows.push(v)},setFrozenRows(){},setRowHeight(){},setColumnWidths(){},setTabColor(){},setHiddenGridlines(){}}}
const book={getId:()=> 'test-book',getSheetByName:n=>tabs.get(n),insertSheet(n){const s=sheet();tabs.set(n,s);return s}};
const context=vm.createContext({SpreadsheetApp:{getActiveSpreadsheet:()=>book,openById:()=>book,flush(){}},PropertiesService:{getScriptProperties:()=>({setProperty:(k,v)=>props.set(k,v),getProperty:k=>props.get(k)})},ContentService:{MimeType:{JSON:'json'},createTextOutput:s=>({setMimeType(){return {text:s}}})},LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},Utilities:{getUuid:()=>crypto.randomUUID()}});
vm.runInContext(fs.readFileSync(new URL('./google-apps-script/Code.gs',import.meta.url),'utf8'),context);
const call=(action,data={},secret='a'.repeat(40))=>JSON.parse(context.doPost({postData:{contents:JSON.stringify({secret,action,data})}}).text);
const base={product:'Eggs',category:'Eggs & poultry',unit:'trays',frequency:'Weekly',name:'Test person',phone:'0712345678',consent:true,details:'Grade A',available:'',location:'Kabete',price:400};
test('Google Sheets backend: moderation, redaction, reserved quantities and fulfilment',()=>{
 context.setupMarketplace();context.setupMarketplace();assert.equal(tabs.size,2);
 assert.equal(call('adminList',{},'wrong').ok,false);
 assert.equal(call('submit',{...base,type:'sell',quantity:300,consent:false}).ok,false);
 const a=call('submit',{...base,type:'sell',quantity:300});const b=call('submit',{...base,type:'buy',quantity:150,price:415});assert.equal(a.ok,true);assert.equal(b.ok,true);
 assert.equal(call('list').data.length,0);
 call('listingStatus',{id:a.data.id,status:'Open'});call('listingStatus',{id:b.data.id,status:'Open'});
 const listings=call('list').data;assert.equal(listings.length,2);assert.equal('phone' in listings[0],false);assert.equal('name' in listings[0],false);
 const order={supplierId:a.data.id,buyerId:b.data.id,quantity:150,buyPrice:400,sellPrice:415,logistics:900,fee:0,terms:'Payment on acceptance',delivery:'2026-12-24',agreed:true};
 const o=call('createOrder',order);assert.equal(o.ok,true);assert.equal(call('createOrder',order).ok,false);
 assert.equal(call('list').data.length,1);assert.equal(call('list').data[0].reserved,150);
 assert.equal(call('advanceOrder',{id:o.data.id,status:'Settled'}).ok,false);
 for(const stage of ['Preparing','Dispatched','Delivered','Settled'])assert.equal(call('advanceOrder',{id:o.data.id,status:stage}).ok,true);
 const t=call('track',{code:o.data.tracking});assert.equal(t.data.status,'Settled');assert.equal('buyer' in t.data,false);
});
test('WhatsApp command parses and replayed listing is deduplicated',()=>{
 const d=parseCommand('SELL | Eggs | 300 | trays | Weekly | Negotiable | Kabete | Demo Supplier | Grade A','254712345678','msg-unique');
 assert.equal(d.type,'sell');assert.equal(d.category,'Eggs & poultry');assert.equal(d.price,null);
 const a=call('submit',d),b=call('submit',d);assert.equal(a.ok,true);assert.equal(b.data.id,a.data.id);assert.equal(b.data.duplicate,true);
 assert.equal(parseCommand('hello','254712345678','x'),null);
});
test('unconfigured endpoint exposes only demo configuration',async()=>{
 const request=(body)=>new Request('https://example.com/api/market',{method:'POST',body:JSON.stringify(body),headers:{'Content-Type':'application/json'}});
 const cfg=await handler.fetch(request({action:'config'}));assert.equal((await cfg.json()).data.mode,'demo');
 assert.equal((await handler.fetch(request({action:'adminList'}))).status,503);
});
test('webhook refuses unconfigured and mismatched verification token',async()=>{
 assert.equal((await webhook.fetch(new Request('https://example.com/api/whatsapp?hub.mode=subscribe&hub.verify_token=bad&hub.challenge=123'))).status,403);
});
