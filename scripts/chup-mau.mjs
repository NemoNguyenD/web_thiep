// Chụp ảnh 3 mẫu cho trang chủ → public/anh-mau/<id>.jpg. Chạy lại khi sửa giao diện mẫu: npm run chup-mau (cần: npx playwright install chromium)
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath,pathToFileURL} from 'node:url';import {chromium} from '@playwright/test';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');const PUB=path.join(ROOT,'public');
const MIME={'.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.css':'text/css;charset=utf-8','.jpg':'image/jpeg'};
export async function chup({truoc}={}){
  const sv=http.createServer((q,r)=>{const f=path.join(PUB,decodeURIComponent(new URL(q.url,'http://x').pathname));
    if(!f.startsWith(PUB)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}
    r.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream'});r.end(fs.readFileSync(f))});
  await new Promise(ok=>sv.listen(0,'127.0.0.1',ok));const base='http://127.0.0.1:'+sv.address().port;
  const br=await chromium.launch();fs.mkdirSync(path.join(PUB,'anh-mau'),{recursive:true});
  for(const id of fs.readdirSync(path.join(PUB,'mau')).sort()){
    const v=Math.max(...fs.readdirSync(path.join(PUB,'mau',id)).map(f=>Number((f.match(/^v(\d+)\.html$/)||[])[1]||0)));
    const pg=await br.newPage({viewport:{width:600,height:780}});if(truoc)await truoc(pg);
    await pg.goto(`${base}/mau/${id}/v${v}.html?thumb=1`,{waitUntil:'load'});await pg.evaluate(()=>document.fonts.ready);await pg.waitForTimeout(2500);
    await pg.screenshot({path:path.join(PUB,'anh-mau',id+'.jpg'),type:'jpeg',quality:78});await pg.close();console.log('anh-mau/'+id+'.jpg');
  }
  await br.close();sv.close();
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await chup();
