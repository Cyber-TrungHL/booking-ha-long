# Phân tích Booking Biển Quỳnh → Booking Hạ Long

Tài liệu này ghi lại kết quả đọc mã nguồn dự án **Booking Biển Quỳnh** (`D:\Projects\Private\booking-bien-quynh`, commit `7a51e31`) và cách Booking Hạ Long kế thừa, thay đổi hoặc bổ sung từng phần.

## 1. Hiện trạng Booking Biển Quỳnh

| Hạng mục | Hiện trạng trong mã nguồn |
| --- | --- |
| Kiến trúc | SPA React 19 + TypeScript strict + Vite. **Không có backend**: dữ liệu nằm trong IndexedDB (Dexie, 38 bảng), thanh toán mô phỏng. Repository pattern (`Repository<T>` / `DexieRepository`) để sau này thay bằng `HttpRepository`. |
| Định tuyến | `HashRouter`, lazy-load từng trang. 3 khu vực: public, `/partner`, `/admin`. |
| Trang khách | Trang chủ (GSAP, Lenis, preloader), lưu trú (`/stays`, `/stays/:slug`), nhà hàng, tour/trải nghiệm, điểm đến, khám phá, bản đồ Leaflet, lập lịch trình (kéo thả), blog, FAQ, liên hệ, giới thiệu, credits ảnh, 404. |
| Tìm kiếm & lọc | Lưu trú: địa điểm, ngày, khách, phòng; lọc giá, loại hình, tiện ích, hạng sao, đánh giá, view biển; sắp xếp; lưới / danh sách / bản đồ. Tiêu chí tìm kiếm lưu ở `bq.search`. |
| Tính giá (`services/pricing.ts`) | Giá từng đêm theo ưu tiên: ghi đè theo ngày > ngày lễ > cao điểm > cuối tuần > giá thường. Phụ thu trẻ em, dịch vụ bổ sung (theo đơn / đêm / người), phí dịch vụ 3%, VAT 8%, voucher (phần trăm / số tiền, trần giảm, đơn tối thiểu, phân bổ theo tỷ lệ). Snapshot giá vào từng booking. |
| Tồn kho (`services/inventoryService.ts`) | Tính động: sức chứa = phòng khả dụng + điều chỉnh − khoá; trừ booking đang giữ chỗ (`Pending`, `Confirmed`, `CheckedIn`). Đóng bán theo ngày. Tour theo lịch khởi hành, nhà hàng theo khung giờ. Kiểm tra tổng nhu cầu cả giỏ (`cartCapacityIssues`). |
| Đặt dịch vụ | Giỏ nhiều dịch vụ + "Đặt ngay". Checkout 9 bước. `createBookings` chạy trong transaction, có **idempotency key** chống đơn trùng, kiểm tra lại tồn kho và giá trong transaction. Mỗi dịch vụ một booking `BQ-XXXXXX`, chung `groupCode`. |
| Thanh toán | Mô phỏng: thành công, một phần (30%), đang chờ, thất bại, hết hạn (tự huỷ, trả tồn), thanh toán tại cơ sở. Trang kết quả suy ra trạng thái từ dữ liệu (`deriveBookingResult`), tách trạng thái thanh toán và trạng thái xác nhận của đối tác. |
| Quản lý đơn | Máy trạng thái `Pending → Confirmed → CheckedIn → CheckedOut → Completed`, huỷ / từ chối (bắt buộc lý do) / không đến. Huỷ theo chính sách (linh hoạt, vừa phải, nghiêm ngặt, không hoàn), xem trước số tiền hoàn, hoàn tiền do admin duyệt. Đổi lịch (đối tác duyệt, kiểm tra lại tồn). Khiếu nại. Ghi chú nội bộ. Lịch sử trạng thái + audit log. |
| Khách hàng | Đăng ký, đăng nhập (SHA-256 phía client, demo), hồ sơ, đổi mật khẩu, thông báo, yêu thích, đơn của tôi, tra cứu đơn cho khách vãng lai (mã + email/SĐT, quyền xem lưu theo trình duyệt). |
| Phân quyền | 5 vai trò: guest, customer, partner, staff, admin; 20 permission. Guard route (`RequireAuth`, `RequireRole`, `RequireApprovedPartner`, `Can`) + kiểm tra quyền sở hữu trong service. |
| Kênh đối tác | 13 trang: dashboard, cơ sở, loại phòng & phòng, lịch tồn (đóng bán, khoá, giá ghi đè), bảng giá mùa / lễ, booking, nhà hàng, tour, khuyến mãi, phản hồi đánh giá, doanh thu, đối soát, cài đặt. |
| Quản trị | 14 trang: dashboard, người dùng, đối tác (duyệt / từ chối / khoá / hoa hồng), kiểm duyệt dịch vụ, booking & khiếu nại, thanh toán & hoàn tiền, hoa hồng, đối soát (nháp → xác nhận → đã trả), đánh giá, CMS (hero, giới thiệu, liên hệ, footer, FAQ, gallery, banner, điểm đến, blog), báo cáo, audit log, cấu hình (phí, thuế, ngày lễ, mùa cao điểm, chính sách huỷ, phương thức thanh toán, sao lưu / khôi phục / reset). Xuất CSV. |
| SEO | `SeoManager` cập nhật title/meta theo route và cấu hình SEO trong CMS; JSON-LD `TravelAgency` tĩnh; `robots.txt`, `sitemap.xml` tĩnh; og-image SVG. |
| Tích hợp | Leaflet + OpenStreetMap; ảnh Wikimedia Commons (ghi công ở `/credits`); nút liên hệ nhanh Zalo / gọi / Messenger lấy từ CMS. Không có API ngoài khác. |
| Kiểm thử | Vitest (pricing, luồng đặt, hồi quy, guard), Playwright e2e desktop + mobile. CI GitHub Actions: typecheck, lint, test, build, deploy Pages. |

### Điểm UX chưa tốt của dự án cũ (được cải thiện ở Booking Hạ Long)

- Checkout 9 bước quá dài → rút còn **3 bước** (Thông tin → Thanh toán → Xác nhận) trên một trang, tóm tắt đơn sticky.
- Thanh toán chỉ có kịch bản mô phỏng → thêm **luồng chuyển khoản thật** (thông tin ngân hàng cấu hình trong admin, nút sao chép, hạn giữ chỗ, admin xác nhận đã nhận tiền). Cổng trực tuyến vẫn là mô phỏng và được ghi rõ.
- Không có thời hạn giữ chỗ → mỗi đơn chưa thanh toán có `holdExpiresAt`; hết hạn tự huỷ và trả tồn.
- Form liên hệ chỉ tạo thông báo → lưu thành **yêu cầu tư vấn (lead)** có trạng thái, admin xử lý được.
- Yêu thích bắt buộc đăng nhập → khách vãng lai vẫn lưu được (LocalStorage), đăng nhập thì đồng bộ vào tài khoản.
- `HashRouter` (URL có `#`) → `BrowserRouter` với URL tiếng Việt thân thiện SEO (`/khach-san/...`, `/du-thuyen/...`).
- Nhiều hiệu ứng nặng (GSAP, Lenis, preloader, cursor) → chuyển động tiết chế bằng CSS, không preloader, tôn trọng `prefers-reduced-motion`.
- Không có quên mật khẩu → bổ sung luồng quên / xác minh / đặt lại mật khẩu.
- Ảnh minh hoạ chụp ở địa phương khác → dùng ảnh **chụp tại Hạ Long / Quảng Ninh** có giấy phép tự do, ghi công đầy đủ.

## 2. Bảng đối chiếu tính năng

Ký hiệu: **Kế thừa** = dùng lại logic đã chạy ổn định (có thể đổi tên / mở rộng); **Mới** = phát triển mới cho Booking Hạ Long; **Không kế thừa** = có lý do ghi bên cạnh.

| Nhóm | Tính năng | Biển Quỳnh | Hạ Long | Ghi chú |
| --- | --- | --- | --- | --- |
| Sản phẩm | Khách sạn / resort | Có (lưu trú) | Kế thừa | Tách trang riêng `/khach-san` |
| | Villa / homestay | Có (loại hình lưu trú) | Kế thừa + Mới | Giá nguyên căn, sức chứa tiêu chuẩn / tối đa, phụ thu khách vượt, đặt cọc, nội quy, số phòng ngủ / giường / phòng tắm |
| | Du thuyền ngủ đêm | Không | **Mới** | Cabin (tồn theo đêm như phòng), hành trình nhiều ngày, giá theo cabin |
| | Du thuyền trong ngày | Không | **Mới** | Gói vé, hạng chỗ, khung giờ, sức chứa theo khung giờ |
| | Tour / trải nghiệm | Có | Kế thừa + Mới | Chuyển sang mô hình gói vé + khung giờ hằng ngày |
| | Vé vui chơi | Không | **Mới** | Dùng chung mô hình gói vé với tour |
| | Combo | Không | **Mới** | Thành phần tham chiếu sản phẩm thật; tiền tiết kiệm tính từ giá thành phần |
| | Xe đưa đón | Dịch vụ bổ sung | **Mới** | Tuyến, loại xe, một chiều / khứ hồi, số chuyến bay, ghi chú tài xế |
| | Nhà hàng & đặt bàn | Có | Không kế thừa | Không nằm trong danh mục sản phẩm của Booking Hạ Long; trải nghiệm ẩm thực được bán dưới dạng tour / vé |
| Tìm kiếm | Tìm kiếm theo loại dịch vụ | Một ô tìm lưu trú + tab | Kế thừa + Mới | 6 tab với trường riêng; lịch 2 tháng; chọn khách có tuổi trẻ em |
| | Bộ lọc + sắp xếp + lưới/danh sách/bản đồ | Có | Kế thừa | Bộ lọc fullscreen trên mobile, giữ filter trên URL |
| | Tìm kiếm tổng hợp | Không | **Mới** | `/tim-kiem?q=` |
| Giá | Engine giá theo đêm, lễ, cao điểm, cuối tuần, ghi đè | Có | Kế thừa | Dùng chung cho phòng, villa, cabin |
| | Phụ thu người lớn / trẻ em vượt tiêu chuẩn | Chỉ trẻ em (ăn sáng) | Kế thừa + Mới | |
| | Phí dịch vụ, VAT, voucher | Có | Kế thừa | |
| | Đặt cọc theo sản phẩm | 30% cố định (mô phỏng) | **Mới** | Tỷ lệ cọc cấu hình theo sản phẩm / hệ thống |
| Tồn kho | Tồn động theo đêm, đóng bán, khoá, điều chỉnh | Có | Kế thừa | Áp dụng cho phòng, villa, cabin |
| | Sức chứa theo khung giờ | Nhà hàng | Kế thừa (đổi ngữ cảnh) | Gói vé du thuyền ngày / tour / vé |
| | Kiểm tra tổng nhu cầu giỏ | Có | Kế thừa | |
| Đặt dịch vụ | Giỏ hàng nhiều dịch vụ | Có | Không kế thừa | Thay bằng đặt trực tiếp từng dịch vụ: OTA du lịch hiếm khi đặt nhiều dịch vụ khác loại cùng lúc; combo đáp ứng nhu cầu gộp |
| | Checkout | 9 bước | Kế thừa logic, thiết kế lại | 3 bước |
| | Idempotency, transaction, kiểm tra lại giá & tồn | Có | Kế thừa | Thông báo rõ khi giá thay đổi so với lúc chọn |
| | Thời hạn giữ chỗ | Không | **Mới** | |
| Thanh toán | Mô phỏng cổng trực tuyến | Có | Kế thừa | Ghi rõ "mô phỏng" |
| | Chuyển khoản / QR + xác nhận thủ công | Không | **Mới** | QR VietQR khi admin cấu hình tài khoản thật |
| | Trang thành công / chờ / thất bại / hết hạn | Một trang kết quả | Kế thừa + thiết kế lại | |
| Đơn hàng | Máy trạng thái, huỷ, hoàn tiền, đổi lịch, khiếu nại | Có | Kế thừa | |
| | Voucher dịch vụ | Phiếu in | Kế thừa + Mới | Phát hành khi đơn được xác nhận và đã thanh toán / đặt cọc |
| | Tra cứu đơn khách vãng lai | Có | Kế thừa | |
| Tài khoản | Đăng ký / đăng nhập / hồ sơ / đổi mật khẩu | Có | Kế thừa | |
| | Quên mật khẩu, xác minh, đặt lại | Không | **Mới** | Mã xác minh hiển thị trên màn hình ở môi trường demo (chưa có dịch vụ gửi email) |
| | Tổng quan, chuyến đi sắp tới, ưu đãi của tôi, đánh giá của tôi | Một phần | **Mới** | |
| | Yêu thích | Cần đăng nhập | Kế thừa + cải thiện | |
| Nội dung | Blog → Cẩm nang | Có | Kế thừa + thiết kế lại | Mục lục sticky, sản phẩm liên quan |
| | Điểm đến → Khu vực | Có | Kế thừa | Bãi Cháy, Hòn Gai, Tuần Châu, Hùng Thắng, Vịnh Hạ Long, Vịnh Lan Hạ |
| | Lập lịch trình kéo thả | Có | Không kế thừa | Thay bằng form "Tư vấn chuyến đi" do nhân viên xử lý; có thể bổ sung lại sau |
| | Khuyến mãi (danh sách + chi tiết) | Voucher, không có trang | **Mới** | |
| | Chính sách, FAQ, trung tâm hỗ trợ, giới thiệu, liên hệ, 404, lỗi | Một phần | Kế thừa + Mới | |
| Đối tác | Kênh đối tác (dịch vụ, tồn, giá, booking, khuyến mãi, đánh giá, doanh thu, đối soát) | Có | Kế thừa | Mở rộng cho du thuyền, gói vé, combo, xe |
| Quản trị | Dashboard, người dùng, đối tác, kiểm duyệt, booking, thanh toán, hoàn tiền, hoa hồng, đối soát, đánh giá, CMS, báo cáo, audit, cấu hình, sao lưu | Có | Kế thừa | Giao diện mới |
| | Quản lý du thuyền, cabin, hành trình, gói vé, combo, xe, tuyến | Không | **Mới** | |
| | Lịch giá & tồn theo khoảng ngày, kiểm tra xung đột | Có (một loại phòng) | Kế thừa + Mới | Chỉnh hàng loạt theo khoảng ngày, cảnh báo overbook |
| | Cấu hình trang chủ (bật / tắt / thứ tự section) | Không | **Mới** | |
| | Quản lý liên hệ / yêu cầu tư vấn | Không | **Mới** | |
| | Quản lý SEO theo trang | Toàn site | Kế thừa + Mới | |
| SEO | Meta động, canonical, OG, JSON-LD theo loại nội dung, breadcrumb schema, sitemap | Một phần | Kế thừa + Mới | |

## 3. Quyết định kỹ thuật

1. **Dự án độc lập**: repo riêng, IndexedDB riêng (`booking-ha-long`), khoá LocalStorage riêng (`hl.*`), không dùng chung dữ liệu, tài khoản hay cấu hình với Booking Biển Quỳnh.
2. **Giữ kiến trúc frontend + Repository/Service**: dự án gốc chưa có backend; Booking Hạ Long giữ nguyên ranh giới UI → service → Dexie để chuyển sang API (SQL Server hoặc Postgres) mà không sửa UI. Lộ trình backend ở [ARCHITECTURE.md](ARCHITECTURE.md).
3. **Không sao chép giao diện cũ**: không dùng lại CSS, màu, font, layout hay component trình bày. Chỉ tái sử dụng logic nghiệp vụ và tiện ích (ngày giờ, định dạng tiền, PRNG seed).
4. **Dữ liệu mẫu**: tên cơ sở, du thuyền, đánh giá, đơn hàng đều là dữ liệu minh hoạ, được gắn `isDemo` và có thông báo "Môi trường demo" bật / tắt trong cấu hình. Không hiển thị số liệu kinh doanh tự đặt ra (số khách phục vụ, số năm kinh nghiệm...). Điểm đánh giá luôn tính từ các đánh giá có trong hệ thống.
