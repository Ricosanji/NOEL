# Bầu Trời Của Hai Ta – Trải Nghiệm Giáng Sinh 3D

Trải nghiệm trò chơi & thiệp Giáng Sinh 3D ưu tiên màn hình dọc trên di động, xây dựng bằng **Vite + Three.js (WebGL2) + GSAP + Howler + Socket.IO**.

---

## 1. Cá nhân hóa món quà trong `src/config.js`

Mở tệp [`src/config.js`](src/config.js) để chỉnh sửa toàn bộ nội dung dành riêng cho người thương:

1. **Tên người nhận (`NAME`)**
   ```js
   NAME: 'Linh',
   ```
   Hệ thống tự động bỏ dấu tiếng Việt để ghép thành **chòm sao mang tên người thương** phía trên cực quang.

2. **Lời chúc viết tay (`MESSAGE`)**
   ```js
   MESSAGE: 'Giữa đêm đông lấp lánh cực quang...',
   ```
   Nội dung này hiện ở màn mở đầu, trang viết tay trên **Thiệp Sách Pop-Up 3D**, và khi lưu thiệp thành ảnh chia sẻ.

3. **Ngày giờ & địa điểm kỷ niệm (`ANNIVERSARY_DATE`, `LOCATION`)**
   ```js
   ANNIVERSARY_DATE: '2024-12-24T21:00:00+07:00',
   LOCATION: { lat: 21.0285, lon: 105.8542, label: 'Hà Nội' },
   ```
   Thuật toán thiên văn tính toán vị trí các ngôi sao sáng thật (`BRIGHT_STARS`) theo đúng ngày giờ và tọa độ này.

4. **Ảnh kỷ niệm trên Cây Thông 3D (`PHOTOS`)**
   - Tạo thư mục `public/photos/` và đặt ảnh của hai người vào đó (`01.jpg`, `02.jpg`, ...).
   - Khai báo trong `src/config.js`:
     ```js
     PHOTOS: [
       { url: '/photos/01.jpg', caption: 'Đêm Giáng Sinh đầu tiên', date: '24.12.2024' },
       { url: '/photos/02.jpg', caption: 'Chuyến đi Đà Lạt', date: '15.01.2025' }
     ],
     ```
   - *(Nếu để rỗng `[]`, hệ thống tự sinh 6 quả châu kỷ niệm sao trời để không bao giờ bị lỗi thiếu ảnh.)*

5. **Giọng nói ghi âm (`VOICE_URL`)**
   - Đặt file ghi âm `.mp3` hoặc `.m4a` vào `public/audio/wish.mp3`.
   - Khai báo:
     ```js
     VOICE_URL: '/audio/wish.mp3',
     ```
   - *(Lưu ý: nếu lưu file ở domain khác, server cần bật header CORS để WebAudio `AnalyserNode` vẽ sóng âm cực quang.)*

6. **Câu đố tình yêu (`LOVE_QUIZ`), Lịch Advent 24 ngày (`ADVENT_GIFTS`) & Bí mật Mặt Trăng (`MOON_EASTER_EGG`)**
   - Chỉnh sửa trực tiếp câu hỏi, 4 đáp án, `correctIndex` và lời nhắn bí mật trong `src/config.js`.

---

## 2. Tính năng & Mini-Game nổi bật

- **Hub Quả Cầu Tuyết 3D**: Làng tuyết low-poly, hồ băng phản chiếu cực quang, sương thể tích, tuyết 3 lớp instancing, nghiêng máy parallax, lắc máy gọi bão tuyết.
- **5 Mini-Game Đèn Lồng (3 mức độ, chấm 1–3 sao)** + **Boss Cuối**:
  1. *Cửa Sổ Sương Giá* (lau kính shader, gió thổi lệch nét, khắc tên/trái tim cuối màn).
  2. *Thổi Nến Cực Quang* (cảm biến hơi thở Mic + fallback giữ nút).
  3. *Trượt Tuyết Dưới Cực Quang* (runner 3D đồng bộ nhịp nhạc + Boss Tuyết Lở).
  4. *Chạm Cùng Lúc* (real-time 2 người `300ms` qua Socket.IO + chế độ Bạn đồng hành AI).
  5. *Pha Lê Giai Điệu* (WebAudio tự sinh nhạc Noel, xếp hạng S/A/B/C + ngân nga Mic bằng Autocorrelation).
  6. *Boss cuối: Bóng Đêm Giáng Sinh* (3 giai đoạn đạn hình bông tuyết/hoa + màn Pháo Hoa Cực Quang).
- **Góc Kỷ Niệm (Hộp Quà 🎁)**: Lịch Advent 24 ngày (mở theo ngày thật + đếm ngược 24/12 + nút Mở thử), Cây Thông Quả Châu Ảnh 3D, Thiệp 3D Pop-Up (lưu thành ảnh), Hộp Quà Giọng Nói, Câu Đố Tình Yêu, Màn Kết Bầu Trời & **Easter Egg giữ 5 giây lên Mặt Trăng**.

---

## 3. Chạy thử & Build bản tĩnh Deploy

### Chạy Local
```bash
# 1. Cài & chạy Frontend
npm install
npm run dev

# 2. (Tùy chọn) Chạy Server Socket.IO cho Game IV Online 2 người
cd server
npm install
npm start
```

### Build bản tĩnh & Deploy Vercel / Netlify
```bash
npm run build
```
Thư mục xuất ra là `dist/`. Dự án đã cấu hình sẵn `vercel.json` và `netlify.toml`:
- **Vercel**: Import repo -> Framework Preset: `Vite`, Build Command: `npm run build`, Output Directory: `dist`.
- **Netlify**: Import repo -> Tự đọc `netlify.toml`.
- Nếu có dùng server real-time (deploy thư mục `server/` lên **Render** hoặc **Railway**), thêm biến môi trường:
  `VITE_SOCKET_URL=https://<ten-server-cua-ban>`

---

## 4. Checklist kiểm thử trên iOS Safari & Android Chrome

- **HTTPS bắt buộc khi lên mạng**: iOS Safari và Android Chrome chỉ cho phép bật **Gyroscope (`DeviceOrientationEvent`)** và **Microphone (`getUserMedia`)** trên `https://` (hoặc `localhost`).
- **Màn hình tai thỏ / Dynamic Island**: Giao diện đã bọc `env(safe-area-inset-top / bottom / left / right)` và `100dvh`, vùng chạm tối thiểu `>= 48px`.
- **Cài đặt mượt pin / Giảm hiệu ứng**: Tự động hạ chất lượng theo khung hình thực tế (`QualityManager`), hoặc người dùng có thể bật thủ công **"Tắt / giảm hiệu ứng"** trong menu Hộp Quà 🎁.
