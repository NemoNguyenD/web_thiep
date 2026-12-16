// Kiểm tra sau deploy (P6): node scripts/health-check.mjs <URL> [--expect-sha <commit>] [--wait <giây>]
//  --expect-sha: chờ tới khi /version.json đúng commit (Cloudflare build xong) rồi mới kiểm tra
const args=process.argv.slice(2);const base=(args.find(a=>/^https?:\/\//.test(a))||process.env.URL||'').replace(/\/+$/,'');
const opt=k=>{const i=args.indexOf(k);return i>=0?args[i+1]:''};
if(!base){console.error('Thiếu URL. Ví dụ: node scripts/health-check.mjs https://web-thiep.pages.dev');process.exit(2)}
const sha=opt('--expect-sha'),wait=Number(opt('--wait')||600);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function get(p,init){const r=await fetch(base+p,{redirect:'follow',...init,headers:{'user-agent':'thiep-health-check',...(init&&init.headers)}});return{status:r.status,text:await r.text()}}
const api=async body=>{const r=await get('/api',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});try{return{status:r.status,...JSON.parse(r.text)}}catch(e){return{status:r.status,ok:false,error:r.text.slice(0,120)}}};
if(sha){
  const t0=Date.now();let cur='';
  while(Date.now()-t0<wait*1000){try{const r=await get('/version.json?t='+Date.now());cur=r.status===200?JSON.parse(r.text).sha:''}catch(e){}
    if(cur===sha)break;console.log(`chờ deploy ${sha.slice(0,7)} (hiện tại: ${(cur||'?').slice(0,7)})…`);await sleep(15000)}
  if(cur!==sha){console.error(`QUÁ HẠN ${wait}s: web chưa lên commit ${sha}`);process.exit(1)}
}
const res=[];const check=async(name,fn)=>{try{const m=await fn();res.push([true,name,m||''])}catch(e){res.push([false,name,e.message])}};
const must=(c,m)=>{if(!c)throw new Error(m)};
await check('Trang chủ',async()=>{const r=await get('/');must(r.status===200,'HTTP '+r.status);must(r.text.includes('id="cards"'),'thiếu kho mẫu')});
for(const id of ['song-hy','vuon-hoa','dien-anh'])await check('Mẫu '+id,async()=>{const r=await get(`/mau/${id}/v1.html`);must(r.status===200,'HTTP '+r.status)});
let h={};
await check('API health (GAS)',async()=>{h=await api({action:'health'});must(h.ok,h.error||'HTTP '+h.status);must(h.data.version==='v5','version '+h.data.version);
  must(h.data.siteUrl&&h.data.previewSecret,'GAS thiếu SITE_URL / PREVIEW_SECRET');return `${h.data.thiep} thiệp đang mở`});
await check('API templates',async()=>{const t=await api({action:'templates'});must(t.ok&&t.data.length>=1,t.error||'rỗng');return t.data.length+' mẫu'});
for(const ma of (h.data&&h.data.demo)||[])await check('Thiệp '+ma,async()=>{const r=await get('/thiep/'+ma);must(r.status===200,'HTTP '+r.status);must(r.text.includes('window.__THIEP__'),'không có dữ liệu thiệp')});
await check('Thiệp không tồn tại → 404',async()=>{const r=await get('/thiep/khong-ton-tai-'+Date.now());must(r.status===404,'HTTP '+r.status)});
await check('API chặn chức năng lạ',async()=>{const r=await api({action:'getPublic',ma:'x'});must(r.status===404,'HTTP '+r.status)});
res.forEach(([ok,n,m])=>console.log(`${ok?'OK  ':'LỖI'} ${n}${m?' — '+m:''}`));
const bad=res.filter(r=>!r[0]).length;console.log(bad?`${bad} mục lỗi`:'Tất cả OK');process.exit(bad?1:0);
