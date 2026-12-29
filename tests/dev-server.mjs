// Máy chủ chạy thử tại máy, giống Apps Script web app: trang ngoài (thanh cảnh báo) + khung iframe sandbox chứa trang thiệp,
// google.script.run gọi thẳng Code.gs trên gas-shim. Dùng cho Playwright và xem nhanh: npm run dev → http://127.0.0.1:8788/macros/s/dev/exec
import http from 'node:http';import {build} from '../scripts/build-gas.mjs';import {createGas} from './gas-shim.mjs';
const PORT=Number(process.env.PORT||8788);
const NGOAI=`http://127.0.0.1:${PORT}`,TRONG=`http://localhost:${PORT}`;          // 2 nguồn khác nhau, như script.google.com và googleusercontent.com
const EXEC='/macros/s/dev/exec',WEB='https://script.google.com'+EXEC;             // web_url phải đúng dạng Google; khi trả trang thì đổi về máy này
const SANDBOX='allow-downloads allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-same-origin allow-scripts';   // tài liệu HtmlService (script gắn Sheet)
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
build();
let gas;
function resetData(){
  gas=createGas();const c=gas.ctx;c.caiDat_();gas.cauHinh('web_url',WEB);gas.cauHinh('lien_he_link','https://zalo.me/0900000000');c.seedDemo_();
  // 1 thiệp THẬT đang tắt (chưa mở cho khách) để thử link xem thử
  const reg=c.taoThiep_({ma:'nam-anh-2027',ten:'Nam & Anh',email:'capdoi@example.com',mau:'vuon-hoa'});
  c.writeInfo_(c.cs_(reg.sheet_id),{groom:'Nam',bride:'Anh </script><script>window.__XSS=1</script>',ngay_cuoi:'21/11/2027',partyTime:'18h',venue:'Nhà hàng Thử',address:'Hà Nội',anh_bia:'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUv/view?usp=sharing'});
}
resetData();
const GSR=`<script>window.google={script:{run:(function mk(ok,loi){return new Proxy({},{get(t,k){
  if(k==='withSuccessHandler')return f=>mk(f,loi);if(k==='withFailureHandler')return f=>mk(ok,f);
  return(...a)=>{fetch('/__run',{method:'POST',body:JSON.stringify({fn:k,args:a})}).then(r=>r.json()).then(j=>j.err?(loi&&loi(new Error(j.err))):(ok&&ok(j.res)))}}})})()}};</script>`;
const doiMay=s=>s.replaceAll(WEB,NGOAI+EXEC);
const HTML={'content-type':'text/html;charset=utf-8'},JS={'content-type':'application/json;charset=utf-8'};
async function route(u,body){
  const q=Object.fromEntries(u.searchParams);
  if(u.pathname==='/')return[302,{location:EXEC},''];
  if(u.pathname===EXEC){
    const o=gas.get(q);if(!o._meta)return[200,JS,o.getContent()];                    // ContentService (health)
    return[200,HTML,`<!DOCTYPE html><html><head><title>${esc(o._title)}</title>${Object.entries(o._meta).map(([n,c])=>`<meta name="${n}" content="${esc(c)}">`).join('')}
<style>body{margin:0;display:flex;flex-direction:column;height:100vh}#canh-bao{font:13px/1 Arial;background:#eee;padding:9px;text-align:center}iframe{flex:1;border:0;width:100%}</style></head>
<body><div id="canh-bao">(giả lập thanh cảnh báo của Google)</div><iframe id="khung" sandbox="${SANDBOX}" src="${TRONG}/__khung${esc(u.search)}"></iframe></body></html>`];
  }
  if(u.pathname==='/__khung')return[200,HTML,doiMay(gas.get(q).getContent()).replace('<head>',()=>'<head>'+GSR)];
  if(u.pathname==='/__run'){const{fn,args}=JSON.parse(body);try{return[200,JS,JSON.stringify({res:gas.run(fn,...args)})]}catch(e){return[200,JS,JSON.stringify({err:e.message})]}}
  if(u.pathname==='/__test/reset'){resetData();return[200,JS,'{}']}
  if(u.pathname==='/__test/tab')return[200,JS,JSON.stringify(gas.tab(q.ma,q.tab))];
  if(u.pathname==='/__test/xt')return[200,JS,JSON.stringify({xt:gas.ctx.xtOf_(q.ma)})];
  return[404,HTML,'not found'];
}
http.createServer(async(req,res)=>{
  try{const c=[];for await(const x of req)c.push(x);const[st,h,b]=await route(new URL(req.url,NGOAI),Buffer.concat(c).toString('utf8'));res.writeHead(st,h);res.end(b)}
  catch(e){console.error(e);res.writeHead(500);res.end('dev-server error: '+e.message)}
}).listen(PORT,()=>console.log('dev-server '+NGOAI+EXEC));
