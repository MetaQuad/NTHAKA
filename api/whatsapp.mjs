import { createHmac } from 'node:crypto';
import { equal,ready,sheets,json } from '../lib/sheets.mjs';
const HELP='NTHAKA Farmers Market\nBUY or SELL in bulk. To submit, send all fields separated by |:\nBUY | Eggs | 70 | trays | Monthly | 415 | Ngong | Your name | Grade and delivery details\nSELL | Eggs | 300 | trays | Weekly | Negotiable | Kabete | Your name | Packing details\nBy submitting, you agree NTHAKA may contact you about this listing. Your name and phone are kept off public listings.\nType MARKET to see available/reviewed listings, or STATUS followed by your private tracking code.';
const categories={'eggs':'Eggs & poultry','egg':'Eggs & poultry','maize':'Grains & pulses','rice':'Grains & pulses','beans':'Grains & pulses','avocado':'Fruit','avocados':'Fruit','onions':'Vegetables','onion':'Vegetables','potatoes':'Vegetables','tomatoes':'Vegetables'};
export function parseCommand(body,phone,id){
 const parts=String(body).split('|').map(s=>s.trim()), direction=parts[0].toUpperCase();
 if(!['BUY','SELL'].includes(direction)||parts.length<8)return null;
 const [,product,quantity,unit,frequency,price,location,name,...details]=parts;
 const fq=['One-off','Weekly','Monthly','Daily','Seasonal'].find(x=>x.toLowerCase()===frequency.toLowerCase())||frequency;
 return {type:direction==='BUY'?'buy':'sell',product,category:categories[product.toLowerCase()]||'Other',quantity:Number(quantity),unit:unit.toLowerCase(),frequency:fq,price:price.toLowerCase()==='negotiable'?null:Number(price),location,name,details:details.join(' | '),available:'',phone:'+'+phone.replace(/\D/g,''),consent:true,source:'WhatsApp',sourceRef:id};
}
async function send(to,body){
 const {META_WHATSAPP_TOKEN:token,META_PHONE_NUMBER_ID:id,META_GRAPH_VERSION:version}=process.env;
 if(!token||!id||!/^v\d+\.\d+$/.test(version||''))throw Error('WhatsApp API not configured');
 const r=await fetch('https://graph.facebook.com/'+version+'/'+encodeURIComponent(id)+'/messages',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({messaging_product:'whatsapp',to,type:'text',text:{body:String(body).slice(0,3500)}})});
 if(!r.ok)throw Error('WhatsApp response failed');
}
export default {async fetch(request){
 const url=new URL(request.url);
 if(request.method==='GET'){const token=process.env.META_VERIFY_TOKEN;return token&&url.searchParams.get('hub.mode')==='subscribe'&&equal(url.searchParams.get('hub.verify_token'),token)?new Response(url.searchParams.get('hub.challenge')||''):new Response('Forbidden',{status:403});}
 if(request.method!=='POST')return new Response('Method not allowed',{status:405});
 const appSecret=process.env.META_APP_SECRET;if(!appSecret||!ready())return new Response('Not configured',{status:503});
 const raw=await request.text();if(raw.length>1000000)return new Response('Too large',{status:413});
 const signature='sha256='+createHmac('sha256',appSecret).update(raw).digest('hex');
 if(!equal(signature,request.headers.get('x-hub-signature-256')))return new Response('Forbidden',{status:403});
 try{
  const event=JSON.parse(raw);
  if(event.object!=='whatsapp_business_account')return json({ok:true});
  for(const entry of event.entry||[])for(const change of entry.changes||[]){
   if(String(change.value?.metadata?.phone_number_id)!==String(process.env.META_PHONE_NUMBER_ID))continue;
   for(const msg of change.value?.messages||[]){
    if(msg.type!=='text'||!msg.from)continue;
    let reply=HELP;const body=msg.text.body.trim();const parsed=parseCommand(body,msg.from,msg.id);
    try{if(parsed){const r=await sheets('submit',parsed);reply='Received for NTHAKA review. Reference: '+r.id+'. We will confirm your requirements before creating a transaction.';}
    else if(body.toUpperCase()==='MARKET'){const listings=await sheets('list');reply=listings.slice(0,8).map(r=>r.id+' | '+r.type.toUpperCase()+' '+r.product+' | '+(Number(r.quantity)-Number(r.reserved))+' '+r.unit+' | '+r.location+' | '+(r.price==null?'Negotiable':'KSh '+r.price)).join('\n')||'No open listings at the moment.';reply+='\nReply BUY or SELL in the format from MENU to submit a request.';}
    else if(body.toUpperCase().startsWith('STATUS ')){const o=await sheets('track',{code:body.slice(7).trim()});reply=o.product+' — '+o.quantity+' '+o.unit+' — '+o.status+(o.delivery?' — delivery '+o.delivery:'');}}
    catch(e){reply='Unable to process that request. Please check the fields or try again. Reply MENU for instructions.';}
    await send(msg.from,reply);
   }
  }
  return json({ok:true});
 }catch{return json({ok:false},500);}
}};
