// Bound Apps Script for NTHAKA Commerce. Run setupMarketplace once as owner.
const LIST = 'Marketplace Listings';
const ORD = 'Marketplace Orders';
const LH = ['id','type','product','category','quantity','unit','frequency','price','location','available','details','name','phone','status','created','source','sourceRef'];
const OH = ['id','tracking','supplierId','buyerId','product','unit','quantity','supplier','buyer','buyPrice','sellPrice','logistics','fee','delivery','terms','status','created','updated'];
const STAGES = ['Confirmed','Preparing','Dispatched','Delivered','Settled'];
const CATEGORIES = ['Eggs & poultry','Fruit','Vegetables','Grains & pulses','Livestock & dairy','Other'];
const UNITS = ['trays','kg','tonnes','bags','crates','pieces','litres','boxes'];
const FREQ = ['One-off','Weekly','Monthly','Daily','Seasonal'];
function setupMarketplace() {
  const ss=SpreadsheetApp.getActiveSpreadsheet();
  if(!ss) throw new Error('Open the NTHAKA Commerce sheet and use Extensions > Apps Script.');
  PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID',ss.getId());
  [[LIST,LH],[ORD,OH]].forEach(([name,headers])=>{
    let sheet=ss.getSheetByName(name);
    if(!sheet) {sheet=ss.insertSheet(name);sheet.getRange(1,1,1,headers.length).setValues([headers]);sheet.setFrozenRows(1);sheet.getRange(1,1,1,headers.length).setBackground('#176454').setFontColor('#ffffff').setFontWeight('bold').setWrap(true);sheet.setRowHeight(1,34);sheet.setColumnWidths(1,headers.length,135);sheet.setTabColor('#176454');sheet.setHiddenGridlines(true);}
    else if(JSON.stringify(sheet.getRange(1,1,1,headers.length).getValues()[0])!==JSON.stringify(headers))throw new Error('Existing '+name+' has different headers. Do not overwrite it.');
  });
}
function result(ok,data,error){return ContentService.createTextOutput(JSON.stringify(ok?{ok:true,data:data}:{ok:false,error:error})).setMimeType(ContentService.MimeType.JSON);}
function same(a,b){a=String(a||'');b=String(b||'');let x=a.length^b.length;for(let i=0;i<Math.max(a.length,b.length);i++)x|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return x===0;}
function safe(v){if(typeof v==='string'&&/^[=+\-@]/.test(v))return "'"+v;return v===null||v===undefined?'':v;}
function ss(){return SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID'));}
function tab(name){const sheet=ss().getSheetByName(name);if(!sheet)throw Error('Marketplace setup not complete');return sheet;}
function read(name,headers){const s=tab(name),n=s.getLastRow()-1;if(n<=0)return [];return s.getRange(2,1,n,headers.length).getValues().map((r,i)=>{let o={_row:i+2};headers.forEach((h,j)=>o[h]=r[j] instanceof Date?r[j].toISOString():r[j]);return o;}).filter(r=>r.id);}
function add(name,headers,o){tab(name).appendRow(headers.map(h=>safe(o[h])));SpreadsheetApp.flush();}
function update(name,headers,row,field,value){tab(name).getRange(row,headers.indexOf(field)+1).setValue(safe(value));SpreadsheetApp.flush();}
function text(v,max,required){const s=String(v??'').trim();if((required&&!s)||s.length>max)throw Error('Invalid or missing text field');return s;}
function num(v,min,max,optional){if(optional&&(v===null||v===''))return null;if(v===null||v===''||v===undefined||typeof v==='boolean')throw Error('Missing numeric field');const n=Number(v);if(!Number.isFinite(n)||n<min||n>max)throw Error('Invalid numeric value');return n;}
function choice(v,options){if(!options.includes(v))throw Error('Invalid option');return v;}
function date(v,required){const s=text(v,10,required);if(s&&!/^\d{4}-\d{2}-\d{2}$/.test(s))throw Error('Invalid date');return s;}
function id(prefix){return prefix+Utilities.getUuid().replace(/-/g,'').slice(0,22).toUpperCase();}
function now(){return new Date().toISOString();}
function normalized(v){return String(v).trim().toLowerCase();}
function populate(){let listings=read(LIST,LH),orders=read(ORD,OH);const used={};orders.forEach(o=>{used[o.supplierId]=(used[o.supplierId]||0)+Number(o.quantity);used[o.buyerId]=(used[o.buyerId]||0)+Number(o.quantity);});listings.forEach(r=>{r.reserved=used[r.id]||0;r.price=r.price===''?null:r.price;});return {listings,orders};}
function remaining(r){return Math.max(0,Number(r.quantity)-Number(r.reserved));}
function redact(r){const allowed=['id','type','product','category','quantity','reserved','unit','frequency','price','location','available','details','status','created'];return Object.fromEntries(allowed.map(k=>[k,r[k]]));}
function cleanRow(o){const r={...o};delete r._row;return r;}
function submit(d){
  if(d.consent!==true)throw Error('Contact consent required.');
  const source=d.source==='WhatsApp'?'WhatsApp':'Web', sourceRef=source==='WhatsApp'?text(d.sourceRef,200,true):'';
  if(sourceRef){const exists=read(LIST,LH).find(r=>r.sourceRef===sourceRef);if(exists)return {id:exists.id,duplicate:true};}
  const phone=text(d.phone,25,true);if(!/^\+?[\d\s()-]{7,25}$/.test(phone)||phone.replace(/\D/g,'').length<7)throw Error('Invalid phone');
  const r={id:id('NF-L-'),type:choice(d.type,['sell','buy']),product:text(d.product,80,true),category:choice(d.category,CATEGORIES),quantity:num(d.quantity,0.001,100000000),unit:choice(d.unit,UNITS),frequency:choice(d.frequency,FREQ),price:num(d.price,0,100000000,true),location:text(d.location,100,true),available:date(d.available,false),details:text(d.details,500,false),name:text(d.name,100,true),phone:phone,status:'Pending',created:now(),source,sourceRef};
  add(LIST,LH,r);return {id:r.id};
}
function doPost(e){
  const props=PropertiesService.getScriptProperties(), expected=props.getProperty('MARKET_API_SECRET');
  try{
    const body=JSON.parse(e.postData.contents);
    if(!expected||expected.length<32||!same(expected,body.secret))return result(false,null,'Unauthorized');
    const d=body.data||{},action=body.action;
    const lock=LockService.getScriptLock();lock.waitLock(20000);
    try{
      if(action==='submit')return result(true,submit(d));
      const p=populate();
      if(action==='list')return result(true,p.listings.filter(r=>r.status==='Open'&&remaining(r)>0).map(redact));
      if(action==='adminList')return result(true,{listings:p.listings.map(cleanRow),orders:p.orders.map(cleanRow)});
      if(action==='track'){const code=text(d.code,40,true).toUpperCase();const o=p.orders.find(r=>r.tracking===code);if(!o)throw Error('No order found.');return result(true,{product:o.product,quantity:o.quantity,unit:o.unit,status:o.status,delivery:o.delivery});}
      if(action==='listingStatus'){const r=p.listings.find(x=>x.id===d.id);if(!r)throw Error('Listing not found');update(LIST,LH,r._row,'status',choice(d.status,['Open','Archived']));return result(true,{id:r.id});}
      if(action==='createOrder'){
        const a=p.listings.find(x=>x.id===d.supplierId),b=p.listings.find(x=>x.id===d.buyerId);
        if(!a||!b||a.type!=='sell'||b.type!=='buy'||a.status!=='Open'||b.status!=='Open'||normalized(a.product)!==normalized(b.product)||a.unit!==b.unit)throw Error('Listings cannot be matched.');
        if(d.agreed!==true)throw Error('Both parties must agree to the order.');
        const quantity=num(d.quantity,0.001,Math.min(remaining(a),remaining(b)));
        const o={id:id('NF-O-'),tracking:id('NF-'),supplierId:a.id,buyerId:b.id,product:a.product,unit:a.unit,quantity,supplier:a.name,buyer:b.name,buyPrice:num(d.buyPrice,0,100000000),sellPrice:num(d.sellPrice,0,100000000),logistics:num(d.logistics,0,100000000),fee:num(d.fee,0,100000000),delivery:date(d.delivery,true),terms:text(d.terms,500,true),status:'Confirmed',created:now(),updated:now()};
        add(ORD,OH,o);return result(true,{id:o.id,tracking:o.tracking});
      }
      if(action==='advanceOrder'){const o=p.orders.find(r=>r.id===d.id);if(!o)throw Error('Order not found');if(STAGES.indexOf(d.status)!==STAGES.indexOf(o.status)+1||!STAGES.includes(d.status))throw Error('Invalid stage transition');update(ORD,OH,o._row,'status',d.status);update(ORD,OH,o._row,'updated',now());return result(true,{id:o.id,status:d.status});}
      throw Error('Unknown action');
    }finally{lock.releaseLock();}
  }catch(err){return result(false,null,String(err.message||'Request failed').slice(0,180));}
}
function doGet(){return result(false,null,'Use the marketplace API.');}
