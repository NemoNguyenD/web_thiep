/* Dữ liệu MẪU để xem thử các mẫu thiệp (kho mẫu, "Xem mẫu"). Thiệp thật lấy dữ liệu từ server. */
const DEMO={
  bride:"Minh Anh", groom:"Hoàng Nam",
  brideFull:"Nguyễn Minh Anh", groomFull:"Trần Hoàng Nam",
  brideParents:{father:"Ông Nguyễn Văn An", mother:"Bà Lê Thị Bình", address:"12 Lê Lợi, Quận 1, TP.HCM"},
  groomParents:{father:"Ông Trần Văn Cường", mother:"Bà Phạm Thị Dung", address:"45 Hai Bà Trưng, Quận 3, TP.HCM"},
  dateISO:"2027-03-20T17:30:00", time:"17:30, Chủ Nhật",
  lunarText:"", /* để trống = tự tính âm lịch từ dateISO */
  /* Các lễ gia tiên */
  ceremonies:[
    {title:"Lễ Vu Quy", side:"Nhà gái", time:"08:00", dateISO:"2027-03-20", place:"Tư gia nhà gái", address:"12 Lê Lợi, Quận 1, TP.HCM"},
    {title:"Lễ Thành Hôn", side:"Nhà trai", time:"10:30", dateISO:"2027-03-20", place:"Tư gia nhà trai", address:"45 Hai Bà Trưng, Quận 3, TP.HCM"}
  ],
  /* Tiệc cưới + lịch trình */
  venue:"Trung tâm tiệc cưới Hoa Sen", address:"Quận 1, TP.HCM", partyTime:"17:30",
  mapUrl:"https://maps.google.com/?q=Trung+tam+tiec+cuoi+Hoa+Sen+Quan+1",
  mapEmbed:"", /* trống = tự nhúng bản đồ theo venue + address */
  schedule:[
    {time:"17:00", text:"Đón khách"},
    {time:"18:00", text:"Làm lễ"},
    {time:"18:30", text:"Khai tiệc"},
    {time:"20:30", text:"Chụp ảnh lưu niệm"}
  ],
  story:[
    {year:"2019", title:"Lần đầu gặp", text:"Một chiều mưa ở thư viện, hai người cùng với tay lấy một cuốn sách."},
    {year:"2021", title:"Chính thức hẹn hò", text:"Chuyến Đà Lạt đầu tiên và những tách cà phê nóng."},
    {year:"2025", title:"Lời cầu hôn", text:"Bên bờ biển Nha Trang, dưới ánh hoàng hôn."},
    {year:"2026", title:"Về chung một nhà", text:"Và hôm nay, chúng mình muốn chia sẻ niềm vui ấy cùng bạn."}
  ],
  quote:"Yêu là cùng nhau nhìn về một hướng.",
  music:"", /* dán link .mp3 nhạc nền */
  /* Mừng cưới: mã ngân hàng theo VietQR (970436 = Vietcombank) — thay số thật */
  gifts:[
    {side:"Chú rể", bank:"970436", bankName:"Vietcombank", account:"0123456789", name:"TRAN HOANG NAM"},
    {side:"Cô dâu", bank:"970436", bankName:"Vietcombank", account:"9876543210", name:"NGUYEN MINH ANH"}
  ],
  /* ẢNH MẪU miễn phí từ Unsplash (giấy phép Unsplash) — thay bằng ảnh cưới thật */
  photos:[
    "https://images.unsplash.com/photo-1519741414274-5b1ee71137fa?w=900&q=70&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1646325311277-0c35409fdd57?w=900&q=70&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1629687465588-894090aea629?w=900&q=70&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1606490208247-b65be3d94cd1?w=900&q=70&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1759271493839-be0cf1d86537?w=900&q=70&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1519741414274-5b1ee71137fa?w=920&q=70&auto=format&fit=crop&crop=faces"
  ],
  bridePhoto:"https://images.unsplash.com/photo-1646325311277-0c35409fdd57?w=700&q=70&auto=format&fit=crop",
  groomPhoto:"https://images.unsplash.com/photo-1606490208247-b65be3d94cd1?w=700&q=70&auto=format&fit=crop",
  coverPhoto:"https://images.unsplash.com/photo-1759271493839-be0cf1d86537?w=1600&q=72&auto=format&fit=crop",
};
