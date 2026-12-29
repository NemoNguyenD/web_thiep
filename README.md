# Thiệp cưới online v6
Web thiệp mời cưới nhiều cặp đôi, 0 đồng, chỉ dùng **Google Apps Script** (web + xử lý) và **Google Sheet** (1 Sheet quản trị, mỗi cặp đôi 1 Sheet riêng).

- 3 mẫu: Song Hỷ, Vườn Hoa, Điện Ảnh (`public/mau/<mẫu>/v1.html`), logic chung `public/js/core.js`
- Link sau `/exec`: thiệp `?t=<mã>` · khách riêng `&k=<mã khách>` · xem thử `&xt=…`
- Khách: xác nhận tham dự, lời chúc, QR mừng cưới (VietQR), thêm vào lịch (.ics), chỉ đường Google Maps, âm lịch, đếm ngược, nhạc

| Thư mục | Nội dung |
|---|---|
| `public/` | Mã nguồn giao diện (sửa ở đây) |
| `backend/` | `Code.gs`, `appsscript.json`, `day-len.ps1` (đẩy lên Google bằng 1 lệnh); `dist/` tự tạo |
| `scripts/` | `build-gas.mjs` (gộp file), `check.mjs`, `health-check.mjs`, `chup-mau.mjs` (chụp ảnh kho mẫu) |
| `tests/` | Giả lập Apps Script, kiểm thử backend + bảo mật, Playwright |
| `docs/` | Hướng dẫn |

Chạy thử tại máy: `npm ci` → `npm run dev` → http://127.0.0.1:8788/macros/s/dev/exec (có sẵn 3 thiệp demo).
Kiểm thử: `npx playwright install chromium` (1 lần) → `npm test`.

**Quy tắc bảo mật:** hàm mới trong `Code.gs` phải có tên kết thúc bằng `_`; nếu không, bất kỳ ai mở thiệp cũng gọi được.

**Triển khai từng bước:** [docs/trien-khai.md](docs/trien-khai.md) · Bản cũ dùng Cloudflare: tag `v5-cloudflare`
