// Gộp web (public/) + backend/Code.gs thành thư mục backend/dist/ để đẩy lên Google Apps Script (day-len.ps1 gọi file này).
//  - Apps Script không phục vụ được file .js/.css riêng → nhúng hết CSS + JS của web vào từng trang .html
//  - JS được nén bằng esbuild và đổi chuỗi `...` thành chuỗi thường: tránh lỗi HtmlService hiểu "//" trong `https://…` là chú thích
//  - Chuỗi "__DU_LIEU__" trong mỗi trang được Code.gs (trang_) thay bằng dữ liệu khi khách mở
import fs from 'node:fs';import path from 'node:path';import {execSync} from 'node:child_process';import {fileURLToPath,pathToFileURL} from 'node:url';import {transformSync} from 'esbuild';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');const PUB=path.join(ROOT,'public');
const doc=f=>fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n');

function nenJs(code,ten){
  const js=transformSync(code,{loader:'js',minifyWhitespace:true,minifySyntax:false,charset:'utf8',legalComments:'none',target:'es2020',supported:{'template-literal':false},sourcefile:ten}).code.trim();
  if(js.includes('`'))throw new Error(ten+': còn chuỗi dạng `...` sau khi nén');
  return js;
}
/* Ảnh chụp mẫu (public/anh-mau/<id>.jpg) → nhúng base64 vào trang chủ */
function anhMau(){const d=path.join(PUB,'anh-mau'),o={};if(fs.existsSync(d))for(const f of fs.readdirSync(d).sort())if(f.endsWith('.jpg'))o[f.slice(0,-4)]='data:image/jpeg;base64,'+fs.readFileSync(path.join(d,f)).toString('base64');
  return 'window.ANH_MAU='+JSON.stringify(o)+';'}

export function goiTrang(file,bien){
  let h=doc(path.join(PUB,file));
  h=h.replace(/<link rel="stylesheet" href="\/([^"]+)">/g,(m,f)=>'<style>'+doc(path.join(PUB,f))+'</style>');
  h=h.replace(/<script src="\/js\/demo\.js"><\/script>\n?/,'');                                   // dữ liệu thật luôn do Code.gs chèn
  h=h.replace(/<script src="\/([^"]+)"><\/script>/g,(m,f)=>'<script>'+(f==='js/anh-mau.js'?anhMau():nenJs(doc(path.join(PUB,f)),f))+'</script>');
  let n=0;h=h.replace(/<script>([\s\S]*?)<\/script>/g,(m,c)=>'<script>'+(c.startsWith('window.ANH_MAU=')?c:nenJs(c,file+'#'+(++n)))+'</script>');
  h=h.replace(/<meta name="viewport"[^>]*>\n?/,'').replace(/<title>[^<]*<\/title>\n?/,'').replace(/<!--[\s\S]*?-->/g,'');   // Apps Script bỏ qua các thẻ này trong file, Code.gs đặt lại
  if(/(?:src|href)="\/(?!\/)/.test(h))throw new Error(file+': còn đường dẫn nội bộ "/..." chưa nhúng');
  if(!h.includes('</head>'))throw new Error(file+': thiếu </head>');
  return h.replace('</head>',()=>`<script>window.${bien}="__DU_LIEU__"</script>\n</head>`);
}
export function build({out=path.join(ROOT,'backend/dist'),ma='local'}={}){
  fs.mkdirSync(out,{recursive:true});const ds={};
  ds['trang-chu.html']=goiTrang('index.html','__DATA__');
  ds['rieng-tu.html']=goiTrang('rieng-tu/index.html','__DATA__');
  ds['thong-bao.html']=goiTrang('thong-bao/index.html','__DATA__');
  for(const id of fs.readdirSync(path.join(PUB,'mau')).sort())for(const f of fs.readdirSync(path.join(PUB,'mau',id)).sort()){const v=f.match(/^v(\d+)\.html$/);if(v)ds[`mau_${id}_v${v[1]}.html`]=goiTrang(`mau/${id}/${f}`,'__THIEP__')}
  const gs=doc(path.join(ROOT,'backend/Code.gs'));if(!gs.includes("'__BUILD__'"))throw new Error('Code.gs thiếu __BUILD__');
  ds['Code.gs']=gs.replace("'__BUILD__'",()=>JSON.stringify(ma));ds['appsscript.json']=doc(path.join(ROOT,'backend/appsscript.json'));
  for(const f of fs.readdirSync(out))if(!ds[f])throw new Error(`backend/dist có file lạ "${f}" — xoá file này rồi chạy lại`);
  for(const[f,c]of Object.entries(ds))fs.writeFileSync(path.join(out,f),c);
  return Object.fromEntries(Object.entries(ds).map(([f,c])=>[f,Buffer.byteLength(c)]));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  let sha='local';try{sha=execSync('git rev-parse --short HEAD',{cwd:ROOT,stdio:['ignore','pipe','ignore']}).toString().trim()}catch(e){}
  const p=n=>String(n).padStart(2,'0'),d=new Date();
  const ma=`${sha}-${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
  const r=build({ma});fs.writeFileSync(path.join(ROOT,'backend/.build-id'),ma);
  for(const[f,n]of Object.entries(r))console.log(`${(n/1024).toFixed(0).padStart(5)} KB  ${f}`);console.log('Mã bản: '+ma);
}
