// Máy chủ chạy thử tại máy (giống Cloudflare Pages): phục vụ public/, chạy functions/, backend = Code.gs trên gas-shim.
// Dùng cho Playwright và kiểm tra nhanh: node tests/dev-server.mjs  →  http://127.0.0.1:8788
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath,pathToFileURL} from 'node:url';
import {createGas} from './gas-shim.mjs';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');const PUB=path.join(ROOT,'public');
const PORT=Number(process.env.PORT||8788);const BASE=`http://127.0.0.1:${PORT}`;
const MIME={'.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.css':'text/css;charset=utf-8','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.ico':'image/x-icon'};

/* Cache API giả (caches.default) */
class MemCache{constructor(){this.m=new Map()}key(r){return typeof r==='string'?r:r.url}
  async match(r){const v=this.m.get(this.key(r));if(!v)return undefined;if(v.exp<Date.now()){this.m.delete(this.key(r));return undefined}return new Response(v.body,{headers:v.headers})}
  async put(r,res){const cc=res.headers.get('cache-control')||'';const ma=Number((cc.match(/max-age=(\d+)/)||[])[1]||60);this.m.set(this.key(r),{body:await res.text(),headers:[...res.headers],exp:Date.now()+ma*1000})}
  async delete(r){return this.m.delete(this.key(r))}}
globalThis.caches={default:new MemCache()};

let gas;
export function resetData(){
  globalThis.caches.default=new MemCache();
  gas=createGas({props:{PROXY_KEY:'test-key',SITE_URL:BASE}});
  gas.ctx.caiDat();gas.ctx.seedDemo();
  // 1 thiệp THẬT đang tắt (chưa mở cho khách) để thử link xem thử
  const reg=gas.ctx.taoThiep({ma:'nam-anh-2027',ten:'Nam & Anh',email:'capdoi@example.com',mau:'vuon-hoa'});
  gas.ctx.writeInfo(gas.ctx.cs(reg.sheet_id),{groom:'Nam',bride:'Anh',ngay_cuoi:'21/11/2027',partyTime:'18h',venue:'Nhà hàng Thử',address:'Hà Nội',anh_bia:'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUv/view?usp=sharing'});
  return gas;
}
resetData();

function serveFile(p){
  let f=path.join(PUB,decodeURIComponent(p));if(!f.startsWith(PUB))return null;
  if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');
  if(!fs.existsSync(f))return null;
  return new Response(fs.readFileSync(f),{headers:{'content-type':MIME[path.extname(f)]||'application/octet-stream'}});
}
const ASSETS={fetch:async u=>serveFile(new URL(u).pathname)||new Response('not found',{status:404})};
const env={GAS_URL:BASE+'/__gas',PROXY_KEY:'test-key',RATE_LIMIT:process.env.RATE_LIMIT||'6',ASSETS};
const fnApi=await import(pathToFileURL(path.join(ROOT,'functions/api.js')));
const fnThiep=await import(pathToFileURL(path.join(ROOT,'functions/thiep/[[path]].js')));

async function route(req){
  const u=new URL(req.url);
  if(u.pathname==='/__gas'){const body=await req.json();return Response.json(gas.post(body))}
  if(u.pathname==='/__test/reset'){resetData();return Response.json({ok:true})}
  if(u.pathname==='/__test/tab'){return Response.json(gas.tab(u.searchParams.get('ma'),u.searchParams.get('tab')))}
  if(u.pathname==='/__test/xt'){return Response.json({xt:gas.ctx.xtOf(u.searchParams.get('ma'))})}
  const ctx={request:req,env,params:{},waitUntil:()=>{}};
  if(u.pathname==='/api'){return req.method==='POST'?fnApi.onRequestPost(ctx):fnApi.onRequestGet(ctx)}
  if(u.pathname.startsWith('/thiep/')){ctx.params.path=u.pathname.slice(7).split('/').filter(Boolean);return fnThiep.onRequestGet(ctx)}
  const f=serveFile(u.pathname==='/'?'/index.html':u.pathname);
  if(f)return f;
  return new Response(fs.readFileSync(path.join(PUB,'404.html')),{status:404,headers:{'content-type':MIME['.html']}});
}
const server=http.createServer(async(nreq,nres)=>{
  try{
    const chunks=[];for await(const c of nreq)chunks.push(c);
    const headers=new Headers();for(const[k,v]of Object.entries(nreq.headers))if(typeof v==='string')headers.set(k,v);
    headers.set('cf-connecting-ip',nreq.headers['x-test-ip']||nreq.socket.remoteAddress||'127.0.0.1');
    const req=new Request(BASE+nreq.url,{method:nreq.method,headers,body:['GET','HEAD'].includes(nreq.method)?undefined:Buffer.concat(chunks)});
    const res=await route(req);
    nres.writeHead(res.status,Object.fromEntries(res.headers));nres.end(Buffer.from(await res.arrayBuffer()));
  }catch(e){console.error(e);nres.writeHead(500);nres.end('dev-server error: '+e.message)}
});
server.listen(PORT,'127.0.0.1',()=>console.log('dev-server '+BASE));
