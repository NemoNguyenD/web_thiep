// Lệnh build trên Cloudflare Pages: ghi public/version.json (mã commit) để kiểm tra sau deploy biết bản mới đã lên chưa
import fs from 'node:fs';import {execSync} from 'node:child_process';
let sha=process.env.CF_PAGES_COMMIT_SHA||'';
if(!sha){try{sha=execSync('git rev-parse HEAD',{stdio:['ignore','pipe','ignore']}).toString().trim()}catch(e){sha='local'}}
const v={sha,branch:process.env.CF_PAGES_BRANCH||'',builtAt:new Date().toISOString()};
fs.writeFileSync(new URL('../public/version.json',import.meta.url),JSON.stringify(v));
console.log('version.json',v);
