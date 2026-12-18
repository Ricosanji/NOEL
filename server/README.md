# Bầu Trời Của Hai Ta – Hướng Dẫn Chạy Máy Chủ Đồng Bộ & Triển Khai

Máy chủ Socket.IO gọn nhẹ dùng cho trò chơi **"Chạm Cùng Lúc"** (đồng bộ 2 người chơi trong ngưỡng `300 mili-giây` qua mã phòng 4 số hoặc đường dẫn mời `?room=XXXX`).

---

## 1. Chạy thử trên máy cá nhân (Local)

### Bước 1: Chạy Socket.IO Server
```bash
cd server
npm install
npm start
```
Server mặc định chạy ở `http://localhost:3001` (kiểm tra nhanh tại `http://localhost:3001/health`).

### Bước 2: Chạy Frontend Vite
Mở một terminal khác ở thư mục gốc `aurora-noel`:
```bash
npm install
npm run dev
```
Nếu chạy trên LAN cho 2 điện thoại cùng Wi-Fi, tạo file `.env` ở thư mục gốc `aurora-noel`:
```env
VITE_SOCKET_URL=http://<IP_LAN_MAY_TINH>:3001
```

---

## 2. Deploy Server (Render / Railway / Fly.io)

### Cách nhanh nhất với Render (Free Web Service)
1. Đẩy thư mục `aurora-noel` lên GitHub.
2. Trên [Render](https://render.com) -> **New +** -> **Web Service** -> chọn repo.
3. Cấu hình:
   - **Root Directory**: `server`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Environment Variables**:
     - `CORS_ORIGIN`: URL frontend sau khi deploy (ví dụ `https://aurora-noel.vercel.app`, hoặc `*` khi đang thử nghiệm)
4. Deploy xong bạn sẽ có URL dạng `https://aurora-noel-server.onrender.com`.

*(Tương tự trên **Railway**: chọn Root Directory `server`, start command `npm start`, Railway tự cấp biến `PORT`.)*

---

## 3. Deploy Frontend (Vercel / Netlify / Cloudflare Pages)

1. Build Command: `npm run build`
2. Output Directory: `dist`
3. Thêm biến môi trường trước khi build:
   - `VITE_SOCKET_URL=https://aurora-noel-server.onrender.com`
4. Lưu ý: Nếu server chưa chạy hoặc người kia đang offline, game **"Chạm Cùng Lúc"** vẫn có sẵn nút **"Chơi 1 mình (Bạn đồng hành AI)"** để trải nghiệm trọn vẹn bất cứ lúc nào.
