// Kiểm thử đầu-cuối: trang chủ, 3 thiệp demo, link khách, RSVP, lời chúc, chống spam, .ics, chỉ đường, thiệp tắt / xem thử
import {test,expect} from '@playwright/test';
const DEMO=['demo-song-hy','demo-vuon-hoa','demo-dien-anh'];
const tab=async(request,ma,t)=>(await request.get(`/__test/tab?ma=${ma}&tab=${t}`)).json();
let errors;
test.beforeEach(async({page})=>{errors=[];page.on('pageerror',e=>errors.push(e.message))});
test.afterEach(()=>{expect(errors,'lỗi JavaScript trên trang').toEqual([])});
test.describe.configure({mode:'serial'});
test.beforeAll(async({request})=>{await request.get('/__test/reset')});

test('trang chủ: 3 mẫu, nút xem thiệp mẫu trỏ tới thiệp demo', async({page})=>{
  await page.goto('/');
  await expect(page.locator('#cards .card')).toHaveCount(3);
  for(const ma of DEMO)await expect(page.locator(`#cards a[href="/thiep/${ma}"]`)).toHaveCount(1);
  await expect(page.locator('a[href^="/quan-ly"]')).toHaveCount(0);
});
for(const ma of DEMO){
  test(`thiệp ${ma}: dữ liệu từ Sheet, nút lịch + chỉ đường`, async({page})=>{
    const res=await page.goto('/thiep/'+ma);expect(res.status()).toBe(200);
    await expect(page).toHaveTitle(/Thiệp cưới .+ & .+/);
    expect(await page.evaluate(()=>!!window.__THIEP__&&window.__THIEP__.thiep.slug)).toBe(ma);
    await expect(page.locator('[data-w="groom"]').first()).not.toBeEmpty();
    await expect(page.locator('[data-ics]').first()).toBeAttached();
    expect(await page.locator('a[data-w-href="mapUrl"]').first().getAttribute('href')).toMatch(/^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=/);
    expect(await page.locator('meta[property="og:title"]').getAttribute('content')).toMatch(/^Thiệp cưới /);
    await expect(page.locator('[data-wishes] > *')).not.toHaveCount(0);
  });
}
test('link khách: hiện tên khách, RSVP tự điền tên và gắn mã khách', async({page,request})=>{
  const k=(await tab(request,'demo-song-hy','Khach'))[2];
  await page.goto(`/thiep/demo-song-hy/k/${k[4]}`);
  await expect(page.locator('[data-w="guest"]').first()).toHaveText(k[0]);
  const f=page.locator('form[data-rsvp]').first();
  await expect(f.locator('[name=name]')).toHaveValue(k[0]);
  await f.evaluate(f=>{f.elements.num.value='3';f.elements.note.value='Hẹn gặp';f.requestSubmit()});
  await expect(page.locator('.w-toast, [data-rsvp-done]:not(.w-hide)').first()).toBeAttached();
  await expect.poll(async()=>(await tab(request,'demo-song-hy','RSVP')).slice(-1)[0].slice(1,5)).toEqual([k[0],k[4],'Có',3]);
});
test('lời chúc: gửi, hiện trên thiệp, lưu vào Sheet; honeypot không lưu', async({page,request})=>{
  await page.goto('/thiep/demo-vuon-hoa');const n0=(await tab(request,'demo-vuon-hoa','LoiChuc')).length;
  const f=page.locator('form[data-wish]').first();
  await f.evaluate(f=>{f.elements.name.value='Khách E2E';f.elements.msg.value='Chúc mừng hạnh phúc E2E';f.requestSubmit()});
  await expect(page.locator('[data-wishes]').first()).toContainText('Chúc mừng hạnh phúc E2E');
  await expect.poll(async()=>(await tab(request,'demo-vuon-hoa','LoiChuc')).length).toBe(n0+1);
  await expect(f.locator('input.w-hp')).toHaveCount(1);
  await f.evaluate(f=>{f.elements.website.value='http://bot';f.elements.name.value='Bot';f.elements.msg.value='spam';f.requestSubmit()});
  await page.waitForTimeout(800);
  expect((await tab(request,'demo-vuon-hoa','LoiChuc')).length).toBe(n0+1);
});
test('chống spam: quá 6 lần ghi/phút từ 1 IP → 429', async({request})=>{
  const codes=[],ip='10.0.0.'+(1+Math.floor(Math.random()*250));
  for(let i=0;i<8;i++)codes.push((await request.post('/api',{headers:{'x-test-ip':ip},data:{action:'addWish',ma:'demo-dien-anh',ten:'R'+i,noi_dung:'rl '+i}})).status());
  expect(codes.slice(0,6).every(c=>c===200)).toBe(true);expect(codes.slice(6)).toEqual([429,429]);
  expect((await request.post('/api',{data:{action:'templates'}})).status()).toBe(200);
  expect((await request.post('/api',{data:{action:'getPublic',ma:'demo-song-hy'}})).status()).toBe(404);
});
test('thêm vào lịch: tải file .ics đúng giờ Việt Nam', async({page})=>{
  await page.goto('/thiep/demo-song-hy');
  const [dl]=await Promise.all([page.waitForEvent('download'),page.locator('[data-ics]').first().evaluate(b=>b.click())]);
  expect(dl.suggestedFilename()).toBe('dam-cuoi.ics');
  const txt=await (await dl.createReadStream()).toArray().then(a=>Buffer.concat(a).toString('utf8'));
  expect(txt).toContain('BEGIN:VCALENDAR');expect(txt).toContain('DTSTART:20270320T103000Z');   // 17:30 giờ VN = 10:30 UTC
  expect(txt).toContain('LOCATION:Trung tâm tiệc cưới Hoa Sen (demo)\\, Quận 1\\, TP.HCM');
});
test('thiệp chưa mở: khách 404, link xem thử xem được + có nhãn XEM THỬ', async({page,request})=>{
  expect((await page.goto('/thiep/nam-anh-2027')).status()).toBe(404);
  await expect(page.locator('body')).toContainText('chưa được mở');
  const {xt}=await (await request.get('/__test/xt?ma=nam-anh-2027')).json();
  expect((await page.goto('/thiep/nam-anh-2027?xt='+xt)).status()).toBe(200);
  await expect(page.locator('.w-xt')).toBeVisible();
  expect(await page.evaluate(()=>window.__THIEP__.thiep.data.dateISO)).toBe('2027-11-21T18:00:00');
  expect((await page.goto('/thiep/khong-ton-tai')).status()).toBe(404);
});
test('kho mẫu: file mẫu tĩnh (dữ liệu demo.js) chạy không lỗi', async({page})=>{
  for(const id of ['song-hy','vuon-hoa','dien-anh']){const r=await page.goto(`/mau/${id}/v1.html?thumb=1`);expect(r.status()).toBe(200);
    await expect(page.locator('[data-w="groom"]').first()).toHaveText('Hoàng Nam')}
});
