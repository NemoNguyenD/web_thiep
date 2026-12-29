/* core.js v6 — logic dùng chung cho MỌI mẫu thiệp (mẫu chỉ lo giao diện + animation)
   Nguồn dữ liệu (ưu tiên):
     1) window.__THIEP__ do Apps Script (doGet) chèn vào khi mở ...exec?t=<mã>[&k=<mã khách>] (dữ liệu từ Google Sheet của cặp đôi)
     2) window.DEMO (js/demo.js): xem nhanh mẫu trong kho mẫu (ảnh thu nhỏ)
   v6: trang chạy trong khung (iframe) của Google → không dùng location.href làm link chia sẻ; gửi dữ liệu bằng google.script.run
   Tự thêm nút "Thêm vào lịch" (.ics) cạnh nút chỉ đường, ô bẫy bot (honeypot) vào form
   Gắn dữ liệu bằng thuộc tính:
   data-w="path" · data-w-src · data-w-bg · data-w-href · data-w-if="path" (ẩn nếu trống)
   data-w-each="story|ceremonies|schedule|gifts|photos" + <template>: data-f, data-f-src, data-f-bg, data-f-href, data-fa="attr:field;..."
   data-w-calendar, data-w-map, data-cd="d|h|m|s" (data-cd-custom), form[data-rsvp], form[data-wish], [data-wishes]+<template>, [data-rsvp-done]
   [data-open], [data-music], [data-share="fb|zalo|copy"], [data-copy], [data-saveqr], [data-lb]
   [data-ics] (tự thêm nếu mẫu chưa có)
   Sự kiện: w:ready, w:open {instant}, w:tick {d,h,m,s}, w:wishes, w:rsvp
*/
(function(){
const doc=document,root=doc.documentElement,qs=new URLSearchParams(location.search);
const W=window.W={thumb:qs.has('thumb'),preview:false,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,opened:false};
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));W.esc=esc;
const load=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const emit=(n,d)=>doc.dispatchEvent(new CustomEvent(n,{detail:d}));
const INT=Math.floor;

/* ---------- ảnh Drive: MỘT hàm duy nhất (Google đổi cách hiển thị thì chỉ sửa ở đây) ---------- */
W.imgUrl=(id,w)=>!id?'':/^https?:\/\//.test(id)?id:`https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w${w||1200}`;

/* ---------- âm lịch (thuật toán Hồ Ngọc Đức, múi giờ +7) ---------- */
const PI=Math.PI;
function jd(dd,mm,yy){const a=INT((14-mm)/12),y=yy+4800-a,m=mm+12*a-3;let j=dd+INT((153*m+2)/5)+365*y+INT(y/4)-INT(y/100)+INT(y/400)-32045;if(j<2299161)j=dd+INT((153*m+2)/5)+365*y+INT(y/4)-32083;return j}
function newMoon(k,tz){const T=k/1236.85,T2=T*T,T3=T2*T,dr=PI/180;let J=2415020.75933+29.53058868*k+0.0001178*T2-0.000000155*T3;J+=0.00033*Math.sin((166.56+132.87*T-0.009173*T2)*dr);
 const M=359.2242+29.10535608*k-0.0000333*T2-0.00000347*T3,Mp=306.0253+385.81691806*k+0.0107306*T2+0.00001236*T3,F=21.2964+390.67050646*k-0.0016528*T2-0.00000239*T3,s=Math.sin;
 let c=(0.1734-0.000393*T)*s(M*dr)+0.0021*s(2*dr*M)-0.4068*s(Mp*dr)+0.0161*s(dr*2*Mp)-0.0004*s(dr*3*Mp)+0.0104*s(dr*2*F)-0.0051*s(dr*(M+Mp))-0.0074*s(dr*(M-Mp))+0.0004*s(dr*(2*F+M))-0.0004*s(dr*(2*F-M))-0.0006*s(dr*(2*F+Mp))+0.0010*s(dr*(2*F-Mp))+0.0005*s(dr*(2*Mp+M));
 const dt=T<-11?0.001+0.000839*T+0.0002261*T2-0.00000845*T3-0.000000081*T*T3:-0.000278+0.000265*T+0.000262*T2;return INT(J+c-dt+0.5+tz/24)}
function sunLong(n,tz){const T=(n-2451545.5-tz/24)/36525,T2=T*T,dr=PI/180,M=357.52910+35999.05030*T-0.0001559*T2-0.00000048*T*T2,L0=280.46645+36000.76983*T+0.0003032*T2;
 let DL=(1.914600-0.004817*T-0.000014*T2)*Math.sin(dr*M)+(0.019993-0.000101*T)*Math.sin(dr*2*M)+0.000290*Math.sin(dr*3*M);let L=(L0+DL)*dr;L-=PI*2*INT(L/(PI*2));return INT(L/PI*6)}
function m11(yy,tz){const k=INT((jd(31,12,yy)-2415021)/29.530588853);let n=newMoon(k,tz);if(sunLong(n,tz)>=9)n=newMoon(k-1,tz);return n}
function leapOff(a11,tz){const k=INT((a11-2415021.076998695)/29.530588853+0.5);let last,i=1,arc=sunLong(newMoon(k+i,tz),tz);do{last=arc;i++;arc=sunLong(newMoon(k+i,tz),tz)}while(arc!=last&&i<14);return i-1}
function lunar(dd,mm,yy,tz=7){const dn=jd(dd,mm,yy),k=INT((dn-2415021.076998695)/29.530588853);let ms=newMoon(k+1,tz);if(ms>dn)ms=newMoon(k,tz);
 let a11=m11(yy,tz),b11=a11,ly;if(a11>=ms){ly=yy;a11=m11(yy-1,tz)}else{ly=yy+1;b11=m11(yy+1,tz)}
 const day=dn-ms+1,diff=INT((ms-a11)/29);let mon=diff+11,leap=0;if(b11-a11>365){const lo=leapOff(a11,tz);if(diff>=lo){mon=diff+10;if(diff==lo)leap=1}}
 if(mon>12)mon-=12;if(mon>=11&&diff<4)ly-=1;return{day,mon,year:ly,leap}}
const CAN=['Giáp','Ất','Bính','Đinh','Mậu','Kỷ','Canh','Tân','Nhâm','Quý'],CHI=['Tý','Sửu','Dần','Mão','Thìn','Tỵ','Ngọ','Mùi','Thân','Dậu','Tuất','Hợi'];
const toDate=iso=>{if(!iso)return null;const d=new Date(String(iso).length<=10?iso+'T00:00:00':iso);return isNaN(d)?null:d};
W.lunarText=iso=>{const d=toDate(iso);if(!d)return'';const l=lunar(d.getDate(),d.getMonth()+1,d.getFullYear());
 return `${String(l.day).padStart(2,'0')}/${String(l.mon).padStart(2,'0')}${l.leap?' (nhuận)':''} năm ${CAN[(l.year+6)%10]} ${CHI[(l.year+8)%12]}`};
const DOW=['Chủ Nhật','Thứ Hai','Thứ Ba','Thứ Tư','Thứ Năm','Thứ Sáu','Thứ Bảy'];
const p2=n=>String(n).padStart(2,'0');
const dmy=iso=>{const d=toDate(iso);return d?`${p2(d.getDate())}.${p2(d.getMonth()+1)}.${d.getFullYear()}`:''};

/* ---------- dữ liệu ---------- */
let S=window.__THIEP__||null;          // dữ liệu từ server (thiệp thật)
let C={};                              // dữ liệu phẳng dùng để gắn
let D={},LISTS={};
function fromServer(S){const d=S.thiep&&S.thiep.data||{},a=S.thiep&&S.thiep.anh||{};
  return Object.assign({},d,{story:S.story||[],coverPhoto:W.imgUrl(a.bia,1600),groomPhoto:W.imgUrl(a.chu_re,900),bridePhoto:W.imgUrl(a.co_dau,900),
    photos:(a.album||[]).map(id=>W.imgUrl(id,1200)),_lb:(a.album||[]).map(id=>W.imgUrl(id,2000)),_slug:S.thiep&&S.thiep.slug,_wishes:S.wishes||[],_guest:S.guest||null,_xemThu:!!S.xemThu})}
const mapLink=(place,addr)=>'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent([place,addr].filter(Boolean).join(', '));
const qrURL=g=>`https://img.vietqr.io/image/${g.bank}-${g.account}-compact2.png?addInfo=${encodeURIComponent('Mung cuoi '+(C.groom||'')+' '+(C.bride||''))}&accountName=${encodeURIComponent(g.name||'')}`;
function build(){
  C=S?fromServer(S):Object.assign({},typeof DEMO!=='undefined'?DEMO:{});
  const dd=toDate(C.dateISO);
  const guest=C._guest?C._guest.ten:(!S&&(qs.get('khach')||'').trim().slice(0,60))||'';
  if(!C.mapUrl&&(C.venue||C.address))C.mapUrl=mapLink(C.venue,C.address);
  D=Object.assign({},C,{guest:guest||'Quý khách',hasGuest:!!guest,
    dateText:dmy(C.dateISO),lunar:C.lunarText||W.lunarText(C.dateISO),weekday:dd?DOW[dd.getDay()]:'',
    day:dd?p2(dd.getDate()):'',month:dd?p2(dd.getMonth()+1):'',year:dd?dd.getFullYear():''});
  LISTS={
    story:()=>(C.story||[]).map((s,i)=>({...s,i:i+1,n:p2(i+1)})),
    ceremonies:()=>(C.ceremonies||[]).map((c,i)=>{const d=toDate(c.dateISO);return{...c,i:i+1,dateText:dmy(c.dateISO),weekday:d?DOW[d.getDay()]:'',lunar:W.lunarText(c.dateISO),map:mapLink(c.place,c.address)}}),
    schedule:()=>(C.schedule||[]).map((s,i)=>({...s,i:i+1})),
    gifts:()=>(C.gifts||[]).filter(g=>g.account).map((g,i)=>({...g,i:i+1,qr:qrURL(g)})),
    photos:()=>(C.photos||[]).map((src,i)=>({src,big:(C._lb&&C._lb[i])||src,i:i+1,n:p2(i+1),total:C.photos.length}))
  };
  W.data=D;W.lists=LISTS;W.slug=C._slug||'';W.url=(S&&S.url)||location.href;
}
const get=(o,p)=>p.split('.').reduce((a,k)=>a==null?a:a[k],o);
const empty=v=>v==null||v===''||(Array.isArray(v)&&!v.length)||(typeof v==='object'&&!Array.isArray(v)&&!Object.values(v).some(x=>x));

function fill(el,item){
  el.querySelectorAll('[data-f]').forEach(n=>{n.textContent=get(item,n.dataset.f)??''});
  el.querySelectorAll('[data-f-src]').forEach(n=>{n.src=get(item,n.dataset.fSrc)||''});
  el.querySelectorAll('[data-f-bg]').forEach(n=>{n.style.backgroundImage=`url('${get(item,n.dataset.fBg)}')`});
  el.querySelectorAll('[data-f-href]').forEach(n=>{n.href=get(item,n.dataset.fHref)||'#'});
  el.querySelectorAll('[data-fa]').forEach(n=>n.dataset.fa.split(';').forEach(p=>{const[a,f]=p.split(':');if(a&&f)n.setAttribute(a.trim(),get(item,f.trim())??'')}));
}
function renderEach(box,items){
  let tpl=box._tpl;if(!tpl){tpl=box.querySelector(':scope > template');if(!tpl)return;box._tpl=tpl;tpl.remove()}
  [...box.children].forEach(c=>c.remove());
  items.forEach((it,i)=>{const wrap=doc.createElement('div');wrap.appendChild(tpl.content.cloneNode(true));fill(wrap,it);
    [...wrap.children].forEach(ch=>{ch.style.setProperty('--i',i);box.appendChild(ch)})});
}
W.renderEach=renderEach;
function bind(){
  doc.querySelectorAll('[data-w]').forEach(n=>{const v=get(D,n.dataset.w);n.textContent=v==null?'':v});
  doc.querySelectorAll('[data-w-src]').forEach(n=>{const v=get(D,n.dataset.wSrc);if(v)n.src=v});
  doc.querySelectorAll('[data-w-bg]').forEach(n=>{const v=get(D,n.dataset.wBg);n.style.backgroundImage=v?`url('${v}')`:''});
  doc.querySelectorAll('[data-w-href]').forEach(n=>{const v=get(D,n.dataset.wHref);if(v)n.href=v});
  doc.querySelectorAll('[data-w-each]').forEach(b=>{const f=LISTS[b.dataset.wEach];if(f)renderEach(b,f())});
  doc.querySelectorAll('[data-w-if]').forEach(n=>{const k=n.dataset.wIf;const v=LISTS[k]?LISTS[k]():get(D,k);n.classList.toggle('w-hide',empty(v))});
  root.classList.toggle('has-guest',!!D.hasGuest);
  if(!C.music)doc.querySelectorAll('[data-music]').forEach(b=>b.classList.add('w-hide'));
}

/* ---------- lịch tháng, bản đồ ---------- */
function calendar(){doc.querySelectorAll('[data-w-calendar]').forEach(b=>{
  const d=toDate(C.dateISO);if(!d){b.innerHTML='';return}const y=d.getFullYear(),m=d.getMonth(),first=(new Date(y,m,1).getDay()+6)%7,days=new Date(y,m+1,0).getDate();
  let h=`<div class="cal-h">Tháng ${m+1} · ${y}</div><div class="cal-g">`+['T2','T3','T4','T5','T6','T7','CN'].map(x=>`<b>${x}</b>`).join('');
  for(let i=0;i<first;i++)h+='<span></span>';
  for(let i=1;i<=days;i++)h+=`<span class="${i===d.getDate()?'on':''}">${i}</span>`;
  b.innerHTML=h+'</div>'})}
function maps(){doc.querySelectorAll('[data-w-map]').forEach(b=>{if(W.thumb){b.classList.add('map-off');return}
  if(!C.mapEmbed&&!C.venue&&!C.address){b.innerHTML='';b.classList.add('map-off');return}
  const src=C.mapEmbed||('https://maps.google.com/maps?q='+encodeURIComponent((C.venue||'')+' '+(C.address||''))+'&z=15&output=embed');
  if(b._src===src)return;b._src=src;
  b.innerHTML=`<iframe src="${esc(src)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="Bản đồ"></iframe>`})}

/* ---------- thêm vào lịch (.ics) ---------- */
function icsText(){const d=toDate(C.dateISO);if(!d)return'';
  const st=new Date(String(C.dateISO).slice(0,19)+'+07:00'),en=new Date(st.getTime()+4*36e5);   // giờ Việt Nam, tiệc ~4 tiếng
  const z=x=>x.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
  const e=v=>String(v||'').replace(/[\\,;]/g,m=>'\\'+m).replace(/\n/g,'\\n');
  const url=W.url;
  return['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Thiep Cuoi//VI','CALSCALE:GREGORIAN','BEGIN:VEVENT',
    'UID:'+(W.slug||'demo')+'-'+z(st)+'@thiep-cuoi','DTSTAMP:'+z(new Date()),'DTSTART:'+z(st),'DTEND:'+z(en),
    'SUMMARY:'+e('Đám cưới '+(C.groom||'')+' & '+(C.bride||'')),'LOCATION:'+e([C.venue,C.address].filter(Boolean).join(', ')),
    'DESCRIPTION:'+e('Thiệp mời: '+url),'URL:'+url,'BEGIN:VALARM','TRIGGER:-P1D','ACTION:DISPLAY','DESCRIPTION:'+e('Ngày mai dự đám cưới'),'END:VALARM','END:VEVENT','END:VCALENDAR'].join('\r\n')}
W.icsText=icsText;
function icsButtons(){if(doc.querySelector('[data-ics]'))return;
  doc.querySelectorAll('a[data-w-href="mapUrl"]').forEach(a=>{const b=doc.createElement('a');b.href='#';b.setAttribute('data-ics','');b.className=a.className.replace(/\bsolid\b/,'').trim()||'btn';
    b.textContent='Thêm vào lịch';const w=doc.createElement('div');w.className='w-acts';
    w.style.cssText='display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:'+(a.style.marginTop||'0');a.style.marginTop='0';a.before(w);w.append(a,b)})}
function downloadIcs(){const t=icsText();if(!t)return W.toast('Chưa có ngày cưới.');
  const u=URL.createObjectURL(new Blob([t],{type:'text/calendar;charset=utf-8'}));const a=doc.createElement('a');a.href=u;a.download='dam-cuoi.ics';doc.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000)}

/* ---------- đếm ngược ---------- */
let cdTimer;
function countdown(){clearInterval(cdTimer);const d0=toDate(C.dateISO);const target=d0?d0.getTime():NaN;const els=doc.querySelectorAll('[data-cd]');
  const tick=()=>{let d=target-Date.now();if(isNaN(d))d=0;if(d<0)d=0;
    const v={d:INT(d/864e5),h:INT(d%864e5/36e5),m:INT(d%36e5/6e4),s:INT(d%6e4/1e3),done:d===0};
    els.forEach(e=>{if(!e.hasAttribute('data-cd-custom'))e.textContent=p2(v[e.dataset.cd])});emit('w:tick',v)};
  tick();cdTimer=setInterval(tick,1000)}

/* ---------- gửi dữ liệu về Apps Script (hàm guiKhach trong Code.gs) ---------- */
function api(action,body){return new Promise((xong,loi)=>{
  if(!(window.google&&google.script&&google.script.run))return loi(new Error('Không kết nối được máy chủ.'));
  google.script.run.withSuccessHandler(j=>j&&j.ok?xong(j.data):loi(new Error((j&&j.error)||'Lỗi, vui lòng thử lại.')))
    .withFailureHandler(()=>loi(new Error('Chưa gửi được, vui lòng thử lại sau ít phút.'))).guiKhach({action,...body})})}
W.api=api;

/* ---------- lời chúc, RSVP ---------- */
const LSK={wishes:'wt4_demo_wishes',rsvp:'wt4_demo_rsvp'};
const fmt=i=>{try{return new Date(i).toLocaleDateString('vi-VN')}catch(e){return''}};
let wishes=[];
function loadWishes(){wishes=S?(C._wishes||[]).slice():(load(LSK.wishes)||[])}
function renderWishes(){doc.querySelectorAll('[data-wishes]').forEach(b=>{
  const items=wishes.map(w=>({name:w.name,msg:w.msg,date:fmt(w.at),initial:(w.name||'?').trim()[0]}));
  if(!items.length){if(!b._tpl){const t=b.querySelector(':scope > template');if(t){b._tpl=t;t.remove()}}[...b.children].forEach(c=>c.remove());
    const p=doc.createElement('p');p.className='w-empty';p.textContent='Chưa có lời chúc nào — hãy là người đầu tiên.';b.appendChild(p)}
  else renderEach(b,items)});emit('w:wishes',wishes)}
W.renderWishes=renderWishes;
/* bẫy bot: ô ẩn, người thật không thấy nên để trống; bot điền vào → máy chủ bỏ qua */
function honeypot(){doc.querySelectorAll('form[data-wish],form[data-rsvp]').forEach(f=>{if(f.querySelector('.w-hp'))return;
  const i=doc.createElement('input');i.name='website';i.className='w-hp';i.tabIndex=-1;i.autocomplete='off';i.setAttribute('aria-hidden','true');f.appendChild(i)})}
const hp=f=>(f.elements.website&&f.elements.website.value)||'';
function busy(f,on){const b=f.querySelector('[type=submit]');if(b){b.disabled=on;b.style.opacity=on?.6:''}}
function forms(){
  doc.querySelectorAll('form[data-wish]').forEach(f=>f.addEventListener('submit',async e=>{e.preventDefault();
    const name=(f.elements.name.value||'').trim().slice(0,60),msg=(f.elements.msg.value||'').trim().slice(0,500);if(!name||!msg)return;
    if(C._xemThu)return W.toast('Bản xem thử — lời chúc không được lưu.');
    busy(f,true);
    try{if(S)await api('addWish',{ma:W.slug,ten:name,noi_dung:msg,hp:hp(f)});else{const a=load(LSK.wishes)||[];a.unshift({name,msg,at:new Date().toISOString()});save(LSK.wishes,a)}
      wishes.unshift({name,msg,at:new Date().toISOString()});f.reset();W.toast('Cảm ơn lời chúc của bạn!');renderWishes()}
    catch(err){W.toast(err.message)}finally{busy(f,false)}}));
  doc.querySelectorAll('form[data-rsvp]').forEach(f=>{if(D.hasGuest&&f.elements.name)f.elements.name.value=D.guest;
    f.addEventListener('submit',async e=>{e.preventDefault();const g=n=>f.elements[n]?f.elements[n].value:'';
    const data={ten:g('name').trim(),tham_du:g('att')||'co',so_nguoi:g('num')||1,loi_nhan:g('note').trim()};if(!data.ten)return;
    if(C._xemThu)return W.toast('Bản xem thử — xác nhận không được lưu.');
    busy(f,true);
    try{if(S)await api('addRsvp',{ma:W.slug,khach:C._guest?C._guest.ma:'',...data,hp:hp(f)});else{const a=load(LSK.rsvp)||[];a.unshift(data);save(LSK.rsvp,a)}
      f.classList.add('w-hide');const done=f.parentElement.querySelector('[data-rsvp-done]');if(done)done.classList.remove('w-hide');emit('w:rsvp',data)}
    catch(err){W.toast(err.message)}finally{busy(f,false)}})});
}

/* ---------- nhạc ---------- */
const bgm=new Audio();bgm.loop=true;let playing=false;
function setMusicUI(){doc.querySelectorAll('[data-music]').forEach(b=>{b.classList.toggle('is-playing',playing);b.setAttribute('aria-pressed',playing)})}
W.play=()=>{if(!C.music||W.thumb||W.preview)return;if(bgm.src!==C.music)bgm.src=C.music;bgm.play().then(()=>{playing=true;setMusicUI()}).catch(()=>{})};
W.toggleMusic=()=>{if(playing){bgm.pause();playing=false;setMusicUI()}else if(C.music){if(bgm.src!==C.music)bgm.src=C.music;bgm.play().then(()=>{playing=true;setMusicUI()}).catch(()=>{})}};
W.open=(instant)=>{if(W.opened)return;W.opened=true;root.classList.add('is-open');W.play();emit('w:open',{instant:!!instant})};

/* ---------- xem ảnh lớn ---------- */
let lb,lbList=[],lbI=0;
function lbShow(i){lbI=(i+lbList.length)%lbList.length;lb.querySelector('img').src=lbList[lbI];lb.querySelector('.w-lb-n').textContent=`${lbI+1} / ${lbList.length}`}
function lightbox(){lb=doc.createElement('div');lb.className='w-lb';lb.innerHTML='<button class="w-lb-x" aria-label="Đóng">×</button><button class="w-lb-p" aria-label="Ảnh trước">‹</button><img alt="Ảnh cưới"><button class="w-lb-nx" aria-label="Ảnh sau">›</button><div class="w-lb-n"></div>';doc.body.appendChild(lb);
  lb.addEventListener('click',e=>{if(e.target===lb||e.target.classList.contains('w-lb-x'))lb.classList.remove('on');if(e.target.classList.contains('w-lb-p'))lbShow(lbI-1);if(e.target.classList.contains('w-lb-nx'))lbShow(lbI+1)});
  doc.addEventListener('keydown',e=>{if(!lb.classList.contains('on'))return;if(e.key==='Escape')lb.classList.remove('on');if(e.key==='ArrowLeft')lbShow(lbI-1);if(e.key==='ArrowRight')lbShow(lbI+1)})}

/* ---------- click chung ---------- */
doc.addEventListener('click',e=>{const t=e.target.closest('[data-open],[data-music],[data-share],[data-copy],[data-lb],[data-saveqr],[data-ics]');if(!t)return;
  if(t.hasAttribute('data-open')){e.preventDefault();W.open()}
  else if(t.hasAttribute('data-ics')){e.preventDefault();downloadIcs()}
  else if(t.hasAttribute('data-music'))W.toggleMusic();
  else if(t.hasAttribute('data-share')){const u=W.url,k=t.dataset.share;
    if(k==='fb')window.open('https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent(u),'_blank','width=600,height=500');
    if(k==='zalo')window.open('https://zalo.me/share/url?url='+encodeURIComponent(u),'_blank');
    if(k==='copy')copy(u,'Đã sao chép liên kết thiệp')}
  else if(t.hasAttribute('data-copy'))copy(t.dataset.copy,'Đã chép số tài khoản '+t.dataset.copy);
  else if(t.hasAttribute('data-saveqr'))window.open(t.dataset.saveqr,'_blank');
  else if(t.hasAttribute('data-lb')){const all=[...doc.querySelectorAll('[data-lb]')];lbList=all.map(x=>x.dataset.lb);lbShow(all.indexOf(t));lb.classList.add('on')}});
/* trong khung của Google, navigator.clipboard thường bị chặn → thử cách cũ (execCommand) → cuối cùng hiện ô để tự chép */
function copyOld(txt){const a=doc.createElement('textarea');a.value=txt;a.style.cssText='position:fixed;left:-9999px;top:0';doc.body.appendChild(a);a.select();let ok=false;try{ok=doc.execCommand('copy')}catch(e){}a.remove();return ok}
function copy(txt,msg){(navigator.clipboard?navigator.clipboard.writeText(txt):Promise.reject()).catch(()=>{if(!copyOld(txt))throw 0}).then(()=>W.toast(msg)).catch(()=>prompt('Sao chép:',txt))}
W.toast=msg=>{let t=doc.querySelector('.w-toast');if(!t){t=doc.createElement('div');t.className='w-toast';doc.body.appendChild(t)}t.textContent=msg;t.classList.add('on');clearTimeout(t._t);t._t=setTimeout(()=>t.classList.remove('on'),2400)};

/* ---------- CSS chung tối thiểu ---------- */
const css=`.w-hide{display:none!important}.w-lb{position:fixed;inset:0;z-index:999;background:rgba(10,8,6,.92);display:none;align-items:center;justify-content:center}.w-lb.on{display:flex}
.w-lb img{max-width:92vw;max-height:84vh;object-fit:contain;border-radius:4px}.w-lb button{position:absolute;background:none;border:0;color:#fff;font-size:44px;cursor:pointer;padding:10px 18px;line-height:1}
.w-lb-x{top:8px;right:8px}.w-lb-p{left:4px;top:50%;transform:translateY(-50%)}.w-lb-nx{right:4px;top:50%;transform:translateY(-50%)}.w-lb-n{position:absolute;bottom:18px;color:#fff;font:14px/1 system-ui;letter-spacing:.1em}
.w-hp{position:absolute!important;left:-9999px!important;width:1px;height:1px;opacity:0}
.w-xt{position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:1001;background:#b42318;color:#fff;font:600 12px/1 system-ui;padding:7px 12px;border-radius:999px;letter-spacing:.04em;pointer-events:none}
.w-toast{position:fixed;left:50%;bottom:28px;transform:translate(-50%,20px);background:#1d1b18;color:#fff;padding:11px 18px;border-radius:999px;font:14px/1.3 system-ui;opacity:0;transition:.3s;z-index:1000;pointer-events:none;max-width:90vw;text-align:center}.w-toast.on{opacity:1;transform:translate(-50%,0)}
[data-w-map] iframe{width:100%;height:100%;border:0;display:block}.map-off{background:repeating-linear-gradient(45deg,#0001 0 8px,#0000 8px 16px)}
[data-w-calendar] .cal-g{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;text-align:center}[data-w-calendar] .cal-g>*{padding:6px 0}
.no-gsap [data-io]{opacity:0;transform:translateY(24px);transition:opacity .8s ease,transform .8s ease}.no-gsap [data-io].in{opacity:1;transform:none}
@media (prefers-reduced-motion:reduce){.no-gsap [data-io]{opacity:1;transform:none;transition:none}}`;
const st=doc.createElement('style');st.textContent=css;doc.head.prepend(st);

function render(){build();bind();calendar();maps();countdown();loadWishes();renderWishes()}

/* ---------- khởi động ---------- */
function start(){
  render();honeypot();icsButtons();forms();lightbox();
  if(C._xemThu){const b=doc.createElement('div');b.className='w-xt';b.textContent='BẢN XEM THỬ · không gửi link này cho khách';doc.body.appendChild(b)}
  if(!window.gsap){root.classList.add('no-gsap');const io=new IntersectionObserver(es=>es.forEach(x=>{if(x.isIntersecting){x.target.classList.add('in');io.unobserve(x.target)}}),{threshold:.15});doc.querySelectorAll('[data-io]').forEach(n=>io.observe(n))}
  if(W.thumb)root.classList.add('is-thumb');
  emit('w:ready',D);
  if(W.thumb)W.open(true);
}
doc.readyState==='loading'?doc.addEventListener('DOMContentLoaded',start):start();
})();
