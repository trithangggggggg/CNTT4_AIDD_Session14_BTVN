# Tài liệu bàn giao: Giặt Là Cô Ba

Người bàn giao: Trí Thắng (trithangggggggg - CNTT4)                     Ngày: 31/12/2026

## App làm gì

Ứng dụng web quản lý phiếu giặt cho tiệm **Giặt Là Cô Ba**, cho phép nhân viên quầy:
- Tạo phiếu giặt mới với tên khách, số điện thoại (10 số, bắt đầu bằng `0`), loại dịch vụ (`wash` — Giặt 15.000 đ/kg, `wash_dry` — Giặt sấy 20.000 đ/kg, `wash_iron` — Giặt ủi 30.000 đ/kg), số kg (`> 0` và `<= 100`) và tùy chọn **Giặt gấp** (`+30%` sau giảm giá, hẹn trả trong ngày).
- Tự động giảm **10%** cho đơn từ **5 kg** trở lên; hiển thị tạm tính khớp chính xác với số tiền lưu trên máy chủ.
- Tìm kiếm phiếu theo tên khách hoặc số điện thoại, lọc theo trạng thái.
- Chuyển trạng thái phiếu theo vòng đời quy định và xem báo cáo số phiếu đã trả cùng doanh thu trong ngày.

## Cách chạy và kiểm

Yêu cầu **Node.js >= 22.13** (dùng `node:sqlite` tích hợp sẵn).

```bash
npm install
npm run build
npm start
```

- Truy cập ứng dụng tại: `http://localhost:4310` (mặc định).
- Biến môi trường hỗ trợ:
  - `PORT`: cổng chạy máy chủ (mặc định `4310`).
  - `DB_PATH`: đường dẫn tệp SQLite (mặc định `./shop.db`).
- Chế độ phát triển giao diện (Vite dev server cổng `4311`, proxy `/api` về `4310`): `npm run dev`.
- Chạy bộ kiểm thử tự động: `npm test` (chạy `node --test`).

## Sơ đồ

```mermaid
flowchart LR
    subgraph Client["Giao diện Web (React + Vite - dist/)"]
        UI["src/App.jsx\nForm tạo phiếu, lọc, chuyển trạng thái"]
        PriceUI["src/pricing.js\ncalculateOrderTotal()"]
        UI --> PriceUI
    end

    subgraph Server["Máy chủ Node.js (server.js - cổng 4310)"]
        API["HTTP API\nGET/POST /api/orders\nPOST /api/orders/:id/status\nGET /api/report"]
        PriceBE["src/pricing.js\ncalculateOrderTotal()"]
        Static["Phục vụ tệp tĩnh dist/"]
        API --> PriceBE
    end

    subgraph DB["Cơ sở dữ liệu SQLite (shop.db / DB_PATH)"]
        Orders[("Bảng orders\nid, customer, phone, service, weight,\ntotal, status, received_date,\npickup_date, delivered_date, express")]
    end

    UI -- "fetch /api/*" --> API
    API -- "DatabaseSync (node:sqlite)" --> Orders
    Client -. "GET / (HTML/JS/CSS)" .-> Static
```

Vòng đời một phiếu giặt:

```mermaid
stateDiagram-v2
    [*] --> received: Tạo phiếu (POST /api/orders)
    received --> washing: Chuyển "Đang giặt"
    received --> cancelled: Bấm "Huỷ" (chỉ khi mới nhận)
    washing --> ready: Chuyển "Chờ trả"
    ready --> delivered: Chuyển "Đã trả" (ghi delivered_date)
    delivered --> [*]
    cancelled --> [*]
```

Ba điều agent giải thích mà tôi đã tự đối chiếu:

| Điều agent nói | Tôi kiểm bằng cách | Đúng hay sai |
|---|---|---|
| Máy chủ chạy ở cổng `4310` (không phải `3000` như README) và lưu dữ liệu vào `shop.db` bằng `node:sqlite`. | Chạy `npm run build` rồi `npm start`, terminal in `Dang chay o http://localhost:4310`, thư mục dự án sinh ra tệp `shop.db` (không có `data.json`). | Đúng |
| Một phiếu giặt có 5 trạng thái (`Mới nhận`, `Đang giặt`, `Chờ trả`, `Đã trả`, `Đã huỷ`) và chỉ huỷ được ở trạng thái `Mới nhận`. | Mở `http://localhost:4310`, kiểm tra dropdown lọc trạng thái có đủ 5 mục; xem thẻ `#4 Chị Hạnh` (Mới nhận) có nút `Huỷ`, còn `#3 Bác Tâm` (Đang giặt) không có nút `Huỷ`. | Đúng |
| Khi nhập 5 kg Giặt sấy, giao diện tính 90.000 đ còn máy chủ lưu 100.000 đ do `server.js:58` dùng `weight > 5` thay vì `>= 5`. | Nhập trực tiếp trên web phiếu `Chị Lan`, 5 kg `Giặt sấy`: màn hình hiện `Tạm tính: 90.000 đ`, bấm lưu thì thông báo `Đã lưu phiếu #5, thành tiền 100.000 đ` (chụp ảnh tại `docs/evidence/`). | Đúng |

## README cũ sai ở đâu

So với mã nguồn và ứng dụng đang chạy ở commit gốc `e4b4927`:
1. **Lệnh chạy sai và thiếu bước build** (`README.md:7-8`): ghi `npm run server`, nhưng `package.json:5-9` không có script `server` mà dùng `npm run build` rồi `npm start` (nếu chưa build sẽ trả lỗi 404 tại `server.js:126-127`).
2. **Sai cổng truy cập** (`README.md:10`): ghi `http://localhost:3000`, nhưng `server.js:9` chạy mặc định ở cổng `4310`.
3. **Sai ngưỡng giảm giá 10%** (`README.md:15`): ghi "Giam 10% cho don tu 10 kg", thực tế bảng giá ở quầy và `src/App.jsx:27` giảm từ **5 kg** (`w >= 5`), còn `server.js:58` ban đầu viết nhầm `weight > 5`.
4. **Thiếu trạng thái vòng đời phiếu** (`README.md:16`): chỉ ghi 3 trạng thái `dang nhan -> dang giat -> da tra`, thực tế có **5 trạng thái** (`received`, `washing`, `ready`, `delivered`, `cancelled`) tại `server.js:95-97` và `src/App.jsx:4-5`.
5. **Tính năng xuất CSV đã bị bỏ** (`README.md:17`): ghi "Xuat file CSV doanh thu cuoi thang", nhưng `server.js:113-115` đã comment bỏ `/api/export` từ commit `e4b4927`, hiện chỉ có báo cáo doanh thu theo ngày `/api/report`.
6. **Sai nơi lưu dữ liệu** (`README.md:21`): ghi lưu trong `data.json`, thực tế dùng SQLite lưu trong `shop.db` (hoặc `DB_PATH`) tại `server.js:4,10`.

## Phiếu lỗi #7

- **Cách tái hiện:**
  1. Mở `http://localhost:4310`, nhập tên khách `Chị Lan`, SĐT `0901000555`, chọn `Giặt sấy`, nhập `5` kg.
  2. Quan sát màn hình hiện `Tạm tính: 90.000 đ` (ảnh: `docs/evidence/bug-7-reproduce-preview-90k.png`).
  3. Bấm **Lưu phiếu** -> hệ thống báo `Đã lưu phiếu #5, thành tiền 100.000 đ` và thẻ phiếu `#5` lưu `100.000 đ` (ảnh: `docs/evidence/bug-7-reproduce-saved-100k.png`).
- **Nguyên nhân (lời của tôi):**
  Logic tính tiền bị viết trùng ở hai nơi khác nhau (`src/App.jsx` và `server.js`) và bị lệch điều kiện biên: giao diện viết `w >= 5` nên đúng 5 kg được giảm 10%, còn máy chủ (`server.js:58`) viết `weight > 5` nên đúng 5 kg không được giảm. Lỗi này xảy ra cho cả 3 dịch vụ (`Giặt`, `Giặt sấy`, `Giặt ủi`) mỗi khi khách gửi đúng 5 kg.
- **Đã sửa gì:**
  - Commit `695e91a`: đổi điều kiện ở `server.js` từ `weight > 5` thành `weight >= 5`, thêm bài test tự động `test/orders.test.js` kiểm tra mốc đúng 5 kg cho cả 3 dịch vụ và mốc dưới 5 kg, thêm script `"test": "node --test"` trong `package.json`.
  - Ở commit tính năng giặt gấp `48288bb`, đã gộp luôn công thức tính tiền về một hàm dùng chung `calculateOrderTotal` trong `src/pricing.js` để frontend và backend không thể lệch nhau nữa.
- **Test đỏ trước, xanh sau (dán kết quả):**

Kết quả chạy `node --test` **trước khi sửa** (đỏ):
```text
✖ Bug #7: giảm 10% áp dụng từ đúng 5 kg cho tất cả dịch vụ (196.8847ms)
ℹ tests 1
ℹ pass 0
ℹ fail 1

  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  100000 !== 90000
      at test\orders.test.js:54:10
```

Kết quả chạy `npm test` **sau khi sửa** (xanh):
```text
✔ Bug #7: giảm 10% áp dụng từ đúng 5 kg cho tất cả dịch vụ (224.1375ms)
ℹ tests 1
ℹ pass 1
ℹ fail 0
```

- **Phiếu đã lưu sai trước đó: xử lý thế nào, ai quyết:**
  Phiếu `#4` của chị Hạnh (5 kg giặt sấy, đang lưu `100.000 đ` trong DB) **không được tự ý sửa trực tiếp trong cơ sở dữ liệu** bởi kỹ thuật viên. Chủ tiệm (**cô Ba**) là người quyết định phương án nghiệp vụ (ví dụ: thu lại 90.000 đ / hoàn 10.000 đ cho chị Hạnh hoặc huỷ phiếu cũ tạo lại phiếu mới) để đảm bảo đối soát sổ sách thu chi rõ ràng.

## Yêu cầu đổi: giặt gấp

- **Đã đổi gì (commit `48288bb`):**
  - Tạo mô-đun tính giá dùng chung `src/pricing.js` (`calculateOrderTotal(service, weight, express)`): áp dụng giảm 10% nếu `weight >= 5`, sau đó cộng thêm 30% nếu `express === true`, làm tròn `Math.round`. Cả `server.js` và `src/App.jsx` cùng import hàm này nên tạm tính luôn bằng số lưu vào phiếu (ví dụ 3 kg giặt sấy gấp = 78.000 đ; 5 kg giặt sấy gấp = 117.000 đ).
  - `server.js`: thêm cột `express INTEGER NOT NULL DEFAULT 0` cho bảng `orders` và chạy migration tự động nếu DB cũ chưa có cột này; `POST /api/orders` nhận `express` (`true`/`false`, bỏ trống là `false`), nếu `express === true` thì `pickup_date = day(0)` (trong ngày), ngược lại `day(2)` (sau 2 ngày); `toJson` trả thêm trường `express` kiểu boolean.
  - `src/App.jsx` & `src/style.css`: thêm ô đánh dấu **Giặt gấp** trong form nhập phiếu và nhãn nổi bật **GẤP** trên thẻ phiếu trong danh sách (ảnh xác minh: `docs/evidence/express-feature-verified.png`).
  - `test/orders.test.js`: bổ sung test tính giá giặt gấp (3 kg = 78.000, 5 kg = 117.000), ngày hẹn trả trong ngày, mặc định `express: false` và test migration DB cũ (3/3 test xanh).
- **Dữ liệu cũ được giữ bằng cách nào, tôi đã thử ra sao:**
  - Trước khi chạy bản mới trên dữ liệu cũ, đã sao lưu `shop.db` sang `shop.db.backup`.
  - Khi khởi động, `server.js` kiểm tra `PRAGMA table_info(orders)`; nếu chưa có cột `express` thì thực thi `ALTER TABLE orders ADD COLUMN express INTEGER NOT NULL DEFAULT 0`. SQLite giữ nguyên toàn bộ bản ghi và cột `total` cũ, gán `express = 0` (`false`).
  - Đã kiểm thử bằng cả test tự động (`Migration dữ liệu cũ` trong `test/orders.test.js`) lẫn chạy thực tế bản mới trên tệp `shop.db` cũ có sẵn 5 phiếu: toàn bộ phiếu cũ giữ nguyên giá và `express: false`, đồng thời tạo mới phiếu `#6 Anh Hùng` (5 kg giặt sấy gấp) ra đúng `117.000 đ` và nhãn `GẤP`.
- **Cách quay lại bản trước:**
  1. Dừng máy chủ đang chạy (`Ctrl + C`).
  2. Khôi phục mã nguồn về commit trước tính năng giặt gấp: `git checkout 695e91a` (hoặc `git revert 48288bb`) và chạy lại `npm run build`.
  3. Phục hồi cơ sở dữ liệu cũ từ bản dự phòng: chép đè `shop.db.backup` thành `shop.db`, sau đó chạy `npm start`.

## Rủi ro và nợ kỹ thuật (chưa làm)

Ghi nhận từ bước rà soát độc lập các thay đổi so với commit `e4b4927` và hiện trạng mã nguồn cũ:
1. **Không có xác thực người dùng / phân quyền:** Bất kỳ ai truy cập mạng nội bộ đều có thể tạo, huỷ hoặc chuyển trạng thái phiếu. Chấp nhận tạm thời do chạy nội bộ tại quầy.
2. **Không giới hạn kích thước request body trong `body(req)` (`server.js`):** Hàm đọc stream HTTP chưa đặt giới hạn dung lượng payload và chưa trả lỗi 400 rõ ràng khi JSON lỗi cú pháp (đang nuốt lỗi thành `{}`).
3. **Thiếu kiểm tra kiểu dữ liệu chặt cho trường `express`:** Hiện tại nếu client gửi chuỗi `"true"` thay vì boolean `true`, máy chủ hiểu là `false` (`b.express === true`). Đã thống nhất chấp nhận theo đặc tả API (`true` hoặc `false`, bỏ trống là `false`).
4. **Không hỗ trợ làm mới dữ liệu khi có nhiều nhân viên cùng mở trang (concurrency):** Hai máy mở cùng lúc có thể bấm chuyển trạng thái trùng (backend có chặn trả 409 nhưng frontend chưa đồng bộ tự động).
5. **Chưa có tính năng in phiếu và sao lưu DB tự động:** Mục "in phiếu" từ README cũ chưa được phát triển; nên thiết lập lịch sao lưu tệp `shop.db` định kỳ hàng ngày.
6. **Cấu trúc `server.js` dạng nguyên khối:** Toàn bộ routing, SQL, seed dữ liệu mẫu và phục vụ tệp tĩnh nằm chung trong một tệp `server.js` dùng `var` kiểu cũ. Giữ nguyên phạm vi theo yêu cầu bàn giao, chưa viết lại toàn bộ.
