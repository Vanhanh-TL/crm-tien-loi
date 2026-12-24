// Khai báo thực thể: trường logic (k) ↔ tên cột thật trong Base (tìm theo regex trên tên đã bỏ dấu).
// al: danh sách regex ưu tiên từ trên xuống; mỗi cột Base chỉ gán cho 1 trường logic. "{Y}" = năm đang chọn.
// Nếu Base đặt tên cột khác, chỉ cần sửa/ thêm regex ở đây. Xem /api/schema-check để biết cột nào chưa khớp.

const F = (k, label, al, o = {}) => ({ k, label, al, ...o });

export const NVKD_GROUPS = "nhom kd ?[1-4]|kd ?[1-4]|telesale|cong tac vien|ctv|^sa$|sale admin";
export const GROUP_OPTIONS = ["Nhóm KD1", "Nhóm KD2", "Nhóm KD3", "Nhóm KD4", "Telesale", "Cộng tác viên", "SA"];

export const ENTITIES = {
  kh: {
    title: "Khách hàng đại diện",
    tableMatch: "khach hang dai dien|dai dien",
    ownerKeys: ["nvkd"],
    groupKey: "nhom",
    fields: [
      F("pn", "Khách hàng pháp nhân", ["^phap nhan$", "^ten khach hang phap nhan", "^khach hang phap nhan"]),
      F("ten", "Tên khách hàng", ["ten kh crm", "ten khach hang crm", "ten khach hang", "^ten kh"]),
      // Dữ liệu cũ: "Tên khách hàng (CRM)" còn trống, tên nằm ở cột "Tên khách hàng đại diện" → dùng làm tên dự phòng
      F("ten_dd", "Tên khách hàng đại diện", ["^ten khach hang dai dien$"]),
      F("ten_t", "Tên KH đại diện (T)", ["^ten kh dai dien"]),
      F("malark", "Mã Lark", ["ma lark", "ma kh dai dien"]),
      F("mst", "Mã số thuế", ["^mst$", "ma so thue", "^mst"]),
      F("sdtdn", "SĐT chủ DN", ["so dien thoai doanh nghiep", "sdt chu d", "sdt chu doanh", "dien thoai doanh nghiep"]),
      F("phutrachmua", "Phụ trách mua hàng", ["phu trach mua"]),
      F("dtmua", "Điện thoại mua hàng", ["dien thoai mua", "sdt mua"]),
      F("email", "Email", ["^email"]),
      F("website", "Website", ["website", "web site", "websize"]),
      F("vungmien", "Vùng miền", ["vung mien", "^ten khu vuc"]),
      F("tinh", "Tỉnh", ["tinh.*tp.*cu", "^tinh"]),
      F("loaihinh", "Loại hình pháp nhân", ["loai hinh phap nhan", "loai hinh"]),
      F("nganh", "Ngành nghề kinh doanh", ["nganh nghe"]),
      F("diachi_moi", "Địa chỉ", ["dia chi.*moi", "dia chi theo mst", "dia chi.*cu", "dia chi.*tinh", "^dia chi$"]),
      // Cột tra cứu Họ và tên từ liên kết Hồ sơ nhân sự (vd "NVKD đang phụ trách tra cứu"): khai báo TRƯỚC nvkd để nvkd không chiếm nhầm
      F("nvkd_ten", "Tên NVKD (tra cứu)", ["^nvkd.*tra cuu", "^nvkd phu trach$", "^ten nvkd", "^ho (va )?ten nvkd"]),
      F("nvkd", "NVKD đang phụ trách", ["^nvkd dang phu trach$", "nvkd.*dang phu trach", "nvkd.*phu trach", "^nvkd"]),
      F("nhom", "Nhóm KD", ["^nhom kd$", "^nhom kinh doanh phu trach", "^nhom kinh doanh", "^nhom kd"]), // ưu tiên cột tra cứu "Nhóm KD" (từ Hồ sơ nhân sự)
      F("nguoiphutrach", "Người phụ trách", ["^nguoi phu trach"]),
      F("trangthai", "Trạng thái khách hàng", ["trang thai khach hang", "^trang thai"]),
      F("hang", "Phân hạng khách hàng", ["^phan hang khach hang", "^phan hang", "^xep hang khach hang", "^hang khach hang$"]), // Kim cương / Bạch kim / Vàng / Bạc
      F("logo", "Logo doanh nghiệp", ["logo"]),
      F("sl", "Sản lượng", ["san luong {Y}"], { yearly: true }),
      F("ds", "Doanh số", ["doanh so {Y}"], { yearly: true }),
      F("skus", "SKUs", ["^skus?$", "sku"]),
      F("hmcn_cd", "Giá trị tiền HMCN cố định", ["hmcn co dinh"]),
      F("hmcn_lh", "Giá trị HMCN linh hoạt", ["^gia tri hmcn linh hoat"]),
      F("hmcn_lht", "Giá trị tiền HMCN linh hoạt", ["hmcn linh hoat"]),
      F("congno", "Công nợ hiện tại", ["cong no hien tai", "cong no"]),
      F("stk", "STK ngân hàng", ["so tai khoan", "stk"]),
      F("nganhang", "Tên ngân hàng", ["ten ngan hang"]),
      F("chinhanh", "Chi nhánh ngân hàng", ["chi nhanh ngan hang", "chi nhanh"]),
      // Thu hồi (hộp kiểm, người có quyền Sửa bấm trong chi tiết, phải nhập nguyên nhân): khách đã thu hồi không tính vào tổng, không hiện để chọn ở các phiếu, chỉ Admin còn thấy
      F("thuhoi", "Đã thu hồi", ["^thu hoi$", "^da thu hoi", "^thu hoi khach", "^thu hoi"]),
      F("lydothuhoi", "Nguyên nhân thu hồi", ["^nguyen nhan thu hoi", "^ly do thu hoi"], { w: true }),
    ],
    autoCols: { thuhoi: ["Thu hồi", 7], lydothuhoi: ["Nguyên nhân thu hồi", 1] },
    unique: "ten",
    legal: true,
    // NVKD = cột tra cứu "NVKD phụ trách" (Lark trả sẵn chữ, không phải ghép tên); Nhóm KD = cột tra cứu "Nhóm KD"
    list: ["ten", "hang", "tinh", "nvkd", "nhom", "sdtdn", "diachi_moi"],
    listLabels: { nvkd: "NVKD phụ trách", nhom: "Nhóm KD phụ trách", hang: "Phân hạng" },
    // Sắp xếp mặc định theo Phân hạng: Kim cương → Bạch kim → Vàng → Bạc → chưa xếp hạng (cùng hạng: theo tên)
    sort: { k: "hang", d: 1 },
    rank: { hang: ["kim cuong", "bach kim", "vang", "bac"] },
    filters: [
      { k: "ten", label: "Tên khách hàng", type: "text" },
      { k: "nvkd", label: "NVKD", type: "select" },
      { k: "tinh", label: "Tỉnh", type: "select" },
      { k: "nhom", label: "Nhóm KD", type: "select" },
      { k: "hang", label: "Phân hạng", type: "select" },
    ],
    totals: ["kh_all", "kh_cty", "kh_nvkd", "kh_ps", "kh_nops"],
    detail: [
      { title: "Thông tin chung", keys: ["logo", "ten", "hang", "malark", "mst", "sdtdn", "email", "website", "vungmien", "tinh", "loaihinh", "nganh", "diachi_moi"] },
      { title: "Hạn mức và công nợ", keys: ["skus", "hmcn_cd", "hmcn_lh", "hmcn_lht", "congno"] },
      { title: "Thông tin ngân hàng", keys: ["stk", "nganhang", "chinhanh"] },
      { title: "Trạng thái khách hàng", keys: ["trangthai", "thuhoi", "lydothuhoi"] },
    ],
    form: [
      { k: "ten", req: true }, { k: "sdtdn" }, { k: "phutrachmua" }, { k: "dtmua" }, { k: "diachi_moi" },
      { k: "tinh", req: true }, { k: "mst" },
      // NVKD đang phụ trách: nhân viên thêm mới → tự là người nhập (ẩn ô); Admin, SA, Trưởng phòng được chọn người khác (mặc định là chính mình)
      { k: "nvkd", req: true, roles: ["Admin", "SA", "Trưởng phòng"], selfIfHidden: true },
    ],
    assign: ["nvkd"], // cột gán người: Trưởng phòng chỉ gán trong phòng/nhóm của mình
  },

  pn: {
    title: "Khách hàng pháp nhân",
    tableMatch: "1\\.2.*phap nhan||phap nhan",
    ownerKeys: ["nvkd"],
    groupKey: "nhom",
    unique: "ten",
    fields: [
      F("ten", "Tên khách hàng pháp nhân CRM", ["^ten khach hang phap nhan crm"]),
      F("mabravo", "Mã Bravo", ["^ma bravo$"]),
      F("mst", "Mã số thuế", ["^ma so thue - bravo", "^ma so thue"]),
      F("dd", "Tên khách hàng đại diện", ["^1\\.1\\.? ?(data )?khach hang dai dien", "^1\\.1.*dai dien", "^ten kh dai dien$"]), // lấy từ cột "1.1 Khách hàng đại diện"
      // Ô nhập trên app (đặt trước cột Bravo để giành cột ghi được; chỉ nhận cột ghi được; cột Bravo đồng bộ/công thức thì app tự tạo cột riêng — xem autoCols)
      F("sdt_n", "Điện thoại", ["^dien thoai(?!.*bravo)", "^so dien thoai", "^sdt"], { w: true }),
      F("diachi_n", "Địa chỉ", ["^dia chi(?!.*bravo)"], { w: true }),
      F("sdt", "Điện thoại (Bravo)", ["^dien thoai - bravo", "^dien thoai"]),
      F("diachi", "Địa chỉ (Bravo)", ["^dia chi - bravo", "^dia chi"]),
      F("ten2", "Tên thứ 2 Bravo", ["^ten thu 2"]),
      // Pháp nhân: NVKD theo cột "NVKD đang phụ trách - Đại diện", Nhóm KD theo cột "Nhóm KD"
      F("nvkd", "NVKD đang phụ trách", ["^nvkd dang phu trach - dai dien", "^nvkd dang phu trach", "nvkd dang phu trach", "^nvkd phu trach \\(cong thuc\\)"]),
      F("nhom", "Nhóm KD", ["^nhom kd$", "^phong kinh doanh$", "^nhom kinh doanh", "^nhom kd"]),
      F("tinh", "Tỉnh", ["^tinh/tp$", "^tinh"]),
      F("hdnt", "Hợp đồng nguyên tắc", ["^hop dong nguyen tac"]),
      F("xndh", "Xác nhận đơn hàng", ["^xac nhan don hang"]),
      F("hdkt", "Hợp đồng kinh tế", ["^hop dong kinh te"]),
      F("ds", "Doanh số", ["^doanh so {Y}$"], { yearly: true }),
      F("email", "Email", ["^email", "^e-mail", "^mail$"], { w: true }),
      F("ngaykh", "Ngày trở thành khách hàng", ["^ngay tro thanh (khach hang|kh)", "^ngay thanh khach hang", "^ngay tro thanh"], { w: true }),
    ],
    // Cột app tự tạo trong Base nếu chưa có cột ghi được (tên cột, kiểu Lark: 1 văn bản, 5 ngày)
    autoCols: { sdt_n: ["Điện thoại", 1], diachi_n: ["Địa chỉ", 1], email: ["Email", 1], ngaykh: ["Ngày trở thành khách hàng", 5] },
    list: ["ten", "mabravo", "mst", "tinh", "nvkd", "sdt", "diachi"],
    filters: [
      { k: "ten", label: "Tên khách hàng", type: "text" },
      { k: "nvkd", label: "NVKD", type: "select" },
      { k: "tinh", label: "Tỉnh", type: "select" },
      { k: "nhom", label: "Nhóm KD", type: "select" },
    ],
    totals: ["pn_all", "pn_ps", "pn_nops"],
    detail: [
      { title: "Thông tin chung", keys: ["mabravo", "ten", "nvkd", "mst", "email", "ngaykh", "tinh", "dd"] }, // bỏ Tên thứ 2 Bravo, Địa chỉ, Điện thoại
      { title: "Hợp đồng", keys: ["hdnt", "xndh", "hdkt"] },
    ],
    form: [
      { k: "ten", req: true }, { k: "mabravo" }, { k: "mst", req: true }, { k: "dd", req: true },
      { k: "sdt_n" }, { k: "email" }, { k: "diachi_n" }, { k: "ngaykh" },
    ],
  },

  ttkh: {
    title: "Kế hoạch thị trường",
    tableMatch: "2\\.9.*ke hoach di thi truong||ke hoach di thi truong||^(?!.*(thu thap|tuyen|thuc te)).*ke hoach thi truong",
    ownerKeys: ["nvkd", "thamgia", "thamgia_u", "allnv"],
    groupKey: "nhom",
    fields: [
      F("noidung", "Nội dung kế hoạch", ["noi dung ke hoach"]),
      F("tieude", "Tiêu đề kế hoạch", ["tieu de ke hoach", "tieu de"]),
      F("start", "Ngày dự kiến bắt đầu", ["ngay du kien bat dau", "bat dau"]),
      F("end", "Ngày dự kiến kết thúc", ["ngay du kien ket thuc", "ket thuc"]),
      F("songay", "Số ngày dự kiến", ["so ngay du kien", "so ngay"]),
      F("tinh", "Tỉnh", ["^tinh$"]),
      F("dskh", "Danh sách khách hàng dự kiến", ["^danh sach khach hang du kien$", "^khach hang du kien$", "danh sach khach hang du kien$", "danh sach khach hang"], { ref: "kh" }),
      F("dskh_old", "Danh sách KH dự kiến (dữ liệu cũ)", ["danh sach khach hang du kien\\.{2,}"]),
      F("phuongtien", "Phương tiện sử dụng", ["phuong tien"]),
      F("laixe", "Lái xe", ["lai xe"], { ref: "staff", one: true, need: ["true", "nvkd"] }),
      F("bks", "BKS", ["^bks", "bien kiem soat"], { single: true }),
      F("nvkd", "NVKD đề xuất", ["nvkd de xuat", "nguoi de xuat"]),
      F("thamgia", "Người tham gia cùng", ["^nguoi tham gia cung$", "^nguoi tham gia"], { ref: "staff", need: ["nvkd"] }),
      F("thamgia_u", "Người tham gia (Người)", ["nguoi tham gia cung thi", "nguoi tham gia"]),
      F("allnv", "NV tham gia", ["^tat ca nvkd di thi truong ?\\(app\\)", "^tat ca nvkd", "^ten nvkd tat ca"]), // neo đầu tên: không lấy các cột cũ "Z_…"
      F("allnv_ten", "NV tham gia (công thức)", ["^tat ca nvkd di thi truong$"]), // dự phòng khi cột (APP) trống
      F("duyet_ten", "Người duyệt (tên)", ["^nguoi (phe )?duyet tra cuu"]),
      F("nhom", "Nhóm kinh doanh", ["^nhom kinh doanh$", "^nhom kd$", "^phong ban$"]),
      F("ngaydx", "Ngày đề xuất", ["ngay de xuat"]),
      F("quocgia", "Quốc gia", ["^quoc gia"]),
      F("lydo", "Lý do hủy hoặc cập nhật", ["ly do huy"]),
      F("nguoiduyet", "Người duyệt", ["^nguoi duyet\\.$", "^nguoi duyet$", "^nguoi duyet"]),
      F("duyet", "Trạng thái duyệt", ["trang thai duyet"]),
      F("nguoipheduyet", "Người phê duyệt", ["^nguoi phe duyet$", "^nguoi phe duyet(?!.*app)"], { ref: "staff", one: true, need: ["true", "nvkd"] }),
      // Cột "Người phê duyệt(APP)": form chọn người phê duyệt theo tên nhân sự và ghi vào cột này; bot nhắn người này
      F("nguoipheduyet_app", "Người phê duyệt", ["^nguoi phe duyet.*app", "^nguoi duyet.*app", "nguoi.*(phe )?duyet.*app"], { ref: "staff", one: true, need: [], w: true }),
      F("muctieu", "Mục tiêu chuyến đi", ["muc tieu"]),
      F("ghichu", "Ghi chú", ["ghi chu"]),
      F("file", "File đính kèm", ["file dinh kem"]),
      F("tinhtrang", "Tình trạng kế hoạch", ["tinh trang ke hoach"]),
      F("sott", "Tổng số thông tin thu thập", ["^so tt thu thap", "so tt thu thap"]),
    ],
    list: ["tieude", "start", "end", "songay", "allnv", "duyet", "nguoiduyet"],
    listLabels: { allnv: "NV tham gia" },
    sort: { k: "start", d: -1 },
    filters: [
      { k: "start", label: "Tháng", type: "month" },
      { k: "tinh", label: "Tỉnh", type: "select" },
      { k: "nvkd+thamgia", label: "NVKD", type: "select" },
      { k: "nhom", label: "Nhóm KD", type: "select" },
      { k: "start", label: "Thời gian", type: "range" },
    ],
    totals: ["plan_all", "plan_run", "plan_prop", "plan_done"],
    detail: [
      { title: "Thông tin kế hoạch", keys: ["tieude", "ngaydx", "start", "end", "songay", "sott", "tinh", "dskh", "muctieu", "ghichu", "lydo", "file"] },
      { title: "Phương tiện", keys: ["phuongtien", "laixe", "bks"] },
      { title: "Người tham gia", keys: ["manv", "thamgia", "nhom", "nguoipheduyet_app", "duyet", "tinhtrang"],
        // NVKD đề xuất = NV tạo phiếu (Mã NV tạo, phiếu cũ chưa có thì theo cột NVKD đề xuất); Người duyệt = Người phê duyệt(APP)
        labels: { manv: "NVKD đề xuất", thamgia: "NVKD tham gia cùng", nguoipheduyet_app: "Người duyệt" }, fallback: { manv: "nvkd" } },
    ],
    form: [
      { k: "start", req: true }, { k: "end", req: true }, { k: "songay" }, { k: "tinh" }, { k: "dskh" },
      { k: "phuongtien" }, { k: "nvkd" }, { k: "thamgia" }, { k: "nguoipheduyet_app" }, { k: "muctieu" },
      { k: "ghichu" }, { k: "file" }, { k: "laixe" }, { k: "bks" },
    ],
  },

  ttin: {
    title: "Thông tin thu thập",
    tableMatch: "2\\.11.*thuc te di thi truong||thuc te di thi truong||thu thap",
    ownerKeys: ["nv", "nvapp", "cungchuyen", "nguoitao", "nguoinhap"],
    groupKey: "nhom",
    fields: [
      F("ma", "Mã thu thập TT", ["ma thu thap"]),
      F("ngay", "Ngày tháng thực tế", ["ngay thang"]),
      F("vao", "Thời gian vào", ["thoi gian vao"]),
      F("ra", "Thời gian ra", ["thoi gian ra"]),
      F("nv", "Nhân viên thu thập", ["nhan vien thu thap"]),
      // "Nhân viên thu thập" hiển thị theo cột "NV tạo (APP)" (người tạo phiếu trên app)
      F("nvapp", "NV tạo (APP)", ["^nv tao ?\\(app\\)$", "^nv tao \\(app\\)", "^nhan vien tao ?\\(app\\)"]),
      F("cungchuyen", "Người cùng chuyến đi nhập dữ liệu", ["nguoi cung chuyen"]),
      F("nguoitao", "Người tạo phiếu", ["nguoi tao phieu"]),
      F("nhom", "Nhóm KD", ["^nhom kd$", "^nhom kinh doanh$", "nhom kd", "nhom kinh doanh"]),
      // Cột "Tỉnh." là lựa chọn tham chiếu, Lark không cho ghi qua API → app ghi vào cột chữ "Tỉnh. (app)" (tự tạo), phiếu cũ đọc cột "Tỉnh."
      F("tinh", "Tỉnh", ["^tinh\\. ?\\(app\\)$"]),
      F("tinh_cu", "Tỉnh (cột cũ)", ["^tinh\\.$", "^tinh$"]),
      F("khach", "Khách hàng", ["^khach hang\\.$", "^khach hang$", "^khach hang(?!.*(cu|final))"]),
      F("khach_old", "Khách hàng (dữ liệu cũ)", ["^khach hang ?\\(cu\\)", "^khach hang data cu"]),
      F("khach_old2", "Khách hàng (Final)", ["^khach hang final"]),
      F("anh", "Ảnh kho xưởng", ["anh kho"]),
      F("may", "Máy cần nhập", ["may can nhap"]),
      F("may1", "Số lượng máy 1 lớp", ["may 1 lop"]),
      F("may3", "Số lượng máy 3 lớp", ["may 3 lop"]),
      F("panel_tran", "Số lượng máy Panel trần", ["panel tr"]),
      F("panel_vach", "Số lượng máy Panel vách", ["panel v"]),
      F("tonkho", "Tồn kho hiện tại", ["ton kho hien tai", "tong ton kho"]),
      F("tonld", "Tồn kho hàng liên doanh", ["ton kho hang lien doanh", "lien doanh"]),
      F("slbq", "Sản lượng BQ", ["^san luong bq"]),
      // Cột chữ "Thông tin thu thập" (nhân viên ghi lại thông tin thu thập ở khách); chưa có thì app tự tạo (autoCols)
      F("thongtin", "Thông tin thu thập", ["^thong tin thu thap$", "^thong tin thu thap(?! thi truong)"], { w: true }),
      F("giatt", "Thông tin về giá thị trường", ["thong tin ve gia"]),
      F("tinhhinh", "Tình hình bán hàng", ["^tinh hinh ban hang"]),
      F("ncc", "Thông tin NCC, SP, giá", ["thong tin ncc"], {}),
      F("tongsl", "Tổng sản lượng bình quân", ["tong san luong binh quan"]),
      F("ghichu", "Ghi chú", ["^ghi chu"]),
      F("nvpt", "NVPT phụ trách", ["nvpt phu trach"]),
      F("kehoach", "Kế hoạch thị trường", ["^ke hoach thi truong\\.$", "^ke hoach thi truong"], { plans: true }),
      F("hanhdong", "Hành động", ["^hanh dong"]),
      // Cột trong nhóm "Phát sinh phiếu khác": "Lịch (hẹn) công việc tiếp theo" + "Nội dung công việc của lịch tiếp theo"
      F("hengoilai", "Lịch hẹn công việc tiếp theo", ["^lich (hen )?cong viec tiep", "^lich hen tiep", "ngay hen tiep theo", "hen tiep theo", "^ngay hen"], { w: true }),
      F("congviec", "Nội dung công việc tiếp theo", ["^noi dung cong viec cua lich", "^noi dung cong viec tiep", "^cong viec tiep theo", "^viec tiep theo", "^buoc tiep theo"], { w: true }),
      F("gpsin", "GPS vào", ["^gps vao"]),
      F("gpsout", "GPS ra", ["^gps ra"]),
    ],
    list: ["ma", "ngay", "nv", "tinh", "thongtin", "giatt", "anh"],
    listLabels: { giatt: "Thông tin về giá" },
    sort: { k: "ngay", d: -1 },
    filters: [
      { k: "ngay", label: "Tháng", type: "month" },
      { k: "tinh", label: "Tỉnh", type: "select" },
      { k: "nv", label: "NVKD", type: "select" },
      { k: "nhom", label: "Nhóm KD", type: "select" },
      { k: "ngay", label: "Thời gian", type: "range" },
      { k: "kehoach", label: "Kế hoạch thị trường", type: "combo" },
    ],
    totals: ["tt_all", "tt_kh"],
    detail: [
      { title: "Thông tin thu thập", keys: ["ma", "ngay", "vao", "ra", "gpsin", "gpsout", "nv", "cungchuyen", "nhom", "tinh", "kehoach", "anh"] }, // bỏ Khách hàng (đã có trong mã thu thập), bỏ Hành động
      { title: "Công việc phát sinh", keys: ["hengoilai", "congviec"] },
      { title: "Thị trường", keys: ["thongtin", "giatt", "tinhhinh", "slbq", "tonkho", "tonld", "ncc", "tongsl", "ghichu"] },
      { title: "Máy cần nhập", keys: ["may", "may1", "may3", "panel_tran", "panel_vach"] },
    ],
    form: [
      { k: "kehoach", req: true }, { k: "ngay" }, { k: "tinh", req: true }, { k: "khach" }, { k: "vao", req: true }, { k: "ra", req: true }, { k: "anh", req: true },
      { k: "thongtin" }, { k: "tonkho" }, { k: "tinhhinh" }, { k: "giatt" }, { k: "slbq" }, { k: "ncc" }, { k: "tongsl" },
      { k: "may" }, { k: "may1" }, { k: "may3" }, { k: "panel_tran" }, { k: "panel_vach" }, { k: "ghichu" },
      { k: "hengoilai" }, { k: "congviec" }, // hiện cả ở form thêm và form Check-out
    ],
    autoCols: { hengoilai: ["Lịch công việc tiếp theo", 5], congviec: ["Nội dung công việc của lịch tiếp theo", 1], thongtin: ["Thông tin thu thập", 1], tinh: ["Tỉnh. (app)", 1] },
    cond: [
      { k: "may1", on: "may", re: "1 lop" }, { k: "may3", on: "may", re: "3 lop" },
      { k: "panel_tran", on: "may", re: "panel tran" }, { k: "panel_vach", on: "may", re: "panel vach" },
    ],
  },

  // Mục tiêu tuần: mỗi dòng = 1 khách hàng trong 1 tuần của 1 nhân viên. App thêm hàng loạt (chọn khách hàng), nhân viên nhập các ô mục tiêu rồi Lưu.
  mt: {
    title: "Mục tiêu tuần",
    // Cố định bảng "CRM2.3 Lập kế hoạch tuần" (không dò sang bảng khác tên "Mục tiêu tuần" / "Lập mục tiêu")
    tableMatch: "^crm ?2\\.3\\.? ?lap ke hoach tuan$||^crm ?2\\.3\\.? ?lap ke hoach tuan||crm ?2\\.3.*lap ke hoach tuan",
    ownerKeys: ["nv", "nguoinhap"],
    groupKey: "nhom",
    fields: [
      F("ma", "Mã mục tiêu tuần", ["^ma muc tieu", "^ma ke hoach", "^ma mt", "^ma khtuan", "^ma$"]),
      F("tuan", "Tuần", ["^tuan", "tuan thu", "ngay (bat )?dau tuan", "^tu ngay", "^ngay$"]),
      // Cột Tuần là công thức (tính từ ngày) thì ghi vào cột ngày này: thứ Hai của tuần
      F("tuan_d", "Ngày bắt đầu tuần", ["ngay (bat )?dau tuan", "^tu ngay", "^ngay bat dau", "^ngay lap", "^ngay$", "^thoi gian$"], { w: true }),
      F("khach", "Khách hàng", ["^khach hang\\.?$", "^ten khach hang", "^khach hang(?!.*(cu|final))", "^ten kh", "^kh dai dien", "^khach$"], { ref: "kh", w: true }),
      F("nv", "Nhân viên", ["^nhan vien", "^nvkd", "^nguoi (lap|phu trach|thuc hien)"]),
      F("nhom", "Nhóm KD", ["^nhom kd", "^nhom kinh doanh", "^phong ban"]),
      F("mttt", "Mục tiêu thị trường", ["muc tieu thi truong"]),
      F("mttele", "Mục tiêu telesale", ["muc tieu tele"]),
      // Thực hiện (nhân viên nhập trên lưới); bảng chưa có cột thì app tự tạo (autoCols)
      F("thtele", "Thực hiện Telesale", ["^thuc hien tele", "^so lan tele", "^tele thuc hien", "^ket qua tele"], { w: true }),
      F("thtt", "Số lần thị trường", ["^so lan (di )?thi truong", "^thuc hien thi truong", "^thi truong thuc hien"], { w: true }),
      F("slgiao", "Mục tiêu sản lượng giao hàng đặt", ["giao hang dat", "san luong giao"]),
      F("slton", "Sản lượng bán hàng tồn", ["ban hang ton", "hang ton"]),
      F("slkymoi", "Sản lượng hàng đặt ký mới", ["(ky|ki) moi"]),
      F("trangthai", "Trạng thái", ["^trang thai", "^tinh trang"]),
      F("ghichu", "Ghi chú", ["^ghi chu"]),
      F("nguoinhap", "Người nhập", ["^nguoi nhap"]),
    ],
    autoCols: { thtele: ["Thực hiện Telesale", 2], thtt: ["Số lần thị trường", 2] },
    list: ["ma", "tuan", "khach", "nv", "mttt", "thtt", "mttele", "thtele", "slgiao", "slton", "slkymoi"],
    sort: { k: "tuan", d: -1 },
    filters: [
      { k: "khach", label: "Khách hàng", type: "text" },
      { k: "tuan", label: "Tuần", type: "select" },
      { k: "nv", label: "Nhân viên", type: "select" },
      { k: "nhom", label: "Nhóm KD", type: "select" },
    ],
    totals: ["mt_all", "mt_kh", "mt_done", "mt_s_tt", "mt_s_tele", "mt_s_ton", "mt_s_dat"], // + tổng thị trường / telesale / SL bán tồn / SL bán đặt
    detail: [
      { title: "Mục tiêu tuần", keys: ["ma", "tuan", "khach", "nv", "nhom", "trangthai"] },
      { title: "Chỉ tiêu", keys: ["mttt", "thtt", "mttele", "thtele", "slgiao", "slton", "slkymoi", "ghichu"] },
    ],
    form: [
      { k: "khach", req: true }, { k: "tuan", req: true }, { k: "mttt" }, { k: "thtt" }, { k: "mttele" }, { k: "thtele" }, { k: "slgiao" }, { k: "slton" }, { k: "slkymoi" }, { k: "ghichu" },
    ],
    targets: ["mttt", "thtt", "mttele", "thtele", "slgiao", "slton", "slkymoi", "ghichu"], // các ô nhân viên nhập trên lưới
  },

  // Đề xuất phân hạng khách hàng theo quý (bảng "CRM2.6 Đề xuất phân hạng khách hàng"): danh sách khách do công ty chép sẵn,
  // NVKD phụ trách khách chỉ điền "Phân hạng NVKD đề xuất" + "Lý do" (máy chủ chặn sửa cột khác / khách của người khác)
  dxph: {
    title: "Đề xuất phân hạng khách hàng",
    // Phần duyệt: bảng chưa có cột nào về duyệt thì app tự tạo 2 cột này (true: đã có cột cùng loại, kể cả tra cứu / công thức, thì không tạo)
    autoCols: { duyet: ["Trạng thái duyệt", 3, { options: [{ name: "Duyệt" }, { name: "Không duyệt" }] }, true], nguoiduyet: ["Người duyệt", 1, null, true] },
    tableMatch: "^crm ?2\\.6\\.? ?de xuat phan hang||crm ?2\\.6.*de xuat||de xuat phan hang",
    ownerKeys: ["nvkd"],
    groupKey: "nhom",
    fields: [
      F("khach", "Tên khách hàng", ["^khach hang\\.?$", "^ten khach hang", "^khach hang dai dien", "^ten kh", "^khach hang(?!.*(phap nhan|de xuat|phan hang))", "^ten (cong ty|doanh nghiep|don vi)", "^(cong ty|doanh nghiep|don vi)$", "^kh\\.?$", "^ten$", "^(?!.*(nvkd|nhan vien|phu trach|tinh|ma kh|ma khach|phan hang|han muc|hang muc|de xuat|nhom)).*khach hang(?!.*(phap nhan|de xuat|phan hang|nhom|so luong))"], { ref: "kh" }),
      F("tinh", "Tỉnh", ["^tinh", "^tinh.*tp"]),
      F("nvdx", "Phân hạng NVKD đề xuất", ["nvkd de xuat", "nhan vien de xuat", "^phan hang nvkd", "^hang nvkd", "^han muc nvkd", "^hang muc nvkd"], { w: true }),
      F("ctdx", "Phân hạng công ty đề xuất", ["cong ty de xuat", "^phan hang cong ty", "^hang cong ty", "^han muc cong ty", "^hang muc cong ty"]),
      F("nvkd", "NVKD phụ trách", ["^nvkd phu trach", "^nvkd dang phu trach", "^nvkd(?!.*de xuat)", "^nhan vien kinh doanh"]),
      F("nhom", "Nhóm kinh doanh", ["^nhom kinh doanh", "^nhom kd", "^nhom"]),
      F("quy", "Quý phân hạng", ["^quy phan hang", "^quy", "^ky phan hang", "^ky"]),
      F("lydo", "Lý do", ["^ly do"], { w: true }),
      // only: chỉ các vai trò này nhận được dữ liệu cột (máy chủ bỏ hẳn khỏi dữ liệu gửi cho người khác)
      F("duyet", "Duyệt", ["^trang thai (phe )?duyet", "^tinh trang (phe )?duyet", "^ket qua (phe )?duyet", "^(phe )?duyet$", "^(?!.*(nguoi|ngay|thoi gian|ghi chu|ly do|nguyen nhan|y kien|hang)|nv|ten|ma ).*duyet", "^(?!.*(nguoi|ngay|thoi gian|ghi chu|ly do|nguyen nhan|y kien)).*hang.*duyet"], { only: ["Admin", "Trưởng phòng"] }),
      F("nguoiduyet", "Người duyệt", ["^nguoi (phe )?duyet$", "^nguoi (phe )?duyet", "nguoi.*duyet", "^(nv|ten).*duyet"], { only: ["Admin", "Trưởng phòng"] }),
    ],
    list: ["khach", "tinh", "nvkd", "nhom", "quy", "ctdx", "nvdx", "lydo"],
    sort: { k: "khach", d: 1 },
    rank: { ctdx: ["kim cuong", "bach kim", "vang", "bac"], nvdx: ["kim cuong", "bach kim", "vang", "bac"] },
    filters: [
      { k: "khach", label: "Khách hàng", type: "text" },
      { k: "quy", label: "Quý", type: "select" },
      { k: "nvkd", label: "NVKD", type: "select" },
      { k: "nhom", label: "Nhóm KD", type: "select" },
    ],
    totals: [],
    detail: [{ title: "Đề xuất phân hạng", keys: ["khach", "tinh", "nvkd", "nhom", "quy", "ctdx", "nvdx", "lydo"] }],
    form: [],
  },

  // Mục tiêu năm của khách hàng (bảng "Mục tiêu năm của khách hàng"): công ty nhập trong Base, app CHỈ XEM
  mtn: {
    title: "Mục tiêu năm",
    tableMatch: "muc tieu nam cua khach hang||muc tieu nam",
    readonly: true, // không thêm / sửa / xoá trên app, không tạo thêm cột trong bảng này
    ownerKeys: ["nv"],
    groupKey: "nhom",
    fields: [
      F("khach", "Tên khách hàng", ["^ma khach hang", "^khach hang", "^ten khach hang"], { ref: "kh" }), // cột liên kết → app hiện tên khách
      F("nv", "Người phụ trách", ["^nvkd phu trach", "^nguoi phu trach", "^nvkd"]),
      F("mamau", "Mục tiêu mạ màu", ["muc tieu ma mau"]),
      F("kemlanh", "Mục tiêu kẽm + lạnh", ["muc tieu kem", "muc tieu.*lanh"]),
      F("cannong", "Mục tiêu cán nóng", ["muc tieu can nong"]),
      F("tu", "Thời gian áp dụng", ["thoi gian ap dung"]),
      F("den", "Thời gian kết thúc", ["thoi gian ket thuc"]),
      F("nam", "Năm mục tiêu", [], { from: "tu" }), // không phải cột trong Base: lấy năm của Thời gian áp dụng
      F("nhom", "Nhóm kinh doanh", ["^nhom kinh doanh", "^nhom kd", "^nhom"]),
      F("ma", "Mã mục tiêu", ["^ma muc tieu"]),
    ],
    list: ["khach", "nv", "mamau", "kemlanh", "cannong", "nam"],
    sort: { k: "nam", d: -1 },
    filters: [
      { k: "nam", label: "Năm", type: "select" },
      { k: "khach", label: "Khách hàng", type: "text" },
      { k: "nv", label: "Người phụ trách", type: "select" },
      { k: "nhom", label: "Nhóm KD", type: "select" },
    ],
    totals: ["mtn_mamau", "mtn_kemlanh", "mtn_cannong"],
    detail: [{ title: "Mục tiêu năm", keys: ["ma", "khach", "nv", "nhom", "nam", "tu", "den", "mamau", "kemlanh", "cannong"] }],
    form: [],
  },

  // Telesale: chỉ dùng các cột dưới đây; cột thừa của bảng (Văn bản 5, Đơn giá, Màu, Tỷ trọng, Hành động…) không hiện ở app.
  // Ngày liên hệ tự ghi lúc thêm mới; Tỉnh tự lấy theo khách hàng đã chọn; Người liên hệ mặc định là người đang nhập.
  tele: {
    title: "Telesale",
    tableMatch: "telesale|tele sale",
    mapKey: "telesale", // khóa trong TABLE_MAP (wrangler.toml)
    ownerKeys: ["nguoilh", "nguoinhap"],
    groupKey: "nhom",
    noAudit: true,
    fields: [
      F("ma", "Mã trao đổi", ["^ma trao doi", "^ma telesale", "^ma tele", "^ma cuoc goi", "^ma$"]),
      F("ngay", "Ngày liên hệ", ["^ngay lien he", "^ngay thang", "^ngay trao doi", "^ngay goi", "^ngay$"]),
      F("khach", "Khách hàng", ["^khach hang\\.?$", "^ten khach hang", "^khach hang(?!.*(tiem nang|cu|final))"], { ref: "kh", one: true }),
      F("nguoimua", "Người mua hàng", ["^nguoi mua hang", "^nguoi mua", "phu trach mua"], { ref: "contact", one: true }),
      F("noidung", "Nội dung trao đổi", ["^noi dung trao doi", "^noi dung(?!.*(cong viec|lich))"]),
      F("tiemnang", "Tiềm năng của khách", ["tiem nang"]),
      F("kenh", "Kênh", ["^kenh"]),
      F("ketqua", "Kết quả", ["^ket qua"]),
      // Cột trong nhóm "Công việc phát sinh khi nhập": "Lịch (hẹn) công việc tiếp theo" + "Nội dung công việc của lịch tiếp theo"
      F("hengoilai", "Lịch hẹn công việc tiếp theo", ["^lich (hen )?cong viec tiep", "^lich hen tiep", "ngay hen tiep theo", "hen tiep theo", "hen goi lai", "^ngay hen", "goi lai"], { w: true }),
      F("congviec", "Nội dung công việc tiếp theo", ["^noi dung cong viec cua lich", "^noi dung cong viec tiep", "^cong viec tiep theo", "^viec tiep theo", "^buoc tiep theo", "hanh dong tiep theo", "viec can lam"], { w: true }),
      F("batdau", "Bắt đầu", ["^bat dau", "thoi gian bat dau", "gio bat dau"]),
      F("ketthuc", "Kết thúc", ["^ket thuc", "thoi gian ket thuc", "gio ket thuc"]),
      F("thoiluong", "Thời lượng (phút)", ["^thoi luong", "so phut"]),
      F("nguoilh", "Người liên hệ", ["^nguoi lien he", "^nguoi thuc hien", "^nhan vien telesale", "^telesale$", "^nhan vien"], { ref: "staff", one: true, need: [] }),
      F("tinh", "Tỉnh", ["^tinh$", "^tinh ?/ ?tp", "^tinh ?\\(", "^tinh\\.", "^tinh thanh"]),
      F("nhom", "Nhóm KD", ["^nhom kd", "^nhom kinh doanh", "^phong ban$"]),
    ],
    list: ["ma", "tinh", "nguoilh", "nhom", "ngay"], // nhom: bảng không có cột Nhóm KD thì app lấy theo Hồ sơ nhân sự của người liên hệ
    listLabels: { ngay: "Ngày liên hệ" },
    sort: { k: "ngay", d: -1 },
    filters: [
      { k: "ngay", label: "Tháng", type: "month" },
      { k: "tinh", label: "Tỉnh", type: "select" },
      { k: "nguoilh", label: "Người liên hệ", type: "select" },
      { k: "nhom", label: "Nhóm KD", type: "select" },
      { k: "tiemnang", label: "Tiềm năng", type: "select" },
      { k: "ketqua", label: "Kết quả", type: "select" },
      { k: "khach", label: "Khách hàng", type: "combo" },
      { k: "ngay", label: "Thời gian", type: "range" },
    ],
    totals: ["tele_all", "tele_kh"],
    detail: [
      { title: "Thông tin trao đổi", keys: ["ngay", "ma", "khach", "nguoimua", "kenh", "ketqua", "noidung", "tiemnang", "nguoilh", "nhom", "batdau", "ketthuc", "thoiluong"] },
      { title: "Công việc tiếp theo", keys: ["hengoilai", "congviec"] },
    ],
    // Kênh / Kết quả: chỉ hiện khi bảng Base có cột tương ứng; Ngày hẹn / Công việc tiếp theo: chưa có cột thì app tự tạo (autoCols)
    autoCols: { hengoilai: ["Lịch công việc tiếp theo", 5], congviec: ["Nội dung công việc của lịch tiếp theo", 1] },
    form: [
      { k: "khach", req: true }, { k: "nguoimua" }, { k: "kenh" }, { k: "ketqua" }, { k: "noidung" }, { k: "tiemnang" }, { k: "hengoilai" }, { k: "congviec" }, { k: "nguoilh" },
    ],
  },
};

// Người liên hệ (bảng "1.4. Người liên hệ"): danh sách giống khách hàng đại diện (STT, tổng, tìm theo tên)
ENTITIES.lh = {
  title: "Người liên hệ",
  tableMatch: "1\\.4.*nguoi lien he||^nguoi lien he||nguoi lien he",
  mapKey: "lienhe",
  ownerKeys: ["nvkd", "nguoinhap"],
  groupKey: "nhom",
  looseVis: true, // dòng chưa có NVKD / nhóm thì mọi người cùng xem (dữ liệu tham chiếu cho Telesale)
  fields: [
    F("ten", "Họ và tên", ["^ho va ten", "^ho ten", "^ten nguoi lien he", "^nguoi lien he", "^ten lien he", "^ten$"]),
    // Cột chữ "Người mua hàng" (tên người mua hàng của khách); không nhận cột "Người mua hàng cũ"
    F("nguoimua", "Người mua hàng", ["^nguoi mua hang$", "^ten nguoi mua hang$", "^nguoi mua hang(?!.*cu)"]),
    F("khach", "Khách hàng", ["^ten khach hang", "^khach hang", "^cong ty", "^doanh nghiep"]),
    F("vaitro", "Vai trò", ["^vai tro", "^chuc vu", "^chuc danh", "^vi tri"]),
    F("sdt", "Số điện thoại", ["^so dien thoai", "^dien thoai", "^sdt"]),
    F("email", "Email", ["^email", "^e-mail"]),
    F("nvkd", "NVKD phụ trách", ["^nvkd", "nvkd.*phu trach", "^nhan vien (kinh doanh )?phu trach", "^nguoi phu trach"]),
    F("nhom", "Nhóm KD", ["^nhom kd", "^nhom kinh doanh", "^phong kinh doanh", "^phong ban"]),
    F("tinhtrang", "Tình trạng làm việc", ["^tinh trang lam viec", "^tinh trang", "^trang thai"]),
    F("diachi", "Địa chỉ", ["^dia chi"]),
    F("ghichu", "Ghi chú", ["^ghi chu"]),
  ],
  list: ["ten", "nguoimua", "khach", "nvkd", "nhom", "vaitro", "sdt", "tinhtrang"],
  filters: [
    { k: "ten", label: "Tên người liên hệ", type: "text" },
    { k: "nguoimua", label: "Người mua hàng", type: "text" },
    { k: "khach", label: "Khách hàng", type: "text" },
    { k: "nvkd", label: "NVKD", type: "select" },
    { k: "nhom", label: "Nhóm KD", type: "select" },
    { k: "tinhtrang", label: "Tình trạng", type: "select" },
  ],
  totals: ["lh_all", "lh_kh", "lh_on"],
  detail: [
    { title: "Thông tin người liên hệ", keys: ["ten", "nguoimua", "khach", "vaitro", "sdt", "email", "diachi", "tinhtrang", "ghichu"] },
    { title: "Người phụ trách", keys: ["nvkd", "nhom"] },
  ],
  form: [{ k: "ten", req: true }, { k: "nguoimua" }, { k: "khach" }, { k: "vaitro" }, { k: "sdt" }, { k: "email" }, { k: "diachi" }, { k: "tinhtrang" }, { k: "ghichu" }],
};

// Chuyển giao khách hàng (bảng "CRM2.5 Chuyển giao khách hàng")
ENTITIES.cg = {
  title: "Chuyển giao khách hàng",
  tableMatch: "crm ?2\\.5.*chuyen giao||chuyen giao khach hang||chuyen giao",
  mapKey: "chuyengiao",
  ownerKeys: ["nvcu", "nvnhan", "nvbg", "nguoipheduyet", "nguoipheduyet_app", "nguoinhap"],
  groupKey: "nhom",
  looseVis: true,
  fields: [
    F("ma", "Mã chuyển giao", ["^ma chuyen giao", "^ma phieu", "^ma$"]),
    // Tên khách hàng: cột liên kết 2 chiều với bảng Khách hàng đại diện
    // w: chỉ nhận cột ghi được (liên kết 2 chiều / chữ), không nhận nhầm cột tra cứu tên khách
    F("khach", "Khách hàng", ["^khach hang\\.?$", "^ten khach hang chuyen giao", "^khach hang chuyen giao", "^ten khach hang\\.?$", "^khach hang(?!.*(cu|final))", "^ten kh"], { ref: "kh", one: true, w: true }),
    F("tinh", "Tỉnh", ["^tinh"]), // tra cứu theo khách hàng
    F("nvcu", "NVKD phụ trách", ["^nv(kd)? dang phu trach", "^nhan vien dang phu trach", "^nvkd phu trach", "^nvkd cu", "^nv cu", "^nguoi phu trach hien tai", "^nvkd hien tai"]), // tra cứu
    F("nvbg", "NVKD bàn giao", ["^nvkd ban giao$", "^nvkd ban giao"]), // cột "NVKD bàn giao" (hiển thị ở danh sách)
    F("nvnhan", "NVKD nhận bàn giao", ["^nvkd nhan ban giao", "^nvkd nhan chuyen giao", "^nvkd nhan", "^nv nhan", "^nhan vien nhan", "^nguoi nhan", "^nvkd moi", "^nv moi"], { ref: "staff", one: true, need: [] }),
    F("nguoipheduyet", "Người phê duyệt", ["^nguoi phe duyet$", "^nguoi phe duyet(?!.*app)", "^nguoi duyet(?!.*app)"], { ref: "staff", one: true, need: [] }),
    // Người phê duyệt (app): cột Người, chọn theo Hồ sơ nhân sự; bot nhắn người này
    F("nguoipheduyet_app", "Người phê duyệt", ["^nguoi phe duyet.*app", "^nguoi duyet.*app", "nguoi.*(phe )?duyet.*app"], { ref: "staff", one: true, need: [], w: true }), // cột "Người phê duyệt(APP)"
    F("loai", "Loại chuyển giao", ["^loai chuyen giao", "^loai ban giao", "^loai$"]),
    F("lydo", "Lý do chuyển giao", ["^ly do chuyen giao", "^ly do"]),
    F("ghichu", "Ghi chú", ["^ghi chu"]),
    F("ngayduyet", "Ngày duyệt", ["^ngay (phe )?duyet"]),
    F("ngay", "Ngày chuyển giao", ["^ngay chuyen giao", "^ngay de xuat", "^ngay tao", "^ngay$"]),
    // Trạng thái duyệt theo luồng duyệt trong Base: Duyệt / Không phê duyệt
    F("trangthai", "Trạng thái duyệt", ["^trang thai duyet$", "^trang thai duyet", "trang thai duyet", "^ket qua duyet", "^trang thai(?!.*(chuyen giao|ban giao))", "^trang thai", "^tinh trang"]),
    F("nhom", "Nhóm KD", ["^nhom kd", "^nhom kinh doanh", "^phong"]),
    F("diachi", "Địa chỉ", ["^dia chi$", "^dia chi"]), // tra cứu theo khách hàng
    F("nvcu_cu", "NVKD cũ phụ trách", ["^nhan vien cu phu trach", "^nvkd cu phu trach"]),
    F("ngayht", "Ngày hoàn thành chuyển giao", ["^ngay hoan thanh chuyen giao", "^ngay hoan thanh"]),
    F("nguoiduyet", "Người duyệt", ["^nguoi duyet$"]), // cột tra cứu "Người duyệt"
    F("ngaytao", "Ngày tạo phiếu", ["^ngay tao ma$", "^ngay tao$"]), // cột "Ngày tạo mã" (Lark tự ghi lúc tạo) → sắp xếp danh sách
  ],
  // Danh sách: STT - Khách hàng - Loại - Tỉnh - NVKD phụ trách - NVKD bàn giao - Lý do - Ngày chuyển giao (ngày duyệt) - NV tạo
  list: ["khach", "loai", "tinh", "nvcu", "nvbg", "lydo", "ngayduyet", "manv"],
  listLabels: { nvcu: "NVKD phụ trách", nvbg: "NVKD bàn giao", ngayduyet: "Ngày chuyển giao", manv: "NV tạo" },
  listAlt: { nvbg: "nvnhan", ngayduyet: "ngay" }, // bảng chưa có cột thì hiện cột thay thế
  sort: { k: "ngaytao", d: -1 }, // phiếu tạo mới nhất lên đầu
  filters: [
    { k: "khach", label: "Khách hàng", type: "text" },
    { k: "nvcu", label: "NVKD phụ trách", type: "select" },
    { k: "nvnhan", label: "NVKD nhận", type: "select" },
    { k: "loai", label: "Loại chuyển giao", type: "select" },
    { k: "trangthai", label: "Trạng thái duyệt", type: "select" },
    { k: "ngay", label: "Thời gian", type: "range" },
  ],
  totals: ["cg_all", "cg_month", "cg_ok_month"],
  detail: [
    // bỏ NVKD bàn giao / NVKD nhận bàn giao, Ghi chú; Ngày chuyển giao = Ngày hoàn thành chuyển giao; Người phê duyệt = cột tra cứu Người duyệt
    { title: "Thông tin chuyển giao", keys: ["ma", "khach", "diachi", "tinh", "nhom", "nvcu_cu", "ngayht"],
      labels: { nvcu_cu: "NVKD cũ phụ trách", ngayht: "Ngày chuyển giao", nhom: "Nhóm KD" }, fallback: { ngayht: "ngay" } },
    { title: "Phê duyệt", keys: ["nguoiduyet", "trangthai", "ngayduyet"], labels: { nguoiduyet: "Người phê duyệt" }, fallback: { nguoiduyet: "nguoipheduyet_app" } },
    { title: "Loại và lý do chuyển giao", keys: ["loai", "lydo"] },
  ],
  noHistBox: true, // không hiện khung "Lịch sử bản ghi"
  form: [{ k: "khach", req: true }, { k: "loai" }, { k: "nvnhan", req: true }, { k: "nguoipheduyet_app" }, { k: "lydo", req: true }, { k: "ghichu" }],
};

// Lịch tặng quà tết (bảng "Đề xuất quà tết"): danh sách khách + suất quà do công ty lập trong Base.
// NVKD phụ trách chỉ điền 4 cột lịch / hình thức / tiến độ / người đi cùng của dòng mình phụ trách (máy chủ chặn cột khác và dòng của người khác)
// Cột lựa chọn tham chiếu Lark không cho ghi qua API → app ghi sang cột chữ "<tên cột> (app)"; *_cu = cột gốc, dùng để hiện khi cột (app) còn trống
ENTITIES.qua = {
  title: "Lịch tặng quà tết",
  tableMatch: "^(crm ?[\\d.]+ ?)?de xuat qua tet$||de xuat qua tet||de xuat.*qua tet||de xuat tang qua",
  ownerKeys: ["nvkd"],
  groupKey: "nhom",
  fields: [
    F("khach", "Tên khách hàng", ["^ten khach hang\\.?$", "^khach hang\\.?$", "^ten khach hang(?!.*phap nhan)", "^khach hang(?!.*(phap nhan|phan hang|nhom))", "^ten kh", "^kh\\.?$"], { ref: "kh" }),
    F("nvkd", "NVKD", ["^nvkd\\.$", "^nvkd$", "^nvkd (dang )?phu trach", "^ten nvkd", "^nv(kd)? phu trach", "^nhan vien kinh doanh", "^nguoi phu trach", "^nvkd(?!.*nhom)"]),
    F("nhom", "Nhóm KD", ["^nhom kd\\.$", "^nhom kd", "^nhom kinh doanh", "^nhom nvkd", "^nhom$", "^phong kinh doanh", "^phong ban"]),
    F("tinh", "Tỉnh", ["^tinh$", "^tinh(?! ?(trang|hinh|cach))", "^ten tinh"]),
    F("suat", "Tên suất quà", ["^ten suat qua", "^suat qua", "^ten (phan |goi |set |combo |loai )?qua", "^(phan|goi|set|combo|loai) qua", "^(?!.*(so luong|gia|tien|de xuat)).*suat qua"]),
    F("sl", "Số lượng", ["^so luong$", "^so luong", "^sl$", "^so suat"]),
    F("ma", "Mã đề xuất", ["^stt$", "^ma (de xuat|dx)", "^stt"]), // số tự tăng, vd ĐXQT354 (hiện ở báo cáo theo ngày)
    F("lich", "Dự kiến lịch đi TT", ["^du kien lich di tt", "^du kien lich di", "^du kien lich", "^lich di tt", "^ngay du kien (di|tang)"], { w: true }),
    F("hinhthuc", "Hình thức", ["^hinh thuc ?\\(app\\)$", "^hinh thuc$", "^hinh thuc"], { w: true }),
    F("tiendo", "Tiến độ", ["^tien do ?\\(app\\)$", "^tien do$", "^tien do"], { w: true }),
    F("nguoidi", "Người đi cùng", ["^nguoi di cung ?\\(app\\)$", "^nguoi di cung$", "^nguoi di cung"], { w: true }),
    F("hinhthuc_cu", "Hình thức (cột gốc)", ["^hinh thuc$"]),
    F("tiendo_cu", "Tiến độ (cột gốc)", ["^tien do$"]),
    F("nguoidi_cu", "Người đi cùng (cột gốc)", ["^nguoi di cung$"]),
    // Dùng cho Tổng quan quà tết. Cột "Năm" không bắt buộc: không có / để trống thì app tính mùa Tết theo ngày tạo dòng
    F("tien", "Thành tiền", ["^thanh tien", "^tong (gia tri|tien)", "^gia tri", "^so tien"]),
    F("gia", "Đơn giá", ["^don gia", "^gia( |$)"]),
    F("mien", "Miền", ["^mien$", "^mien ", "^vung mien", "^vung", "^khu vuc"]),
    F("nam", "Năm", ["^nam$", "^nam (tet|qua|de xuat|tang)", "^tet$", "^mua tet"]),
  ],
  list: ["khach", "nvkd", "nhom", "tinh", "suat", "sl", "lich", "hinhthuc", "tiendo", "nguoidi"],
  sort: { k: "khach", d: 1 },
  filters: [{ k: "khach", label: "Khách hàng", type: "text" }, { k: "nvkd", label: "NVKD", type: "select" }, { k: "nhom", label: "Nhóm KD", type: "select" }],
  totals: [],
  detail: [{ title: "Lịch tặng quà tết", keys: ["khach", "nvkd", "nhom", "tinh", "suat", "sl", "lich", "hinhthuc", "tiendo", "nguoidi"] }],
  form: [],
};

// ===== Cơ hội bán hàng (v135): dữ liệu nằm ở các bảng MỚI do app tự tạo trong Base (nút "Tạo bảng" trong module) =====
// Các bảng cơ hội cũ trong Base không dùng tới. Tên bảng bắt đầu bằng "APP1.", "APP2."… để không lẫn với bảng khác;
// đổi hẳn tên thì khai báo TABLE_MAP {"ch":"…","chct":"…","chls":"…"}.
export const CH_STAGES = ["Mới", "Đang trao đổi", "Đã báo giá", "Chốt", "Không chốt"];
export const CH_OPEN = CH_STAGES.slice(0, 3); // còn đang theo: có nhắc hẹn
export const CH_SRC = ["Telesale", "Thị trường", "Khách gọi đến", "Khác"];
export const CH_WHY = ["Giá cao", "Không có hàng", "Giao hàng chậm", "Điều kiện thanh toán", "Mua nơi khác", "Khách hoãn mua", "Khác"];
export const CH_KIND = ["Hàng tồn", "Hàng đặt"];
export const CH_HOW = ["Gọi điện", "Gặp trực tiếp", "Zalo", "Email", "Khác"];
export const CH_MOVE = "Đổi giai đoạn"; // dòng lịch sử do app tự ghi khi đổi giai đoạn
export const CH_DOC = ["Cơ hội", "Báo giá", "Hợp đồng"]; // bảng Chi tiết hàng dùng chung cho cả ba
const opt = (l) => ({ options: l.map((name) => ({ name })) }), DAYF = { date_formatter: "yyyy/MM/dd" }, TIMEF = { date_formatter: "yyyy/MM/dd HH:mm" }, NUMF = { formatter: "1,000" };
// cols: [khóa ô trên app, tên cột trong Base, kiểu cột Lark, thuộc tính]. Cột đầu tiên là cột chính của bảng (Lark chỉ cho kiểu chữ)
// x.kh / x.staff: mã bảng Khách hàng đại diện / Hồ sơ nhân sự để liên kết
export const CH_TABLES = [
  { key: "ch", name: "APP1. Cơ hội", what: "Mỗi cơ hội một dòng: khách hàng, NVKD, nguồn, giai đoạn, ngày hẹn, tổng tiền", cols: (x) => [
    ["ma", "Mã cơ hội", 1], ["stt", "STT", 1005, { auto_serial: { type: "auto_increment_number" } }],
    ["khach", "Khách hàng", 18, { table_id: x.kh, multiple: false }], ["nvkd", "NVKD phụ trách", ...(x.staff ? [18, { table_id: x.staff, multiple: false }] : [1])], ["nhom", "Nhóm KD", 1],
    ["nguon", "Nguồn", 3, opt(CH_SRC)], ["giaidoan", "Giai đoạn", 3, opt(CH_STAGES)], ["hang", "Mặt hàng", 1], ["tongsl", "Tổng số lượng (kg)", 2, NUMF], ["tongtien", "Tổng tiền", 2, NUMF],
    ["ngaychot", "Ngày dự kiến chốt", 5, DAYF], ["hentiep", "Ngày hẹn tiếp", 5, DAYF], ["viechen", "Việc hẹn tiếp", 1], ["lydo", "Lý do không chốt", 3, opt(CH_WHY)], ["ngayxong", "Ngày kết thúc", 5, DAYF],
    ["lancuoi", "Trao đổi gần nhất", 5, DAYF], ["ndcuoi", "Nội dung gần nhất", 1], ["phieu", "Từ phiếu", 1], ["ghichu", "Ghi chú", 1],
    ["manv", "Mã NV tạo", 1], ["tgtao", "Thời gian tạo (app)", 5, TIMEF], ["manv_sua", "Mã NV sửa", 1], ["tgsua", "Thời gian sửa (app)", 5, TIMEF],
  ] },
  { key: "chct", name: "APP2. Chi tiết hàng", what: "Các dòng hàng của cơ hội (sau này dùng chung cho Báo giá, Hợp đồng)", cols: () => [
    ["so", "Mã phiếu", 1], ["loai", "Loại phiếu", 3, opt(CH_DOC)], ["thutu", "Thứ tự", 2, { formatter: "0" }], ["nhomsp", "Nhóm sản phẩm", 1], ["sp", "Sản phẩm", 1], ["size", "Size", 1],
    ["kieu", "Loại hàng", 3, opt(CH_KIND)], ["sl", "Số lượng (kg)", 2, NUMF], ["gia", "Đơn giá", 2, NUMF], ["tien", "Thành tiền", 2, NUMF], ["ghichu", "Ghi chú", 1],
  ] },
  { key: "chls", name: "APP3. Lịch sử trao đổi", what: "Mỗi lần trao đổi với khách một dòng", cols: () => [
    ["so", "Mã cơ hội", 1], ["ngay", "Ngày", 5, TIMEF], ["hinhthuc", "Hình thức", 3, opt([...CH_HOW, CH_MOVE])], ["noidung", "Nội dung", 1], ["giaidoan", "Giai đoạn", 1],
    ["hentiep", "Hẹn tiếp", 5, DAYF], ["viechen", "Việc hẹn", 1], ["nguoi", "Người trao đổi", 1], ["manv", "Mã NV tạo", 1], ["tgtao", "Thời gian tạo (app)", 5, TIMEF],
  ] },
];
// custom: ghi qua /api/cohoi (kèm hàng, lịch sử), không qua đường ghi chung; inner: bảng con, chỉ đọc kèm theo cơ hội
ENTITIES.ch = {
  title: "Cơ hội bán hàng", tableMatch: "^app ?1[. _-]+.*co hoi", mapKey: "cohoi", custom: true, noAudit: true, noManv: true,
  ownerKeys: ["nvkd"], groupKey: "nhom", assign: ["nvkd"],
  fields: [
    F("ma", "Mã cơ hội", ["^ma co hoi$"]),
    F("stt", "STT", ["^stt$"]),
    F("khach", "Khách hàng", ["^khach hang$", "^khach hang"], { ref: "kh", one: true, w: true }),
    F("nvkd", "NVKD phụ trách", ["^nvkd phu trach$", "^nvkd"], { ref: "staff", one: true, need: [], w: true }),
    F("nhom", "Nhóm KD", ["^nhom kd$"]),
    F("nguon", "Nguồn", ["^nguon"]),
    F("giaidoan", "Giai đoạn", ["^giai doan$"]),
    F("hang", "Mặt hàng", ["^mat hang$"]),
    F("tongsl", "Tổng số lượng (kg)", ["^tong so luong"]),
    F("tongtien", "Tổng tiền (đ)", ["^tong tien"]),
    F("ngaychot", "Ngày dự kiến chốt", ["^ngay du kien chot"]),
    F("hentiep", "Ngày hẹn tiếp", ["^ngay hen tiep"]),
    F("viechen", "Việc hẹn tiếp", ["^viec hen tiep"]),
    F("lydo", "Lý do không chốt", ["^ly do khong chot"]),
    F("ngayxong", "Ngày kết thúc", ["^ngay ket thuc"]),
    F("lancuoi", "Trao đổi gần nhất", ["^trao doi gan nhat"]),
    F("ndcuoi", "Nội dung trao đổi gần nhất", ["^noi dung gan nhat"], { rows: 2 }),
    F("phieu", "Từ phiếu", ["^tu phieu"]),
    F("ghichu", "Ghi chú", ["^ghi chu"], { rows: 2 }),
  ],
  list: ["khach", "giaidoan", "hang", "tongsl", "tongtien", "hentiep", "nvkd", "nhom", "ma"],
  listLabels: { tongsl: "Số lượng (kg)", hentiep: "Hẹn tiếp", nvkd: "NVKD" },
  sort: { k: "tgtao", d: -1 },
  filters: [
    { k: "khach", label: "Khách hàng", type: "text" },
    { k: "giaidoan", label: "Giai đoạn", type: "select" },
    { k: "nvkd", label: "NVKD", type: "select" },
    { k: "nhom", label: "Nhóm KD", type: "select" },
    { k: "nguon", label: "Nguồn", type: "select" },
    { k: "hentiep", label: "Ngày hẹn tiếp", type: "range" },
  ],
  totals: ["ch_open", "ch_sl", "ch_tien", "ch_win"],
  detail: [
    { title: "Thông tin cơ hội", keys: ["khach", "ma", "nvkd", "nhom", "nguon", "phieu", "ngaychot", "ghichu"] },
    { title: "Theo dõi", keys: ["hentiep", "viechen", "lancuoi", "ndcuoi", "ngayxong", "lydo"] },
  ],
  form: [{ k: "khach", req: true }, { k: "nvkd", roles: ["Admin", "SA", "Trưởng phòng"] }, { k: "nguon" }, { k: "ngaychot" }, { k: "hentiep" }, { k: "viechen" }, { k: "ghichu" }],
};
const inner = (title, tableMatch, fields) => ({ title, tableMatch, inner: true, readonly: true, noAudit: true, ownerKeys: [], groupKey: "", fields, list: [], filters: [], totals: [], detail: [], form: [] });
ENTITIES.chct = inner("Chi tiết hàng", "^app ?2[. _-]+.*chi tiet", [
  F("so", "Mã phiếu", ["^ma phieu$"]), F("loai", "Loại phiếu", ["^loai phieu$"]), F("thutu", "Thứ tự", ["^thu tu$"]), F("nhomsp", "Nhóm sản phẩm", ["^nhom san pham"]), F("sp", "Sản phẩm", ["^san pham"]), F("size", "Size", ["^size"]),
  F("kieu", "Loại hàng", ["^loai hang$"]), F("sl", "Số lượng (kg)", ["^so luong"]), F("gia", "Đơn giá", ["^don gia"]), F("tien", "Thành tiền", ["^thanh tien"]), F("ghichu", "Ghi chú", ["^ghi chu"]),
]);
ENTITIES.chls = inner("Lịch sử trao đổi", "^app ?3[. _-]+.*trao doi", [
  F("so", "Mã cơ hội", ["^ma co hoi$"]), F("ngay", "Ngày", ["^ngay$"]), F("hinhthuc", "Hình thức", ["^hinh thuc"]), F("noidung", "Nội dung", ["^noi dung"]), F("giaidoan", "Giai đoạn", ["^giai doan"]),
  F("hentiep", "Hẹn tiếp", ["^hen tiep"]), F("viechen", "Việc hẹn", ["^viec hen"]), F("nguoi", "Người trao đổi", ["^nguoi trao doi"]),
]);

// Lịch sử bản ghi do app ghi (cột tùy chọn trong Base): ai thêm, ai sửa, lúc nào
const AUDIT = [
  F("nguoinhap", "Người thêm", ["^nguoi nhap"]),
  F("tgnhap", "Thời gian thêm", ["^thoi gian nhap"]),
  F("nguoisua", "Người chỉnh sửa", ["^nguoi sua"]),
  F("tgsua", "Thời gian chỉnh sửa", ["^thoi gian sua"]),
];
for (const [key, e] of Object.entries(ENTITIES)) {
  // 4 cột quản lý tạo / sửa trên app ("Mã NV tạo", "Thời gian tạo (app)", "Mã NV sửa", "Thời gian sửa (app)"):
  // index.mjs tự tạo khi bảng nối lên app (ensureAuditCols) và tự ghi khi thêm / sửa trên app. Mã NV hiển thị là Họ và tên.
  e.fields.push(F("manv", "Nhân viên tạo", ["^ma nv tao$", "^ma nhan vien tao$"], { w: true }));
  if (key !== "kh" && !e.noManv && !e.list.includes("manv")) e.list.push("manv");
  e.fields.push(F("tgtao", "Thời gian tạo", ["^thoi gian tao( \\(app\\))?$", "^thoi gian nhap( \\(app\\))?$"]));
  e.fields.push(F("manv_sua", "Nhân viên sửa", ["^ma nv sua$", "^ma nhan vien sua$"], { w: true }));
  e.detail.push({ title: "Tạo / sửa bản ghi", keys: ["manv", "tgtao", "manv_sua", "tgsua"] });
  e.fields.push(...AUDIT.map((x) => ({ ...x })));
  if (!e.noAudit && !e.noHistBox) e.detail.push({ title: "Lịch sử bản ghi", keys: ["nguoinhap", "tgnhap", "nguoisua"] });
}
