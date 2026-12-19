# Booking Hạ Long

Premium travel marketplace cho Vịnh Hạ Long: khách sạn, villa, du thuyền ngủ đêm và trong ngày, tour, vé tham quan, combo và xe đưa đón.

> Khám phá kỳ quan, tận hưởng từng khoảnh khắc

Dự án độc lập, kế thừa nghiệp vụ ổn định từ Booking Biển Quỳnh (xem [docs/ANALYSIS.md](docs/ANALYSIS.md)) với giao diện, nhận diện và cơ sở dữ liệu hoàn toàn mới.

## Chạy dự án

```bash
npm install
npm run dev        # http://localhost:5173
npm run typecheck
npm run lint
npm test           # Vitest
npm run build
```

## Kiến trúc

- React 19 + TypeScript strict + Vite, Tailwind CSS v4 (design token tập trung trong `src/styles/index.css`)
- Dữ liệu lưu trong IndexedDB của trình duyệt (Dexie), tên CSDL cấu hình qua `VITE_DB_NAME` – không dùng chung với dự án cũ
- Định tuyến URL tiếng Việt chuẩn SEO (`/khach-san`, `/du-thuyen`, `/villa`, `/tour`, `/combo`, `/xe-dua-don`, `/cam-nang`…)
- Nghiệp vụ trong `src/services`: tính giá (giá theo ngày, cuối tuần, lễ, mùa cao điểm, phụ thu, phí, VAT, mã giảm giá), tồn kho theo đêm / khung giờ, giữ chỗ có hạn, idempotency, máy trạng thái đơn, huỷ – hoàn tiền, hoa hồng và đối soát

## Dữ liệu mẫu

Sản phẩm, giá, đơn hàng và đánh giá đi kèm là **dữ liệu mẫu** (được đánh dấu `isDemo`, giao diện hiển thị nhãn tương ứng). Thanh toán trực tuyến là cổng mô phỏng; chuyển khoản chỉ tạo QR thật khi quản trị nhập tài khoản ngân hàng thật.

| Vai trò | Email | Mật khẩu |
| --- | --- | --- |
| Khách hàng | khach@demo.local | Demo@123 |
| Đối tác | doitac@demo.local | Demo@123 |
| Quản trị | admin@demo.local | Demo@123 |

## Hình ảnh

Ảnh thật về Hạ Long – Quảng Ninh từ Wikimedia Commons (CC0 / Public domain / CC BY / CC BY-SA), tối ưu WebP 480/960/1600 trong `public/images`. Tác giả và giấy phép từng ảnh: trang `/ban-quyen-hinh-anh` (dữ liệu tại `src/data/photos.generated.json`).
