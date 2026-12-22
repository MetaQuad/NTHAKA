import { equal, ready, sheets, json } from '../lib/sheets.mjs';
const PUBLIC=['list','submit','track'],ADMIN=['adminList','listingStatus','createOrder','advanceOrder'];
export default {async fetch(request, scope="public"){
 if(request.method!=='POST')return json({ok:false,error:'Method not allowed'},405);
 if(Number(request.headers.get('content-length'))>20000)return json({ok:false,error:'Request too large'},413);
 let body;try{const raw=await request.text();if(raw.length>20000)return json({ok:false,error:'Request too large'},413);body=JSON.parse(raw);}catch{return json({ok:false,error:'Invalid request'},400);}
 const {action,data}=body||{};
 if(action==='config'&&scope==='public')return json({ok:true,data:{mode:ready()?'live':'demo',whatsapp:process.env.NTHAKA_WHATSAPP||''}});
 if(!(scope==='staff'?ADMIN:PUBLIC).includes(action))return json({ok:false,error:'Unknown action'},400);
 if(!ready())return json({ok:false,error:'Live database is not configured.'},503);
 if(ADMIN.includes(action)&&!equal(request.headers.get('Authorization'),'Bearer '+process.env.OPERATIONS_KEY))return json({ok:false,error:'Invalid operations access key'},401);
 try{
   const d={...(data||{})};
   if(action==='submit'){delete d.sourceRef;d.source='Web';}
   return json({ok:true,data:await sheets(action,d)});
 }catch(e){return json({ok:false,error:String(e.message||'Request failed').slice(0,180)},400);}
}};

