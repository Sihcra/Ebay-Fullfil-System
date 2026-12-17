# Kế hoạch: Hệ thống fulfill eBay → Mango

**Độ phức tạp**: Lớn (6 giai đoạn, làm lần lượt)
**Trạng thái**: chờ duyệt

## Yêu cầu (đã chốt khi hỏi đáp)

- Một người dùng, chạy trên máy local, không phân quyền.
- Đơn eBay **lấy từ các file Google Sheet** (mỗi store một file, bạn gửi sau). Không dùng API eBay.
- Đọc/ghi sheet bằng **service account** Google (share sheet cho email robot một lần).
- Dữ liệu được kéo về **database trên máy**; sheet chỉ là nguồn vào và nơi ghi tracking.
- Design cũ tra trong tab **ITEM** theo **item number** (khác order number). Design mới: làm sau.
- SKU Mango tra theo bảng **SizeTT** (màu + size → SKU), ưu tiên line **FASTUS**.
- `production_config` (khổ lớn/thường) bạn tự chỉnh trên giao diện.
- Bản đầu: **xuất CSV đúng 35 cột Sheet26**, mỗi sản phẩm một dòng. Đẩy đơn qua API Mango làm sau.
- Trạng thái: Mới → Thiếu design / Thiếu SKU → Sẵn sàng → Đã xuất CSV → Có tracking → Đã ghi sheet. Không xuất trùng, trừ khi bấm Xuất lại.
- Tracking ghi vào sheet và hiện trên hệ thống; nhân viên tự cập nhật lên eBay.

## Mẫu code đang có (để làm theo)

| Loại | Nguồn | Mẫu |
|---|---|---|
| Trang | `web/src/app/designs/page.tsx` | Server component, `PageHeader` + `DataTable` |
| Bảng tương tác | `web/src/app/orders/OrdersTable.tsx` | Client component, lọc bằng `useState` |
| Dữ liệu | `web/src/lib/mock.ts` | Kiểu `Order`, `Design`, `SkuRow`, nhãn trạng thái. Sẽ thay bằng truy vấn database |
| Xử lý lỗi, log, test | chưa có | Chưa có code nào để làm theo. Kế hoạch đề xuất bên dưới |

## Lựa chọn kỹ thuật

- **Database**: SQLite qua `node:sqlite` có sẵn trong Node 24, không cần cài thêm. File `web/data/app.db`, không đưa lên git.
- **Google Sheets**: thư viện `google-auth-library` để ký bằng service account, gọi Sheets REST API bằng `fetch`.
- **CSV**: tự ghi (escape dấu phẩy, ngoặc kép, xuống dòng), không thêm thư viện.
- **Bí mật**: `web/.env.local` chứa đường dẫn file JSON service account và `MANGO_API_KEY`. Không commit.
- **Test**: `node --test` cho các hàm thuần (map SKU, tra design, tạo CSV, tính trạng thái).
- **Lỗi**: hàm server trả `{ ok: false, error }` cho giao diện hiện thông báo. Không nuốt lỗi.

## Giai đoạn

### 1. Nền dữ liệu
- Tạo `web/src/lib/db.ts`: mở SQLite, tạo bảng `sheet_sources`, `orders` (khóa: order_id + item_number + dòng), `designs`, `sku_map`, `exports`, `export_items`.
- Thêm `web/data/` và `.env.local` vào `.gitignore`.
- **Kiểm tra**: script tạo database rỗng, `npm run build` qua.

### 2. Kết nối Google Sheet và nhập dữ liệu
- `web/src/lib/sheets.ts`: đọc/ghi một vùng sheet bằng service account.
- Trang Cài đặt: thêm/xóa link sheet store, nút kiểm tra kết nối.
- Nhập một lần tab **ITEM** vào `designs`, tab **SizeTT** vào `sku_map`.
- Nút **Kéo đơn từ sheet**: đọc từng file store, thêm đơn mới, không ghi đè đơn đã có.
- **Cần bạn**: gửi file sheet đơn của từng store để tôi khớp cột.
- **Kiểm tra**: kéo đơn từ một sheet thật, số dòng khớp.

### 3. Ghép đơn (design + SKU + trạng thái)
- `web/src/lib/match.ts`: tra design theo item number, tra SKU theo màu + size, tính trạng thái.
- Trang Đơn hàng dùng dữ liệu thật. Cho sửa SKU, `production_config`, link design trên từng đơn.
- Trang Design và Bảng SKU: thêm, sửa, tìm.
- **Kiểm tra**: test cho `match.ts` (có design, thiếu design, màu viết hoa/thường, size 2XL/XXL).

### 4. Xuất CSV cho Mango
- `web/src/lib/csv.ts`: tạo CSV 35 cột đúng thứ tự Sheet26.
- Nút Xuất CSV (đơn đã chọn hoặc tất cả đơn Sẵn sàng), lưu lịch sử, tải lại file cũ, Xuất lại.
- **Kiểm tra**: test so tiêu đề với 35 cột Sheet26; mở file bằng Excel/Sheets; thử upload một file nhỏ lên Mango.

### 5. Tracking
- Lấy tracking từ Mango bằng `GET /api/public/v1/orders` (máy local không nhận được webhook nên hỏi định kỳ hoặc bấm nút).
- Ghi tracking ngược vào cột Tracking của file sheet store; trạng thái Đã ghi sheet.
- **Cần bạn**: API key Mango; xác nhận đơn upload bằng CSV có tra được qua API không.
- **Kiểm tra**: một đơn đã ship có tracking hiện trên hệ thống và trong sheet.

### 6. Đẩy đơn qua API Mango (sau)
- `POST /api/public/v1/orders` với `print_files` là link Drive, line FASTUS, `shipping_method: standard`.
- Xử lý lỗi nghiệp vụ Mango (HTTP 200 + `status: false`), giới hạn 10 request/giây.

## Rủi ro

| Rủi ro | Mức | Cách giảm |
|---|---|---|
| Cột các file sheet store khác nhau | Cao | Cấu hình map cột cho từng file ở trang Cài đặt |
| Màu/size trên eBay viết không đồng nhất (Black/BLACK, 2XL/XXL) | Cao | Chuẩn hóa trước khi tra; đơn không khớp hiện "Thiếu SKU" để sửa tay |
| Link Drive chưa share "Anyone with the link" | Trung bình | Cảnh báo khi xuất; kiểm tra link trước khi xuất |
| Đơn upload bằng CSV không lấy được tracking qua API | Trung bình | Thử ở giai đoạn 5; nếu không được thì nhập tracking từ file Mango xuất ra |
| Dữ liệu khách (tên, địa chỉ) nằm trên máy | Trung bình | Database và `.env` không lên git; repo GitHub để private |

## Hoàn thành khi
- [ ] Kéo đơn từ sheet store, tự ghép design và SKU
- [ ] Xuất CSV upload được lên Mango
- [ ] Tracking về sheet
- [ ] Test các hàm ghép và CSV qua, build qua
