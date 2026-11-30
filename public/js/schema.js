/* Định nghĩa các bảng dữ liệu + trường trên form. Sửa ở đây để thêm/bớt trường. */
window.OPT = {
  loaiKH: ['Pháp nhân', 'Cá nhân'],
  trangThaiKH: ['Tiềm năng', 'Đang giao dịch', 'Tạm dừng', 'Ngừng giao dịch'],
  diem: ['A', 'B', 'C'],
  nguon: ['Đi thị trường', 'Telesale', 'Giới thiệu', 'Website', 'Zalo OA', 'Facebook', 'Hội chợ', 'Khác'],
  nhomKD: ['Nhóm KD1', 'Nhóm KD2', 'Nhóm KD3', 'Nhóm KD4', 'Telesale'],
  giaiDoan: ['Mới', 'Đủ điều kiện', 'Gửi báo giá', 'Đàm phán', 'Thắng', 'Thua'],
  loaiTT: ['Đối thủ', 'Giá bán', 'Khách hàng mới', 'Nhu cầu thị trường', 'Đại lý / NPP', 'Khác'],
  mucDo: ['Cao', 'Trung bình', 'Thấp'],
  ketQua: ['Không nghe máy', 'Gọi lại sau', 'Quan tâm', 'Hẹn gặp', 'Chốt đơn', 'Từ chối', 'Sai số'],
  trangThaiKeHoach: ['Nháp', 'Đã duyệt', 'Đang thực hiện', 'Hoàn thành'],
  vaiTro: ['Admin', 'Quản lý', 'Trưởng nhóm', 'NVKD', 'Telesale'],   // Admin = Quản lý: toàn quyền
  trangThaiNV: ['Đang làm', 'Nghỉ việc'],
  dvSanLuong: 'tấn',   // Đơn vị ở trang Mục tiêu sản lượng
  nhomSP: ['Mạ màu', 'Mạ kẽm', 'Mạ lạnh'],   // nhóm SKU: "Mạ màu" cộng vào MT mạ màu, còn lại cộng vào MT mạ kẽm + mạ lạnh
  trangThaiSKU: ['Đang bán', 'Ngừng bán'],
  donVi: ['tấn', 'kg', 'cuộn', 'tấm', 'm', 'cái'],   // đơn vị tính của sản phẩm trong cơ hội
  tinh: ['Hà Nội', 'TP Hồ Chí Minh', 'Hải Phòng', 'Đà Nẵng', 'Cần Thơ', 'Huế', 'Bắc Ninh', 'Hưng Yên', 'Quảng Ninh',
    'Thái Nguyên', 'Phú Thọ', 'Ninh Bình', 'Thanh Hóa', 'Nghệ An', 'Hà Tĩnh', 'Quảng Trị', 'Quảng Ngãi', 'Gia Lai',
    'Khánh Hòa', 'Lâm Đồng', 'Đắk Lắk', 'Đồng Nai', 'Tây Ninh', 'Vĩnh Long', 'Đồng Tháp', 'An Giang', 'Cà Mau',
    'Lào Cai', 'Tuyên Quang', 'Cao Bằng', 'Lạng Sơn', 'Sơn La', 'Điện Biên', 'Lai Châu'],
};

/* Phân quyền theo vai trò (Admin luôn toàn quyền). Phải giống defaultPerm_ trong Code.gs */
window.PERM = {
  tables: [['KhachHang', 'Khách hàng'], ['CoHoi', 'Pipeline bán hàng'], ['Telesale', 'Telesale'], ['MucTieu', 'Mục tiêu sản lượng'],
    ['ThiTruong', 'Thu thập thị trường'], ['KeHoach', 'Kế hoạch thị trường'], ['SKU', 'Danh mục SKU'], ['SanPham', 'Danh mục sản phẩm'], ['NhanVien', 'Nhân viên']],
  acts: [['xem', 'Xem'], ['them', 'Thêm'], ['sua', 'Sửa'], ['xoa', 'Xóa']],
  full: r => ['quản lý', 'admin'].includes(String(r || '').trim().toLowerCase()),
  defaults(role, table) {
    const P = (xem, them, sua, xoa) => ({ xem, them, sua, xoa });
    if (this.full(role)) return P(true, true, true, true);
    if (table === 'NhanVien') return P(true, false, false, false);
    if (table === 'SKU' || table === 'SanPham') return P(true, true, false, false);
    return P(true, true, true, false);
  },
};

/* type: text | textarea | select | number | money | date | datetime-local | tel | email | month | staff | customer | list */
window.ENTITIES = {
  KhachHang: {
    label: 'Khách hàng', icon: 'users', title: r => r.ten,
    fields: [
      { key: 'ten', label: 'Tên khách hàng', required: true, full: true },
      { key: 'ma_kh', label: 'Mã KH', placeholder: 'Tự sinh nếu để trống' },
      { key: 'loai', label: 'Loại', type: 'select', options: OPT.loaiKH },
      { key: 'mst', label: 'Mã số thuế' },
      { key: 'trang_thai', label: 'Trạng thái', type: 'select', options: OPT.trangThaiKH },
      { key: 'nguoi_lien_he', label: 'Người liên hệ' },
      { key: 'chuc_vu', label: 'Chức vụ' },
      { key: 'sdt', label: 'Số điện thoại', type: 'tel' },
      { key: 'email', label: 'Email', type: 'email' },
      { key: 'dia_chi', label: 'Địa chỉ', full: true },
      { key: 'tinh', label: 'Tỉnh/TP', type: 'list', options: OPT.tinh },
      { key: 'nhom_kd', label: 'Nhóm KD', type: 'select', options: OPT.nhomKD },
      { key: 'nvkd', label: 'NVKD phụ trách', type: 'staff' },
      { key: 'nguon', label: 'Nguồn', type: 'select', options: OPT.nguon },
      { key: 'diem', label: 'Xếp hạng', type: 'select', options: OPT.diem },
      { key: 'ghi_chu', label: 'Ghi chú', type: 'textarea', full: true },
    ],
  },
  CoHoi: {
    label: 'Cơ hội bán hàng', icon: 'target', title: r => r.ten,
    fields: [
      { key: 'ten', label: 'Tên cơ hội', required: true, full: true },
      { key: 'khach_hang_id', label: 'Khách hàng', type: 'customer', required: true, full: true },
      { key: 'gia_tri', label: 'Giá trị (VNĐ)', type: 'money' },
      { key: 'giai_doan', label: 'Giai đoạn', type: 'select', options: OPT.giaiDoan },
      { key: 'xac_suat', label: 'Xác suất (%)', type: 'number' },
      { key: 'ngay_du_kien', label: 'Ngày dự kiến chốt', type: 'date' },
      { key: 'nvkd', label: 'NVKD phụ trách', type: 'staff' },
      { key: 'ghi_chu', label: 'Ghi chú', type: 'textarea', full: true },
    ],
  },
  ThiTruong: {
    label: 'Thông tin thị trường', icon: 'radar', title: r => r.loai_thong_tin + ' · ' + (r.tinh || ''),
    fields: [
      { key: 'ngay', label: 'Ngày', type: 'date', required: true },
      { key: 'nvkd', label: 'Người thu thập', type: 'staff', required: true },
      { key: 'loai_thong_tin', label: 'Loại thông tin', type: 'select', options: OPT.loaiTT, required: true },
      { key: 'muc_do', label: 'Mức độ quan trọng', type: 'select', options: OPT.mucDo },
      { key: 'tinh', label: 'Tỉnh/TP', type: 'list', options: OPT.tinh },
      { key: 'khu_vuc', label: 'Khu vực / Quận huyện' },
      { key: 'doi_thu', label: 'Đối thủ' },
      { key: 'san_pham', label: 'Sản phẩm' },
      { key: 'gia', label: 'Giá ghi nhận (VNĐ)', type: 'money' },
      { key: 'link_anh', label: 'Link ảnh (Drive/Zalo…)' },
      { key: 'noi_dung', label: 'Nội dung', type: 'textarea', full: true, required: true },
    ],
  },
  KeHoach: {
    label: 'Kế hoạch thị trường', icon: 'calendar', title: r => 'Kế hoạch ' + r.thang + ' · ' + r.nvkd,
    fields: [
      { key: 'thang', label: 'Tháng', type: 'month', required: true },
      { key: 'nvkd', label: 'NVKD', type: 'staff', required: true },
      { key: 'tinh', label: 'Tỉnh/TP', type: 'list', options: OPT.tinh },
      { key: 'khu_vuc', label: 'Khu vực / Tuyến' },
      { key: 'muc_tieu_doanh_so', label: 'Mục tiêu doanh số (VNĐ)', type: 'money' },
      { key: 'thuc_hien_doanh_so', label: 'Thực hiện doanh số (VNĐ)', type: 'money' },
      { key: 'muc_tieu_kh_moi', label: 'Mục tiêu KH mới', type: 'number' },
      { key: 'thuc_hien_kh_moi', label: 'Thực hiện KH mới', type: 'number' },
      { key: 'so_luot_tham', label: 'Số lượt viếng thăm', type: 'number' },
      { key: 'trang_thai', label: 'Trạng thái', type: 'select', options: OPT.trangThaiKeHoach },
      { key: 'hoat_dong', label: 'Hoạt động dự kiến', type: 'textarea', full: true },
      { key: 'ghi_chu', label: 'Ghi chú', type: 'textarea', full: true },
    ],
  },
  Telesale: {
    label: 'Cuộc gọi', icon: 'phone', title: r => r.ten_kh,
    fields: [
      { key: 'ngay', label: 'Thời gian', type: 'datetime-local', required: true },
      { key: 'nhan_vien', label: 'Nhân viên gọi', type: 'staff', required: true },
      { key: 'khach_hang_id', label: 'Khách hàng', type: 'customer', full: true },
      { key: 'ten_kh', label: 'Tên KH (nếu chưa có trong danh sách)' },
      { key: 'sdt', label: 'Số điện thoại', type: 'tel' },
      { key: 'ket_qua', label: 'Kết quả', type: 'select', options: OPT.ketQua, required: true },
      { key: 'thoi_luong_phut', label: 'Thời lượng (phút)', type: 'number' },
      { key: 'hen_goi_lai', label: 'Hẹn gọi lại', type: 'datetime-local' },
      { key: 'ghi_chu', label: 'Ghi chú', type: 'textarea', full: true },
    ],
  },
  MucTieu: {
    label: 'Mục tiêu sản lượng', icon: 'chart', title: r => r.ten_kh + ' · ' + r.nam,
    fields: [
      { key: 'nam', label: 'Năm mục tiêu' },
      { key: 'ma_kh', label: 'Mã KH' },
      { key: 'ten_kh', label: 'Khách hàng' },
      { key: 'nvkd', label: 'NVKD' },
      { key: 'sl_ma_mau', label: 'SL năm trước - Mạ màu (tấn)', type: 'number' },
      { key: 'mt_ma_mau', label: 'Mục tiêu - Mạ màu (tấn)', type: 'number' },
      { key: 'sl_kem_lanh', label: 'SL năm trước - Mạ kẽm + Mạ lạnh (tấn)', type: 'number' },
      { key: 'mt_kem_lanh', label: 'Mục tiêu - Mạ kẽm + Mạ lạnh (tấn)', type: 'number' },
      { key: 'ghi_chu', label: 'Ghi chú' },
    ],
  },
  SanPham: {
    label: 'Sản phẩm', icon: 'box', title: r => r.ma_sp,
    fields: [
      { key: 'ma_sp', label: 'Mã sản phẩm', required: true },
      { key: 'nhom', label: 'Nhóm sản phẩm', type: 'select', options: OPT.nhomSP },
      { key: 'ten_sp', label: 'Tên sản phẩm', required: true, full: true },
      { key: 'quy_cach', label: 'Quy cách (độ dày, khổ, lớp mạ…)' },
      { key: 'don_vi', label: 'Đơn vị tính', type: 'select', options: OPT.donVi },
      { key: 'don_gia', label: 'Đơn giá tham khảo (VNĐ)', type: 'money' },
      { key: 'trang_thai', label: 'Trạng thái', type: 'select', options: OPT.trangThaiSKU },
      { key: 'ghi_chu', label: 'Ghi chú', type: 'textarea', full: true },
    ],
  },
  SKU: {
    label: 'SKU', icon: 'box', title: r => r.ma_sku,
    fields: [
      { key: 'ma_sku', label: 'Mã SKU', required: true },
      { key: 'nhom', label: 'Nhóm sản phẩm', type: 'select', options: OPT.nhomSP, required: true },
      { key: 'ten_sku', label: 'Tên SKU', required: true, full: true },
      { key: 'quy_cach', label: 'Quy cách (độ dày, khổ, lớp mạ…)' },
      { key: 'trang_thai', label: 'Trạng thái', type: 'select', options: OPT.trangThaiSKU },
      { key: 'ghi_chu', label: 'Ghi chú', type: 'textarea', full: true },
    ],
  },
  MucTieuSKU: {
    label: 'Mục tiêu theo SKU', icon: 'chart', title: r => r.ten_kh + ' · ' + r.ma_sku,
    fields: [
      { key: 'nam', label: 'Năm mục tiêu' },
      { key: 'ma_kh', label: 'Mã KH' },
      { key: 'ten_kh', label: 'Khách hàng' },
      { key: 'nvkd', label: 'NVKD' },
      { key: 'ma_sku', label: 'Mã SKU' },
      { key: 'ten_sku', label: 'Tên SKU' },
      { key: 'nhom_sp', label: 'Nhóm' },
      { key: 'sl_nam_truoc', label: 'SL năm trước (tấn)', type: 'number' },
      { key: 'mt', label: 'Mục tiêu (tấn)', type: 'number' },
    ],
  },
  NhanVien: {
    label: 'Nhân viên', icon: 'user', title: r => r.ten,
    fields: [
      { key: 'ten', label: 'Họ tên', required: true },
      { key: 'email', label: 'Email', type: 'email' },
      { key: 'sdt', label: 'Số điện thoại', type: 'tel' },
      { key: 'nhom_kd', label: 'Nhóm KD', type: 'select', options: OPT.nhomKD },
      { key: 'vai_tro', label: 'Vai trò', type: 'select', options: OPT.vaiTro },
      { key: 'trang_thai', label: 'Trạng thái', type: 'select', options: OPT.trangThaiNV },
    ],
  },
};
