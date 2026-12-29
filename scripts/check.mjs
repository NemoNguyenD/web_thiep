// Kiểm tra cú pháp toàn bộ JS và backend/Code.gs; script nội tuyến trong các mẫu thiệp
import fs from 'node:fs';import path from 'node:path';import vm from 'node:vm';import {execFileSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');let bad=0,n=0;
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?(e.name==='node_modules'||e.name.startsWith('.')?[]:walk(path.join(d,e.name))):[path.join(d,e.name)]);
const files=walk(ROOT).filter(f=>/\.(m?js|gs|html)$/.test(f)&&!f.includes(`${path.sep}test-results`)&&!f.includes('playwright-report'));
for(const f of files){
  const rel=path.relative(ROOT,f);
  try{
    if(f.endsWith('.gs'))new vm.Script(fs.readFileSync(f,'utf8'),{filename:rel});
    else if(f.endsWith('.html')){const h=fs.readFileSync(f,'utf8');[...h.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].forEach((m,i)=>new vm.Script(m[1],{filename:rel+'#script'+(i+1)}))}
    else execFileSync(process.execPath,['--check',f],{stdio:'pipe'});
    n++;
  }catch(e){bad++;console.error('LỖI '+rel+'\n'+(e.stderr?e.stderr.toString():e.message))}
}
console.log(`check: ${n} file OK, ${bad} lỗi`);process.exit(bad?1:0);
