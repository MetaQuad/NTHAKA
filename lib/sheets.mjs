import { timingSafeEqual } from 'node:crypto';
export function equal(a,b){const x=Buffer.from(String(a||'')),y=Buffer.from(String(b||''));return x.length===y.length&&timingSafeEqual(x,y);}
export function ready(){return Boolean(process.env.SHEETS_WEB_APP_URL && process.env.SHEETS_API_SECRET?.length>=32 && process.env.OPERATIONS_KEY?.length>=16);}
export async function sheets(action,data={}){
 if(!ready())throw new Error('Live database is not configured.');
 const url=new URL(process.env.SHEETS_WEB_APP_URL);
 if(url.protocol!=='https:'||url.hostname!=='script.google.com'||!url.pathname.endsWith('/exec'))throw new Error('Invalid Sheets backend URL.');
 const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({secret:process.env.SHEETS_API_SECRET,action,data}),redirect:'follow',signal:AbortSignal.timeout(25000)});
 let j;try{j=await r.json()}catch{throw new Error('Google Sheets backend did not respond. Check deployment permissions.');}
 if(!r.ok||!j.ok)throw new Error(j.error||'Database request failed.');return j.data;
}
export function json(payload,status=200){return Response.json(payload,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});}
