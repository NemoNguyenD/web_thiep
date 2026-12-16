// GET /thiep/<mã thiệp>[/k/<mã khách>][?xt=<mã xem thử>]
// Lấy dữ liệu (cache 60 giây), lấy đúng file mẫu, chèn ảnh/tiêu đề xem trước (Zalo/FB) + dữ liệu vào trang.
import {MA_RE,KHACH_RE,XT_RE,esc,imgUrl,gas,pubKey,cached} from '../../lib/cf.js';
async function notFound(ctx,msg){
  const r=await ctx.env.ASSETS.fetch(new URL('/404.html',ctx.request.url));let h=await r.text();
  h=h.replace('<!--MSG-->',esc(msg||'Không tìm thấy thiệp.'));
  return new Response(h,{status:404,headers:{'content-type':'text/html;charset=utf-8','cache-control':'no-store'}});
}
export async function onRequestGet(ctx){
  const {request,params}=ctx;const u=new URL(request.url);const origin=u.origin;
  const parts=Array.isArray(params.path)?params.path:[params.path||''];
  const ma=String(parts[0]||'').toLowerCase();
  if(!MA_RE.test(ma))return notFound(ctx);
  const khach=parts[1]==='k'&&KHACH_RE.test(parts[2]||'')?parts[2]:'';
  const xt=XT_RE.test(u.searchParams.get('xt')||'')?u.searchParams.get('xt'):'';
  // xem thử: luôn gọi thẳng GAS (không cache) để thấy ngay nội dung vừa sửa
  const pub=xt?await gas(ctx.env,{action:'getPublic',ma,xt,khach}):await cached(ctx,pubKey(origin,ma),60,()=>gas(ctx.env,{action:'getPublic',ma}));
  if(!pub.ok)return notFound(ctx,pub.error);
  let guest=xt?(pub.data.guest||null):null;
  if(khach&&!xt){const g=await cached(ctx,new Request(origin+'/__cache/khach/'+ma+'/'+khach),300,()=>gas(ctx.env,{action:'getGuest',ma,khach}));if(g.ok)guest=g.data}
  const t=pub.data.thiep;
  const tpl=await ctx.env.ASSETS.fetch(new URL(`/mau/${t.mau_id}/v${t.mau_ver||1}.html`,request.url));
  if(!tpl.ok)return notFound(ctx,'Mẫu thiệp không còn tồn tại.');
  const d=t.data||{};const title=`Thiệp cưới ${d.groom||''} & ${d.bride||''}`;
  const dt=d.dateISO?new Date(String(d.dateISO).length<=10?d.dateISO+'T00:00:00':d.dateISO):null;
  const desc=(guest?`Thân mời ${guest.ten}. `:'')+(dt&&!isNaN(dt)?`${String(dt.getDate()).padStart(2,'0')}.${String(dt.getMonth()+1).padStart(2,'0')}.${dt.getFullYear()}`:'')+(d.venue?` · ${d.venue}`:'');
  const img=imgUrl(t.anh&&t.anh.bia,1200);const url=origin+'/thiep/'+ma;
  const head=`<meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">`+
    `<meta property="og:url" content="${esc(url)}">${img?`<meta property="og:image" content="${esc(img)}"><meta name="twitter:card" content="summary_large_image">`:''}`+
    `<meta name="description" content="${esc(desc)}"><link rel="canonical" href="${esc(url)}">`+
    `<script>window.__THIEP__=${JSON.stringify({...pub.data,guest,xemThu:!!xt}).replace(/</g,'\\u003c')}</script>`;
  let html=await tpl.text();
  html=html.replace(/<title>[^<]*<\/title>/,`<title>${esc(title)}</title>`).replace('</head>',head+'</head>');
  return new Response(html,{headers:{'content-type':'text/html;charset=utf-8','cache-control':'no-store','x-robots-tag':'noindex'}});
}
