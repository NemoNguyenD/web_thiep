/* =====================================================================
   Thiệp Cưới v6 — chỉ dùng Google Apps Script + Google Sheet (gắn với Sheet QUẢN TRỊ "master")
   - Admin làm mọi việc trên Sheet master qua menu "Thiệp cưới".
   - Mỗi cặp đôi 1 Google Sheet riêng (script tự tạo), chia sẻ quyền sửa cho Gmail cặp đôi.
   - Script này trả luôn trang web cho khách (doGet). Các file .html do scripts/build-gas.mjs gộp sẵn.

   Link (sau .../exec):  (trống) = kho mẫu · ?t=<mã thiệp> · ?t=<mã>&k=<mã khách> · ?t=<mã>&xt=<mã xem thử>
                         ?p=rieng-tu · ?health=1 (JSON để kiểm tra sau khi đẩy code)

   !!! BẢO MẬT: trang web gọi được MỌI hàm khai báo ở file này nếu tên KHÔNG kết thúc bằng "_"
       (google.script.run). Hàm mới mặc định phải có "_" ở cuối. Hàm được phép công khai:
       doGet, guiKhach, onOpen, capNhatMaKhach và các hàm menu… (dòng đầu gọi ui_(): báo lỗi nếu gọi từ web).
       tests/backend.test.mjs sẽ báo lỗi nếu lỡ thêm hàm công khai khác.

   Cấu hình: tab CauHinh của Sheet master (web_url, liên hệ). Script Property PREVIEW_SECRET tự tạo khi cài đặt.
   ===================================================================== */

const VERSION = 'v6';
const BUILD = '__BUILD__';                       // mã bản đẩy lên, scripts/build-gas.mjs điền
const TZ = 'Asia/Ho_Chi_Minh';
const MASTER = {
  DangKy:   ['ma_thiep','ten_cap_doi','email','mau','mau_ver','bat','sheet_id','link_sheet','link_thiep','link_xem_thu','demo','tao_luc','ghi_chu'],
  CauHinh:  ['khoa','gia_tri','huong_dan'],
  MauThiep: ['mau_id','ten','tag','mau_sac','ver_moi_nhat','an','mo_ta'],
  NhatKy:   ['luc','loai','ma_thiep','chi_tiet']
};
const SEED_MAU = [
  ['song-hy','Song Hỷ','Truyền thống|Có ảnh','Đỏ',1,false,'Phong bì đỏ, đèn lồng, câu đối, con dấu, bao lì xì'],
  ['vuon-hoa','Vườn Hoa','Hoa lá|Nhẹ nhàng','Xanh lá',1,false,'Cổng vườn, đồi hoa, cánh hoa rơi, chậu hoa đếm ngược'],
  ['dien-anh','Điện Ảnh','Hiện đại|Sang trọng','Đen',1,false,'Máy chiếu 3-2-1, poster phim, cuộn phim, đồng hồ lật']
];
const SEED_CAU_HINH = [
  ['web_url','','Link ứng dụng web, dạng https://script.google.com/macros/s/…/exec (Triển khai > Quản lý các lần triển khai). Đổi link → menu "Cập nhật mã + link"'],
  ['lien_he_nhan','Nhắn Zalo đặt thiệp','Chữ trên nút đặt thiệp ở trang kho mẫu'],
  ['lien_he_link','','Link Zalo/Messenger, vd https://zalo.me/09xxxxxxxx. Để trống = ẩn nút đặt thiệp']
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
const LIMIT = { ten:60, text:500, note:300, wishesPublic:200, writesPerHour:120, body:8000, cacheGiay:60 };
const MA_RE = /^[a-z0-9](?:[a-z0-9-]{2,38})[a-z0-9]$/;
const KHACH_RE = /^[a-z0-9]{4,10}$/;
const RESERVED = ['admin','api','mau','js','css','thiep','www','test','rieng-tu','version'];

/* ---------------- tiện ích ---------------- */
function PROPS_(){ return PropertiesService.getScriptProperties(); }
function prop_(k, d){ const v = PROPS_().getProperty(k); return v == null || v === '' ? d : v; }
let _cfg = null;
function cauHinh_(k){ if(!_cfg){ _cfg = {}; mrows_('CauHinh').forEach(r => { _cfg[r.khoa] = str_(r.gia_tri, 400); }); } return _cfg[k] || ''; }
function siteUrl_(){ const m = cauHinh_('web_url').match(/^https:\/\/script\.google\.com\/[^?#\s]*\/exec(?=$|[?#])/); return m ? m[0] : ''; }
function lienHe_(){ const url = cauHinh_('lien_he_link'); return /^(https:\/\/|mailto:|tel:)/.test(url) ? { nhan:cauHinh_('lien_he_nhan') || 'Liên hệ đặt thiệp', url } : { nhan:'', url:'' }; }
function now_(){ return new Date(); }
function uid_(n){ return Utilities.getUuid().replace(/-/g,'').slice(0, n || 12); }
function code6_(){ const a='abcdefghjkmnpqrstuvwxyz23456789'; let s=''; for(let i=0;i<6;i++) s+=a[Math.floor(Math.random()*a.length)]; return s; }
function str_(v, max){ return String(v == null ? '' : v).trim().slice(0, max || LIMIT.text); }
function bool_(v){ return v === true || v === 'TRUE' || v === 'true' || v === 1 || v === 'Có'; }
/* Chữ khách gửi: thêm dấu ' phía trước nếu bắt đầu bằng = + - @ để Google Sheet không hiểu thành công thức */
function chu_(s){ return /^[=+\-@']/.test(s) ? "'" + s : s; }
function fail_(msg, code){ const e = new Error(msg); e.userMsg = msg; e.code = code || 400; throw e; }
function outJson_(o){ return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function hash_(s){ return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)).replace(/=+$/,''); }
function cache_(){ return CacheService.getScriptCache(); }
function withLock_(fn){
  const lock = LockService.getScriptLock();
  if(!lock.tryLock(10000)) fail_('Hệ thống đang bận, vui lòng thử lại sau ít giây.', 503);
  try { return fn(); } finally { lock.releaseLock(); }
}
function fmtDate_(v){
  if(v instanceof Date && !isNaN(v)) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
  const s = str_(v, 20); let m;
  if((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return `${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`;
  if((m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/))) return `${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;
  return '';
}
function fmtTime_(v){
  if(v instanceof Date && !isNaN(v)) return Utilities.formatDate(v, TZ, 'HH:mm');
  const m = str_(v, 10).match(/^(\d{1,2})[:hH.](\d{2})?/); if(!m) return '';
  const h = Number(m[1]), mi = Number(m[2] || 0); if(h > 23 || mi > 59) return '';
  return `${String(h).padStart(2,'0')}:${String(mi).padStart(2,'0')}`;
}
/* link Drive → mã file; link https khác giữ nguyên; còn lại bỏ */
function imgRef_(v){
  const s = str_(v, 400); if(!s) return '';
  const m = s.match(/\/file\/d\/([\w-]{10,})/) || s.match(/[?&]id=([\w-]{10,})/) || s.match(/^([\w-]{20,})$/);
  if(m) return m[1];
  return /^https:\/\//.test(s) ? s : '';
}
function log_(loai, ma, chiTiet){ try { master_('NhatKy').appendRow([now_(), loai, chu_(str_(ma, 40)), chu_(str_(chiTiet, 300))]); } catch(e){} }

/* ---------------- Sheet master ---------------- */
let _ms = null;
function ms_(){ if(!_ms){ const id = prop_('MASTER_SHEET_ID',''); _ms = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet(); } return _ms; }
function master_(name){ let s = ms_().getSheetByName(name); if(!s){ s = ms_().insertSheet(name); s.appendRow(MASTER[name]); s.setFrozenRows(1); } return s; }
function mrows_(name){
  const v = master_(name).getDataRange().getValues(); const h = v.shift() || MASTER[name];
  return v.map((r,i) => { const o = { _r:i+2 }; h.forEach((k,j) => o[k] = r[j]); return o; }).filter(o => Object.keys(o).some(k => k !== '_r' && o[k] !== ''));
}
function mput_(name, obj){ const row = MASTER[name].map(k => obj[k] === undefined ? '' : obj[k]); const sh = master_(name);
  if(obj._r){ sh.getRange(obj._r, 1, 1, row.length).setValues([row]); return; }
  sh.appendRow(row);
  /* ô tick tạo theo từng dòng (KHÔNG đặt cho cả cột: ô tick FALSE làm appendRow nhảy xuống cuối Sheet) */
  if(name === 'DangKy') ['bat','demo'].forEach(k => sh.getRange(sh.getLastRow(), MASTER.DangKy.indexOf(k) + 1).insertCheckboxes()); }
function normMa_(v){ return str_(v, 40).toLowerCase(); }
function findReg_(ma){ return mrows_('DangKy').find(x => String(x.ma_thiep).toLowerCase() === ma); }
function xtOf_(ma){ return hash_(prop_('PREVIEW_SECRET','') + ':' + ma).slice(0, 16); }
function links_(ma){ const b = siteUrl_() + '?t=' + ma; return { thiep:b, xemThu:b + '&xt=' + xtOf_(ma), khach:k => b + '&k=' + k }; }

/* ---------------- Sheet cặp đôi ---------------- */
const _cs = {};
function cs_(id){ if(!_cs[id]) _cs[id] = SpreadsheetApp.openById(id); return _cs[id]; }
function ctab_(ss, name){ const s = ss.getSheetByName(name); if(!s) fail_('Sheet của thiệp thiếu tab ' + name + '. Báo admin.', 500); return s; }
function readInfo_(ss){ const kv = {}; ctab_(ss, TAB.info).getDataRange().getValues().slice(1).forEach(r => { if(r[0]) kv[r[0]] = r[2]; }); return kv; }
function writeInfo_(ss, values){
  const sh = ctab_(ss, TAB.info); const keys = sh.getRange(1, 1, sh.getLastRow(), 1).getValues().map(r => r[0]);
  Object.keys(values).forEach(k => { const i = keys.indexOf(k); if(i > 0) sh.getRange(i + 1, 3).setValue(values[k]); });
}
function dataRows_(ss, name){ return ctab_(ss, name).getDataRange().getValues().slice(1).filter(r => r.some(c => c !== '' && c !== null && c !== false)); }

function buildData_(kv){
  const s = k => str_(kv[k]);
  const day = fmtDate_(kv.ngay_cuoi), pt = fmtTime_(kv.partyTime);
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
    d.ceremonies.push({ title:t, side:s(`le${i}_side`), time:fmtTime_(kv[`le${i}_time`]), dateISO:fmtDate_(kv[`le${i}_date`]) || day, place:s(`le${i}_place`), address:s(`le${i}_address`) }); });
  for(let i=1;i<=6;i++){ const t = s(`lt${i}_text`); if(t) d.schedule.push({ time:fmtTime_(kv[`lt${i}_time`]) || s(`lt${i}_time`), text:t }); }
  [1,2].forEach(i => { const acc = s(`qr${i}_account`).replace(/[^\dA-Za-z]/g,''); const bk = s(`qr${i}_bank`); const m = bk.match(/^(.*?)\s*\((\d{6})\)$/);
    if(acc && m) d.gifts.push({ side:s(`qr${i}_side`), bank:m[2], bankName:m[1], account:acc, name:s(`qr${i}_name`).toUpperCase() }); });
  const anh = { bia:imgRef_(kv.anh_bia), chu_re:imgRef_(kv.anh_chu_re), co_dau:imgRef_(kv.anh_co_dau), album:[] };
  for(let i=1;i<=12;i++){ const r = imgRef_(kv['album_' + String(i).padStart(2,'0')]); if(r) anh.album.push(r); }
  return { data:d, anh, baoEmail:bool_(kv.bao_email) };
}

/* ---------------- bộ nhớ tạm ----------------
   Nội dung thiệp, danh sách khách, trang chủ được nhớ LIMIT.cacheGiay giây: trong lúc đó khách mở thiệp không phải đọc Sheet.
   Sửa Sheet → khách thấy sau tối đa ~1 phút; link xem thử luôn đọc thẳng Sheet; khách gửi lời chúc → xoá nhớ tạm ngay. */
function nho_(key, fn){
  const c = cache_().get(key); if(c) return JSON.parse(c);
  const v = fn(); try { cache_().put(key, JSON.stringify(v), LIMIT.cacheGiay); } catch(e){}   // quá 100 KB thì bỏ qua, lần sau đọc lại Sheet
  return v;
}
function xoaNho_(ma){ cache_().remove('t:' + ma); cache_().remove('g:' + ma); }

/* ---------------- dữ liệu cho trang thiệp ---------------- */
function docThiep_(reg){
  const ma = String(reg.ma_thiep).toLowerCase(), ss = cs_(reg.sheet_id), b = buildData_(readInfo_(ss));
  return {
    thiep: { slug:ma, mau_id:String(reg.mau || 'song-hy'), mau_ver:Number(reg.mau_ver) || 1, data:b.data, anh:b.anh },
    url: links_(ma).thiep,
    story: dataRows_(ss, TAB.story).slice(0, 20).map(r => ({ year:str_(r[0], 20), title:str_(r[1], 120), text:str_(r[2]) })).filter(x => x.title || x.text),
    wishes: dataRows_(ss, TAB.wish).filter(r => r[1] && r[2] && !bool_(r[3])).map(r => ({ name:str_(r[1], LIMIT.ten), msg:str_(r[2]), at:r[0] instanceof Date ? r[0].toISOString() : str_(r[0], 40) }))
      .sort((a,b) => a.at < b.at ? 1 : -1).slice(0, LIMIT.wishesPublic)
  };
}
function docKhach_(reg){ const o = {}; dataRows_(cs_(reg.sheet_id), TAB.guest).forEach(r => { if(r[0] && r[4]) o[String(r[4]).toLowerCase()] = str_(r[0], LIMIT.ten); }); return o; }
/* Trả dữ liệu thiệp cho khách; d = {ma, khach, xt}. Báo lỗi (userMsg) nếu không có / đang tắt */
function getPublic_(d){
  const ma = normMa_(d.ma), khach = str_(d.khach, 10).toLowerCase(); if(!MA_RE.test(ma)) fail_('Không tìm thấy thiệp.', 404);
  const xem = !!d.xt && d.xt === xtOf_(ma); let res, ds;
  if(xem){
    const reg = findReg_(ma); if(!reg) fail_('Không tìm thấy thiệp.', 404);
    res = docThiep_(reg); if(KHACH_RE.test(khach)) ds = docKhach_(reg);
  } else {
    res = nho_('t:' + ma, () => { const reg = findReg_(ma);
      if(!reg) return { loi:'Không tìm thấy thiệp.' }; if(!bool_(reg.bat)) return { loi:'Thiệp chưa được mở hoặc đã tắt.' }; return docThiep_(reg); });
    if(res.loi) fail_(res.loi, 404);
    if(KHACH_RE.test(khach)) ds = nho_('g:' + ma, () => docKhach_(openReg_(ma)));
  }
  res.guest = ds && Object.prototype.hasOwnProperty.call(ds, khach) ? { ten:ds[khach], ma:khach } : null;
  res.xemThu = xem; return res;
}
function openReg_(ma, reg){ reg = reg || findReg_(ma); if(!reg || !bool_(reg.bat)) fail_('Không tìm thấy thiệp.', 404); return reg; }
/* chống spam phía GAS: giới hạn số lần ghi mỗi giờ cho 1 thiệp + bỏ qua nội dung gửi trùng trong 10 phút */
function guard_(ma, sig){
  const h = 'rl:' + ma + ':' + Math.floor(Date.now() / 3600000); const n = Number(cache_().get(h) || 0);
  if(n >= LIMIT.writesPerHour){ if(n === LIMIT.writesPerHour){ log_('spam', ma, 'vượt ' + LIMIT.writesPerHour + ' lần ghi/giờ'); cache_().put(h, String(n + 1), 3700); }
    fail_('Thiệp đang nhận quá nhiều lượt gửi, vui lòng thử lại sau.', 429); }
  const dk = 'dup:' + hash_(ma + '|' + sig).slice(0, 24); if(cache_().get(dk)) return false;
  cache_().put(h, String(n + 1), 3700); cache_().put(dk, '1', 600); return true;
}
function addRsvp_(d){
  if(d.hp) return {};
  const ma = normMa_(d.ma); if(!MA_RE.test(ma)) fail_('Không tìm thấy thiệp.', 404);
  const reg = openReg_(ma); const ten = str_(d.ten, LIMIT.ten); if(!ten) fail_('Vui lòng nhập tên.');
  const r = { ten, khach:str_(d.khach, 10).toLowerCase(), tham_du: d.tham_du === 'khong' ? 'Không' : 'Có',
    so_nguoi: Math.max(1, Math.min(20, parseInt(d.so_nguoi, 10) || 1)), loi_nhan:str_(d.loi_nhan, LIMIT.note) };
  if(!guard_(ma, 'r|' + ten + '|' + r.tham_du + '|' + r.so_nguoi + '|' + r.loi_nhan)) return {};
  const ss = cs_(reg.sheet_id);
  if(r.khach && !dataRows_(ss, TAB.guest).some(x => String(x[4]).toLowerCase() === r.khach)) r.khach = '';
  withLock_(() => ctab_(ss, TAB.rsvp).appendRow([now_(), chu_(r.ten), r.khach, r.tham_du, r.so_nguoi, chu_(r.loi_nhan)]));
  try { if(bool_(readInfo_(ss).bao_email) && reg.email) notifyRsvp_(reg, r); } catch(e){}
  return {};
}
function addWish_(d){
  if(d.hp) return {};
  const ma = normMa_(d.ma); if(!MA_RE.test(ma)) fail_('Không tìm thấy thiệp.', 404);
  const reg = openReg_(ma);
  const ten = str_(d.ten, LIMIT.ten), nd = str_(d.noi_dung, LIMIT.text); if(!ten || !nd) fail_('Vui lòng nhập tên và lời chúc.');
  if(/https?:\/\/|www\./i.test(nd)) fail_('Lời chúc không được chứa đường link.');
  if(!guard_(ma, 'w|' + ten + '|' + nd)) return {};
  withLock_(() => { const sh = ctab_(cs_(reg.sheet_id), TAB.wish); sh.appendRow([now_(), chu_(ten), chu_(nd), false]); sh.getRange(sh.getLastRow(), 4).insertCheckboxes(); });
  xoaNho_(ma); return {};
}
function notifyRsvp_(reg, r){
  if(MailApp.getRemainingDailyQuota() <= 5) return;
  MailApp.sendEmail(String(reg.email).split(',')[0].trim(), `[Thiệp ${reg.ten_cap_doi || reg.ma_thiep}] Xác nhận mới: ${r.ten}`,
    `${r.ten} ${r.tham_du === 'Có' ? 'SẼ ĐẾN (' + r.so_nguoi + ' người)' : 'không thể đến'}.\nLời nhắn: ${r.loi_nhan || '(không có)'}\n\nXem tất cả trong Google Sheet của thiệp, tab RSVP.`);
}
function templates_(){ return mrows_('MauThiep').filter(x => !bool_(x.an)).map(x => ({ id:x.mau_id, name:x.ten, tags:String(x.tag||'').split('|').filter(Boolean), color:x.mau_sac, ver:Number(x.ver_moi_nhat)||1, desc:x.mo_ta })); }
function trangChu_(){ return nho_('home', () => ({ mau:templates_(), url:siteUrl_(), lienHe:lienHe_(),
  demo:mrows_('DangKy').filter(x => bool_(x.demo) && bool_(x.bat)).map(x => String(x.ma_thiep)) })); }
function health_(){
  const reg = mrows_('DangKy');
  return { version:VERSION, build:BUILD, time:new Date().toISOString(), demo:reg.filter(x => bool_(x.demo) && bool_(x.bat)).map(x => String(x.ma_thiep)),
    mau:templates_().length, webUrl:!!siteUrl_(), previewSecret:!!prop_('PREVIEW_SECRET','') };
}

/* ---------------- trả trang web ----------------
   Trong file .html có sẵn chuỗi "__DU_LIEU__" → thay bằng dữ liệu JSON (mã hoá "<" để nội dung người dùng không chèn được thẻ HTML). */
function trang_(file, title, data){
  const json = JSON.stringify(data === undefined ? null : data).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  const html = HtmlService.createHtmlOutputFromFile(file).getContent().replace('"__DU_LIEU__"', () => json);
  return HtmlService.createHtmlOutput(html).setTitle(title).addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
function trangThongBao_(msg){ return trang_('thong-bao', 'Thiệp Cưới', { msg, url:(() => { try { return siteUrl_(); } catch(e){ return ''; } })() }); }
function trangThiep_(p){
  const d = getPublic_({ ma:p.t, khach:p.k, xt:p.xt }), t = d.thiep, x = t.data;
  if(!/^[a-z0-9-]{2,30}$/.test(t.mau_id)) fail_('Mẫu thiệp không còn tồn tại.', 404);
  const title = 'Thiệp cưới ' + [x.groom, x.bride].filter(Boolean).join(' & ');
  try { return trang_('mau_' + t.mau_id + '_v' + t.mau_ver, title, d); }
  catch(e){ log_('loi', t.slug, 'không mở được mẫu ' + t.mau_id + ' v' + t.mau_ver + ': ' + e.message); fail_('Mẫu thiệp không còn tồn tại.', 404); }
}
function doGet(e){
  const p = (e && e.parameter) || {};
  try {
    if(p.health) return outJson_({ ok:true, data:health_() });
    if(p.p === 'rieng-tu') return trang_('rieng-tu', 'Quyền riêng tư · Thiệp Cưới', { url:siteUrl_() });
    if(p.t) return trangThiep_(p);
    return trang_('trang-chu', 'Thiệp Cưới · Thiệp mời cưới online', trangChu_());
  } catch(err){
    if(!err.userMsg) log_('loi', p.t, 'doGet: ' + err.message);
    if(p.health) return outJson_({ ok:false, error:err.message });
    return trangThongBao_(err.userMsg || 'Hệ thống đang bận, vui lòng tải lại trang sau ít phút.');
  }
}
/* Hàm DUY NHẤT trang thiệp gọi để gửi dữ liệu: d = {action:'addRsvp'|'addWish', ma, …} */
function guiKhach(d){
  try {
    if(!d || typeof d !== 'object' || JSON.stringify(d).length > LIMIT.body) fail_('Dữ liệu gửi lên không hợp lệ.');
    if(d.action === 'addRsvp') addRsvp_(d); else if(d.action === 'addWish') addWish_(d); else fail_('Chức năng không tồn tại.', 404);
    return { ok:true, data:{} };
  } catch(err){
    if(!err.userMsg) log_('loi', d && d.ma, 'guiKhach: ' + err.message);
    return { ok:false, error:err.userMsg || 'Lỗi hệ thống, vui lòng thử lại sau.', code:err.code || 500 };
  }
}

/* =====================================================================
   PHẦN QUẢN TRỊ (chạy trong Sheet master, menu "Thiệp cưới")
   ===================================================================== */
function onOpen(){
  SpreadsheetApp.getUi().createMenu('Thiệp cưới')
    .addItem('1. Cài đặt lần đầu', 'menuCaiDat')
    .addItem('2. Tạo thiệp mới cho cặp đôi', 'menuTaoThiep')
    .addItem('Cập nhật mã + link ngay', 'menuCapNhat')
    .addSeparator()
    .addItem('Tạo dữ liệu demo (3 thiệp mẫu)', 'menuSeedDemo')
    .addItem('Xoá & tạo lại dữ liệu demo', 'menuResetDemo')
    .addSeparator()
    .addItem('Xoá thiệp (dòng đang chọn ở tab DangKy)', 'menuXoaThiep')
    .addItem('Kiểm tra cấu hình', 'menuKiemTra')
    .addToUi();
}
function ui_(){ return SpreadsheetApp.getUi(); }
function ask_(q){ const r = ui_().prompt('Thiệp cưới', q, ui_().ButtonSet.OK_CANCEL); if(r.getSelectedButton() !== ui_().Button.OK) throw new Error('Đã huỷ'); return r.getResponseText().trim(); }

function caiDat_(){
  Object.keys(MASTER).forEach(n => master_(n));
  if(!mrows_('MauThiep').length) SEED_MAU.forEach(r => mput_('MauThiep', { mau_id:r[0], ten:r[1], tag:r[2], mau_sac:r[3], ver_moi_nhat:r[4], an:r[5], mo_ta:r[6] }));
  SEED_CAU_HINH.forEach(r => { if(!mrows_('CauHinh').some(x => x.khoa === r[0])) mput_('CauHinh', { khoa:r[0], gia_tri:r[1], huong_dan:r[2] }); }); _cfg = null;
  master_('CauHinh').setColumnWidth(2, 420).setColumnWidth(3, 620);
  if(!prop_('PREVIEW_SECRET','')) PROPS_().setProperty('PREVIEW_SECRET', uid_(32));
  master_('DangKy').getRange(1, 1, 1, MASTER.DangKy.length).setFontWeight('bold').setBackground('#efe7da');
  ss_deleteDefault_(ms_());
  if(!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'capNhatMaKhach'))
    ScriptApp.newTrigger('capNhatMaKhach').timeBased().everyMinutes(10).create();
  return kiemTra_();
}
function ss_deleteDefault_(ss){ ['Sheet1','Trang tính1'].forEach(n => { const s = ss.getSheetByName(n); if(s && ss.getSheets().length > 1 && s.getLastRow() === 0) ss.deleteSheet(s); }); }
function kiemTra_(){
  const v = [];
  if(!siteUrl_()) v.push('Tab CauHinh: web_url đang trống hoặc sai dạng (phải là https://script.google.com/…/exec)');
  if(!lienHe_().url) v.push('Tab CauHinh: chưa có lien_he_link (nút "Đặt thiệp" đang ẩn) — không bắt buộc');
  if(!prop_('PREVIEW_SECRET','')) v.push('Thiếu PREVIEW_SECRET — chạy "Cài đặt lần đầu"');
  if(!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'capNhatMaKhach')) v.push('Thiếu trigger capNhatMaKhach — chạy "Cài đặt lần đầu"');
  return v.length ? 'Cần xử lý:\n- ' + v.join('\n- ') : 'Cấu hình OK (' + VERSION + ')';
}

/* Tạo Sheet cho 1 cặp đôi + dòng DangKy. opt: {ma, ten, email, mau, demo, share} */
function taoThiep_(opt){
  const ma = normMa_(opt.ma);
  if(!MA_RE.test(ma)) fail_('Mã thiệp 4–40 ký tự: chữ thường không dấu, số, dấu "-" (không ở đầu/cuối).');
  if(RESERVED.indexOf(ma) >= 0) fail_('Mã này được hệ thống giữ lại.');
  if(findReg_(ma)) fail_('Mã thiệp đã tồn tại.');
  if(!siteUrl_()) fail_('Chưa điền web_url ở tab CauHinh.');
  const mau = opt.mau || 'song-hy'; if(!mrows_('MauThiep').some(x => x.mau_id === mau)) fail_('Mẫu không tồn tại: ' + mau);
  const ss = taoSheetCapDoi_('Thiệp cưới – ' + (opt.ten || ma));
  const L = links_(ma); writeInfo_(ss, { _link:L.thiep, _xem_thu:L.xemThu, bao_email:'Có' });
  const email = str_(opt.email, 200);
  if(opt.share !== false && email) email.split(',').map(s => s.trim()).filter(Boolean).forEach(e => ss.addEditor(e));
  const reg = { ma_thiep:ma, ten_cap_doi:str_(opt.ten, 100), email, mau, mau_ver:1, bat:!!opt.bat, sheet_id:ss.getId(), link_sheet:ss.getUrl(),
    link_thiep:L.thiep, link_xem_thu:L.xemThu, demo:!!opt.demo, tao_luc:now_(), ghi_chu:'' };
  mput_('DangKy', reg); log_('tao', ma, email); return reg;
}
function khoa_(range, desc){
  const p = range.protect().setDescription(desc);
  const me = Session.getEffectiveUser(); p.addEditor(me);
  p.removeEditors(p.getEditors().filter(u => u.getEmail() !== me.getEmail()));
  if(p.canDomainEdit()) p.setDomainEdit(false);
}
function taoSheetCapDoi_(name){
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
    if(t === 'sec' || t === 'link') khoa_(info.getRange(r, 3), 'Ô tự động / tiêu đề');
  });
  khoa_(info.getRange(1, 1, rowsInfo.length + 1, 2), 'Khoá cột mục'); khoa_(info.getRange(1, 4, rowsInfo.length + 1, 1), 'Khoá cột hướng dẫn');
  [TAB.story, TAB.guest, TAB.rsvp, TAB.wish].forEach(n => { const s = ss.insertSheet(n); s.getRange(1, 1, 1, HEAD[n].length).setValues([HEAD[n]]).setFontWeight('bold').setBackground('#2e5a4e').setFontColor('#ffffff'); s.setFrozenRows(1); khoa_(s.getRange(1, 1, 1, HEAD[n].length), 'Khoá tiêu đề'); });
  const g = ss.getSheetByName(TAB.guest); g.setColumnWidth(1, 200); g.setColumnWidth(6, 380); g.getRange(2, 3, g.getMaxRows() - 1, 1).setNumberFormat('@');
  khoa_(g.getRange(1, 5, g.getMaxRows(), 2), 'Mã + link khách do hệ thống tự tạo');
  khoa_(ss.getSheetByName(TAB.rsvp).getRange(1, 1, ss.getSheetByName(TAB.rsvp).getMaxRows(), HEAD.RSVP.length), 'Do khách gửi qua web');
  const w = ss.getSheetByName(TAB.wish); w.setColumnWidth(3, 420);
  khoa_(w.getRange(1, 1, w.getMaxRows(), 3), 'Do khách gửi qua web — chỉ được tick cột Ẩn');
  ss.getSheetByName(TAB.story).setColumnWidth(3, 480);
  return ss;
}
/* Gán mã + link cho khách mới (trigger 10 phút/lần). Gọi được từ web nên chỉ cho chạy 1 lần/phút */
function capNhatMaKhach(){ if(cache_().get('cnmk')) return; cache_().put('cnmk', '1', 60); ganMaKhach_(); }
function ganMaKhach_(){
  if(!siteUrl_()) return 0; let n = 0;
  mrows_('DangKy').forEach(reg => { if(!reg.sheet_id) return;
    try {
      const sh = ctab_(cs_(reg.sheet_id), TAB.guest); const last = sh.getLastRow(); if(last < 2) return; const L = links_(reg.ma_thiep);
      const rg = sh.getRange(2, 1, last - 1, 6); const v = rg.getValues(); const used = {}; v.forEach(r => { if(r[4]) used[String(r[4]).toLowerCase()] = 1; });
      let changed = false;
      v.forEach(r => { if(!r[0]) return;
        if(!r[4]){ let m; do { m = code6_(); } while(used[m]); used[m] = 1; r[4] = m; changed = true; }
        const link = L.khach(String(r[4]).toLowerCase()); if(r[5] !== link){ r[5] = link; changed = true; } });
      if(changed){ sh.getRange(2, 5, v.length, 2).setValues(v.map(r => [r[4], r[5]])); xoaNho_(String(reg.ma_thiep).toLowerCase()); n++; }
    } catch(e){ log_('loi', reg.ma_thiep, 'ganMaKhach: ' + e.message); }
  });
  return n;
}
/* Ghi lại link thiệp + link xem thử ở DangKy và Sheet cặp đôi (dùng khi đổi web_url) */
function ganLinkThiep_(){
  if(!siteUrl_()) fail_('Chưa điền web_url ở tab CauHinh.'); let n = 0;
  mrows_('DangKy').forEach(reg => { const L = links_(reg.ma_thiep); if(reg.link_thiep === L.thiep && reg.link_xem_thu === L.xemThu) return;
    try { writeInfo_(cs_(reg.sheet_id), { _link:L.thiep, _xem_thu:L.xemThu }); reg.link_thiep = L.thiep; reg.link_xem_thu = L.xemThu;
      const sh = master_('DangKy'), c = MASTER.DangKy.indexOf('link_thiep') + 1; sh.getRange(reg._r, c, 1, 2).setValues([[L.thiep, L.xemThu]]); xoaNho_(String(reg.ma_thiep).toLowerCase()); n++; }
    catch(e){ log_('loi', reg.ma_thiep, 'ganLinkThiep: ' + e.message); } });
  return n;
}
function xoaThiep_(ma){
  const reg = findReg_(normMa_(ma)); if(!reg) fail_('Không tìm thấy mã thiệp.');
  try { DriveApp.getFileById(reg.sheet_id).setTrashed(true); } catch(e){}
  master_('DangKy').deleteRow(reg._r); xoaNho_(String(reg.ma_thiep).toLowerCase()); cache_().remove('home'); log_('xoa', reg.ma_thiep, ''); return reg.ma_thiep;
}

/* ---------------- dữ liệu demo (ảo) ---------------- */
const U_ = p => 'https://images.unsplash.com/photo-' + p + '?w=1400&q=70&auto=format&fit=crop';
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
function demoInfo_(x){
  const i = x.info, date = new Date(i.ngay + 'T12:00:00+07:00');
  const v = Object.assign({}, i, { ngay_cuoi:date, le1_date: i.le1_title ? date : '', le2_date: i.le2_title ? date : '',
    lt1_time:'', lt1_text:'Đón khách', lt2_text:'Làm lễ', lt3_text:'Khai tiệc', lt4_text:'Chụp ảnh lưu niệm',
    anh_bia:U_(DEMO_IMG[4]), anh_chu_re:U_(DEMO_IMG[3]), anh_co_dau:U_(DEMO_IMG[1]),
    qr1_side:'Chú rể', qr1_bank:'Vietcombank (970436)', qr1_account:'1234567890', qr1_name:'DEMO KHONG CHUYEN KHOAN',
    qr2_side:'Cô dâu', qr2_bank:'Techcombank (970407)', qr2_account:'9876543210', qr2_name:'DEMO KHONG CHUYEN KHOAN', bao_email:'Không' });
  const h = Number(i.partyTime.slice(0,2)); const t = n => String(h + n).padStart(2,'0') + ':' + i.partyTime.slice(3);
  v.lt1_time = t(-1).replace(/^-/,'0'); v.lt2_time = t(0); v.lt3_time = t(1); v.lt4_time = t(3);
  DEMO_IMG.forEach((p, k) => v['album_' + String(k + 1).padStart(2,'0')] = U_(p));
  delete v.ngay; return v;
}
function fillDemo_(reg, x){
  const ss = cs_(reg.sheet_id);
  writeInfo_(ss, demoInfo_(x));
  [TAB.story, TAB.guest, TAB.rsvp, TAB.wish].forEach(n => { const s = ctab_(ss, n); if(s.getLastRow() > 1) s.getRange(2, 1, s.getLastRow() - 1, HEAD[n].length).clearDataValidations().clearContent(); });
  const put = (n, rows) => ctab_(ss, n).getRange(2, 1, rows.length, rows[0].length).setValues(rows);
  put(TAB.story, [['2019','Lần đầu gặp','Một chiều mưa, hai người cùng với tay lấy một cuốn sách.'],['2021','Chính thức hẹn hò','Chuyến đi xa đầu tiên và những tách cà phê nóng.'],
    ['2025','Lời cầu hôn','Bên bờ biển, dưới ánh hoàng hôn.'],['2026','Về chung một nhà','Và hôm nay, chúng mình muốn chia sẻ niềm vui ấy cùng bạn.']]);
  put(TAB.guest, DEMO_NAMES.map((n, k) => [n, k % 3 ? 'Bạn bè' : 'Gia đình', '', '', '', '']));
  const base = new Date('2026-12-01T09:00:00+07:00').getTime();
  put(TAB.rsvp, DEMO_NAMES.slice(0, 8).map((n, k) => [new Date(base + k * 36e5 * 7), n, '', k % 4 === 3 ? 'Không' : 'Có', k % 4 === 3 ? 1 : 1 + (k % 3), k % 2 ? '' : 'Hẹn gặp hai bạn!']));
  put(TAB.wish, DEMO_WISH.map((m, k) => [new Date(base + k * 36e5 * 5), DEMO_NAMES[k + 5], m, false]));
  ctab_(ss, TAB.wish).getRange(2, 4, DEMO_WISH.length, 1).insertCheckboxes();
  xoaNho_(reg.ma_thiep);
}
function seedDemo_(){
  const done = [];
  DEMO_SET.forEach(x => { let reg = findReg_(x.ma);
    if(!reg) reg = taoThiep_({ ma:x.ma, ten:x.ten + ' (demo)', mau:x.mau, demo:true, share:false, bat:true });
    else if(!bool_(reg.demo)) fail_('Mã ' + x.ma + ' đang là thiệp thật, không ghi đè.');
    fillDemo_(reg, x); done.push(x.ma); });
  ganMaKhach_(); cache_().remove('home'); return done;
}
function resetDemo_(){ return seedDemo_(); }   // seedDemo đã xoá dữ liệu cũ trước khi điền

/* ---------------- menu wrappers ---------------- */
function menuCaiDat(){ const u = ui_(); u.alert(caiDat_()); }
function menuCapNhat(){ const u = ui_(); try { const a = ganLinkThiep_(), b = ganMaKhach_(); cache_().remove('home'); u.alert('Đã cập nhật link của ' + a + ' thiệp, danh sách khách của ' + b + ' thiệp.'); } catch(e){ u.alert('Lỗi: ' + (e.userMsg || e.message)); } }
function menuTaoThiep(){
  ui_();
  try {
    const ma = ask_('Mã thiệp (dùng trong link, vd: nam-anh-2027):');
    const ten = ask_('Tên cặp đôi (vd: Nam & Anh):');
    const email = ask_('Gmail của cặp đôi (để chia sẻ quyền sửa Sheet; nhiều email cách nhau dấu phẩy):');
    const mau = ask_('Mẫu thiệp (' + mrows_('MauThiep').map(x => x.mau_id).join(' / ') + '):') || 'song-hy';
    const reg = taoThiep_({ ma, ten, email, mau });
    ui_().alert('Đã tạo thiệp "' + reg.ma_thiep + '" (đang TẮT).\n\nSheet cặp đôi: ' + reg.link_sheet + '\nLink xem thử: ' + reg.link_xem_thu +
      '\n\nGửi link Sheet cho cặp đôi. Khi xong, tick cột "bat" ở tab DangKy để mở thiệp cho khách.');
  } catch(e){ if(e.message !== 'Đã huỷ') ui_().alert('Lỗi: ' + (e.userMsg || e.message)); }
}
function menuSeedDemo(){ ui_(); try { ui_().alert('Đã tạo/cập nhật demo: ' + seedDemo_().join(', ')); } catch(e){ ui_().alert('Lỗi: ' + (e.userMsg || e.message)); } }
function menuResetDemo(){ if(ui_().alert('Xoá dữ liệu khách/RSVP/lời chúc của 3 thiệp demo và tạo lại?', ui_().ButtonSet.YES_NO) === ui_().Button.YES) menuSeedDemo(); }
function menuXoaThiep(){
  ui_(); const s = SpreadsheetApp.getActiveSheet(); if(s.getName() !== 'DangKy') return ui_().alert('Chọn 1 dòng ở tab DangKy trước.');
  const ma = s.getRange(s.getActiveRange().getRow(), 1).getValue(); if(!ma) return ui_().alert('Dòng đang chọn không có mã thiệp.');
  if(ui_().alert('Xoá thiệp "' + ma + '"? Sheet của cặp đôi sẽ chuyển vào Thùng rác (khôi phục được trong 30 ngày).', ui_().ButtonSet.YES_NO) !== ui_().Button.YES) return;
  try { ui_().alert('Đã xoá: ' + xoaThiep_(ma)); } catch(e){ ui_().alert('Lỗi: ' + (e.userMsg || e.message)); }
}
function menuKiemTra(){ ui_().alert(kiemTra_()); }
