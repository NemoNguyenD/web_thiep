// Kiểm thử backend (Code.gs + trang đã gộp trong backend/dist, chạy trên gas-shim): npm run test:unit
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {build} from '../scripts/build-gas.mjs';import {createGas} from './gas-shim.mjs';
const kt=build({ma:'ban-thu'});
const URLW='https://script.google.com/macros/s/AKtest/exec';
function trong(){const g=createGas();g.ctx.caiDat_();return g}
function fresh(){const g=trong();g.cauHinh('web_url',URLW);g.ctx.seedDemo_();return g}
const ok=r=>{assert.equal(r.ok,true,JSON.stringify(r));return r.data};
const loi=(g,p)=>{const d=g.data(p);assert.ok(d&&d.msg,'phải là trang thông báo');return d.msg};

test('BẢO MẬT: trang web chỉ gọi được đúng các hàm cho phép', ()=>{
  const g=fresh();
  assert.deepEqual(g.congKhai().sort(),['capNhatMaKhach','doGet','guiKhach','menuCaiDat','menuCapNhat','menuKiemTra','menuResetDemo','menuSeedDemo','menuTaoThiep','menuXoaThiep','onOpen'].sort(),
    'có hàm công khai mới: thêm "_" vào cuối tên hàm');
  const chup=()=>JSON.stringify([...g.S.files.values()].map(f=>f.getSheets().map(s=>s.getDataRange().getValues())))+JSON.stringify(g.S.props);
  const truoc=chup();
  for(const fn of g.congKhai().filter(n=>n.startsWith('menu')||n==='onOpen'))assert.throws(()=>g.run(fn),/getUi/,fn+' phải báo lỗi khi gọi từ web');
  assert.equal(chup(),truoc,'gọi hàm menu từ web không đổi dữ liệu');
  for(const fn of ['xoaThiep_','seedDemo_','taoThiep_','PROPS_','getPublic_'])assert.throws(()=>g.run(fn),/not a function/);
  assert.equal(g.run('capNhatMaKhach'),null,'không trả dữ liệu ra ngoài');
});
test('BẢO MẬT: guiKhach chỉ nhận addRsvp/addWish, chặn dữ liệu lạ', ()=>{
  const g=fresh();
  for(const a of ['getPublic','xoaThiep','health','constructor','__proto__',''])assert.equal(g.gui(a,{ma:'demo-song-hy'}).code,404,a);
  for(const d of [null,'x',5,[]])assert.equal(g.run('guiKhach',d).ok,false);
  assert.equal(g.gui('addWish',{ma:'demo-song-hy',ten:'A',noi_dung:'x'.repeat(9000)}).ok,false,'quá lớn');
  assert.equal(g.gui('addWish',{ma:{a:1},ten:'A',noi_dung:'x'}).code,404);
});
test('BẢO MẬT: nội dung người dùng không chèn được thẻ HTML; $& giữ nguyên', ()=>{
  const g=fresh();const x='</script><script>alert(1)</script> $& $1 \u2028';
  ok(g.gui('addWish',{ma:'demo-song-hy',ten:'K',noi_dung:x}));
  const h=g.get({t:'demo-song-hy'}).getContent();assert.ok(!h.includes('<script>alert(1)'));assert.equal(g.data({t:'demo-song-hy'}).wishes[0].msg,x.trim());
  assert.ok(!g.get({t:'"><img src=x onerror=1>'}).getContent().includes('onerror'),'tham số link không in ra trang');
});
test('BẢO MẬT: khách gửi chuỗi "=..." không thành công thức trong Sheet', ()=>{
  const g=fresh();const f='=IMPORTXML("http://x.y","//a")';
  ok(g.gui('addRsvp',{ma:'demo-song-hy',ten:f,tham_du:'co',so_nguoi:1,loi_nhan:'+1'}));ok(g.gui('addWish',{ma:'demo-song-hy',ten:'=1+1',noi_dung:'@abc'}));
  const r=g.tab('demo-song-hy','RSVP').pop(),w=g.tab('demo-song-hy','LoiChuc').pop();
  assert.deepEqual([r[1],r[5],w[1],w[2]],[f,'+1','=1+1','@abc']);
});
test('cài đặt: đủ tab, 3 mẫu, PREVIEW_SECRET, 1 trigger; thiếu web_url thì báo', ()=>{
  const g=trong();
  for(const n of ['DangKy','CauHinh','MauThiep','NhatKy'])assert.ok(g.master.getSheetByName(n),n);
  assert.equal(g.data({}).mau.length,3);assert.ok(g.S.props.PREVIEW_SECRET.length>=16);
  g.ctx.caiDat_();assert.equal(g.S.triggers.length,1,'chạy lại không tạo trigger trùng');
  assert.equal(g.master.getSheetByName('CauHinh').getLastRow(),4,'chạy lại không nhân đôi cấu hình');
  assert.match(g.ctx.kiemTra_(),/web_url/);assert.throws(()=>g.ctx.taoThiep_({ma:'abcd'}),/web_url/);
  g.cauHinh('web_url','https://script.google.com/macros/s/AK/dev');assert.match(g.ctx.kiemTra_(),/web_url/,'link /dev bị từ chối');
  g.cauHinh('web_url',' '+URLW+' ');g.cauHinh('lien_he_link','https://zalo.me/09');assert.match(g.ctx.kiemTra_(),/Cấu hình OK/);
});
test('demo: 3 thiệp bật, đủ khách/RSVP/lời chúc, mã + link khách', ()=>{
  const g=fresh();
  for(const ma of ['demo-song-hy','demo-vuon-hoa','demo-dien-anh']){
    const r=g.reg(ma);assert.equal(r.bat,true);assert.equal(r.demo,true);assert.equal(r.link_thiep,`${URLW}?t=${ma}`);
    const k=g.tab(ma,'Khach').slice(1);assert.equal(k.length,20);
    k.forEach(x=>{assert.match(x[4],/^[a-z0-9]{6}$/);assert.equal(x[5],`${URLW}?t=${ma}&k=${x[4]}`)});
    assert.equal(g.tab(ma,'RSVP').length-1,8);assert.equal(g.tab(ma,'LoiChuc').length-1,10);
  }
  const h=JSON.parse(g.get({health:'1'}).getContent()).data;
  assert.deepEqual(h.demo.sort(),['demo-dien-anh','demo-song-hy','demo-vuon-hoa']);assert.deepEqual([h.version,h.build,h.webUrl,h.previewSecret],['v6','ban-thu',true,true]);
});
test('trang thiệp: tiêu đề, viewport, dữ liệu đúng khuôn của mẫu', ()=>{
  const g=fresh();const o=g.get({t:'demo-song-hy'});
  assert.equal(o._title,'Thiệp cưới Hoàng Nam & Minh Anh');assert.ok(o._meta.viewport);
  const d=g.data({t:'demo-song-hy'});assert.equal(d.thiep.mau_id,'song-hy');assert.equal(d.url,URLW+'?t=demo-song-hy');assert.equal(d.xemThu,false);assert.equal(d.guest,null);const x=d.thiep.data;
  assert.equal(x.groom,'Hoàng Nam');assert.equal(x.dateISO,'2027-03-20T17:30:00');assert.equal(x.time,'17:30, Thứ Bảy');
  assert.equal(x.brideParents.father,'Ông Nguyễn Văn An');
  assert.equal(x.ceremonies.length,2);assert.equal(x.ceremonies[0].dateISO,'2027-03-20');assert.equal(x.ceremonies[0].time,'08:00');
  assert.equal(x.schedule.length,4);assert.equal(x.schedule[0].time,'16:30');
  assert.deepEqual(x.gifts.map(q=>q.bank),['970436','970407']);assert.equal(x.gifts[0].bankName,'Vietcombank');
  assert.match(x.mapUrl,/^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=/);
  assert.match(d.thiep.anh.bia,/^https:\/\/images\.unsplash\.com\//);assert.equal(d.thiep.anh.album.length,5);
  assert.equal(d.story.length,4);assert.equal(d.wishes.length,10);assert.ok(d.wishes[0].at>d.wishes[9].at,'lời chúc mới nhất trước');
  assert.ok(!JSON.stringify(d).includes('sheet_id')&&!JSON.stringify(d).includes(g.reg('demo-song-hy').sheet_id),'không lộ mã Sheet');
});
test('bộ nhớ tạm: mở lại không đọc Sheet; hết 60 giây thấy nội dung mới; gửi lời chúc thấy ngay', ()=>{
  const g=fresh();const ma='demo-vuon-hoa',k=g.tab(ma,'Khach')[1];g.data({t:ma,k:k[4]});
  const g0=g.ctx.mrows_;let doc=0;g.ctx.mrows_=(...a)=>{doc++;return g0(...a)};
  assert.equal(g.data({t:ma,k:k[4]}).guest.ten,k[0]);g.data({t:ma});assert.equal(doc,0,'không đọc Sheet khi còn nhớ tạm');g.ctx.mrows_=g0;
  g.ctx.writeInfo_(g.sheetOf(ma),{groom:'Tên Mới'});assert.notEqual(g.data({t:ma}).thiep.data.groom,'Tên Mới');
  assert.equal(g.data({t:ma,xt:g.ctx.xtOf_(ma)}).thiep.data.groom,'Tên Mới','xem thử thấy ngay');
  g.hetNho();assert.equal(g.data({t:ma}).thiep.data.groom,'Tên Mới');
  ok(g.gui('addWish',{ma,ten:'Khách A',noi_dung:'Chúc mừng!'}));const d=g.data({t:ma});assert.equal(d.wishes.length,11);assert.equal(d.wishes[0].name,'Khách A');
});
test('lời chúc: chặn link/honeypot/trùng/trống', ()=>{
  const g=fresh();const ma='demo-vuon-hoa',n=()=>g.tab(ma,'LoiChuc').length-1;
  ok(g.gui('addWish',{ma,ten:'Khách A',noi_dung:'Chúc mừng!'}));ok(g.gui('addWish',{ma,ten:'Khách A',noi_dung:'Chúc mừng!'}));assert.equal(n(),11,'gửi trùng trong 10 phút bị bỏ qua');
  assert.equal(g.gui('addWish',{ma,ten:'Bot',noi_dung:'mua hàng https://x.y'}).ok,false);
  ok(g.gui('addWish',{ma,ten:'Bot',noi_dung:'xin chào',hp:'http://spam'}));assert.equal(n(),11,'honeypot không ghi');
  assert.equal(g.gui('addWish',{ma,ten:'',noi_dung:'x'}).ok,false);
});
test('ẩn lời chúc bằng cột Ẩn trong Sheet', ()=>{
  const g=fresh();g.sheetOf('demo-dien-anh').getSheetByName('LoiChuc').getRange(2,4).setValue(true);
  assert.equal(g.data({t:'demo-dien-anh'}).wishes.length,9);
});
test('RSVP: gắn mã khách hợp lệ, bỏ mã sai, giới hạn số người, email báo', ()=>{
  const g=fresh();const ma='demo-song-hy';const code=g.tab(ma,'Khach')[1][4];
  g.ctx.writeInfo_(g.sheetOf(ma),{bao_email:'Có'});g.ctx.mput_('DangKy',Object.assign(g.reg(ma),{email:'cd@example.com'}));
  ok(g.gui('addRsvp',{ma,khach:code,ten:'Anh Tuấn',tham_du:'co',so_nguoi:99,loi_nhan:'ok'}));
  ok(g.gui('addRsvp',{ma,khach:'zzzzzz',ten:'Người lạ',tham_du:'khong'}));
  const t=g.tab(ma,'RSVP');const a=t[t.length-2],b=t[t.length-1];
  assert.deepEqual([a[1],a[2],a[3],a[4]],['Anh Tuấn',code,'Có',20]);assert.deepEqual([b[2],b[3]],['','Không']);
  assert.equal(g.S.mail.length,2);assert.equal(g.S.mail[0][0],'cd@example.com');
});
test('link khách: đúng tên; mã sai vẫn mở thiệp nhưng không có tên', ()=>{
  const g=fresh();const row=g.tab('demo-song-hy','Khach')[3];
  assert.deepEqual(g.data({t:'demo-song-hy',k:row[4].toUpperCase()}).guest,{ten:row[0],ma:row[4]});
  for(const k of ['abcdef','constructor','<x>',''])assert.equal(g.data({t:'demo-song-hy',k}).guest,null,k);
});
test('thiệp tắt: khách không xem được, link xem thử vẫn xem được', ()=>{
  const g=fresh();const ma='nam-anh-2027',reg=g.ctx.taoThiep_({ma,ten:'Nam & Anh',email:'a@x.com,b@x.com',mau:'dien-anh'});
  assert.deepEqual(g.S.files.get(reg.sheet_id)._editors,['a@x.com','b@x.com']);assert.equal(reg.bat,false);
  assert.match(loi(g,{t:ma}),/chưa được mở/);assert.match(loi(g,{t:'khong-co-dau'}),/Không tìm thấy/);assert.match(loi(g,{t:'../x'}),/Không tìm thấy/);
  const xt=g.ctx.xtOf_(ma);assert.equal(reg.link_xem_thu,`${URLW}?t=${ma}&xt=${xt}`);
  assert.equal(g.data({t:ma,xt}).xemThu,true);assert.match(loi(g,{t:ma,xt:'saisaisaisai'}),/chưa được mở/);
  assert.equal(g.gui('addWish',{ma,ten:'a',noi_dung:'b'}).code,404,'thiệp tắt không nhận ghi');
  g.setBat(ma,true);g.hetNho();assert.equal(g.data({t:ma}).thiep.slug,ma);
  const info=g.tab(ma,'ThongTin');assert.equal(info.find(r=>r[0]==='_link')[2],`${URLW}?t=${ma}`);
  g.ctx.mput_('DangKy',Object.assign(g.reg(ma),{mau:'mau-la'}));g.hetNho();assert.match(loi(g,{t:ma}),/Mẫu thiệp không còn/);
});
test('đọc dữ liệu cặp đôi nhập tay: ngày dd/mm/yyyy, giờ "18h", link Drive, ngân hàng', ()=>{
  const g=fresh();const reg=g.ctx.taoThiep_({ma:'tay-2027',ten:'T',mau:'song-hy',bat:true});
  g.ctx.writeInfo_(g.ctx.cs_(reg.sheet_id),{groom:'A',bride:'B',ngay_cuoi:'5/1/2028',partyTime:'18h',venue:'X',
    anh_bia:'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUv/view?usp=sharing',anh_co_dau:'javascript:alert(1)',
    album_03:'https://drive.google.com/open?id=1ZyXwVuTsRqPoNmLkJiHgF',qr1_bank:'MBBank (970422)',qr1_account:'0 123-456',qr2_account:'999'});
  const d=g.data({t:'tay-2027'});
  assert.equal(d.thiep.data.dateISO,'2028-01-05T18:00:00');assert.equal(d.thiep.data.time,'18:00, Thứ Tư');
  assert.equal(d.thiep.anh.bia,'1AbCdEfGhIjKlMnOpQrStUv');assert.equal(d.thiep.anh.co_dau,'');assert.deepEqual(d.thiep.anh.album,['1ZyXwVuTsRqPoNmLkJiHgF']);
  assert.deepEqual(d.thiep.data.gifts,[{side:'',bank:'970422',bankName:'MBBank',account:'0123456',name:''}],'QR thiếu ngân hàng bị bỏ');
  assert.equal(d.thiep.data.ceremonies.length,0);assert.equal(d.thiep.data.music,'');
});
test('tạo thiệp: kiểm tra mã', ()=>{
  const g=fresh();const bad=o=>assert.throws(()=>g.ctx.taoThiep_(o));
  bad({ma:'Ab'});bad({ma:'admin'});bad({ma:'-abc-'});bad({ma:'demo-song-hy'});bad({ma:'hop-le',mau:'khong-co'});
  assert.equal(g.ctx.taoThiep_({ma:'Hop-Le',mau:'vuon-hoa'}).ma_thiep,'hop-le');
});
test('giới hạn ghi mỗi giờ cho 1 thiệp, chỉ ghi nhật ký 1 lần', ()=>{
  const g=fresh();const L=g.ctx.__LIMIT.writesPerHour;
  for(let i=0;i<L;i++)ok(g.gui('addWish',{ma:'demo-song-hy',ten:'K'+i,noi_dung:'chúc '+i}));
  for(let i=0;i<3;i++)assert.equal(g.gui('addWish',{ma:'demo-song-hy',ten:'K',noi_dung:'quá giới hạn'+i}).code,429);
  assert.equal(g.master.getSheetByName('NhatKy').getDataRange().getValues().filter(r=>r[1]==='spam').length,1);
});
test('trang chủ: mẫu, liên hệ, demo; link liên hệ lạ bị bỏ', ()=>{
  const g=fresh();let d=g.data({});assert.equal(d.demo.length,3);assert.equal(d.url,URLW);assert.equal(d.lienHe.url,'');
  g.cauHinh('lien_he_link','javascript:alert(1)');g.hetNho();assert.equal(g.data({}).lienHe.url,'');
  g.cauHinh('lien_he_link','https://zalo.me/0901');g.hetNho();assert.deepEqual(g.data({}).lienHe,{nhan:'Nhắn Zalo đặt thiệp',url:'https://zalo.me/0901'});
  assert.equal(g.data({p:'rieng-tu'}).url,URLW);
});
test('đổi web_url: menu cập nhật lại mọi link', ()=>{
  const g=fresh();const m='https://script.google.com/macros/s/MOI/exec';g.cauHinh('web_url',m);g.ctx.menuCapNhat();
  assert.match(g.S.alert,/3 thiệp, danh sách khách của 3/);const r=g.reg('demo-dien-anh');assert.equal(r.link_thiep,m+'?t=demo-dien-anh');assert.equal(r.bat,true);
  assert.match(r.link_xem_thu,/MOI\/exec\?t=demo-dien-anh&xt=/);assert.ok(g.tab('demo-dien-anh','Khach')[1][5].startsWith(m+'?t='));
});
test('xoá thiệp + tạo lại demo', ()=>{
  const g=fresh();ok(g.gui('addWish',{ma:'demo-song-hy',ten:'X',noi_dung:'Y'}));
  g.ctx.resetDemo_();assert.equal(g.tab('demo-song-hy','LoiChuc').length-1,10,'reset đưa về 10 lời chúc');assert.equal(g.tab('demo-song-hy','Khach').length-1,20);
  g.data({t:'demo-vuon-hoa'});const id=g.reg('demo-vuon-hoa').sheet_id;g.ctx.xoaThiep_('demo-vuon-hoa');
  assert.equal(g.reg('demo-vuon-hoa'),undefined);assert.equal(g.S.files.has(id),false);assert.match(loi(g,{t:'demo-vuon-hoa'}),/Không tìm thấy/,'xoá xong khách không xem được nữa');
  g.ctx.mput_('DangKy',Object.assign(g.reg('demo-dien-anh'),{demo:false}));assert.throws(()=>g.ctx.seedDemo_(),/thiệp thật/,'không ghi đè thiệp thật trùng mã demo');
});
test('file gộp: đủ trang, không còn đường dẫn nội bộ, không còn chuỗi `…`, kích thước hợp lý', ()=>{
  assert.deepEqual(Object.keys(kt).sort(),['Code.gs','appsscript.json','mau_dien-anh_v1.html','mau_song-hy_v1.html','mau_vuon-hoa_v1.html','rieng-tu.html','thong-bao.html','trang-chu.html']);
  for(const f of Object.keys(kt).filter(f=>f.endsWith('.html'))){const h=fs.readFileSync(new URL('../backend/dist/'+f,import.meta.url),'utf8');
    assert.equal(h.split('"__DU_LIEU__"').length,2,f+' phải có đúng 1 chỗ chèn dữ liệu');assert.ok(!h.includes('`'),f);assert.ok(!h.includes('<?'),f);assert.ok(kt[f]<400*1024,f+' quá lớn')}
});
