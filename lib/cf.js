// Dùng chung cho Cloudflare Pages Functions (không nằm trong functions/ nên không thành route)
export const MA_RE=/^[a-z0-9](?:[a-z0-9-]{2,38})[a-z0-9]$/;          // mã thiệp: 4–40 ký tự
export const KHACH_RE=/^[a-z0-9]{4,10}$/;                           // mã khách
export const XT_RE=/^[A-Za-z0-9_-]{8,40}$/;                         // mã xem thử
export function json(o,status=200){return new Response(JSON.stringify(o),{status,headers:{'content-type':'application/json;charset=utf-8','cache-control':'no-store'}})}
export const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// Ảnh: mã file Drive hoặc link https — MỘT chỗ duy nhất (core.js có hàm tương ứng)
export const imgUrl=(id,w)=>!id?'':/^https:\/\//.test(id)?id:`https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w${w}`;

export async function gas(env,body){
  if(!env.GAS_URL)return{ok:false,error:'Chưa cấu hình GAS_URL trên Cloudflare.',code:500};
  let r;
  try{r=await fetch(env.GAS_URL,{method:'POST',headers:{'content-type':'text/plain;charset=utf-8'},body:JSON.stringify({...body,_k:env.PROXY_KEY||''}),redirect:'follow'})}
  catch(e){return{ok:false,error:'Không kết nối được máy chủ dữ liệu.',code:502}}
  const t=await r.text();try{return JSON.parse(t)}catch(e){return{ok:false,error:'Máy chủ dữ liệu không phản hồi đúng, thử lại sau.',code:502}}
}
const C=()=>typeof caches!=='undefined'?caches.default:null;
export const pubKey=(origin,ma)=>new Request(origin+'/__cache/thiep/'+ma);
export async function purge(origin,ma){const c=C();if(ma&&c)await c.delete(pubKey(origin,ma))}
export async function cached(ctx,key,ttl,fn){
  const c=C();
  if(c){const hit=await c.match(key);if(hit)return hit.json()}
  const v=await fn();
  if(c&&v&&v.ok){const p=c.put(key,new Response(JSON.stringify(v),{headers:{'content-type':'application/json','cache-control':`public, max-age=${ttl}`}}));ctx.waitUntil?ctx.waitUntil(p):await p}
  return v;
}
/* Chống spam (P1): giới hạn số lần ghi theo IP trong 1 phút. Cache API của Cloudflare theo từng
   trung tâm dữ liệu, không nguyên tử → giới hạn "gần đúng", đủ chặn gửi hàng loạt. */
export async function rateLimited(request,limit=6){
  const c=C();if(!c)return false;
  const ip=request.headers.get('cf-connecting-ip')||request.headers.get('x-forwarded-for')||'0';
  const key=new Request(new URL(request.url).origin+'/__rl/'+encodeURIComponent(ip)+'/'+Math.floor(Date.now()/60000));
  const hit=await c.match(key);const n=hit?Number(await hit.text())||0:0;
  if(n>=limit)return true;
  await c.put(key,new Response(String(n+1),{headers:{'cache-control':'public, max-age=70'}}));
  return false;
}
