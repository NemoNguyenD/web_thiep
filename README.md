# Thiệp cưới online v5
Web thiệp mời cưới nhiều cặp đôi, 0 đồng: **Cloudflare Pages** (web + Functions) · **Google Apps Script** (API) · **Google Sheet** (admin 1 Sheet master, mỗi cặp đôi 1 Sheet riêng).

- 3 mẫu: Song Hỷ, Vườn Hoa, Điện Ảnh (`public/mau/<mẫu>/v1.html`), logic chung `public/js/core.js`
- Thiệp: `/thiep/<mã>` · link riêng khách: `/thiep/<mã>/k/<mã khách>` · xem thử: `?xt=…`
- Khách: xác nhận tham dự, lời chúc, QR mừng cưới (VietQR), thêm vào lịch (.ics), chỉ đường Google Maps, âm lịch, đếm ngược, nhạc
- Chống spam: ô bẫy bot, giới hạn theo IP (Cloudflare) + theo thiệp (GAS), bỏ trùng, chặn link
- CI/CD: nhánh `Test` (bản thử) / `main` (bản chính); GitHub Actions: kiểm tra cú pháp + backend + Playwright; kiểm tra sau deploy

| Thư mục | Nội dung |
|---|---|
| `public/` | Web tĩnh (Cloudflare Pages output) |
| `functions/`, `lib/` | Cloudflare Pages Functions: `/api`, `/thiep/*` |
| `backend/` | `Code.gs` + `appsscript.json` (GAS), `day-len.ps1` (đẩy GAS bằng clasp) |
| `tests/` | Giả lập GAS (`gas-shim.mjs`), máy chủ thử (`dev-server.mjs`), kiểm thử backend + Playwright |
| `scripts/` | `check.mjs`, `build-version.mjs` (lệnh build Cloudflare), `health-check.mjs` |
| `.github/workflows/` | `ci.yml`, `sau-deploy.yml` |

Chạy thử tại máy: `npm ci` → `npx playwright install chromium` → `npm test` → `npm run dev` (http://127.0.0.1:8788, có sẵn 3 thiệp demo).

**Triển khai từng bước:** [docs/trien-khai.md](docs/trien-khai.md)
