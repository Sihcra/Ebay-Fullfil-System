# Fulfill eBay → Mango

Ứng dụng chạy trên máy (local): lấy đơn eBay từ Google Sheet, ghép design và SKU, xuất CSV cho Mango. Kế hoạch: `../docs/plan.md`.

## Chạy trên máy mới

Cần Node.js 24 trở lên.

```
cd web
npm install
npm run seed        # tạo database với dữ liệu mẫu (chỉ chạy khi database còn trống)
npm run dev -- -p 3100
```

Mở http://localhost:3100.

## Cho nhân viên dùng qua mạng LAN

```
npm run lan         # build rồi chạy bản production ở cổng 3100, mở cho cả mạng LAN
```

Lần đầu, mở PowerShell bằng quyền Administrator và cho phép cổng 3100 (chỉ máy trong cùng mạng LAN):

```
New-NetFirewallRule -DisplayName "Fulfill eBay app (TCP 3100, LAN only)" -Direction Inbound -Protocol TCP -LocalPort 3100 -RemoteAddress LocalSubnet -Action Allow -Profile Any
```

Nhân viên mở `http://<IP máy này>:3100`. App chưa có đăng nhập: ai trong mạng LAN cũng xem và sửa được đơn.

## Lệnh khác

- `npm test`: chạy test cho phần ghép đơn và tạo CSV
- `npm run lint`, `npm run build`

## Không đưa lên git

- `data/`: database SQLite (sẽ chứa dữ liệu khách)
- `secrets/`: file khóa service account Google
- `.env*`: API key Mango và cấu hình khác

Mỗi máy có database riêng. Đơn thật sẽ kéo lại từ Google Sheet nên không cần chép database giữa các máy.
