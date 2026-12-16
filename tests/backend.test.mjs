// Kiểm thử backend/Code.gs (chạy trên gas-shim): node --test tests/backend.test.mjs
import test from 'node:test';import assert from 'node:assert/strict';import {createGas} from './gas-shim.mjs';
const KEY='k-test';
function fresh(){const g=createGas({props:{PROXY_KEY:KEY,SITE_URL:'https://thiep.example'}});g.ctx.caiDat();g.ctx.seedDemo();return g}
const ok=r=>{assert.equal(r.ok,true,JSON.stringify(r));return r.data};

test('cài đặt: tab master, 3 mẫu, PREVIEW_SECRET, 1 trigger', ()=>{
  const g=fresh();
  assert.deepEqual(['DangKy','MauThiep','NhatKy'].map(n=>!!g.master.getSheetByName(n)),[true,true,true]);
  assert.equal(ok(g.call('templates')).length,3);
  assert.ok(g.S.props.PREVIEW_SECRET.length>=16);
  g.ctx.caiDat();assert.equal(g.S.triggers.length,1,'chạy lại không tạo trigger trùng');
  assert.match(g.ctx.kiemTra(),/Cấu hình OK/);
});
test('demo: 3 thiệp bật, đủ khách/RSVP/lời chúc, mã + link khách', ()=>{
  const g=fresh();
  for(const ma of ['demo-song-hy','demo-vuon-hoa','demo-dien-anh']){
    const r=g.reg(ma);assert.equal(r.bat,true);assert.equal(r.demo,true);
    const k=g.tab(ma,'Khach').slice(1);assert.equal(k.length,20);
    k.forEach(x=>{assert.match(x[4],/^[a-z0-9]{6}$/);assert.equal(x[5],`https://thiep.example/thiep/${ma}/k/${x[4]}`)});
    assert.equal(g.tab(ma,'RSVP').length-1,8);assert.equal(g.tab(ma,'LoiChuc').length-1,10);
  }
  assert.deepEqual(ok(g.call('health')).demo.sort(),['demo-dien-anh','demo-song-hy','demo-vuon-hoa']);
});
test('getPublic: dữ liệu đúng khuôn của mẫu thiệp', ()=>{
  const g=fresh();const d=ok(g.call('getPublic',{ma:'demo-song-hy'}));
  assert.equal(d.thiep.mau_id,'song-hy');const x=d.thiep.data;
  assert.equal(x.groom,'Hoàng Nam');assert.equal(x.dateISO,'2027-03-20T17:30:00');assert.equal(x.time,'17:30, Thứ Bảy');
  assert.equal(x.brideParents.father,'Ông Nguyễn Văn An');
  assert.equal(x.ceremonies.length,2);assert.equal(x.ceremonies[0].dateISO,'2027-03-20');assert.equal(x.ceremonies[0].time,'08:00');
  assert.equal(x.schedule.length,4);assert.equal(x.schedule[0].time,'16:30');
  assert.deepEqual(x.gifts.map(q=>q.bank),['970436','970407']);assert.equal(x.gifts[0].bankName,'Vietcombank');
  assert.match(x.mapUrl,/^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=/);
  assert.match(d.thiep.anh.bia,/^https:\/\/images\.unsplash\.com\//);assert.equal(d.thiep.anh.album.length,5);
  assert.equal(d.story.length,4);assert.equal(d.wishes.length,10);
  assert.ok(d.wishes[0].at>d.wishes[9].at,'lời chúc mới nhất trước');
});
test('bảo mật: sai/thiếu PROXY_KEY, chức năng lạ', ()=>{
  const g=fresh();
  assert.equal(g.post({_k:'sai',action:'templates'}).code,403);
  assert.equal(g.call('xoaThiep',{ma:'demo-song-hy'}).code,404,'hàm quản trị không gọi được qua web');
  g.S.props.PROXY_KEY='';assert.equal(g.post({action:'templates'}).code,500);
});
test('lời chúc: ghi Sheet, hiện ngay (cache tự hết hạn), chặn link/honeypot/trùng', ()=>{
  const g=fresh();ok(g.call('getPublic',{ma:'demo-vuon-hoa'}));
  const r=ok(g.call('addWish',{ma:'demo-vuon-hoa',ten:'Khách A',noi_dung:'Chúc mừng!'}));
  let d=ok(g.call('getPublic',{ma:'demo-vuon-hoa'}));assert.equal(d.wishes.length,11);assert.equal(d.wishes[0].name,'Khách A');
  ok(g.call('addWish',{ma:'demo-vuon-hoa',ten:'Khách A',noi_dung:'Chúc mừng!'}));
  assert.equal(g.tab('demo-vuon-hoa','LoiChuc').length-1,11,'gửi trùng trong 10 phút bị bỏ qua');
  assert.equal(g.call('addWish',{ma:'demo-vuon-hoa',ten:'Bot',noi_dung:'mua hàng https://x.y'}).ok,false);
  ok(g.call('addWish',{ma:'demo-vuon-hoa',ten:'Bot',noi_dung:'xin chào',hp:'http://spam'}));
  assert.equal(g.tab('demo-vuon-hoa','LoiChuc').length-1,11,'honeypot không ghi');
  assert.equal(g.call('addWish',{ma:'demo-vuon-hoa',ten:'',noi_dung:'x'}).ok,false);
});
test('ẩn lời chúc bằng cột Ẩn trong Sheet', ()=>{
  const g=fresh();const sh=g.sheetOf('demo-dien-anh').getSheetByName('LoiChuc');
  sh.getRange(2,4).setValue(true);
  assert.equal(ok(g.call('getPublic',{ma:'demo-dien-anh'})).wishes.length,9);
});
test('RSVP: gắn mã khách hợp lệ, bỏ mã sai, giới hạn số người, email báo', ()=>{
  const g=fresh();const ma='demo-song-hy';const code=g.tab(ma,'Khach')[1][4];
  g.sheetOf(ma).getSheetByName('ThongTin');g.ctx.writeInfo(g.sheetOf(ma),{bao_email:'Có'});
  g.ctx.mput('DangKy',Object.assign(g.reg(ma),{email:'cd@example.com'}));
  ok(g.call('addRsvp',{ma,khach:code,ten:'Anh Tuấn',tham_du:'co',so_nguoi:99,loi_nhan:'ok'}));
  ok(g.call('addRsvp',{ma,khach:'zzzzzz',ten:'Người lạ',tham_du:'khong'}));
  const t=g.tab(ma,'RSVP');const a=t[t.length-2],b=t[t.length-1];
  assert.deepEqual([a[1],a[2],a[3],a[4]],['Anh Tuấn',code,'Có',20]);assert.deepEqual([b[2],b[3]],['','Không']);
  assert.equal(g.S.mail.length,2);assert.equal(g.S.mail[0][0],'cd@example.com');
});
test('khách: getGuest đúng tên; mã sai 404', ()=>{
  const g=fresh();const row=g.tab('demo-song-hy','Khach')[3];
  assert.deepEqual(ok(g.call('getGuest',{ma:'demo-song-hy',khach:row[4]})),{ten:row[0],ma:row[4]});
  assert.equal(g.call('getGuest',{ma:'demo-song-hy',khach:'abcdef'}).code,404);
});
test('thiệp tắt: khách 404, link xem thử vẫn xem được', ()=>{
  const g=fresh();const reg=g.ctx.taoThiep({ma:'nam-anh-2027',ten:'Nam & Anh',email:'a@x.com,b@x.com',mau:'dien-anh'});
  assert.deepEqual(g.S.files.get(reg.sheet_id)._editors,['a@x.com','b@x.com']);
  assert.equal(reg.bat,false);assert.equal(g.call('getPublic',{ma:'nam-anh-2027'}).code,404);
  const xt=g.ctx.xtOf('nam-anh-2027');assert.match(reg.link_xem_thu,new RegExp('\\?xt='+xt+'$'));
  ok(g.call('getPublic',{ma:'nam-anh-2027',xt}));
  assert.equal(g.call('getPublic',{ma:'nam-anh-2027',xt:'saisaisaisai'}).code,404);
  assert.equal(g.call('addWish',{ma:'nam-anh-2027',ten:'a',noi_dung:'b'}).code,404,'thiệp tắt không nhận ghi');
  g.setBat('nam-anh-2027',true);ok(g.call('getPublic',{ma:'nam-anh-2027'}));
  const info=g.sheetOf('nam-anh-2027').getSheetByName('ThongTin').getDataRange().getValues();
  assert.equal(info.find(r=>r[0]==='_link')[2],'https://thiep.example/thiep/nam-anh-2027');
});
test('đọc dữ liệu cặp đôi nhập tay: ngày dd/mm/yyyy, giờ "18h", link Drive, ngân hàng', ()=>{
  const g=fresh();const reg=g.ctx.taoThiep({ma:'tay-2027',ten:'T',mau:'song-hy',bat:true});
  g.ctx.writeInfo(g.ctx.cs(reg.sheet_id),{groom:'A',bride:'B',ngay_cuoi:'5/1/2028',partyTime:'18h',venue:'X',
    anh_bia:'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUv/view?usp=sharing',anh_co_dau:'javascript:alert(1)',
    album_03:'https://drive.google.com/open?id=1ZyXwVuTsRqPoNmLkJiHgF',qr1_bank:'MBBank (970422)',qr1_account:'0 123-456',qr2_account:'999'});
  const d=ok(g.call('getPublic',{ma:'tay-2027'}));
  assert.equal(d.thiep.data.dateISO,'2028-01-05T18:00:00');assert.equal(d.thiep.data.time,'18:00, Thứ Tư');
  assert.equal(d.thiep.anh.bia,'1AbCdEfGhIjKlMnOpQrStUv');assert.equal(d.thiep.anh.co_dau,'');assert.deepEqual(d.thiep.anh.album,['1ZyXwVuTsRqPoNmLkJiHgF']);
  assert.deepEqual(d.thiep.data.gifts,[{side:'',bank:'970422',bankName:'MBBank',account:'0123456',name:''}],'QR thiếu ngân hàng bị bỏ');
  assert.equal(d.thiep.data.ceremonies.length,0);assert.equal(d.thiep.data.music,'');
});
test('tạo thiệp: kiểm tra mã', ()=>{
  const g=fresh();const bad=o=>assert.throws(()=>g.ctx.taoThiep(o));
  bad({ma:'Ab'});bad({ma:'admin'});bad({ma:'-abc-'});bad({ma:'demo-song-hy'});bad({ma:'hop-le',mau:'khong-co'});
  assert.equal(g.ctx.taoThiep({ma:'Hop-Le',mau:'vuon-hoa'}).ma_thiep,'hop-le');
});
test('giới hạn ghi mỗi giờ cho 1 thiệp', ()=>{
  const g=fresh();const L=g.ctx.__LIMIT.writesPerHour;
  for(let i=0;i<L;i++)ok(g.call('addWish',{ma:'demo-song-hy',ten:'K'+i,noi_dung:'chúc '+i}));
  const r=g.call('addWish',{ma:'demo-song-hy',ten:'K',noi_dung:'quá giới hạn'});assert.equal(r.code,429);
});
test('xoá thiệp + tạo lại demo', ()=>{
  const g=fresh();ok(g.call('addWish',{ma:'demo-song-hy',ten:'X',noi_dung:'Y'}));
  g.ctx.resetDemo();assert.equal(g.tab('demo-song-hy','LoiChuc').length-1,10,'reset đưa về 10 lời chúc');
  assert.equal(g.tab('demo-song-hy','Khach').length-1,20);
  const id=g.reg('demo-vuon-hoa').sheet_id;g.ctx.xoaThiep('demo-vuon-hoa');
  assert.equal(g.reg('demo-vuon-hoa'),undefined);assert.equal(g.S.files.has(id),false);
  g.ctx.mput('DangKy',Object.assign(g.reg('demo-dien-anh'),{demo:false}));
  assert.throws(()=>g.ctx.seedDemo(),/thiệp thật/,'không ghi đè thiệp thật trùng mã demo');
});
