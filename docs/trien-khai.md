# Triển khai web thiệp cưới v6 (chỉ Google Apps Script + Google Sheet)
Mã nguồn: thư mục gốc repo này.

## 0. Tổng quan
```
Khách mở link  ─►  Google Apps Script (web app)  ─►  Sheet quản trị: DangKy · CauHinh · MauThiep · NhatKy
                   trả luôn trang thiệp               └─ mỗi cặp đôi 1 Sheet: ThongTin · ChuyenTinh · Khach · RSVP · LoiChuc
```
| Trang | Link (phần sau `/exec`) |
|---|---|
| Kho mẫu | để trống |
| Thiệp của cặp đôi | `?t=<mã thiệp>` |
| Link riêng từng khách | `?t=<mã thiệp>&k=<mã khách>` |
| Xem thử (khi thiệp chưa mở) | `?t=<mã thiệp>&xt=<mã xem thử>` |

Chi phí 0 đồng. Không cần Cloudflare, tên miền hay máy chủ. GitHub chỉ để lưu code và tự chạy kiểm thử.

## 1. Chuẩn bị (1 lần, khoảng 10 phút)
1. Một **tài khoản Google** cho dịch vụ (nên tách riêng), bật xác minh 2 bước. Mọi Sheet và web thuộc tài khoản này.
2. Bật Apps Script API: đăng nhập tài khoản đó, mở https://script.google.com/home/usersettings → **On**.
3. Máy Windows cài **Node.js 20 trở lên** (https://nodejs.org).
4. Mở PowerShell, đăng nhập công cụ đẩy code: `npx @google/clasp@2.4.2 login` → chọn đúng tài khoản ở mục 1.

## 2. Tạo Sheet quản trị + đẩy code lần đầu
1. Tạo Google Sheet trống, đặt tên `Thiep-Quan-Tri`.
2. Trong Sheet: **Tiện ích mở rộng → Apps Script** → đặt tên dự án `thiep-cuoi`.
3. ⚙ **Cài đặt dự án** → chép **Mã tập lệnh** (Script ID).
4. Trong thư mục `backend/`: copy `day-len.config.example.json` thành `day-len.config.json`, dán Script ID vào `scriptId`.
5. PowerShell, trong thư mục `backend/`: chạy `.\day-len.ps1`.
   - Nếu báo "running scripts is disabled": chạy `powershell -ExecutionPolicy Bypass -File .\day-len.ps1`.
   - Lần đầu, lệnh dừng sau khi đẩy code và nhắc làm bước 3.

## 3. Tạo web app (1 lần)
1. Tải lại trang Apps Script, sẽ thấy `Code.gs` và các file `.html`.
2. **Triển khai → Tùy chọn triển khai mới** → ⚙ chọn **Ứng dụng web** → *Thực thi với tư cách*: **Tôi** · *Ai có quyền truy cập*: **Bất kỳ ai** → **Triển khai** → cấp quyền (Nâng cao → Đi tới thiep-cuoi → Cho phép).
3. Chép 2 thứ:
   - **Mã triển khai** (Deployment ID) → dán vào `deploymentId` trong `day-len.config.json`.
   - **URL ứng dụng web** (kết thúc bằng `/exec`) → dùng ở mục 4.

> Từ nay chỉ đẩy bằng `.\day-len.ps1` để giữ nguyên link. **Không** bấm "Tùy chọn triển khai mới" lần nữa: link sẽ khác và các link đã gửi khách không trỏ tới bản mới.

## 4. Cài đặt trong Sheet quản trị
1. Tải lại Sheet → menu **Thiệp cưới → 1. Cài đặt lần đầu** → cấp quyền nếu được hỏi.
2. Tab **CauHinh**, cột `gia_tri`:

   | Khoá | Điền |
   |---|---|
   | `web_url` | URL ứng dụng web ở mục 3 (phải kết thúc bằng `/exec`, không phải `/dev`) |
   | `lien_he_nhan` | Chữ trên nút đặt thiệp |
   | `lien_he_link` | Link Zalo/Messenger, vd `https://zalo.me/09xxxxxxxx`. Để trống = ẩn nút |

3. **Thiệp cưới → Kiểm tra cấu hình** → "Cấu hình OK".
4. **Thiệp cưới → Tạo dữ liệu demo** → 3 thiệp ảo (20 khách, 8 xác nhận, 10 lời chúc; số tài khoản giả).

## 5. Kiểm tra trên Google thật (B4)
Chạy lại `.\day-len.ps1`: cuối lệnh phải báo **"XONG, không có lỗi"**. Sau đó thử tay:

| # | Thử | Đạt khi |
|---|---|---|
| 1 | Mở link `/exec` trên máy tính, ở cửa sổ ẩn danh | Thấy kho mẫu có 3 ảnh, không đòi đăng nhập |
| 2 | Bấm "Xem thiệp mẫu" cả 3 mẫu | Mở được phong bì/cổng/máy chiếu, hiệu ứng chạy, ảnh và mã QR hiện |
| 3 | Gửi link thiệp demo qua **Zalo**, mở trên điện thoại (cả Android và iPhone nếu có) | Chữ không bị thu nhỏ, cuộn được, không tràn ngang |
| 4 | Mở 1 link riêng của khách (tab `Khach`, cột cuối) | Hiện đúng tên khách, form điền sẵn tên |
| 5 | Gửi 2 xác nhận và 2 lời chúc | Dòng mới nằm liền nhau trong tab `RSVP`, `LoiChuc` |
| 6 | Gửi lời chúc nội dung `=1+1` | Trong Sheet hiện đúng chữ `=1+1`, không phải số 2 |
| 7 | Bấm "Thêm vào lịch", "Sao chép liên kết", chia sẻ Zalo | Tải được file lịch; link chép ra là link `/exec?t=…` |
| 8 | Dán link `.mp3` vào ô nhạc của 1 thiệp demo, chờ 1 phút | Có nhạc sau khi bấm mở thiệp |
| 9 | Mở bằng trình duyệt đang đăng nhập 2 tài khoản Google | Mở được. Nếu lỗi: ghi lại màn hình gửi AI |
| 10 | Ghi lại thời gian từ lúc bấm link tới lúc thấy thiệp | Chỉ để biết, chưa có ngưỡng |

## 6. Làm thiệp cho 1 cặp đôi
1. **Thiệp cưới → 2. Tạo thiệp mới** → nhập mã thiệp (vd `nam-anh-2027`), tên cặp đôi, Gmail cặp đôi, mẫu. Script tạo Sheet riêng, cấp quyền sửa cho Gmail đó, thêm dòng ở tab `DangKy` (cột `bat` chưa tick = đang tắt).
2. Gửi link Sheet (cột `link_sheet`) cho cặp đôi. Cặp đôi:
   - Tab **ThongTin**: điền cột "Giá trị"; ô trống = không hiện. Ảnh: tải lên Google Drive → Chia sẻ "Bất kỳ ai có đường liên kết" → dán link.
   - Tab **ChuyenTinh**: mỗi dòng 1 mốc. Tab **Khach**: điền tên; mã và link mời riêng tự có sau tối đa 10 phút.
   - Mở **Link xem thử** (đầu tab ThongTin) để xem ngay. Không gửi link này cho khách.
3. Xong → tick `bat` ở tab `DangKy` → gửi link thiệp hoặc link riêng từng khách.
4. Theo dõi: tab **RSVP**, **LoiChuc** (tick cột "Ẩn" để ẩn 1 lời chúc). Nhận email khi có người xác nhận: ô "Email báo…" = Có.
5. Đổi mẫu: sửa cột `mau` (song-hy / vuon-hoa / dien-anh). Tắt thiệp: bỏ tick `bat`. Xoá: chọn dòng → **Thiệp cưới → Xoá thiệp** (Sheet vào Thùng rác 30 ngày).

## 7. Sửa code về sau
1. Sửa trong `public/` hoặc `backend/Code.gs` (không sửa trong `backend/dist/`, thư mục này tự tạo lại).
2. Xem thử tại máy: `npm run dev` → http://127.0.0.1:8788/macros/s/dev/exec (có sẵn 3 thiệp demo, dữ liệu giả lập).
3. `cd backend` → `.\day-len.ps1`. Lệnh tự kiểm thử trước, có lỗi thì dừng và **không** đẩy lên.
4. Lưu lên GitHub: `git add -A`, `git commit -m "…"`, `git push` → GitHub tự chạy kiểm thử (tab Actions).
5. Sửa giao diện mẫu thì chụp lại ảnh kho mẫu: `npx playwright install chromium` (1 lần) → `npm run chup-mau` → đẩy lại.

**Quay về bản trước:** Apps Script → **Triển khai → Quản lý các lần triển khai** → ✏ → chọn phiên bản cũ → Triển khai.

## 8. Giới hạn & lưu ý
- **Gửi link qua Zalo/Facebook không có ảnh xem trước** và **đầu trang có thanh cảnh báo của Google**: giới hạn của Apps Script, không tắt được.
- Nội dung sửa trong Sheet hiện trên thiệp sau tối đa khoảng 1 phút; link xem thử thấy ngay.
- Tài khoản Google thường: tối đa 30 lượt xử lý cùng lúc, email 100 người nhận/ngày, tạo 250 Sheet/ngày. Nên gửi link theo từng nhóm khách, tránh gửi hàng trăm người cùng một phút.
- Chống spam: ô bẫy bot, 120 lần gửi/giờ/thiệp, bỏ nội dung trùng trong 10 phút, chặn lời chúc có link. Không giới hạn được theo từng máy.
- Ảnh Drive hiển thị qua `drive.google.com/thumbnail`, không phải API chính thức; nếu Google đổi, sửa hàm `W.imgUrl` ở `public/js/core.js`.
- **Bảo mật khi sửa `Code.gs`:** hàm mới phải có tên kết thúc bằng `_`, nếu không người lạ gọi được từ trang web. Kiểm thử tự báo lỗi nếu quên.

## 9. Sự cố thường gặp
| Hiện tượng | Cách xử lý |
|---|---|
| Mở link bị đòi đăng nhập Google | Quản lý các lần triển khai → ✏ → *Ai có quyền truy cập*: Bất kỳ ai |
| Lệnh báo "User has not enabled the Apps Script API" | Làm mục 1.2, chờ vài phút |
| Lệnh báo chưa đăng nhập / hết hạn | `npx @google/clasp@2.4.2 login` lại |
| "Chưa điền web_url ở tab CauHinh" | Làm mục 4.2 |
| Thiệp báo "chưa được mở hoặc đã tắt" | Tick `bat`, chờ tối đa 1 phút (hoặc dùng link xem thử) |
| Khách mới chưa có link | Chờ 10 phút hoặc **Thiệp cưới → Cập nhật mã + link ngay** |
| Đổi link web (lỡ triển khai mới) | Sửa `web_url` và `deploymentId` → **Cập nhật mã + link ngay** → gửi lại link cho khách |
| Ảnh không hiện | File Drive chưa chia sẻ "Bất kỳ ai có đường liên kết" |
| Lỗi khác | Xem tab `NhatKy` (dòng `loi`) |
