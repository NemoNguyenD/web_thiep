// Kiểm tra web sau khi đẩy code: node scripts/health-check.mjs <link .../exec> [--expect-build <mã bản>] [--wait <giây>]
//  --expect-build: chờ tới khi web trả đúng mã bản vừa đẩy (scripts/build-gas.mjs ghi vào backend/.build-id) rồi mới kiểm tra
const args=process.argv.slice(2);const base=args.find(a=>/^https?:\/\//.test(a))||'';
const opt=k=>{const i=args.indexOf(k);return i>=0?args[i+1]:''};
if(!/\/exec$/.test(base)){console.error('Thiếu link web app. Ví dụ: node scripts/health-check.mjs https://script.google.com/macros/s/…/exec');process.exit(2)}
const ma=opt('--expect-build'),wait=Number(opt('--wait')||120);const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function get(qs){const t=Date.now();const r=await fetch(base+qs,{redirect:'follow',signal:AbortSignal.timeout(60000)});const text=await r.text();
  if(new URL(r.url).hostname==='accounts.google.com')throw new Error('bị đòi đăng nhập Google → khi triển khai phải chọn "Ai có quyền truy cập: Bất kỳ ai"');
  if(r.status!==200)throw new Error('HTTP '+r.status);return{text,ms:Date.now()-t}}
async function health(){const r=await get('?health=1&_='+Date.now());let j;try{j=JSON.parse(r.text)}catch(e){throw new Error('không trả JSON (chưa đẩy bản v6, hoặc chưa cấp quyền): '+r.text.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim().slice(0,160))}
  if(!j.ok)throw new Error(j.error||'lỗi không rõ');return j.data}
let loi=0;const kq=(tt,ten,m)=>{if(tt==='LỖI')loi++;console.log(`${tt.padEnd(8)} ${ten}${m?' — '+m:''}`)};
let h=null,cuoi='';const t0=Date.now();
do{try{h=await health();cuoi=ma&&h.build!==ma?`web đang chạy bản ${h.build}, chưa phải ${ma}`:''}catch(e){h=null;cuoi=e.message}
  if(!cuoi||!ma)break;console.log('chờ bản mới… ('+cuoi+')');await sleep(5000)}while(Date.now()-t0<wait*1000);
if(cuoi){kq('LỖI','Máy chủ',cuoi);process.exit(1)}
kq('OK','Máy chủ',`${h.version}, bản ${h.build}, ${h.mau} mẫu`);
kq(h.previewSecret?'OK':'CHÚ Ý','Đã cài đặt lần đầu',h.previewSecret?'':'chưa: mở Sheet quản trị → Thiệp cưới → 1. Cài đặt lần đầu');
kq(h.webUrl?'OK':'CHÚ Ý','web_url ở tab CauHinh',h.webUrl?'':'chưa điền: '+base);
if(!h.demo.length)kq('CHÚ Ý','Thiệp demo','chưa có: menu Thiệp cưới → Tạo dữ liệu demo');
for(const [ten,qs] of [['Trang chủ',''],...h.demo.map(d=>['Thiệp '+d,'?t='+d])])try{const r=await get(qs);kq('OK',ten,(r.ms/1000).toFixed(1)+' giây')}catch(e){kq('LỖI',ten,e.message)}
console.log(loi?loi+' mục lỗi':'XONG, không có lỗi');process.exit(loi?1:0);
