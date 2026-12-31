# Quản lý tiệm giặt — Giặt Là Cô Ba

Phần mềm web nội bộ giúp nhân viên quầy tạo phiếu giặt, tính tiền tự động, theo dõi trạng thái xử lý và xem doanh thu trong ngày cho tiệm **Giặt Là Cô Ba**.

## Yêu cầu hệ thống

- **Node.js >= 22.13** (sử dụng mô-đun `node:sqlite` tích hợp sẵn).

## Cách chạy

```bash
npm install
npm run build
npm start
```

Mở trình duyệt tại: `http://localhost:4310`

- Chế độ phát triển giao diện (Vite dev server cổng `4311`, proxy `/api` sang cổng `4310`):
  ```bash
  npm run dev
  ```
- Chạy kiểm thử tự động:
  ```bash
  npm test
  ```

### Biến môi trường

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `PORT` | `4310` | Cổng HTTP của máy chủ |
| `DB_PATH` | `./shop.db` | Đường dẫn tệp cơ sở dữ liệu SQLite |

## Chức năng & Quy tắc tính giá

- **Nhập phiếu mới:** tên khách, số điện thoại (10 số, bắt đầu bằng `0`), loại dịch vụ, số kg (`> 0` và `<= 100`), tùy chọn **Giặt gấp**.
- **Bảng giá:**
  - Giặt (`wash`): `15.000 đ/kg`
  - Giặt sấy (`wash_dry`): `20.000 đ/kg`
  - Giặt ủi (`wash_iron`): `30.000 đ/kg`
- **Giảm giá:** giảm **10%** cho đơn từ **5 kg** trở lên (`weight >= 5`).
- **Giặt gấp:** cộng thêm **30%** sau khi đã áp dụng giảm giá (nếu có), hẹn trả **trong ngày** (phiếu thường hẹn trả sau **2 ngày**), hiển thị nhãn **GẤP** trên danh sách.
- **Vòng đời trạng thái phiếu:**
  - `received` (Mới nhận) → `washing` (Đang giặt) → `ready` (Chờ trả) → `delivered` (Đã trả)
  - `received` (Mới nhận) → `cancelled` (Đã huỷ)
- **Tìm kiếm & lọc:** tìm theo tên khách hoặc số điện thoại, lọc theo trạng thái.
- **Báo cáo ngày:** hiển thị số phiếu đã trả và doanh thu theo ngày (`GET /api/report?date=YYYY-MM-DD`).

## API chính

- `GET /api/orders?q=&status=` — Danh sách phiếu giặt.
- `POST /api/orders` — Tạo phiếu mới (`customer`, `phone`, `service`, `weight`, `express` tùy chọn mặc định `false`).
- `POST /api/orders/:id/status` — Chuyển trạng thái phiếu (`{ "status": "washing" | "ready" | "delivered" | "cancelled" }`).
- `GET /api/report?date=YYYY-MM-DD` — Báo cáo số phiếu đã trả và doanh thu trong ngày.

## Dữ liệu

Dữ liệu được lưu trong cơ sở dữ liệu SQLite tại `shop.db` (hoặc theo biến `DB_PATH`). Khi khởi động lần đầu trên cơ sở dữ liệu trống, hệ thống tự tạo bảng `orders` và 4 phiếu mẫu. Khi nâng cấp từ phiên bản cũ chưa có cột `express`, máy chủ tự động bổ sung cột với giá trị mặc định `0` (`false`) và giữ nguyên toàn bộ dữ liệu cũ.

## Tài liệu bàn giao

- Tài liệu bàn giao chi tiết: [`docs/handover.md`](docs/handover.md)
- Nhật ký giao việc AI: [`docs/delegation-log.md`](docs/delegation-log.md)
- Bằng chứng ảnh chụp: [`docs/evidence/`](docs/evidence/)
