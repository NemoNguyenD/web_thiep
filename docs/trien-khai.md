# Triển khai web thiệp cưới v5
Hướng dẫn đầy đủ. Mã nguồn: thư mục gốc repo này.

## 0. Tổng quan
```
Khách ─► Cloudflare Pages (public/ + functions/)  ──/api, /thiep/*──►  Google Apps Script (Web App, gắn Sheet master)
                                                                          ├─ Sheet master: DangKy · MauThiep · NhatKy
                                                                          └─ mỗi cặp đôi 1 Sheet: ThongTin · ChuyenTinh · Khach · RSVP · LoiChuc
```
| | Bản thử (Test) | Bản chính |
|---|---|---|
| Nhánh GitHub | `Test` | `main` |
| Web | `https://test.<tên-project>.pages.dev` | `https://<tên-project>.pages.dev` |
| GAS + Sheet master | GAS test + `Thiep-Master-TEST` | GAS chính + `Thiep-Master-CHINH` |
| Đẩy GAS | `.\day-len.ps1 test` | `.\day-len.ps1 chinh` |

Chi phí: 0 đồng (Cloudflare Pages + Functions gói miễn phí, Google Apps Script/Sheet/Drive của tài khoản Google thường).

## 1. Chuẩn bị (1 lần)
1. **Tài khoản Google riêng cho dịch vụ** (vd `thiepcuoi.xxx@gmail.com`), bật xác minh 2 bước. Mọi Sheet + GAS thuộc tài khoản này.
2. Tài khoản **GitHub** (repo mới, vd `web_thiep`) và **Cloudflare** (miễn phí).
3. Máy Windows: Node.js 20+ và Git.
4. Bật Apps Script API cho tài khoản dịch vụ: https://script.google.com/home/usersettings → **On**.

## 2. Google Sheet master + Apps Script (làm 2 lần: TEST rồi CHÍNH)
1. Đăng nhập tài khoản dịch vụ → tạo Google Sheet trống, đặt tên `Thiep-Master-TEST`.
2. **Tiện ích mở rộng → Apps Script**. Đặt tên project `thiep-api-test`.
3. ⚙ **Cài đặt dự án** → tick "Hiển thị tệp kê khai appsscript.json".
4. Dán nội dung `backend/Code.gs` vào `Code.gs`, dán `backend/appsscript.json` vào `appsscript.json` → Lưu.
5. ⚙ **Cài đặt dự án → Thuộc tính tập lệnh** → thêm:

   | Thuộc tính | Giá trị |
   |---|---|
   | `PROXY_KEY` | chuỗi ngẫu nhiên ≥ 32 ký tự, **khác nhau** giữa TEST và CHÍNH (tạo: `node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"`) |
   | `SITE_URL` | TEST: `https://test.<tên-project>.pages.dev` · CHÍNH: `https://<tên-project>.pages.dev` (không có `/` cuối) |

6. Quay lại Sheet, tải lại trang → menu **Thiệp cưới → 1. Cài đặt lần đầu** → cấp quyền (Nâng cao → Đi tới… → Cho phép). Kết quả "Cấu hình OK".
7. Apps Script → **Triển khai → Tùy chọn triển khai mới** → loại **Ứng dụng web**, Thực thi với tư cách **Tôi**, Ai có quyền truy cập **Bất kỳ ai** → Triển khai.
   Ghi lại **URL ứng dụng web** (`https://script.google.com/macros/s/…/exec`) và **Mã triển khai** (Deployment ID).
8. Ghi **Mã tập lệnh** (Script ID: ⚙ Cài đặt dự án).
9. Lặp lại 1–8 cho `Thiep-Master-CHINH` / `thiep-api-chinh`.
10. Trên máy: `backend/` → copy `day-len.config.example.json` thành `day-len.config.json`, điền scriptId + deploymentId của cả 2 (file này **không** đưa lên GitHub). Đăng nhập clasp 1 lần: `npx @google/clasp@2.4.2 login` (chọn tài khoản dịch vụ).

## 3. GitHub
1. Tạo repo mới (Private hoặc Public), đưa toàn bộ `web_thiep-AI/` lên nhánh `main`, tạo nhánh `Test` từ `main`.
   ```
   git init -b main && git add . && git commit -m "v5" && git remote add origin https://github.com/<user>/web_thiep.git && git push -u origin main
   git checkout -b Test && git push -u origin Test
   ```
2. **Settings → Branches → Add rule** cho `main`: Require a pull request before merging; Require status checks → chọn `kiem-thu` và `nguon-pr` (xuất hiện sau lần chạy CI đầu tiên).
3. **Settings → Secrets and variables → Actions → Variables**: `PROD_URL` = `https://<tên-project>.pages.dev`, `TEST_URL` = `https://test.<tên-project>.pages.dev`.
4. Không cần token/secret nào trên GitHub (GAS đẩy bằng `day-len.ps1` từ máy bạn).

## 4. Cloudflare Pages
1. **Workers & Pages → Create → Pages → Connect to Git** → chọn repo.
2. Production branch: `main`. Build command: `node scripts/build-version.mjs`. Build output directory: `public`. Root directory: trống.
3. **Settings → Builds → Branch control**: Preview deployments = **Custom branches**, chỉ thêm `Test`.
4. **Settings → Variables and Secrets**:

   | Biến | Production (main) | Preview (Test) |
   |---|---|---|
   | `GAS_URL` | URL web app CHÍNH | URL web app TEST |
   | `PROXY_KEY` (loại Secret) | PROXY_KEY CHÍNH | PROXY_KEY TEST |
   | `RATE_LIMIT` (tuỳ chọn) | 6 (lần gửi/phút/IP) | 6 |

5. **Deployments → Retry deployment** (hoặc push 1 commit) để nhận biến mới.
6. Sửa `public/js/site-config.js` → `contact.url` (Zalo/Messenger/mailto của bạn), push lên `Test`.

## 5. Dữ liệu demo + kiểm tra
1. Ở mỗi Sheet master → **Thiệp cưới → Tạo dữ liệu demo** → tạo 3 thiệp `demo-song-hy`, `demo-vuon-hoa`, `demo-dien-anh` (ảnh Unsplash, số TK giả, 20 khách, 8 RSVP, 10 lời chúc).
2. Mở `https://test.<tên-project>.pages.dev` → "Xem thiệp mẫu" từng mẫu.
3. Trên máy: `node scripts/health-check.mjs https://test.<tên-project>.pages.dev` → "Tất cả OK".
4. Tab **Actions** trên GitHub: `CI` và `Kiem tra sau deploy` màu xanh.

## 6. Quy trình sửa code hằng ngày
1. Sửa trên nhánh `Test` → `git push` → GitHub Actions chạy CI (cú pháp + backend + Playwright máy tính/điện thoại); Cloudflare tự dựng bản thử; job "Kiem tra sau deploy" chờ bản mới lên rồi kiểm tra.
2. Có sửa `backend/Code.gs` → `cd backend` → `.\day-len.ps1 test` → kiểm tra web thử.
3. Ổn → mở **Pull request Test → main** → CI xanh → Merge → Cloudflare dựng bản chính → health check tự chạy.
4. Có sửa backend → `.\day-len.ps1 chinh` (gõ `CO` xác nhận).
5. Chạy thử tại máy (không cần Google/Cloudflare): `npm ci` → `npm test` (lần đầu `npx playwright install chromium`) → `npm run dev` rồi mở http://127.0.0.1:8788.

## 7. Làm thiệp cho 1 cặp đôi (trên Sheet master CHÍNH)
1. **Thiệp cưới → 2. Tạo thiệp mới** → nhập mã thiệp (vd `nam-anh-2027`, dùng trong link), tên cặp đôi, Gmail cặp đôi, mẫu. Script tạo Sheet riêng, chia sẻ quyền sửa cho Gmail đó, thêm dòng ở tab `DangKy` (cột `bat` chưa tick = thiệp đang tắt).
2. Gửi link Sheet (cột `link_sheet`) cho cặp đôi. Cặp đôi:
   - Tab **ThongTin**: điền cột "Giá trị"; ô trống = không hiện trên thiệp. Ảnh: tải lên Google Drive → Chia sẻ "Bất kỳ ai có đường liên kết" → dán link.
   - Tab **ChuyenTinh**: mỗi dòng 1 mốc. Tab **Khach**: điền tên khách; mã + link mời riêng tự có sau ≤ 10 phút.
   - Mở **Link xem thử** (dòng đầu tab ThongTin) để xem thiệp ngay; có nhãn "BẢN XEM THỬ", không gửi link này cho khách.
3. Xong → admin tick ô `bat` của dòng đó → gửi **Link thiệp chính thức** / link riêng từng khách.
4. Theo dõi: tab **RSVP** (khách xác nhận), **LoiChuc** (tick cột "Ẩn" để ẩn 1 lời chúc). Email báo RSVP: ô "Email báo…" = Có.
5. Đổi mẫu: sửa cột `mau` ở tab DangKy (song-hy / vuon-hoa / dien-anh). Tắt thiệp: bỏ tick `bat`. Xoá: chọn dòng → **Thiệp cưới → Xoá thiệp** (Sheet vào Thùng rác 30 ngày).

## 8. Giới hạn & lưu ý
- Nội dung sửa trong Sheet hiện trên thiệp sau tối đa ~60 giây (cache Cloudflare); link xem thử thấy ngay.
- Chống spam: ô bẫy bot + giới hạn 6 lần gửi/phút/IP (gần đúng, theo từng trung tâm dữ liệu Cloudflare) + 120 lần ghi/giờ/thiệp + bỏ nội dung trùng 10 phút + chặn lời chúc chứa link.
- Hạn mức Google (tài khoản thường): tạo tối đa 250 Sheet/ngày, email 100 người nhận/ngày, 20 trigger/người dùng/script (v5 chỉ dùng 1).
- Ảnh Drive hiển thị qua link `drive.google.com/thumbnail` — không phải API chính thức; nếu Google đổi, chỉ sửa hàm `imgUrl` ở `public/js/core.js` và `lib/cf.js`.
- Thiệp demo dùng số tài khoản giả "DEMO KHONG CHUYEN KHOAN".

## 9. Sự cố thường gặp
| Hiện tượng | Cách xử lý |
|---|---|
| Thiệp báo "Chưa cấu hình GAS_URL" | Thiếu biến `GAS_URL` trên Cloudflare đúng môi trường → thêm rồi Retry deployment |
| API trả `forbidden` | `PROXY_KEY` Cloudflare ≠ Script Property `PROXY_KEY` của GAS cùng môi trường |
| "Máy chủ chưa cấu hình PROXY_KEY" | Thêm Script Property `PROXY_KEY` |
| Thiệp 404 "chưa được mở" | Tick `bat` ở tab DangKy (hoặc dùng link xem thử) |
| Khách mới chưa có link | Chờ ≤ 10 phút hoặc menu "Cập nhật mã + link khách ngay"; kiểm tra trigger bằng "Kiểm tra cấu hình" |
| Ảnh không hiện | File Drive chưa chia sẻ "Bất kỳ ai có đường liên kết" |
| Sửa Code.gs nhưng web không đổi | Chưa chạy `day-len.ps1` (hoặc triển khai lại web app thủ công: Triển khai → Quản lý → Sửa → Phiên bản mới) |
| Health check "QUÁ HẠN" | Cloudflare build lỗi → xem log build trên Cloudflare |
