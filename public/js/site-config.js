/* Cấu hình chung của web (v5) — sửa phần "contact" cho đúng thông tin của bạn */
const SITE={
  name:'Thiệp Cưới',
  api:'/api',                                           // Cloudflare Function chuyển tiếp tới Google Apps Script
  contact:{label:'Nhắn Zalo đặt thiệp', url:'https://zalo.me/0000000000'},   // nút "Đặt thiệp": Zalo / Messenger / mailto:
  demoPrefix:'demo-'                                    // thiệp demo: /thiep/demo-<mã mẫu> (tạo bằng menu "Tạo dữ liệu demo")
};
