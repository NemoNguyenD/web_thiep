// Giả lập tối thiểu môi trường Google Apps Script để chạy backend/dist/ (đã gộp) trong Node (chỉ dùng cho kiểm thử).
// Mô phỏng: SpreadsheetApp (dữ liệu trong bộ nhớ), DriveApp, CacheService, PropertiesService, LockService,
// HtmlService, google.script.run (gas.run), Utilities, ContentService, ScriptApp, MailApp, Session. Hàm định dạng/khoá ô (không ảnh hưởng dữ liệu) chỉ là no-op.
import vm from 'node:vm';import fs from 'node:fs';import crypto from 'node:crypto';import path from 'node:path';import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
// đối tượng "nối chuỗi": mọi hàm không mô phỏng đều trả về chính nó
function chain(base={}){const p=new Proxy(base,{get(t,k){if(k in t)return t[k];if(k==='then'||typeof k==='symbol')return undefined;return()=>p}});return p}

const META_OK=new Set(['apple-mobile-web-app-capable','google-site-verification','mobile-web-app-capable','viewport']);   // tài liệu HtmlOutput.addMetaTag
export function createGas({props={},dir=path.join(ROOT,'backend/dist')}={}){
  const S={files:new Map(),seq:0,mail:[],triggers:[],web:false,reads:0,cache:new Map(),props:{...props},clock:0};
  const tick=ss=>{ss._upd=Date.now()+(++S.clock)};
  function Sheet(ss,name){
    const sh={_v:[],_name:name,_cb:new Set()};
    const lastRow=()=>{for(let i=sh._v.length-1;i>=0;i--)if(sh._v[i].some(c=>c!==''&&c!==null&&c!==undefined))return i+1;return 0};
    const lastCol=()=>sh._v.reduce((m,r)=>Math.max(m,r.length),0);
    const cell=(r,c)=>{const row=sh._v[r-1];return row&&row[c-1]!==undefined?row[c-1]:''};
    const set=(r,c,v)=>{while(sh._v.length<r)sh._v.push([]);const row=sh._v[r-1];while(row.length<c)row.push('');row[c-1]=v};
    function Range(r,c,nr=1,nc=1){
      const R=chain({
        getValues:()=>Array.from({length:nr},(_,i)=>Array.from({length:nc},(_,j)=>cell(r+i,c+j))),
        getValue:()=>cell(r,c),
        setValues:v=>{if(v.length!==nr||v.some(x=>x.length!==nc))throw new Error(`setValues: kích thước ${v.length}x${v[0]&&v[0].length} ≠ ${nr}x${nc}`);v.forEach((row,i)=>row.forEach((x,j)=>set(r+i,c+j,x)));tick(ss);return R},
        setValue:v=>{set(r,c,v);tick(ss);return R},
        clearContent:()=>{for(let i=0;i<nr;i++)for(let j=0;j<nc;j++)if(cell(r+i,c+j)!=='')set(r+i,c+j,'');tick(ss);return R},
        insertCheckboxes:()=>{for(let i=0;i<nr;i++)for(let j=0;j<nc;j++){if(cell(r+i,c+j)==='')set(r+i,c+j,false)}tick(ss);return R},
        getRow:()=>r,
        protect:()=>chain({getEditors:()=>[],canDomainEdit:()=>false})
      });return R}
    Object.assign(sh,{
      getName:()=>sh._name,setName:n=>{sh._name=n;return api},
      // như Google Sheet: chuỗi bắt đầu bằng = là công thức; dấu ' đầu ô = ép kiểu chữ (đọc lại không có dấu ')
      appendRow:row=>{const r=lastRow()+1;row.forEach((v,j)=>set(r,j+1,typeof v!=='string'?v:v[0]==="'"?v.slice(1):v[0]==='='?'#CONG_THUC':v));tick(ss);return api},
      getDataRange:()=>Range(1,1,Math.max(1,lastRow()),Math.max(1,lastCol())),
      getRange:(r,c,nr,nc)=>Range(r,c,nr||1,nc||1),
      getLastRow:lastRow,getLastColumn:lastCol,getMaxRows:()=>Math.max(1000,sh._v.length),
      deleteRow:r=>{sh._v.splice(r-1,1);tick(ss);return api},
      getActiveRange:()=>Range(1,1)
    });
    const api=chain(sh);return api}
  function Spreadsheet(name){
    const id='ss_'+crypto.randomBytes(9).toString('hex');
    const ss={_id:id,_name:name,_sheets:[],_editors:[],_upd:0};
    Object.assign(ss,{
      getId:()=>id,getName:()=>ss._name,getUrl:()=>'https://docs.google.com/spreadsheets/d/'+id+'/edit',
      getSheets:()=>ss._sheets.slice(),
      getSheetByName:n=>ss._sheets.find(s=>s.getName()===n)||null,
      insertSheet:n=>{const s=Sheet(ss,n);ss._sheets.push(s);tick(ss);return s},
      deleteSheet:s=>{ss._sheets=ss._sheets.filter(x=>x!==s)},
      addEditor:e=>{ss._editors.push(e);return api}
    });
    const api=chain(ss);ss._sheets.push(Sheet(ss,'Sheet1'));S.files.set(id,api);tick(ss);return api}
  const p1={};   // nút YES
  function htmlOut(html){const o={_html:html,_title:'',_meta:{},getContent:()=>html,setTitle:t=>{o._title=t;return o},
    addMetaTag:(n,c)=>{if(!META_OK.has(n))throw new Error('The specified meta tag is not allowed: '+n);o._meta[n]=c;return o}};return o}
  const master=Spreadsheet('MASTER');
  const ctx={
    console,
    SpreadsheetApp:chain({create:n=>Spreadsheet(n),openById:id=>{S.reads++;const f=S.files.get(id);if(!f)throw new Error('Không mở được Sheet '+id);return f},
      getActiveSpreadsheet:()=>master,getActiveSheet:()=>master.getSheets()[0],
      getUi:()=>{if(S.web)throw new Error('Cannot call SpreadsheetApp.getUi() from this context.');return chain({alert:m=>{S.alert=m;return p1},ButtonSet:{},Button:{YES:p1}})}}),
    DriveApp:{getFileById:id=>{const f=S.files.get(id);if(!f)throw new Error('Không tìm thấy file '+id);
      return chain({getLastUpdated:()=>new Date(f._upd),setTrashed:()=>{S.files.delete(id)},getId:()=>id})}},
    CacheService:{getScriptCache:()=>({get:k=>S.cache.has(k)?S.cache.get(k):null,put:(k,v)=>{S.cache.set(k,String(v))},remove:k=>{S.cache.delete(k)}})},
    PropertiesService:{getScriptProperties:()=>({getProperty:k=>k in S.props?S.props[k]:null,setProperty:(k,v)=>{S.props[k]=String(v)}})},
    LockService:{getScriptLock:()=>({tryLock:()=>true,waitLock:()=>{},releaseLock:()=>{}})},
    Utilities:{getUuid:()=>crypto.randomUUID(),DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},
      computeDigest:(a,s)=>[...crypto.createHash(a).update(String(s),'utf8').digest()].map(b=>b>127?b-256:b),
      base64EncodeWebSafe:b=>Buffer.from(b.map(x=>x&255)).toString('base64').replace(/\+/g,'-').replace(/\//g,'_'),
      formatDate:(d,tz,fmt)=>{const t=new Date(d.getTime()+7*36e5),p=n=>String(n).padStart(2,'0');   // chỉ hỗ trợ Asia/Ho_Chi_Minh (+7)
        return fmt.replace('yyyy',t.getUTCFullYear()).replace('MM',p(t.getUTCMonth()+1)).replace('dd',p(t.getUTCDate())).replace('HH',p(t.getUTCHours())).replace('mm',p(t.getUTCMinutes())).replace('ss',p(t.getUTCSeconds()))}},
    ContentService:{MimeType:{JSON:'json'},createTextOutput:s=>({setMimeType(){return this},getContent:()=>s})},
    HtmlService:{createHtmlOutputFromFile:n=>{const f=path.join(dir,n+'.html');if(!fs.existsSync(f))throw new Error('No HTML file named '+n+' was found.');return htmlOut(fs.readFileSync(f,'utf8'))},createHtmlOutput:h=>htmlOut(h)},
    ScriptApp:{getProjectTriggers:()=>S.triggers,newTrigger:fn=>chain({create:()=>{S.triggers.push({getHandlerFunction:()=>fn})}})},
    MailApp:{getRemainingDailyQuota:()=>100,sendEmail:(...a)=>{S.mail.push(a)}},
    Session:{getEffectiveUser:()=>({getEmail:()=>'admin@example.com'})}
  };
  vm.createContext(ctx);
  const san=new Set(Object.keys(ctx));
  vm.runInContext(fs.readFileSync(path.join(dir,'Code.gs'),'utf8')+'\n;this.__LIMIT=LIMIT;this.__quenCfg=()=>{_cfg=null};this.__FIELDS=FIELDS;this.__TAB=TAB;',ctx,{filename:'Code.gs'});
  const gas={ctx,S,master,
    /* hàm mà trang web gọi được qua google.script.run: khai báo ở cấp ngoài cùng, tên không kết thúc bằng "_" */
    congKhai:()=>Object.keys(ctx).filter(k=>!san.has(k)&&!k.startsWith('__')&&typeof ctx[k]==='function'&&!k.endsWith('_')),
    run:(fn,...args)=>{if(!gas.congKhai().includes(fn))throw new Error('google.script.run.'+fn+' is not a function');
      ctx.__quenCfg();S.web=true;try{const r=ctx[fn](...JSON.parse(JSON.stringify(args)));return r===undefined?null:JSON.parse(JSON.stringify(r))}finally{S.web=false}},
    gui:(action,body={})=>gas.run('guiKhach',{action,...body}),
    get:(parameter={})=>{ctx.__quenCfg();S.web=true;try{return ctx.doGet({parameter})}finally{S.web=false}},
    /* dữ liệu mà trang nhận được */
    data:parameter=>{const m=gas.get(parameter).getContent().match(/<script>window\.__(?:THIEP|DATA)__=([\s\S]*?)<\/script>/);return m?JSON.parse(m[1]):null},
    hetNho:()=>{for(const k of [...S.cache.keys()])if(/^(t:|g:|home$|cnmk$)/.test(k))S.cache.delete(k)},
    cauHinh:(k,v)=>{const sh=master.getSheetByName('CauHinh'),i=sh.getDataRange().getValues().findIndex(r=>r[0]===k);sh.getRange(i+1,2).setValue(v);ctx.__quenCfg()},
    sheetOf:ma=>{const r=ctx.findReg_(ma);return r?S.files.get(r.sheet_id):null},
    tab:(ma,name)=>{const ss=gas.sheetOf(ma);return ss?ss.getSheetByName(name).getDataRange().getValues():null},
    reg:ma=>ctx.findReg_(ma),
    setBat:(ma,on)=>{const r=ctx.findReg_(ma);r.bat=on;ctx.mput_('DangKy',r)}
  };
  return gas;
}
