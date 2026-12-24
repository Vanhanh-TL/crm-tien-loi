// Danh mục module (menu) và cách tìm bảng tương ứng trong Base.
// type: "table" = đọc/ghi bảng Base; "dashboard" / "mywork" / "perm" = màn riêng; "hub" = module gộp nhiều tab.
// hub.tabs: { k, t: tên tab, mod: module con hiện trong tab | need: cần xem được module này | soon: tab chưa có nội dung, hiện dòng chữ này }
//   Tab chờ kết nối: khi có bảng thì đổi "soon" thành "mod" và khai báo module con (parent) như các tab khác. Module gộp chỉ có tab chờ kết nối: chỉ Admin thấy.
//   Tab để trống tên (t: "") = module không có thanh tab.
// parent: module con nằm trong hub nào → không hiện riêng ở menu nhưng vẫn phân quyền riêng (Phân quyền → Module)
// old: tên cũ của module; quyền đã phân theo tên cũ vẫn còn hiệu lực
// match: regex trên tên bảng đã bỏ dấu, viết thường. Có thể ghi đè bằng TABLE_MAP trong wrangler.toml.

const WAIT = "Đang chờ kết nối dữ liệu"; // tab đã dựng khung, chưa có bảng

// Số phiên bản: mỗi lần ra bản mới sửa ở đây VÀ ở đầu public/app.js (hai số khác nhau = tải lên GitHub thiếu file, app hiện cảnh báo ở cuối menu)
export const VER = "v136";

export const GROUPS = [
  { key: "g1", title: "I. TỔNG QUAN" },
  { key: "g2", title: "II. QUẢN TRỊ KHÁCH HÀNG" },
  { key: "g3", title: "III. HOẠT ĐỘNG" },
  { key: "g6", title: "IV. ĐIỀU HÀNH" },
  { key: "g4", title: "V. QUẢN LÝ HỢP ĐỒNG" },
  { key: "g5", title: "VI. TÀI LIỆU" },
  { key: "g9", title: "HỆ THỐNG", admin: true },
];

// write: vai trò được thêm/sửa. Mặc định mọi người đang dùng được xem, ghi theo WRITE_ALL.
export const MODULES = [
  { key: "tongquan", group: "g1", title: "1. Tổng quan", icon: "grid", type: "dashboard" },
  { key: "viectoi", group: "g1", title: "2. Công việc của tôi", icon: "target", type: "mywork" },
  { key: "nhansu", group: "g1", title: "3. Hồ sơ nhân sự", icon: "id", type: "table", hidden: true, match: "^1\\.1\\.? ?ho so nhan su||1\\.1.*ho so nhan su||^ho so nhan su$||1\\.6.*ho so nhan su(?!.*cu)||ho so nhan su(?!.*cu)", adminOnly: true }, // ẩn khỏi menu, sửa hồ sơ trong Base; bảng vẫn dùng cho phân quyền, tên và nhóm KD (STAFF_TABLE). Hiện lại: bỏ hidden

  { key: "qtkh", group: "g2", title: "1. Quản trị khách hàng", icon: "userplus", type: "hub", def: "xephang", tabs: [
    { k: "momoi", t: "Mở mới", soon: "Đang làm" },
    { k: "xephang", t: "Xếp hạng", need: "khdaidien" },
    { k: "hanmuc", t: "Hạn mức", mod: "dexuat" },
    { k: "phancong", t: "Phân công", soon: "Chưa có nội dung" },
    { k: "bangiao", t: "Bàn giao", mod: "chuyengiao" },
    { k: "tranhchap", t: "Tranh chấp", soon: "Chưa có nội dung" },
  ] },
  { key: "dexuat", parent: "qtkh", group: "g2", title: "Đề xuất", icon: "star", type: "entity", ents: ["dxph"], match: "^crm ?2\\.6.*de xuat phan hang||de xuat phan hang" }, // bảng chính: "CRM2.6 Đề xuất phân hạng khách hàng"
  { key: "chuyengiao", parent: "qtkh", group: "g2", title: "Chuyển giao khách hàng", icon: "doc", type: "entity", ents: ["cg"], match: "crm ?2\\.5.*chuyen giao||chuyen giao khach hang||chuyen giao" }, // bảng chính: "CRM2.5 Chuyển giao khách hàng"
  { key: "khdaidien", group: "g2", title: "2. Khách hàng 360", old: ["Khách hàng"], icon: "user", type: "entity", ents: ["kh", "pn"], match: "khach hang dai dien|dai dien" },
  { key: "lienhe", group: "g2", title: "3. Người liên hệ", icon: "users", type: "entity", ents: ["lh"], match: "1\\.4.*nguoi lien he||^nguoi lien he||nguoi lien he||lien he" }, // bảng chính: "1.4. Người liên hệ" (cũng dùng cho gợi ý Người mua hàng ở Telesale)
  { key: "hoatdongkh", group: "g2", title: "4. Hoạt động với KH", icon: "pin", type: "table", hidden: true, match: "lich su hanh dong lien quan den kh||hoat dong voi kh|hoat dong voi khach" },

  { key: "qthd", group: "g3", title: "1. Quản trị hoạt động khách hàng", icon: "phone", type: "hub", tabs: [
    { k: "goidien", t: "Gọi điện", mod: "telesale" },
    { k: "dithitruong", t: "Đi thị trường", mod: "thitruong" },
    { k: "chamsoc", t: "Chăm sóc", mod: "chamsoc" },
    { k: "congviec", t: "Công việc, lịch hẹn", mod: "congviec" },
  ] },
  { key: "telesale", parent: "qthd", group: "g3", title: "Telesale", icon: "phone", type: "entity", ents: ["tele"], match: "telesale|tele sale" },
  { key: "thitruong", parent: "qthd", group: "g3", title: "Thị trường", icon: "chart", type: "entity", ents: ["ttkh", "ttin"], match: "ke hoach di thi truong" },
  { key: "chamsoc", parent: "qthd", group: "g3", title: "Chăm sóc", icon: "star", type: "entity", ents: ["qua"], match: "de xuat qua tet" }, // bảng "Đề xuất quà tết"
  { key: "congviec", parent: "qthd", group: "g3", title: "Công việc", icon: "gauge", type: "table", match: "crm ?2\\.12.*cong viec||tb cong viec||cong viec" }, // bảng chính: "CRM2.12 TB Công việc" (cũng dùng cho Khách hàng hẹn hôm nay)
  { key: "cohoi", group: "g3", title: "2. Cơ hội bán hàng", icon: "doc", type: "entity", ents: ["ch"], match: "^app ?1[. _-]+.*co hoi" }, // bảng do app tạo (CH_TABLES trong entities.mjs), không dùng các bảng cơ hội cũ trong Base
  { key: "pabh", group: "g3", title: "3. Phương án bán hàng và báo giá", icon: "tag", type: "hub", tabs: [
    { k: "phuongan", t: "Phương án", soon: WAIT },
    { k: "baogia", t: "Báo giá", soon: WAIT },
    { k: "hopdong", t: "Hợp đồng", soon: WAIT },
    { k: "donhang", t: "Đơn hàng", soon: WAIT },
    { k: "giaohang", t: "Giao hàng", soon: WAIT },
    { k: "hoadon", t: "Hóa đơn", soon: WAIT },
    { k: "hanggia", t: "Hàng và giá", mod: "banggia" },
  ] },
  { key: "banggia", parent: "pabh", group: "g3", title: "Bảng giá", icon: "doc", type: "table", match: "bang gia" },
  { key: "csbh", group: "g3", title: "4. Chăm sóc sau bán hàng", icon: "star", type: "hub", tabs: [
    { k: "khieunai", t: "Khiếu nại", soon: WAIT },
    { k: "doitra", t: "Đổi trả, bồi thường", soon: WAIT },
    { k: "phanhoi", t: "Phản hồi sau giao", soon: WAIT },
    { k: "nhacno", t: "Nhắc nợ", soon: WAIT },
  ] },

  { key: "dhkd", group: "g6", title: "1. Mục tiêu kinh doanh", icon: "gauge", type: "hub", tabs: [
    { k: "kehoach", t: "Kế hoạch và mục tiêu", need: "muctieu" }, // Mục tiêu nhóm kinh doanh; ai xem được Lập mục tiêu thì xem được, mỗi người chỉ thấy nhóm của mình
    { k: "muctieukh", t: "Mục tiêu theo khách hàng", mod: "muctieu" },
  ] },
  { key: "muctieu", parent: "dhkd", group: "g6", title: "Lập mục tiêu", icon: "target", type: "entity", ents: ["mt", "mtn"], match: "^crm ?2\\.3\\.? ?lap ke hoach tuan$||^crm ?2\\.3\\.? ?lap ke hoach tuan||crm ?2\\.3.*lap ke hoach tuan" },
  { key: "baocao", group: "g6", title: "2. Báo cáo", icon: "chart", type: "hub", tabs: [
    { k: "chung", t: "", soon: WAIT },
  ] },

  { key: "hopdong", group: "g4", title: "1. Theo dõi thực hiện", icon: "contract", type: "table", match: "theo doi thuc hien||^(?!.*(luu tru|tra cuu|crm ?2\\.4)).*hop dong" },
  // Lưu trữ / tra cứu hợp đồng: bảng "CRM2.4.Lưu trữ tra cứu thông tin hợp đồng"
  { key: "luuhopdong", group: "g4", title: "2. Lưu trữ hợp đồng", icon: "contract", type: "table", match: "crm ?2\\.4.*hop dong||luu tru tra cuu thong tin hop dong||luu tru.*hop dong||tra cuu.*hop dong" },

  { key: "chinhsach", group: "g5", title: "1.Chính sách bán hàng", icon: "doc", type: "table", match: "chinh sach" },
  { key: "tailieu", group: "g5", title: "2.Tài liệu kinh doanh", icon: "doc", type: "table", match: "tai lieu" },

  { key: "nhatky", group: "g9", title: "Nhật ký hoạt động", icon: "doc", type: "table", match: "nhat[ _]ky[ _]app||nhat[ _]ky[ _]hoat[ _]dong", adminOnly: true },
  { key: "phanquyen", group: "g9", title: "Phân quyền", icon: "shield", type: "perm", adminOnly: true },
  { key: "cauhinh", group: "g9", title: "Cấu hình hiển thị", icon: "gauge", type: "display", adminOnly: true },
  { key: "doncot", group: "g9", title: "Dọn cột Base", icon: "gauge", type: "cols", adminOnly: true },
];

export const STATUSES = ["Đang dùng", "Chờ duyệt", "Đã mời", "Đã nghỉ"];

// Phân quyền lưu TÊN module ("3.Thị trường"): so khớp bỏ phần số thứ tự đầu tên → đổi số thứ tự module không làm mất quyền đã phân
export const modBare = (s) => noAccent(s).replace(/^\d+\s*\.\s*/, "").trim();
// (đổi hẳn tên thì khai báo tên cũ ở "old")
export const modHit = (m, x) => x === m.key || [m.title, ...(m.old || [])].some((t) => modBare(x) === modBare(t));
export function moduleByKey(k) { return MODULES.find((m) => m.key === k) || null; }

export function modulesFor(user) {
  const admin = user.role === "Admin";
  return MODULES.filter((m) => !m.hidden && (admin || !m.adminOnly) && modAllowed(user, m)); // hidden: ẩn khỏi menu (máy chủ vẫn đọc bảng, vd Hoạt động với KH cho "lần chăm sóc gần nhất")
}
// Module được tích trong Phân quyền ("Xem module"): Admin xem hết; danh sách trống = xem mọi module; Tổng quan, Công việc của tôi luôn có
const ALWAYS = new Set(["tongquan", "viectoi"]);
export function modAllowed(user, m) {
  if (!m || user.role === "Admin" || ALWAYS.has(m.key)) return true;
  if (m.type === "hub") return m.tabs.some((t) => { const c = t.mod || t.need; return !!c && modAllowed(user, moduleByKey(c)); }); // module gộp: xem được ít nhất 1 tab có nội dung
  const list = user.viewMods || [];
  if (!list.length) return true;
  return list.some((x) => modHit(m, x));
}
// Module được SỬA ("Sửa module"): Admin sửa hết; danh sách trống = sửa mọi module đang xem (vẫn theo Quyền sửa chung)
export function modEditable(user, m) {
  if (!m || user.role === "Admin") return true;
  if (!modAllowed(user, m)) return false;
  const list = user.editMods || [];
  if (!list.length) return true;
  return list.some((x) => modHit(m, x));
}
// Module được THÊM dữ liệu mới ("Thêm module"): Admin thêm hết; cột còn trống (người cũ, chưa phân lại) = thêm được ở module được sửa;
// đã phân quyền thì theo đúng danh sách (giá trị "Không" = không thêm ở module nào)
export function modAddable(user, m) {
  if (!m || user.role === "Admin") return true;
  if (!modAllowed(user, m)) return false;
  const list = user.addMods;
  if (!Array.isArray(list)) return modEditable(user, m);
  return list.some((x) => modHit(m, x));
}
// Module chứa một bảng (entity) của app, vd "tele" → Telesale
export const modOfEnt = (ent) => MODULES.find((m) => (m.ents || []).includes(ent)) || null;
// Module người dùng có thể tích chọn trong Phân quyền (module gộp: phân quyền theo từng tab; label = tên hiện trên bảng phân quyền, title = tên lưu vào Base)
const pickLabel = (m) => { const h = m.parent && moduleByKey(m.parent), t = h && h.tabs.find((x) => x.mod === m.key); return t ? `${h.title} › ${t.t}${t.t === m.title ? "" : ` (${m.title})`}` : m.title; };
export const PICK_MODULES = () => MODULES.filter((m) => !m.hidden && !m.adminOnly && m.type !== "hub" && !ALWAYS.has(m.key)).map((m) => ({ key: m.key, title: m.title, label: pickLabel(m), old: m.old, group: m.group }));

export const noAccent = (s) =>
  String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase().trim();

// Cột "người phụ trách" dùng để lọc theo phạm vi xem (Chỉ bản thân / Phòng ban)
export const OWNER_RE = /phu trach|nvkd|nhan vien|nguoi tao|sale|telesale|nguoi nhap/;
export const DEPT_RE = /^phong|phong ban|bo phan/;
