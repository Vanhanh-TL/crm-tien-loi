# CRM Tiến Lợi

CRM nội bộ chạy trên **GitHub + Cloudflare Workers**, dữ liệu nằm trong **Google Sheet** (qua Google Apps Script, không cần Google Cloud API key).

```
Trình duyệt ──► Cloudflare Worker (src/worker.js) giao diện từ public/
                 └─► /api  (functions/api.js)     giấu URL + token
                        └─► Google Apps Script (apps-script/Code.gs)
                               └─► Google Sheet  (mỗi tab = 1 bảng)
```

## Phân hệ

| Menu | Chức năng |
|---|---|
| Tổng quan CRM | KPI, pipeline theo giai đoạn, kế hoạch tháng, telesale 7 ngày, lịch gọi lại, hoạt động gần đây |
| Khách hàng | Lọc theo NVKD / nhóm KD / tỉnh / trạng thái, cảnh báo thiếu thông tin, hồ sơ chi tiết + hành trình tương tác, xuất CSV |
| Pipeline bán hàng | Kanban 6 giai đoạn, kéo thả, dự báo theo xác suất, tỷ lệ thắng |
| Telesale | Hàng đợi "cần gọi lại" / "chưa từng gọi", ghi kết quả 1 chạm, hẹn gọi lại, nhật ký cuộc gọi |
| Mục tiêu sản lượng | Theo từng khách hàng, đơn vị **tấn**: sản lượng năm trước (Mạ màu; Mạ kẽm + Mạ lạnh) bên cạnh ô nhập mục tiêu năm sau, % tăng trưởng, tổng. **Có phân quyền** (xem dưới) |
| Mục tiêu theo SKU | Nút **+** ở cột *Mục tiêu SKU*: chọn SKU từ danh mục, xem SL năm trước của KH theo SKU, nhập mục tiêu (tấn). MT nhóm của KH tự = tổng MT các SKU trong nhóm |
| Danh mục SKU | Mã, tên, nhóm (Mạ màu / Mạ kẽm / Mạ lạnh), quy cách, trạng thái. Mọi nhân viên thêm được SKU mới (cả ngay trong popup mục tiêu SKU); chỉ Quản lý sửa / ngừng bán |
| Thu thập thị trường | NVKD ghi nhận tin đối thủ, giá, nhu cầu, KH mới; thống kê theo tỉnh / người thu thập |
| Kế hoạch thị trường | Mục tiêu theo tháng × NVKD × khu vực, tiến độ, đối chiếu với số liệu CRM tự đếm, sao chép từ tháng trước |
| Nhân viên | Danh sách nhân viên dùng cho các ô chọn người phụ trách |

## Chạy thử trên máy (chế độ demo)

Cần Node.js. Không cần Google Sheet, dữ liệu mẫu lưu trong trình duyệt.

```powershell
node dev-server.js
```

Mở http://localhost:8788. Có thể bấm **Làm mới** ở góc trái dưới để tạo lại dữ liệu mẫu.

## Triển khai thật

### Bước 1. Tạo Google Sheet + Apps Script
1. Tạo Google Sheet mới, đặt tên ví dụ `CRM Tiến Lợi - Data`.
2. Menu **Tiện ích mở rộng → Apps Script**. Xóa nội dung mặc định, dán toàn bộ `apps-script/Code.gs`, bấm Lưu.
3. Biểu tượng bánh răng **Project Settings → Script properties → Add script property**:
   `API_TOKEN` = một chuỗi bí mật dài (ví dụ 32 ký tự ngẫu nhiên). Ghi lại chuỗi này.
4. Chọn hàm `setupSheets` ở thanh trên → **Run** → cấp quyền. Sheet sẽ có 7 tab: KhachHang, CoHoi, ThiTruong, KeHoach, Telesale, HoatDong, NhanVien.
5. **Deploy → New deployment → Web app**: *Execute as* = **Me**, *Who has access* = **Anyone** → Deploy. Copy **Web app URL** (dạng `https://script.google.com/macros/s/.../exec`).

> Mỗi lần sửa `Code.gs`, vào **Deploy → Manage deployments → Edit → Version: New version** để URL giữ nguyên.

### Bước 2. Đưa code lên GitHub
Tạo repo **private** mới trên GitHub (ví dụ `crm-tien-loi`), rồi đẩy thư mục này lên (bằng GitHub Desktop hoặc git).

### Bước 3. Cloudflare Workers
1. Đăng nhập https://dash.cloudflare.com → **Workers & Pages → Create application → Import a repository** → chọn repo `crm-tien-loi`.
2. Màn hình cấu hình:
   - *Project name* = **`crm-tien-loi`** (phải trùng `name` trong `wrangler.jsonc`)
   - *Build command* = để trống
   - *Deploy command* = `npx wrangler deploy` (mặc định)
   - *Preview command* = `npx wrangler preview` (mặc định)
   - *Path* = `/`
   - Bấm **Deploy**. Địa chỉ sẽ dạng `https://crm-tien-loi.<tài-khoản>.workers.dev`.
3. Vào Worker → **Settings → Variables and Secrets → Add**, chọn loại **Secret** cho cả hai:
   - `APPS_SCRIPT_URL` = Web app URL ở bước 1
   - `API_TOKEN` = chuỗi bí mật ở bước 1
4. Tải lại trang. Góc trái dưới giao diện sẽ hiện **Google Sheet** (xanh) thay vì **Chế độ demo**.

> Thư mục `functions/` vẫn tương thích Cloudflare Pages nếu sau này muốn dùng Pages (build output = `public`).

### Bước 4. Đăng nhập (có sẵn, không cần cấu hình thêm)
Khi đã nối Google Sheet, CRM yêu cầu đăng nhập bằng **mã 6 số gửi qua email** (gửi từ tài khoản Google sở hữu Sheet, qua Apps Script).

| Ai được vào | Cách cấp quyền |
|---|---|
| Email đuôi `@tienloigroup.vn` | Tự động được vào |
| Email khác (Gmail…) | Thêm 1 dòng vào trang **Nhân viên** (hoặc tab `NhanVien` trong Sheet) có cột **email** |
| Chặn một người | Đổi trạng thái nhân viên thành **Nghỉ việc** (bị đăng xuất ở lần mở app kế tiếp) |

- Đổi/thêm đuôi email được phép: Script properties → `ALLOWED_DOMAINS` = `tienloigroup.vn,congtykhac.vn`.
- Phiên đăng nhập giữ 7 ngày. Mã hết hạn sau 10 phút, sai 5 lần phải gửi mã mới.
- Giới hạn gửi mail của Google: 100 mail/ngày (Gmail cá nhân) hoặc 1.500 mail/ngày (Google Workspace).

### Bước 5. Phân quyền trang Mục tiêu sản lượng
Quyền được kiểm tra ở Apps Script theo **email đăng nhập ↔ tab NhanVien** (cột `email`, `ten`, `vai_tro`, `nhom_kd`), và **cột `nvkd` của khách hàng phải trùng đúng `ten` của nhân viên**.

| Vai trò (`vai_tro`) | Thấy / nhập mục tiêu của | Nhập SL năm trước | Sửa danh sách Nhân viên |
|---|---|---|---|
| Quản lý | Tất cả khách hàng | ✅ | ✅ |
| Trưởng nhóm | KH của mình + KH thuộc cùng `nhom_kd` | ❌ | ❌ |
| NVKD / Telesale | Chỉ KH có NVKD phụ trách = mình | ❌ | ❌ |
| Email chưa có trong NhanVien | Không thấy gì | ❌ | ❌ |

- **Lần đầu:** khi chưa có ai là "Quản lý", bất kỳ ai cũng sửa được trang Nhân viên → hãy thêm chính mình với vai trò **Quản lý** (đúng email đăng nhập). Từ đó chỉ Quản lý sửa được.
- **Nhóm KD tự động theo bảng Nhân viên:** nhóm KD của khách hàng = `nhom_kd` của NVKD phụ trách trong tab NhanVien (cột `nhom_kd` ở tab KhachHang tự sửa theo, ô Nhóm KD trên form bị khóa). Mọi chỗ hiện NVKD đều kèm nhãn nhóm KD. **Trưởng nhóm thấy dữ liệu của mọi NVKD có cùng nhóm KD với mình.** Đổi nhóm của một NVKD trong tab NhanVien là toàn bộ khách của người đó chuyển nhóm theo.
- Chỉ Quản lý / Trưởng nhóm được đổi "NVKD phụ trách" của khách hàng (tránh NVKD tự chuyển khách về mình).
- **Sản lượng năm trước (tấn):** Quản lý gõ trực tiếp trên trang, hoặc dán vào tab `MucTieu` trong Sheet: mỗi dòng ghi `nam` (năm mục tiêu, vd `2027`), `ma_kh`, `sl_ma_mau`, `sl_kem_lanh`. Để trống cột `id` (tự sinh). Không cần điền `khach_hang_id`, hệ thống tự khớp theo `ma_kh`.
- Đơn vị: tấn (đổi ở `OPT.dvSanLuong` trong `public/js/schema.js`). Số lẻ gõ bằng dấu phẩy, vd `12,5`; trong Sheet số lưu dạng `12.5`.
- **Mục tiêu theo SKU** (tab `MucTieuSKU`, mỗi dòng = 1 KH × 1 SKU × 1 năm): cùng quy tắc phân quyền. **Dán SL năm trước theo SKU chỉ cần 3 cột: `ma_kh` (hoặc `ten_kh`), `ma_sku` (hoặc `ten_sku`), `sl_nam_truoc`.** Các cột còn lại tự điền: `id`, `khach_hang_id` (lấy từ tab KhachHang), `sku_id`, `ten_sku`, `nhom_sp` (lấy từ tab SKU), `ten_kh`, `nvkd`, `nam` (để trống = năm sau). SKU chưa có trong tab `SKU` thì thêm vào tab SKU trước (hoặc ngay trên popup).
  - Dán theo **tên SKU** mà tên đó chưa có trong tab SKU: dùng menu Sheet **CRM TIẾN LỢI → Thêm SKU còn thiếu vào danh mục**, rồi điền cột `nhom` cho các SKU mới (chưa có nhóm thì MT SKU chưa cộng vào MT nhóm). Hoặc bấm **Thêm vào danh mục** ở dòng vàng trong popup.
  - **Lưu mục tiêu = cập nhật đúng dòng có sẵn** của KH × SKU trong tab `MucTieuSKU` (dòng dán với `nam` = 2026 được đổi thành 2027 và ghi MT vào); chỉ SKU mới chưa có dòng mới thêm dòng. Dữ liệu đã bị nhân đôi từ bản cũ: menu Sheet **CRM TIẾN LỢI → Gộp dòng mục tiêu SKU bị trùng**.
  - Ô tìm SKU trong popup: gõ mã / tên (không cần dấu) → danh sách SKU trong danh mục hiện ra, bấm chọn là thêm ngay xuống bảng (SL năm trước = 0 nếu chưa có); không có thì chọn **Tạo SKU mới**.
  - Popup **Mục tiêu SKU** của mỗi khách liệt kê mọi SKU khách đã mua năm trước (SL lớn nhất lên đầu), cột MT bên cạnh để NVKD gõ; thêm SKU từ danh mục hoặc tạo SKU mới ngay trong popup.
  - Khi KH có ít nhất 1 SKU đặt mục tiêu trong nhóm, MT nhóm (Mạ màu hoặc Mạ kẽm + Mạ lạnh) tự bằng tổng các SKU và không sửa tay được nữa.
  - NVKD bỏ 1 SKU đã có SL năm trước thì chỉ xóa mục tiêu, giữ lại SL; Quản lý xóa được hẳn dòng.
- Các trang khác (Khách hàng, Pipeline…) hiện vẫn cho mọi người đã đăng nhập xem.

### Bước 6. Phân quyền theo vai trò (trang Thiết lập → Phân quyền)
- Chọn vai trò (Quản lý, Trưởng nhóm, NVKD, Telesale…), tích **Xem / Thêm / Sửa / Xóa** cho từng mục (Khách hàng, Pipeline, Telesale, Mục tiêu sản lượng, Thu thập thị trường, Kế hoạch, Danh mục SKU, Nhân viên), bấm **Lưu phân quyền**. Lưu ở tab `PhanQuyen`.
- **Admin luôn toàn quyền**, không chỉnh được (tránh tự khóa mình). Chỉ Admin sửa được phân quyền (chưa có Admin nào thì Quản lý sửa).
- Mặc định (chưa chỉnh): Quản lý toàn quyền; các vai trò khác Xem / Thêm / Sửa nghiệp vụ, **không Xóa**; Nhân viên chỉ xem; SKU được thêm, không sửa / xóa.
- Máy chủ (Apps Script) kiểm tra lại mọi thao tác; không có quyền Xem thì không nhận dữ liệu của mục đó.

### Bước 7. Chi tiết sản phẩm của cơ hội, chủ sở hữu, xem thử vai trò
- **Cơ hội → Chi tiết sản phẩm theo danh mục SKU** (tab `CoHoiSP`, mỗi dòng = 1 cơ hội × 1 SKU): trong form Thêm / Sửa cơ hội gõ mã hoặc tên SKU để chọn từ **Danh mục SKU** (không có thì Tạo SKU mới ngay tại đó), nhập số lượng (mặc định đơn vị tấn) và đơn giá. Giá trị cơ hội tự bằng tổng thành tiền. Xóa cơ hội thì xóa luôn chi tiết. (Danh mục sản phẩm riêng đã bỏ; tab `SanPham` cũ trong Sheet có thể xóa. Các cột `san_pham_id`, `ma_sp`, `ten_sp` trong tab `CoHoiSP` là dữ liệu cũ, không còn dùng.)
- **Chủ sở hữu mặc định = người đang truy cập**: khi thêm khách hàng, cơ hội, thu thập thị trường, kế hoạch, cuộc gọi, ô NVKD / nhân viên tự điền chính mình (NVKD, Telesale không đổi sang người khác; Admin, Quản lý, Trưởng nhóm được giao cho người khác). Mỗi bản ghi tự ghi **người tạo** (`nguoi_tao`) và **người sửa gần nhất** (`nguoi_cap_nhat`).
- **Sửa / xóa theo sở hữu**: NVKD, Telesale chỉ sửa / xóa được dữ liệu của mình; Trưởng nhóm thêm dữ liệu của nhóm mình; Admin, Quản lý tất cả. Bản ghi chưa có chủ thì ai sửa trước sẽ nhận làm chủ. Máy chủ kiểm tra lại.
- **Xem thử theo vai trò (chỉ Admin)**: ở góc trái dưới menu, chọn **Xem thử theo vai trò** rồi chọn vai trò (và nhân viên) để thấy đúng menu, nút, dữ liệu của họ. Chế độ này **chỉ xem, mọi thao tác lưu bị khóa**; bấm **Thoát xem thử** để về Admin.

### Bước 8. Đề xuất tặng quà Tết, danh mục vật tư, gộp theo tỉnh, phạm vi xem dữ liệu
- **Hoạt động → Đề xuất tặng quà tết** (tab `TangQua`, mỗi dòng = 1 khách hàng × 1 năm × 1 vật tư): danh sách khách hàng gộp **Nhóm KD → NVKD → Tỉnh → khách hàng** giống trang Mục tiêu (Admin / Quản lý mặc định thu gọn, bấm nhóm / NVKD để mở; mỗi dòng có tổng số lượng, thành tiền). Bấm **Chọn quà / Sửa quà** để mở popup: gõ tên vật tư → chọn từ danh mục vật tư (không có thì **Tạo vật tư mới** ngay tại đó), nhập số lượng (đơn giá sửa được). Cuối trang có bảng tổng hợp theo vật tư để mua sắm. Phân quyền theo khách hàng như Mục tiêu (NVKD chỉ khách của mình, Trưởng nhóm theo nhóm).
- **Thiết lập → Danh mục vật tư** (tab `VatTu`): tên vật tư, đơn vị tính, đơn giá; kèm số liệu đã đề xuất trong năm (số KH, tổng SL, thành tiền). Mọi nhân viên thêm được; sửa / xóa theo trang Phân quyền.
- **Mục tiêu sản lượng:** danh sách gộp **Nhóm KD → NVKD → Tỉnh (của khách hàng) → khách hàng** có tổng theo từng cấp; cột **Ghi chú KH** (ghi chú trong hồ sơ khách hàng); cột **Ghi chú** của mục tiêu nằm cuối cùng; cột tên khách rộng, cột số vừa khít. Lưới đầy đủ hiển thị từ màn hình ≥ 1520px, nhỏ hơn dùng dạng bấm tên khách để mở ô nhập.
- **Danh mục SKU** hiển thị số liệu lấy từ bảng Mục tiêu / Mục tiêu SKU: số KH và tổng SL năm trước, số KH và tổng mục tiêu, ±; nút **Chi tiết KH** liệt kê từng khách.
- **Pipeline:** tên các giai đoạn lấy từ `OPT.giaiDoan` trong `schema.js`; code tự hiểu **áp chót = thắng, cuối = thua** (đặt `OPT.giaiDoanThang` / `OPT.giaiDoanThua` nếu khác) và tự tính xác suất, màu theo vị trí. Cơ hội đang mang tên giai đoạn cũ không bị mất: hiện ở cột **Giai đoạn khác**, kéo sang giai đoạn mới. Lưu ý: khi cập nhật code, **đừng ghi đè `schema.js`** nếu đã đổi tên giai đoạn trong đó (các thay đổi mới đã nằm trong `app.js`, `ui.js`, `store.js`).

- **Gộp theo Nhóm KD → NVKD → Tỉnh** (Mục tiêu sản lượng, Đề xuất tặng quà tết): tỉnh lấy từ **tỉnh của từng khách hàng**; không còn nhập tỉnh cho NVKD (cột `tinh` trong tab `NhanVien` không dùng nữa).
- **Phạm vi xem dữ liệu theo vai trò** (Khách hàng, Telesale, Pipeline, Thu thập thị trường, Kế hoạch thị trường, Mục tiêu, Quà tết, Tổng quan): **NVKD và Telesale (Telesale làm việc như NVKD) chỉ gọi và thấy dữ liệu khách hàng mình phụ trách; Trưởng nhóm thấy của mình và của các NVKD cùng nhóm KD; Admin / Quản lý thấy tất cả.** Máy chủ lọc ngay từ khi gửi dữ liệu. Bản ghi chưa có chủ (ô NVKD để trống) chỉ Admin / Quản lý thấy.
- **Mục tiêu theo SKU là tùy chọn**: có thể nhập mục tiêu và sản lượng trực tiếp theo nhóm (Mạ màu, Mạ kẽm + Mạ lạnh) mà không cần SKU; không còn cảnh báo khi chưa có dữ liệu SKU.

## Sửa / mở rộng
- Thêm trường dữ liệu: thêm cột vào `SCHEMA` trong `Code.gs` (và cột tương ứng ở dòng 1 của tab trong Sheet), thêm vào `fields` trong `public/js/schema.js`.
- Danh mục lựa chọn (nguồn KH, nhóm KD, giai đoạn, kết quả gọi…): sửa `OPT` trong `public/js/schema.js`.
- Có thể sửa / dán dữ liệu trực tiếp trên Google Sheet; bấm **Tải lại** trên giao diện để cập nhật.
- **Cột `id` tự sinh:** dòng dán vào Sheet mà để trống `id` sẽ được tự điền mã (khi dán, khi mở CRM, hoặc menu **CRM TIẾN LỢI → Tạo ID cho các dòng còn thiếu** trên Sheet). Dòng không có `id` thì CRM không hiển thị.
- **Dán vào mà CRM không hiện?** Trên Sheet chọn menu **CRM TIẾN LỢI → Kiểm tra dữ liệu**: báo tên cột sai, `ma_kh` / `ma_sku` không khớp, NVKD không trùng tên trong tab NhanVien, nhân viên thiếu email… (Lần đầu: dán Code.gs mới, tải lại trang Sheet để menu hiện ra.)

## Giới hạn cần biết
- Phù hợp khoảng vài chục nghìn dòng và dưới ~20 người thao tác đồng thời. Mỗi lần ghi mất khoảng 1–2 giây.
- Khi vượt ngưỡng: chuyển dữ liệu sang Cloudflare D1, chỉ cần viết lại `functions/api.js`, giao diện giữ nguyên.

### Bước 9. Mục tiêu hàng tồn / hàng đặt, nhật ký làm việc, dữ liệu trùng
- **Mục tiêu SKU có 2 cột:** **MT hàng tồn** và **MT hàng đặt** (mục tiêu của nhóm = tổng hai cột). Chỉ SKU có cột **Hàng tồn = 1** (tab `SKU`, hoặc ô "Hàng tồn" trong Danh mục SKU) mới nhập được MT hàng tồn; mọi SKU đều nhập được MT hàng đặt. Máy chủ kiểm tra lại quy tắc này.
- **Hoạt động → Nhật ký làm việc** (tab `NhatKy`, tự tạo): ghi đăng nhập, thêm / sửa / xóa, lưu mục tiêu, quà tết… kèm người, vai trò, thời gian. Admin / Quản lý xem tất cả, Trưởng nhóm xem nhóm mình, NVKD / Telesale chỉ xem của mình.
- **Dữ liệu trùng:** khi tạo / sửa khách hàng trùng mã KH, MST, SĐT hoặc tên (không phân biệt hoa thường, dấu) hệ thống cảnh báo và cho chọn vẫn lưu hay hủy; danh sách khách hàng có nhãn **Trùng** và ô lọc **Khách hàng trùng dữ liệu**; trang **Thiết lập → Dữ liệu trùng** liệt kê các nhóm trùng của khách hàng, SKU, vật tư.

### Bước 10. Vai trò SA, mục chỉ dành cho Admin
- **Vai trò SA:** vào **Thiết lập → Nhân viên**, chọn Vai trò = `SA` thì hiện ô **NVKD phụ trách**, tích chọn nhiều NVKD (lưu ở cột `nvkd_phu_trach` của tab `NhanVien`, các tên cách nhau bằng dấu `;`). SA **xem được toàn bộ thông tin** (khách hàng, pipeline, telesale, thu thập thị trường, kế hoạch, mục tiêu, quà tết) của các NVKD được chọn và của chính mình; không sửa được dữ liệu của NVKD.
- **Chỉ Admin thấy và dùng:** Nhật ký làm việc, Nhân viên, Dữ liệu trùng, Phân quyền. Các vai trò khác không thấy các mục này trên menu; máy chủ cũng từ chối (xem nhật ký, thêm / sửa / xóa nhân viên). Lần thiết lập đầu tiên khi chưa có Admin nào thì Quản lý vẫn thêm được nhân viên.

### Bước 11. Cập nhật mới
- **Tạo SKU còn thiếu:** ở **Thiết lập → Danh mục SKU** có nút **Tạo N SKU còn thiếu** (hiện khi bảng Mục tiêu SKU có SKU chưa có trong danh mục). Trong Google Sheet cũng chạy được bằng menu **Thêm SKU còn thiếu vào danh mục**.
- **Quà tết:** popup chọn quà là danh sách vật tư **tích chọn** (tích = thêm, bỏ tích = bỏ), ô lọc nhanh không bắt buộc; vẫn có nút **Tạo vật tư mới**.
- **Khách hàng:** các ô tổng (Tổng, Đang giao dịch, Tiềm năng, Thiếu thông tin, Trùng) tính theo điều kiện lọc đang chọn. Nút **Xóa khách hàng** nằm cạnh **Sửa thông tin**, hỏi xác nhận trước khi xóa. Khách hàng đã có cơ hội, cuộc gọi Telesale, mục tiêu sản lượng / SKU hoặc đề xuất quà tết thì **không cho xóa** và báo "đã có số liệu".
- **Nhóm khách hàng khi tạo / sửa:** Admin được chọn nhóm (nếu khác nhóm của NVKD, hệ thống ghi cờ cột `nhom_kd_tay` = 1 để không bị đồng bộ lại); vai trò khác tự lấy theo bảng Nhân viên.
- Khi thu hẹp cửa sổ (dưới 1500px), hồ sơ khách hàng hiển thị xuống dưới danh sách. Menu **Nhật ký làm việc** nằm trong nhóm **Thiết lập**.

### Bước 12. Mục tiêu sản lượng: nhóm Cán nóng, ghi chú KH, Top khách hàng
- **Nhóm Cán nóng** là nhóm sản phẩm thứ ba cạnh Mạ màu và Mạ kẽm + Mạ lạnh: nhập **SL năm trước** (chỉ Admin / Quản lý) và **MT năm mục tiêu** ngay trên bảng; có thẻ tổng riêng. Lưu ở 2 cột mới `sl_can_nong`, `mt_can_nong` của tab `MucTieu` (tự thêm). SKU có nhóm **Cán nóng** (tab `SKU`, cột `nhom`) sẽ tự cộng vào MT Cán nóng giống các nhóm khác.
- **Ghi chú KH** (hồ sơ khách hàng) nhập được ngay trên bảng Mục tiêu, bấm **Lưu mục tiêu** thì ghi vào cột `ghi_chu` của tab `KhachHang`. Cột **Ghi chú** bên cạnh là ghi chú của riêng mục tiêu.
- **Top khách hàng:** cột mới `top_kh` trong tab `KhachHang` (nhập ở form khách hàng, vd Top 10 / Top 20 / Top 50 / Top 100 hoặc tự gõ). Hiện nhãn cam cạnh tên khách ở danh sách Khách hàng và bảng Mục tiêu; có bộ lọc **Top khách hàng** ở trang Khách hàng.
- Bảng đầy đủ (lưới) hiển thị từ màn hình **≥ 1800px**; nhỏ hơn dùng dạng bấm tên khách để mở ô nhập.
