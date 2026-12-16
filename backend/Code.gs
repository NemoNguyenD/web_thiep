/* =====================================================================
   Thiệp Cưới v5 — Google Apps Script (gắn với Sheet QUẢN TRỊ "master")
   - Admin làm mọi việc trên Sheet master qua menu "Thiệp cưới".
   - Mỗi cặp đôi 1 Google Sheet riêng (script tự tạo), chia sẻ quyền sửa cho Gmail cặp đôi.
   - Web (Cloudflare Pages) gọi Web App này qua /api, kèm PROXY_KEY.

   Script Properties (Project Settings > Script properties):
     PROXY_KEY       chuỗi bí mật, TRÙNG biến PROXY_KEY trên Cloudflare     [bắt buộc]
     SITE_URL        địa chỉ web, vd https://web-thiep.pages.dev (không có / cuối) [bắt buộc]
     PREVIEW_SECRET  tự tạo khi chạy "Cài đặt lần đầu"
   ===================================================================== */

const VERSION = 'v5';
const TZ = 'Asia/Ho_Chi_Minh';
const MASTER = {
  DangKy:   ['ma_thiep','ten_cap_doi','email','mau','mau_ver','bat','sheet_id','link_sheet','link_thiep','link_xem_thu','demo','tao_luc','ghi_chu'],
  MauThiep: ['mau_id','ten','tag','mau_sac','ver_moi_nhat','an','mo_ta'],
  NhatKy:   ['luc','loai','ma_thiep','chi_tiet']
};
const SEED_MAU = [
  ['song-hy','Song Hỷ','Truyền thống|Có ảnh','Đỏ',1,false,'Phong bì đỏ, đèn lồng, câu đối, con dấu, bao lì xì'],
  ['vuon-hoa','Vườn Hoa','Hoa lá|Nhẹ nhàng','Xanh lá',1,false,'Cổng vườn, đồi hoa, cánh hoa rơi, chậu hoa đếm ngược'],
  ['dien-anh','Điện Ảnh','Hiện đại|Sang trọng','Đen',1,false,'Máy chiếu 3-2-1, poster phim, cuộn phim, đồng hồ lật']
];
/* Mã BIN VietQR — nguồn: api.vietqr.io/v2/banks (kiểm 16/12/2026) */
const BANKS = [['Vietcombank','970436'],['VietinBank','970415'],['BIDV','970418'],['Agribank','970405'],['Techcombank','970407'],['MBBank','970422'],
  ['ACB','970416'],['VPBank','970432'],['TPBank','970423'],['Sacombank','970403'],['HDBank','970437'],['VIB','970441'],['SHB','970443'],['OCB','970448'],
  ['MSB','970426'],['SeABank','970440'],['Eximbank','970431'],['LPBank','970449'],['NamABank','970428'],['PVcomBank','970412'],['ABBANK','970425'],
  ['BaoVietBank','970438'],['KienLongBank','970452'],['BacABank','970409'],['NCB','970419'],['CAKE','546034'],['Timo','963388']];
const BANK_LIST = BANKS.map(b => `${b[0]} (${b[1]})`);

/* ---- Sheet của cặp đôi ---- */
const TAB = { info:'ThongTin', story:'ChuyenTinh', guest:'Khach', rsvp:'RSVP', wish:'LoiChuc' };
const HEAD = {
  ThongTin:   ['khoa','Mục','Giá trị (điền ở cột này)','Hướng dẫn'],
  ChuyenTinh: ['Năm','Tiêu đề','Nội dung'],
  Khach:      ['Tên khách','Nhóm','SĐT','Ghi chú','Mã (tự tạo)','Link mời riêng (tự tạo)'],
  RSVP:       ['Thời gian','Tên','Mã khách','Tham dự','Số người','Lời nhắn'],
  LoiChuc:    ['Thời gian','Tên','Lời chúc','Ẩn']
};
/* [khoá, nhãn, hướng dẫn, kiểu]  kiểu: sec = tiêu đề nhóm, date, bank, yn, link (tự điền) */
const FIELDS = (() => {
  const f = [
    ['_link','Link thiệp chính thức','Gửi link này cho khách (hoạt động khi admin đã bật thiệp)','link'],
    ['_xem_thu','Link xem thử','Mở để xem thiệp ngay sau khi sửa — KHÔNG gửi link này cho khách','link'],
    ['','CẶP ĐÔI','','sec'],
    ['groom','Tên gọi chú rể','Vd: Hoàng Nam'],['bride','Tên gọi cô dâu','Vd: Minh Anh'],
    ['groomFull','Họ tên đầy đủ chú rể',''],['brideFull','Họ tên đầy đủ cô dâu',''],
    ['','GIA ĐÌNH','','sec'],
    ['groomFather','Bố chú rể','Vd: Ông Trần Văn Cường'],['groomMother','Mẹ chú rể',''],['groomAddress','Địa chỉ nhà trai','Để trống = không hiện'],
    ['brideFather','Bố cô dâu',''],['brideMother','Mẹ cô dâu',''],['brideAddress','Địa chỉ nhà gái','Để trống = không hiện'],
    ['','TIỆC CƯỚI','','sec'],
    ['ngay_cuoi','Ngày cưới','Chọn ngày (bấm đúp vào ô)','date'],['partyTime','Giờ tiệc','Dạng 17:30'],
    ['time','Dòng giờ hiển thị','Để trống = tự ghi "17:30, Chủ Nhật"'],
    ['venue','Nơi tổ chức tiệc','Vd: Trung tâm tiệc cưới Hoa Sen'],['address','Địa chỉ tiệc',''],
    ['mapUrl','Link Google Maps','Để trống = tự tạo link chỉ đường theo nơi tổ chức + địa chỉ'],
    ['','LỄ GIA TIÊN (để trống nếu không cần)','','sec']
  ];
  [1,2].forEach(i => f.push([`le${i}_title`,`Lễ ${i} – tên lễ`,'Vd: Lễ Vu Quy / Lễ Thành Hôn'],[`le${i}_side`,`Lễ ${i} – nhà`,'Nhà trai / Nhà gái'],
    [`le${i}_date`,`Lễ ${i} – ngày`,'','date'],[`le${i}_time`,`Lễ ${i} – giờ`,'Dạng 08:00'],[`le${i}_place`,`Lễ ${i} – nơi`,''],[`le${i}_address`,`Lễ ${i} – địa chỉ`,'']));
  f.push(['','LỊCH TRÌNH TIỆC (để trống nếu không cần)','','sec']);
  for(let i=1;i<=6;i++) f.push([`lt${i}_time`,`Mốc ${i} – giờ`,i===1?'Vd: 17:00':''],[`lt${i}_text`,`Mốc ${i} – nội dung`,i===1?'Vd: Đón khách':'']);
  f.push(['','LỜI NHẮN & NHẠC','','sec'],['quote','Câu trích dẫn',''],['music','Link nhạc nền (.mp3)','Link https trực tiếp tới file .mp3; để trống = không có nhạc'],
    ['','ẢNH (link Google Drive "Bất kỳ ai có link đều xem được", hoặc link https)','','sec'],
    ['anh_bia','Ảnh bìa','Ảnh ngang đẹp nhất'],['anh_chu_re','Ảnh chú rể',''],['anh_co_dau','Ảnh cô dâu','']);
  for(let i=1;i<=12;i++) f.push([`album_${String(i).padStart(2,'0')}`,`Album ảnh ${i}`,'']);
  f.push(['','MỪNG CƯỚI (QR chuyển khoản; để trống = không hiện)','','sec']);
  [1,2].forEach(i => f.push([`qr${i}_side`,`QR ${i} – của ai`,'Chú rể / Cô dâu / Nhà trai…'],[`qr${i}_bank`,`QR ${i} – ngân hàng`,'Chọn trong danh sách','bank'],
    [`qr${i}_account`,`QR ${i} – số tài khoản`,'Chỉ số'],[`qr${i}_name`,`QR ${i} – tên chủ tài khoản`,'Không dấu, vd NGUYEN VAN A']));
  f.push(['','CÀI ĐẶT','','sec'],['bao_email','Email báo khi có khách xác nhận','Có / Không','yn']);
  return f;
})();
const LIMIT = { ten:60, text:500, note:300, wishesPublic:200, writesPerHour:120 };
const MA_RE = /^[a-z0-9](?:[a-z0-9-]{2,38})[a-z0-9]$/;
const RESERVED = ['admin','api','mau','js','css','thiep','www','test','rieng-tu','version'];

/* ---------------- tiện ích ---------------- */
const PROPS = () => PropertiesService.getScriptProperties();
function prop(k, d){ const v = PROPS().getProperty(k); return v == null || v === '' ? d : v; }
function siteUrl(){ return String(prop('SITE_URL','')).replace(/\/+$/,''); }
function now(){ return new Date(); }
function uid(n){ return Utilities.getUuid().replace(/-/g,'').slice(0, n || 12); }
function code6(){ const a='abcdefghjkmnpqrstuvwxyz23456789'; let s=''; for(let i=0;i<6;i++) s+=a[Math.floor(Math.random()*a.length)]; return s; }
function str(v, max){ return String(v == null ? '' : v).trim().slice(0, max || LIMIT.text); }
function bool(v){ return v === true || v === 'TRUE' || v === 'true' || v === 1 || v === 'Có'; }
function fail(msg, code){ const e = new Error(msg); e.userMsg = msg; e.code = code || 400; throw e; }
function out(o){ return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function hash(s){ return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)).replace(/=+$/,''); }
function cache(){ return CacheService.getScriptCache(); }
function withLock(fn){
  const lock = LockService.getScriptLock();
  if(!lock.tryLock(10000)) fail('Hệ thống đang bận, vui lòng thử lại sau ít giây.', 503);
  try { return fn(); } finally { lock.releaseLock(); }
}
function fmtDate(v){
  if(v instanceof Date && !isNaN(v)) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
  const s = str(v, 20); let m;
  if((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return `${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`;
  if((m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/))) return `${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;
  return '';
}
function fmtTime(v){
  if(v instanceof Date && !isNaN(v)) return Utilities.formatDate(v, TZ, 'HH:mm');
  const m = str(v, 10).match(/^(\d{1,2})[:hH.](\d{2})?/); if(!m) return '';
  const h = Number(m[1]), mi = Number(m[2] || 0); if(h > 23 || mi > 59) return '';
  return `${String(h).padStart(2,'0')}:${String(mi).padStart(2,'0')}`;
}
/* link Drive → mã file; link https khác giữ nguyên; còn lại bỏ */
function imgRef(v){
  const s = str(v, 400); if(!s) return '';
  const m = s.match(/\/file\/d\/([\w-]{10,})/) || s.match(/[?&]id=([\w-]{10,})/) || s.match(/^([\w-]{20,})$/);
  if(m) return m[1];
  return /^https:\/\//.test(s) ? s : '';
}
function log(loai, ma, chiTiet){ try { master('NhatKy').appendRow([now(), loai, ma || '', str(chiTiet, 300)]); } catch(e){} }

/* ---------------- Sheet master ---------------- */
let _ms = null;
function ms(){ if(!_ms){ const id = prop('MASTER_SHEET_ID',''); _ms = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet(); } return _ms; }
function master(name){ let s = ms().getSheetByName(name); if(!s){ s = ms().insertSheet(name); s.appendRow(MASTER[name]); s.setFrozenRows(1); } return s; }
function mrows(name){
  const v = master(name).getDataRange().getValues(); const h = v.shift() || MASTER[name];
  return v.map((r,i) => { const o = { _r:i+2 }; h.forEach((k,j) => o[k] = r[j]); return o; }).filter(o => Object.keys(o).some(k => k !== '_r' && o[k] !== ''));
}
function mput(name, obj){ const row = MASTER[name].map(k => obj[k] === undefined ? '' : obj[k]); const sh = master(name);
  if(obj._r){ sh.getRange(obj._r, 1, 1, row.length).setValues([row]); return; }
  sh.appendRow(row);
  /* ô tick tạo theo từng dòng (KHÔNG đặt cho cả cột: ô tick FALSE làm appendRow nhảy xuống cuối Sheet) */
  if(name === 'DangKy') ['bat','demo'].forEach(k => sh.getRange(sh.getLastRow(), MASTER.DangKy.indexOf(k) + 1).insertCheckboxes()); }
function normMa(v){ return str(v, 40).toLowerCase(); }
function findReg(ma){ return mrows('DangKy').find(x => String(x.ma_thiep).toLowerCase() === ma); }
function xtOf(ma){ return hash(prop('PREVIEW_SECRET','') + ':' + ma).slice(0, 16); }
function links(ma){ const b = siteUrl(); return { thiep: b + '/thiep/' + ma, xemThu: b + '/thiep/' + ma + '?xt=' + xtOf(ma) }; }

/* ---------------- Sheet cặp đôi ---------------- */
const _cs = {};
function cs(id){ if(!_cs[id]) _cs[id] = SpreadsheetApp.openById(id); return _cs[id]; }
function ctab(ss, name){ const s = ss.getSheetByName(name); if(!s) fail('Sheet của thiệp thiếu tab ' + name + '. Báo admin.', 500); return s; }
function readInfo(ss){ const kv = {}; ctab(ss, TAB.info).getDataRange().getValues().slice(1).forEach(r => { if(r[0]) kv[r[0]] = r[2]; }); return kv; }
function writeInfo(ss, values){
  const sh = ctab(ss, TAB.info); const keys = sh.getRange(1, 1, sh.getLastRow(), 1).getValues().map(r => r[0]);
  Object.keys(values).forEach(k => { const i = keys.indexOf(k); if(i > 0) sh.getRange(i + 1, 3).setValue(values[k]); });
}
function dataRows(ss, name){ return ctab(ss, name).getDataRange().getValues().slice(1).filter(r => r.some(c => c !== '' && c !== null && c !== false)); }

function buildData(kv){
  const s = k => str(kv[k]);
  const day = fmtDate(kv.ngay_cuoi), pt = fmtTime(kv.partyTime);
  const DOW = ['Chủ Nhật','Thứ Hai','Thứ Ba','Thứ Tư','Thứ Năm','Thứ Sáu','Thứ Bảy'];
  const wd = day ? DOW[new Date(day + 'T12:00:00Z').getUTCDay()] : '';
  const venue = s('venue'), address = s('address');
  const url = v => /^https:\/\//.test(v) ? v : '';
  const d = {
    groom:s('groom'), bride:s('bride'), groomFull:s('groomFull'), brideFull:s('brideFull'),
    groomParents:{ father:s('groomFather'), mother:s('groomMother'), address:s('groomAddress') },
    brideParents:{ father:s('brideFather'), mother:s('brideMother'), address:s('brideAddress') },
    dateISO: day ? `${day}T${pt || '00:00'}:00` : '', partyTime:pt,
    time: s('time') || [pt, wd].filter(Boolean).join(', '), lunarText:'',
    venue, address,
    mapUrl: url(s('mapUrl')) || ((venue || address) ? 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent([venue, address].filter(Boolean).join(', ')) : ''),
    mapEmbed:'', quote:s('quote'), music:url(s('music')),
    ceremonies:[], schedule:[], gifts:[]
  };
  [1,2].forEach(i => { const t = s(`le${i}_title`); if(!t) return;
    d.ceremonies.push({ title:t, side:s(`le${i}_side`), time:fmtTime(kv[`le${i}_time`]), dateISO:fmtDate(kv[`le${i}_date`]) || day, place:s(`le${i}_place`), address:s(`le${i}_address`) }); });
  for(let i=1;i<=6;i++){ const t = s(`lt${i}_text`); if(t) d.schedule.push({ time:fmtTime(kv[`lt${i}_time`]) || s(`lt${i}_time`), text:t }); }
  [1,2].forEach(i => { const acc = s(`qr${i}_account`).replace(/[^\dA-Za-z]/g,''); const bk = s(`qr${i}_bank`); const m = bk.match(/^(.*?)\s*\((\d{6})\)$/);
    if(acc && m) d.gifts.push({ side:s(`qr${i}_side`), bank:m[2], bankName:m[1], account:acc, name:s(`qr${i}_name`).toUpperCase() }); });
  const anh = { bia:imgRef(kv.anh_bia), chu_re:imgRef(kv.anh_chu_re), co_dau:imgRef(kv.anh_co_dau), album:[] };
  for(let i=1;i<=12;i++){ const r = imgRef(kv['album_' + String(i).padStart(2,'0')]); if(r) anh.album.push(r); }
  return { data:d, anh, baoEmail:bool(kv.bao_email) };
}

/* ---------------- cache: tự hết hiệu lực khi Sheet thay đổi ----------------
   Khoá cache gồm thời điểm sửa cuối của file (Drive) + số phiên bản tăng khi khách gửi RSVP/lời chúc.
   Không cần trigger onChange cho từng Sheet (Apps Script giới hạn 20 trigger/người dùng/script). */
function stamp(reg){
  let lu = 0; try { lu = DriveApp.getFileById(reg.sheet_id).getLastUpdated().getTime(); } catch(e){}
  return lu + ':' + (cache().get('v:' + reg.ma_thiep) || '0');
}
function bumpVer(ma){ cache().put('v:' + ma, String(Date.now()), 21600); }

/* ---------------- API công khai ---------------- */
function getPublic(d){
  const ma = normMa(d.ma); if(!MA_RE.test(ma)) fail('Không tìm thấy thiệp.', 404);
  const reg = findReg(ma); if(!reg) fail('Không tìm thấy thiệp.', 404);
  const xem = !!d.xt && d.xt === xtOf(ma);
  if(!bool(reg.bat) && !xem) fail('Thiệp chưa được mở hoặc đã tắt.', 404);
  const key = 'pub:' + ma + ':' + stamp(reg);
  let res = null; const c = cache().get(key); if(c) res = JSON.parse(c);
  if(!res){
    const ss = cs(reg.sheet_id); const b = buildData(readInfo(ss));
    res = {
      thiep: { slug:ma, mau_id:String(reg.mau || 'song-hy'), mau_ver:Number(reg.mau_ver) || 1, data:b.data, anh:b.anh },
      story: dataRows(ss, TAB.story).slice(0, 20).map(r => ({ year:str(r[0], 20), title:str(r[1], 120), text:str(r[2]) })).filter(x => x.title || x.text),
      wishes: dataRows(ss, TAB.wish).filter(r => r[1] && r[2] && !bool(r[3])).map(r => ({ name:str(r[1], LIMIT.ten), msg:str(r[2]), at:r[0] instanceof Date ? r[0].toISOString() : str(r[0], 40) }))
        .sort((a,b) => a.at < b.at ? 1 : -1).slice(0, LIMIT.wishesPublic)
    };
    const s = JSON.stringify(res); if(s.length < 90000) cache().put(key, s, 21600);
  }
  if(xem && d.khach){ try { res.guest = getGuest({ ma, khach:d.khach, _reg:reg }); } catch(e){} }
  return res;
}
function openReg(ma, reg){ reg = reg || findReg(ma); if(!reg || !bool(reg.bat)) fail('Không tìm thấy thiệp.', 404); return reg; }
function getGuest(d){
  const ma = normMa(d.ma), k = str(d.khach, 10).toLowerCase(); const reg = d._reg || openReg(ma);
  const r = dataRows(cs(reg.sheet_id), TAB.guest).find(x => String(x[4]).toLowerCase() === k && x[0]);
  if(!r) fail('Không tìm thấy khách.', 404);
  return { ten:str(r[0], LIMIT.ten), ma:k };
}
/* chống spam phía GAS: giới hạn số lần ghi mỗi giờ cho 1 thiệp + bỏ qua nội dung gửi trùng trong 10 phút */
function guard(ma, sig){
  const h = 'rl:' + ma + ':' + Math.floor(Date.now() / 3600000); const n = Number(cache().get(h) || 0);
  if(n >= LIMIT.writesPerHour){ log('spam', ma, 'vượt ' + LIMIT.writesPerHour + ' lần ghi/giờ'); fail('Thiệp đang nhận quá nhiều lượt gửi, vui lòng thử lại sau.', 429); }
  const dk = 'dup:' + hash(ma + '|' + sig).slice(0, 24); if(cache().get(dk)) return false;
  cache().put(h, String(n + 1), 3700); cache().put(dk, '1', 600); return true;
}
function addRsvp(d){
  if(d.hp) return {};
  const ma = normMa(d.ma); const reg = openReg(ma); const ten = str(d.ten, LIMIT.ten); if(!ten) fail('Vui lòng nhập tên.');
  const r = { ten, khach:str(d.khach, 10).toLowerCase(), tham_du: d.tham_du === 'khong' ? 'Không' : 'Có',
    so_nguoi: Math.max(1, Math.min(20, parseInt(d.so_nguoi, 10) || 1)), loi_nhan:str(d.loi_nhan, LIMIT.note) };
  if(!guard(ma, 'r|' + ten + '|' + r.tham_du + '|' + r.so_nguoi + '|' + r.loi_nhan)) return {};
  const ss = cs(reg.sheet_id);
  if(r.khach && !dataRows(ss, TAB.guest).some(x => String(x[4]).toLowerCase() === r.khach)) r.khach = '';
  withLock(() => ctab(ss, TAB.rsvp).appendRow([now(), r.ten, r.khach, r.tham_du, r.so_nguoi, r.loi_nhan]));
  bumpVer(ma);
  try { if(bool(readInfo(ss).bao_email) && reg.email) notifyRsvp(reg, r); } catch(e){}
  return {};
}
function addWish(d){
  if(d.hp) return {};
  const ma = normMa(d.ma); const reg = openReg(ma);
  const ten = str(d.ten, LIMIT.ten), nd = str(d.noi_dung, LIMIT.text); if(!ten || !nd) fail('Vui lòng nhập tên và lời chúc.');
  if(/https?:\/\/|www\./i.test(nd)) fail('Lời chúc không được chứa đường link.');
  if(!guard(ma, 'w|' + ten + '|' + nd)) return { purge:ma };
  withLock(() => { const sh = ctab(cs(reg.sheet_id), TAB.wish); sh.appendRow([now(), ten, nd, false]); sh.getRange(sh.getLastRow(), 4).insertCheckboxes(); });
  bumpVer(ma); return { purge:ma };
}
function notifyRsvp(reg, r){
  if(MailApp.getRemainingDailyQuota() <= 5) return;
  MailApp.sendEmail(String(reg.email).split(',')[0].trim(), `[Thiệp ${reg.ten_cap_doi || reg.ma_thiep}] Xác nhận mới: ${r.ten}`,
    `${r.ten} ${r.tham_du === 'Có' ? 'SẼ ĐẾN (' + r.so_nguoi + ' người)' : 'không thể đến'}.\nLời nhắn: ${r.loi_nhan || '(không có)'}\n\nXem tất cả trong Google Sheet của thiệp, tab RSVP.`);
}
function templates(){ return mrows('MauThiep').filter(x => !bool(x.an)).map(x => ({ id:x.mau_id, name:x.ten, tags:String(x.tag||'').split('|').filter(Boolean), color:x.mau_sac, ver:Number(x.ver_moi_nhat)||1, desc:x.mo_ta })); }
function health(){
  const reg = mrows('DangKy');
  return { version:VERSION, time:new Date().toISOString(), thiep:reg.filter(x => bool(x.bat)).length,
    demo:reg.filter(x => bool(x.demo) && bool(x.bat)).map(x => x.ma_thiep), siteUrl:!!siteUrl(), previewSecret:!!prop('PREVIEW_SECRET','') };
}

/* ---------------- định tuyến ---------------- */
const ACTIONS = { templates, getPublic, getGuest, addRsvp, addWish, health };
function handle(d){
  const key = prop('PROXY_KEY','');
  if(!key) return { ok:false, error:'Máy chủ chưa cấu hình PROXY_KEY.', code:500 };
  if(d._k !== key) return { ok:false, error:'forbidden', code:403 };
  const fn = ACTIONS[d.action]; if(!fn) return { ok:false, error:'Chức năng không tồn tại.', code:404 };
  try { const data = fn(d) || {}; const p = data.purge; delete data.purge; return { ok:true, data, purge:p || undefined }; }
  catch(err){ if(!err.userMsg) log('loi', d.ma, d.action + ': ' + err.message);
    return { ok:false, error:err.userMsg || 'Lỗi hệ thống, vui lòng thử lại sau.', code:err.code || 500 }; }
}
function doPost(e){ let d; try { d = JSON.parse(e.postData.contents); } catch(err){ return out({ ok:false, error:'Dữ liệu gửi lên không hợp lệ.', code:400 }); } return out(handle(d)); }
function doGet(){ return out({ ok:true, data:'Thiệp Cưới API ' + VERSION }); }

/* =====================================================================
   PHẦN QUẢN TRỊ (chạy trong Sheet master, menu "Thiệp cưới")
   ===================================================================== */
function onOpen(){
  SpreadsheetApp.getUi().createMenu('Thiệp cưới')
    .addItem('1. Cài đặt lần đầu', 'menuCaiDat')
    .addItem('2. Tạo thiệp mới cho cặp đôi', 'menuTaoThiep')
    .addItem('Cập nhật mã + link khách ngay', 'capNhatMaKhach')
    .addSeparator()
    .addItem('Tạo dữ liệu demo (3 thiệp mẫu)', 'menuSeedDemo')
    .addItem('Xoá & tạo lại dữ liệu demo', 'menuResetDemo')
    .addSeparator()
    .addItem('Xoá thiệp (dòng đang chọn ở tab DangKy)', 'menuXoaThiep')
    .addItem('Kiểm tra cấu hình', 'menuKiemTra')
    .addToUi();
}
function ui(){ return SpreadsheetApp.getUi(); }
function ask(q){ const r = ui().prompt('Thiệp cưới', q, ui().ButtonSet.OK_CANCEL); if(r.getSelectedButton() !== ui().Button.OK) throw new Error('Đã huỷ'); return r.getResponseText().trim(); }

function caiDat(){
  Object.keys(MASTER).forEach(n => master(n));
  if(!mrows('MauThiep').length) SEED_MAU.forEach(r => mput('MauThiep', { mau_id:r[0], ten:r[1], tag:r[2], mau_sac:r[3], ver_moi_nhat:r[4], an:r[5], mo_ta:r[6] }));
  if(!prop('PREVIEW_SECRET','')) PROPS().setProperty('PREVIEW_SECRET', uid(32));
  master('DangKy').getRange(1, 1, 1, MASTER.DangKy.length).setFontWeight('bold').setBackground('#efe7da');
  ss_deleteDefault(ms());
  if(!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'capNhatMaKhach'))
    ScriptApp.newTrigger('capNhatMaKhach').timeBased().everyMinutes(10).create();
  return kiemTra();
}
function ss_deleteDefault(ss){ ['Sheet1','Trang tính1'].forEach(n => { const s = ss.getSheetByName(n); if(s && ss.getSheets().length > 1 && s.getLastRow() === 0) ss.deleteSheet(s); }); }
function kiemTra(){
  const v = [];
  if(!prop('PROXY_KEY','')) v.push('Thiếu Script Property PROXY_KEY');
  if(!siteUrl()) v.push('Thiếu Script Property SITE_URL (vd https://web-thiep.pages.dev)');
  if(!prop('PREVIEW_SECRET','')) v.push('Thiếu PREVIEW_SECRET — chạy "Cài đặt lần đầu"');
  if(!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'capNhatMaKhach')) v.push('Thiếu trigger capNhatMaKhach — chạy "Cài đặt lần đầu"');
  return v.length ? 'Cần xử lý:\n- ' + v.join('\n- ') : 'Cấu hình OK (' + VERSION + ')';
}

/* Tạo Sheet cho 1 cặp đôi + dòng DangKy. opt: {ma, ten, email, mau, demo, share} */
function taoThiep(opt){
  const ma = normMa(opt.ma);
  if(!MA_RE.test(ma)) fail('Mã thiệp 4–40 ký tự: chữ thường không dấu, số, dấu "-" (không ở đầu/cuối).');
  if(RESERVED.indexOf(ma) >= 0) fail('Mã này được hệ thống giữ lại.');
  if(findReg(ma)) fail('Mã thiệp đã tồn tại.');
  const mau = opt.mau || 'song-hy'; if(!mrows('MauThiep').some(x => x.mau_id === mau)) fail('Mẫu không tồn tại: ' + mau);
  const ss = taoSheetCapDoi('Thiệp cưới – ' + (opt.ten || ma));
  const L = links(ma); writeInfo(ss, { _link:L.thiep, _xem_thu:L.xemThu, bao_email:'Có' });
  const email = str(opt.email, 200);
  if(opt.share !== false && email) email.split(',').map(s => s.trim()).filter(Boolean).forEach(e => ss.addEditor(e));
  const reg = { ma_thiep:ma, ten_cap_doi:str(opt.ten, 100), email, mau, mau_ver:1, bat:!!opt.bat, sheet_id:ss.getId(), link_sheet:ss.getUrl(),
    link_thiep:L.thiep, link_xem_thu:L.xemThu, demo:!!opt.demo, tao_luc:now(), ghi_chu:'' };
  mput('DangKy', reg); log('tao', ma, email); return reg;
}
function khoa(range, desc){
  const p = range.protect().setDescription(desc);
  const me = Session.getEffectiveUser(); p.addEditor(me);
  p.removeEditors(p.getEditors().filter(u => u.getEmail() !== me.getEmail()));
  if(p.canDomainEdit()) p.setDomainEdit(false);
}
function taoSheetCapDoi(name){
  const ss = SpreadsheetApp.create(name); ss.setSpreadsheetTimeZone(TZ);
  const info = ss.getSheets()[0].setName(TAB.info);
  const rowsInfo = FIELDS.map(f => [f[0], f[1], '', f[2]]);
  info.getRange(1, 1, 1, 4).setValues([HEAD.ThongTin]).setFontWeight('bold').setBackground('#2e5a4e').setFontColor('#ffffff');
  info.getRange(2, 1, rowsInfo.length, 4).setValues(rowsInfo);
  info.setFrozenRows(1); info.hideColumns(1); info.setColumnWidth(2, 230); info.setColumnWidth(3, 340); info.setColumnWidth(4, 360);
  info.getRange(2, 3, rowsInfo.length, 1).setNumberFormat('@').setWrap(true);
  FIELDS.forEach((f, i) => { const r = i + 2, t = f[3];
    if(t === 'sec') info.getRange(r, 2, 1, 3).setFontWeight('bold').setBackground('#efe7da');
    else if(t === 'date') info.getRange(r, 3).setNumberFormat('dd/mm/yyyy').setDataValidation(SpreadsheetApp.newDataValidation().requireDate().setAllowInvalid(false).build());
    else if(t === 'bank') info.getRange(r, 3).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(BANK_LIST, true).setAllowInvalid(false).build());
    else if(t === 'yn') info.getRange(r, 3).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Có','Không'], true).build());
    else if(t === 'link') info.getRange(r, 2, 1, 2).setBackground('#fff6d6');
    if(t === 'sec' || t === 'link') khoa(info.getRange(r, 3), 'Ô tự động / tiêu đề');
  });
  khoa(info.getRange(1, 1, rowsInfo.length + 1, 2), 'Khoá cột mục'); khoa(info.getRange(1, 4, rowsInfo.length + 1, 1), 'Khoá cột hướng dẫn');
  [TAB.story, TAB.guest, TAB.rsvp, TAB.wish].forEach(n => { const s = ss.insertSheet(n); s.getRange(1, 1, 1, HEAD[n].length).setValues([HEAD[n]]).setFontWeight('bold').setBackground('#2e5a4e').setFontColor('#ffffff'); s.setFrozenRows(1); khoa(s.getRange(1, 1, 1, HEAD[n].length), 'Khoá tiêu đề'); });
  const g = ss.getSheetByName(TAB.guest); g.setColumnWidth(1, 200); g.setColumnWidth(6, 380); g.getRange(2, 3, g.getMaxRows() - 1, 1).setNumberFormat('@');
  khoa(g.getRange(1, 5, g.getMaxRows(), 2), 'Mã + link khách do hệ thống tự tạo');
  khoa(ss.getSheetByName(TAB.rsvp).getRange(1, 1, ss.getSheetByName(TAB.rsvp).getMaxRows(), HEAD.RSVP.length), 'Do khách gửi qua web');
  const w = ss.getSheetByName(TAB.wish); w.setColumnWidth(3, 420);
  khoa(w.getRange(1, 1, w.getMaxRows(), 3), 'Do khách gửi qua web — chỉ được tick cột Ẩn');
  ss.getSheetByName(TAB.story).setColumnWidth(3, 480);
  return ss;
}
/* Gán mã + link cho khách mới (trigger 10 phút/lần, hoặc chạy tay từ menu) */
function capNhatMaKhach(){
  const base = siteUrl(); let n = 0;
  mrows('DangKy').forEach(reg => { if(!reg.sheet_id) return;
    try {
      const sh = ctab(cs(reg.sheet_id), TAB.guest); const last = sh.getLastRow(); if(last < 2) return;
      const rg = sh.getRange(2, 1, last - 1, 6); const v = rg.getValues(); const used = {}; v.forEach(r => { if(r[4]) used[String(r[4]).toLowerCase()] = 1; });
      let changed = false;
      v.forEach(r => { if(!r[0]) return;
        if(!r[4]){ let m; do { m = code6(); } while(used[m]); used[m] = 1; r[4] = m; changed = true; }
        const link = base + '/thiep/' + reg.ma_thiep + '/k/' + String(r[4]).toLowerCase(); if(r[5] !== link){ r[5] = link; changed = true; } });
      if(changed){ sh.getRange(2, 5, v.length, 2).setValues(v.map(r => [r[4], r[5]])); n++; }
    } catch(e){ log('loi', reg.ma_thiep, 'capNhatMaKhach: ' + e.message); }
  });
  return n;
}
function xoaThiep(ma){
  const reg = findReg(normMa(ma)); if(!reg) fail('Không tìm thấy mã thiệp.');
  try { DriveApp.getFileById(reg.sheet_id).setTrashed(true); } catch(e){}
  master('DangKy').deleteRow(reg._r); log('xoa', reg.ma_thiep, ''); return reg.ma_thiep;
}

/* ---------------- dữ liệu demo (ảo) ---------------- */
const U = p => `https://images.unsplash.com/photo-${p}?w=1400&q=70&auto=format&fit=crop`;
const DEMO_SET = [
  { ma:'demo-song-hy', mau:'song-hy', ten:'Hoàng Nam & Minh Anh', info:{ groom:'Hoàng Nam', bride:'Minh Anh', groomFull:'Trần Hoàng Nam', brideFull:'Nguyễn Minh Anh',
      groomFather:'Ông Trần Văn Cường', groomMother:'Bà Phạm Thị Dung', groomAddress:'45 Hai Bà Trưng, Quận 3, TP.HCM', brideFather:'Ông Nguyễn Văn An', brideMother:'Bà Lê Thị Bình', brideAddress:'12 Lê Lợi, Quận 1, TP.HCM',
      ngay:'2027-03-20', partyTime:'17:30', venue:'Trung tâm tiệc cưới Hoa Sen (demo)', address:'Quận 1, TP.HCM',
      le1_title:'Lễ Vu Quy', le1_side:'Nhà gái', le1_time:'08:00', le1_place:'Tư gia nhà gái', le1_address:'12 Lê Lợi, Quận 1, TP.HCM',
      le2_title:'Lễ Thành Hôn', le2_side:'Nhà trai', le2_time:'10:30', le2_place:'Tư gia nhà trai', le2_address:'45 Hai Bà Trưng, Quận 3, TP.HCM',
      quote:'Yêu là cùng nhau nhìn về một hướng.' } },
  { ma:'demo-vuon-hoa', mau:'vuon-hoa', ten:'Quốc Bảo & Thu Hà', info:{ groom:'Quốc Bảo', bride:'Thu Hà', groomFull:'Lê Quốc Bảo', brideFull:'Phạm Thu Hà',
      groomFather:'Ông Lê Văn Hùng', groomMother:'Bà Đỗ Thị Mai', brideFather:'Ông Phạm Văn Long', brideMother:'Bà Vũ Thị Hoa',
      ngay:'2027-05-08', partyTime:'11:00', venue:'Nhà hàng Vườn Xanh (demo)', address:'Tây Hồ, Hà Nội',
      le1_title:'Lễ Thành Hôn', le1_side:'Nhà trai', le1_time:'09:00', le1_place:'Tư gia nhà trai', le1_address:'Tây Hồ, Hà Nội',
      quote:'Hạnh phúc là được nắm tay nhau đi qua mọi mùa hoa.' } },
  { ma:'demo-dien-anh', mau:'dien-anh', ten:'Đức Minh & Khánh Linh', info:{ groom:'Đức Minh', bride:'Khánh Linh', groomFull:'Vũ Đức Minh', brideFull:'Hoàng Khánh Linh',
      groomFather:'Ông Vũ Văn Thành', groomMother:'Bà Ngô Thị Lan', brideFather:'Ông Hoàng Văn Sơn', brideMother:'Bà Trịnh Thị Thu',
      ngay:'2027-10-16', partyTime:'18:00', venue:'Grand Cinema Hall (demo)', address:'Hải Châu, Đà Nẵng',
      quote:'Mọi bộ phim hay đều cần một cái kết có hậu.' } }
];
const DEMO_IMG = ['1519741414274-5b1ee71137fa','1646325311277-0c35409fdd57','1629687465588-894090aea629','1606490208247-b65be3d94cd1','1759271493839-be0cf1d86537'];
const DEMO_NAMES = ['Anh Tuấn','Chị Hương','Bạn Long','Cô Lan','Chú Hải','Bạn Trang','Anh Phong','Chị Thảo','Bạn Khoa','Em Ngọc','Anh Dũng','Chị Yến','Bạn Vy','Bác Sáu','Anh Quân','Chị My','Bạn Nhật','Em Hân','Anh Sơn','Chị Linh'];
const DEMO_WISH = ['Chúc hai bạn trăm năm hạnh phúc!','Mãi yêu thương nhau như ngày đầu nhé.','Chúc mừng hạnh phúc, sớm có tin vui!','Hạnh phúc viên mãn, đầu bạc răng long.','Chúc đôi uyên ương luôn bình an, vui vẻ.',
  'Tình yêu đẹp quá, chúc mừng hai bạn!','Chúc gia đình nhỏ luôn ngập tràn tiếng cười.','Hẹn gặp ở tiệc cưới nhé!','Chúc mừng ngày trọng đại của hai bạn.','Mãi mãi bên nhau nhé!'];
function demoInfo(x){
  const i = x.info, date = new Date(i.ngay + 'T12:00:00+07:00');
  const v = Object.assign({}, i, { ngay_cuoi:date, le1_date: i.le1_title ? date : '', le2_date: i.le2_title ? date : '',
    lt1_time:'', lt1_text:'Đón khách', lt2_text:'Làm lễ', lt3_text:'Khai tiệc', lt4_text:'Chụp ảnh lưu niệm',
    anh_bia:U(DEMO_IMG[4]), anh_chu_re:U(DEMO_IMG[3]), anh_co_dau:U(DEMO_IMG[1]),
    qr1_side:'Chú rể', qr1_bank:'Vietcombank (970436)', qr1_account:'1234567890', qr1_name:'DEMO KHONG CHUYEN KHOAN',
    qr2_side:'Cô dâu', qr2_bank:'Techcombank (970407)', qr2_account:'9876543210', qr2_name:'DEMO KHONG CHUYEN KHOAN', bao_email:'Không' });
  const h = Number(i.partyTime.slice(0,2)); const t = n => String(h + n).padStart(2,'0') + ':' + i.partyTime.slice(3);
  v.lt1_time = t(-1).replace(/^-/,'0'); v.lt2_time = t(0); v.lt3_time = t(1); v.lt4_time = t(3);
  DEMO_IMG.forEach((p, k) => v['album_' + String(k + 1).padStart(2,'0')] = U(p));
  delete v.ngay; return v;
}
function fillDemo(reg, x){
  const ss = cs(reg.sheet_id);
  writeInfo(ss, demoInfo(x));
  [TAB.story, TAB.guest, TAB.rsvp, TAB.wish].forEach(n => { const s = ctab(ss, n); if(s.getLastRow() > 1) s.getRange(2, 1, s.getLastRow() - 1, HEAD[n].length).clearDataValidations().clearContent(); });
  const put = (n, rows) => ctab(ss, n).getRange(2, 1, rows.length, rows[0].length).setValues(rows);
  put(TAB.story, [['2019','Lần đầu gặp','Một chiều mưa, hai người cùng với tay lấy một cuốn sách.'],['2021','Chính thức hẹn hò','Chuyến đi xa đầu tiên và những tách cà phê nóng.'],
    ['2025','Lời cầu hôn','Bên bờ biển, dưới ánh hoàng hôn.'],['2026','Về chung một nhà','Và hôm nay, chúng mình muốn chia sẻ niềm vui ấy cùng bạn.']]);
  put(TAB.guest, DEMO_NAMES.map((n, k) => [n, k % 3 ? 'Bạn bè' : 'Gia đình', '', '', '', '']));
  const base = new Date('2026-12-01T09:00:00+07:00').getTime();
  put(TAB.rsvp, DEMO_NAMES.slice(0, 8).map((n, k) => [new Date(base + k * 36e5 * 7), n, '', k % 4 === 3 ? 'Không' : 'Có', k % 4 === 3 ? 1 : 1 + (k % 3), k % 2 ? '' : 'Hẹn gặp hai bạn!']));
  put(TAB.wish, DEMO_WISH.map((m, k) => [new Date(base + k * 36e5 * 5), DEMO_NAMES[k + 5], m, false]));
  ctab(ss, TAB.wish).getRange(2, 4, DEMO_WISH.length, 1).insertCheckboxes();
  bumpVer(reg.ma_thiep);
}
function seedDemo(){
  const done = [];
  DEMO_SET.forEach(x => { let reg = findReg(x.ma);
    if(!reg) reg = taoThiep({ ma:x.ma, ten:x.ten + ' (demo)', mau:x.mau, demo:true, share:false, bat:true });
    else if(!bool(reg.demo)) fail('Mã ' + x.ma + ' đang là thiệp thật, không ghi đè.');
    fillDemo(reg, x); done.push(x.ma); });
  capNhatMaKhach(); return done;
}
function resetDemo(){ return seedDemo(); }   // seedDemo đã xoá dữ liệu cũ trước khi điền

/* ---------------- menu wrappers ---------------- */
function menuCaiDat(){ ui().alert(caiDat()); }
function menuTaoThiep(){
  try {
    const ma = ask('Mã thiệp (dùng trong link, vd: nam-anh-2027):');
    const ten = ask('Tên cặp đôi (vd: Nam & Anh):');
    const email = ask('Gmail của cặp đôi (để chia sẻ quyền sửa Sheet; nhiều email cách nhau dấu phẩy):');
    const mau = ask('Mẫu thiệp (' + mrows('MauThiep').map(x => x.mau_id).join(' / ') + '):') || 'song-hy';
    const reg = taoThiep({ ma, ten, email, mau });
    ui().alert('Đã tạo thiệp "' + reg.ma_thiep + '" (đang TẮT).\n\nSheet cặp đôi: ' + reg.link_sheet + '\nLink xem thử: ' + reg.link_xem_thu +
      '\n\nGửi link Sheet cho cặp đôi. Khi xong, tick cột "bat" ở tab DangKy để mở thiệp cho khách.');
  } catch(e){ if(e.message !== 'Đã huỷ') ui().alert('Lỗi: ' + (e.userMsg || e.message)); }
}
function menuSeedDemo(){ try { ui().alert('Đã tạo/cập nhật demo: ' + seedDemo().join(', ')); } catch(e){ ui().alert('Lỗi: ' + (e.userMsg || e.message)); } }
function menuResetDemo(){ if(ui().alert('Xoá dữ liệu khách/RSVP/lời chúc của 3 thiệp demo và tạo lại?', ui().ButtonSet.YES_NO) === ui().Button.YES) menuSeedDemo(); }
function menuXoaThiep(){
  const s = SpreadsheetApp.getActiveSheet(); if(s.getName() !== 'DangKy') return ui().alert('Chọn 1 dòng ở tab DangKy trước.');
  const ma = s.getRange(s.getActiveRange().getRow(), 1).getValue(); if(!ma) return ui().alert('Dòng đang chọn không có mã thiệp.');
  if(ui().alert('Xoá thiệp "' + ma + '"? Sheet của cặp đôi sẽ chuyển vào Thùng rác (khôi phục được trong 30 ngày).', ui().ButtonSet.YES_NO) !== ui().Button.YES) return;
  try { ui().alert('Đã xoá: ' + xoaThiep(ma)); } catch(e){ ui().alert('Lỗi: ' + (e.userMsg || e.message)); }
}
function menuKiemTra(){ ui().alert(kiemTra()); }
