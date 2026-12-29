// Kiểm thử đầu-cuối trên máy chủ giả lập Apps Script (trang thiệp nằm trong khung iframe sandbox khác nguồn, như thật)
import {test,expect} from '@playwright/test';
const DEMO=['demo-song-hy','demo-vuon-hoa','demo-dien-anh'],EXEC='/macros/s/dev/exec';
const tab=async(request,ma,t)=>(await request.get(`/__test/tab?ma=${ma}&tab=${t}`)).json();
let errors;
test.beforeEach(async({page})=>{errors=[];page.on('pageerror',e=>errors.push(e.message))});
test.afterEach(()=>{expect(errors,'lỗi JavaScript trên trang').toEqual([])});
test.describe.configure({mode:'serial'});
test.beforeAll(async({request})=>{await request.get('/__test/reset')});
/* mở 1 trang, trả về khung chứa nội dung */
async function mo(page,qs=''){await page.goto(EXEC+qs);const f=await (await page.locator('#khung').elementHandle()).contentFrame();await f.waitForLoadState('load');return f}
const url=(page,qs)=>new URL(EXEC+qs,page.url()).href;

test('trang chủ: 3 mẫu có ảnh, nút xem thiệp mẫu, nút đặt thiệp, quyền riêng tư', async({page})=>{
  const f=await mo(page);
  await expect(f.locator('#cards .card')).toHaveCount(3);
  expect(await f.locator('#cards img.pv').evaluateAll(a=>a.map(i=>i.complete&&i.naturalWidth))).toEqual([600,600,600]);
  for(const ma of DEMO){const a=f.locator(`#cards a[href="${url(page,'?t='+ma)}"]`);await expect(a).toHaveCount(1);await expect(a).toHaveAttribute('target','_blank')}
  await expect(f.locator('a[href="https://zalo.me/0900000000"]')).toHaveCount(5);
  await f.locator('[data-fs="Hoa lá"]').click();await expect(f.locator('#cards .card')).toHaveCount(1);
  const [p2]=await Promise.all([page.context().waitForEvent('page'),f.locator('[data-rieng-tu]').click()]);
  await expect(p2.frameLocator('#khung').locator('h1')).toHaveText('Chính sách quyền riêng tư');
  await expect(p2.frameLocator('#khung').locator('[data-home]').first()).toHaveAttribute('href',url(page,''));
  expect(await f.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'không tràn ngang').toBe(true);
});
for(const ma of DEMO){
  test(`thiệp ${ma}: dữ liệu từ Sheet, mở thiệp, nút lịch + chỉ đường`, async({page})=>{
    const f=await mo(page,'?t='+ma);
    await expect(page).toHaveTitle(/^Thiệp cưới .+ & .+/);
    expect(await f.evaluate(()=>window.__THIEP__.thiep.slug)).toBe(ma);
    await expect(f.locator('[data-w="groom"]').first()).not.toBeEmpty();
    await f.locator('[data-open]').first().click();expect(await f.evaluate(()=>W.opened)).toBe(true);
    await expect(f.locator('[data-ics]').first()).toBeAttached();
    expect(await f.locator('a[data-w-href="mapUrl"]').first().getAttribute('href')).toMatch(/^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=/);
    await expect(f.locator('[data-wishes] > *')).not.toHaveCount(0);
    expect(await f.locator('a[href]:not([target="_blank"]):not([data-ics])').count(),'mọi link phải mở tab mới (khung Google không cho chuyển trang)').toBe(0);
  });
}
test('link khách: hiện tên khách, RSVP tự điền tên và gắn mã khách; link chia sẻ không lộ mã khách', async({page,request})=>{
  const k=(await tab(request,'demo-song-hy','Khach'))[2];
  const f=await mo(page,`?t=demo-song-hy&k=${k[4]}`);
  await expect(f.locator('[data-w="guest"]').first()).toHaveText(k[0]);
  expect(await f.evaluate(()=>W.url)).toBe(url(page,'?t=demo-song-hy'));
  const r=f.locator('form[data-rsvp]').first();
  await expect(r.locator('[name=name]')).toHaveValue(k[0]);
  await r.evaluate(f=>{f.elements.num.value='3';f.elements.note.value='Hẹn gặp';f.requestSubmit()});
  await expect(f.locator('[data-rsvp-done]:not(.w-hide)').first()).toBeAttached();
  await expect.poll(async()=>(await tab(request,'demo-song-hy','RSVP')).slice(-1)[0].slice(1,5)).toEqual([k[0],k[4],'Có',3]);
});
test('lời chúc: gửi, hiện trên thiệp, lưu vào Sheet, tải lại vẫn còn; lỗi hiện thông báo; honeypot không lưu', async({page,request})=>{
  const f=await mo(page,'?t=demo-vuon-hoa');const n=async()=>(await tab(request,'demo-vuon-hoa','LoiChuc')).length,n0=await n();
  const w=f.locator('form[data-wish]').first();const gui=(ten,msg,hp='')=>w.evaluate((f,[a,b,c])=>{f.elements.name.value=a;f.elements.msg.value=b;f.elements.website.value=c;f.requestSubmit()},[ten,msg,hp]);
  await gui('Khách E2E','Chúc mừng hạnh phúc E2E');
  await expect(f.locator('[data-wishes]').first()).toContainText('Chúc mừng hạnh phúc E2E');await expect.poll(n).toBe(n0+1);
  await gui('Bot','xem https://x.y');await expect(f.locator('.w-toast')).toContainText('không được chứa đường link');
  await gui('Bot','spam','http://bot');await page.waitForTimeout(800);expect(await n()).toBe(n0+1);
  const f2=await mo(page,'?t=demo-vuon-hoa');await expect(f2.locator('[data-wishes]').first()).toContainText('Chúc mừng hạnh phúc E2E');
});
test('mất kết nối khi gửi: báo lỗi, không mất chữ đã nhập', async({page})=>{
  const f=await mo(page,'?t=demo-dien-anh');await f.evaluate(()=>{google.script.run=new Proxy({},{get:(t,k)=>k==='withSuccessHandler'?()=>google.script.run:k==='withFailureHandler'?h=>{t.h=h;return google.script.run}:()=>t.h(new Error('x'))})});
  const w=f.locator('form[data-wish]').first();await w.evaluate(f=>{f.elements.name.value='A';f.elements.msg.value='B';f.requestSubmit()});
  await expect(f.locator('.w-toast')).toContainText('Chưa gửi được');await expect(w.locator('[name=msg]')).toHaveValue('B');await expect(w.locator('[type=submit]')).toBeEnabled();
});
test('thêm vào lịch: tải file .ics đúng giờ Việt Nam, link thiệp đúng', async({page})=>{
  const f=await mo(page,'?t=demo-song-hy');
  const [dl]=await Promise.all([page.waitForEvent('download'),f.locator('[data-ics]').first().evaluate(b=>b.click())]);
  expect(dl.suggestedFilename()).toBe('dam-cuoi.ics');
  const txt=await (await dl.createReadStream()).toArray().then(a=>Buffer.concat(a).toString('utf8'));
  expect(txt).toContain('BEGIN:VCALENDAR');expect(txt).toContain('DTSTART:20270320T103000Z');   // 17:30 giờ VN = 10:30 UTC
  expect(txt).toContain('LOCATION:Trung tâm tiệc cưới Hoa Sen (demo)\\, Quận 1\\, TP.HCM');expect(txt).toContain('URL:'+url(page,'?t=demo-song-hy'));
});
test('sao chép link + chia sẻ Zalo dùng link thiệp, không dùng địa chỉ khung', async({page})=>{
  const f=await mo(page,'?t=demo-song-hy');
  await f.evaluate(()=>{window.__cp=[];Object.defineProperty(navigator,'clipboard',{value:undefined,configurable:true});document.execCommand=c=>{__cp.push(document.activeElement.value);return c==='copy'};window.open=u=>{__cp.push(u)};
    for(const k of ['copy','zalo','fb']){const b=document.createElement('button');b.dataset.share=k;document.body.append(b);b.click()}});
  await expect(f.locator('.w-toast')).toContainText('Đã sao chép');const u=url(page,'?t=demo-song-hy'),e=encodeURIComponent(u);
  expect((await f.evaluate(()=>__cp)).sort()).toEqual([u,'https://zalo.me/share/url?url='+e,'https://www.facebook.com/sharer/sharer.php?u='+e].sort());
});
test('thiệp chưa mở / sai mã: trang thông báo; link xem thử xem được + nhãn XEM THỬ; tên có thẻ HTML không chạy', async({page,request})=>{
  let f=await mo(page,'?t=nam-anh-2027');await expect(f.locator('#msg')).toContainText('chưa được mở');
  f=await mo(page,'?t=khong-ton-tai');await expect(f.locator('#msg')).toContainText('Không tìm thấy');await expect(f.locator('#home')).toHaveAttribute('href',url(page,''));
  const {xt}=await (await request.get('/__test/xt?ma=nam-anh-2027')).json();
  f=await mo(page,'?t=nam-anh-2027&xt='+xt);await expect(f.locator('.w-xt')).toBeVisible();
  expect(await f.evaluate(()=>[window.__THIEP__.thiep.data.dateISO,window.__XSS])).toEqual(['2027-11-21T18:00:00',undefined]);
  await expect(f.locator('[data-w="bride"]').first()).toContainText('</script>');
});
