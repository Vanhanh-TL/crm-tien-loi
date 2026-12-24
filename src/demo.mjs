// Dữ liệu giả lập để chạy thử ở máy (DEMO=1 trong .dev.vars). KHÔNG bật ở production.
const P = (recordId, openId, name, email, role, dept, scope, status, extra = {}) =>
  ({ recordId, openId, org: "main", name, email, role, dept, scope, status, active: status === "Đang dùng", viewNames: [], viewGroups: [], viewMods: [], editMods: [], addMods: null, ...extra });
const perm = [
  P("p1", "demo-admin", "Quản trị demo", "admin@demo.vn", "Admin", "Vận hành", "Toàn công ty", "Đang dùng"),
  P("p2", "demo-nv", "Nguyễn Văn A", "a@demo.vn", "Nhân viên", "Nhóm KD1", "Chỉ bản thân", "Đang dùng"),
  P("p5", "demo-nv2", "Trần Văn D", "d@demo.vn", "Nhân viên", "Nhóm KD2", "Chỉ bản thân", "Đang dùng"),
  P("p6", "demo-tp", "Lê Trưởng Phòng", "tp@demo.vn", "Trưởng phòng", "Nhóm KD1", "Phòng ban", "Đang dùng"),
  P("p3", "demo-new1", "Trần Thị B", "b@demo.vn", "", "", "", "Chờ duyệt"),
  P("p4", "demo-new2", "Lê Văn C", "c@demo.vn", "", "", "", "Chờ duyệt"),
];
const MAP = { "Vai trò": "role", "Phòng": "dept", "Phạm vi xem": "scope", "Trạng thái": "status", "Họ tên": "name", "Mã Lark": "openId", "Tổ chức": "org" };
export function demoPerm(recordId, fields) {
  if (recordId === undefined && !fields) return perm;
  let r = perm.find((x) => x.recordId === recordId);
  if (!r) { r = P("p" + (perm.length + 10), "", "", "", "", "", "", ""); perm.push(r); }
  for (const [k, v] of Object.entries(fields || {})) {
    if (MAP[k]) r[MAP[k]] = v == null ? "" : v;
    if (k === "Xem NVKD") r.viewNames = String(v || "").split(";").filter(Boolean);
    if (k === "Xem nhóm") r.viewGroups = String(v || "").split(";").filter(Boolean);
    if (k === "Xem module") r.viewMods = String(v || "").split(";").filter(Boolean);
    if (k === "Sửa module") r.editMods = String(v || "").split(";").filter(Boolean);
    if (k === "Thêm module") r.addMods = v ? String(v).split(";").filter(Boolean) : null;
    if (k === "Quyền sửa") r.canEdit = v === "Có" ? true : v === "Không" ? false : null;
    if (k === "Quyền xóa") r.canDelete = v === "Có";
  }
  r.active = r.status === "Đang dùng";
}

const F = (name, type = 1, extra = {}) => ({ id: "f_" + name, name, type, ...extra });
const tables = [];
const T = (name, id, fields, rows) => { rows.forEach((r, i) => { r.__id = id + "_r" + (i + 1); }); tables.push({ name, id, fields, rows }); };

const groups = ["Nhóm KD1", "Nhóm KD2", "Công ty", "Telesale", "Công ty"];
const provs = ["Hà Nội", "TP.HCM", "Hải Phòng", "Đà Nẵng", "Bình Dương", "Cần Thơ"];
const nvs = ["Nguyễn Văn A", "Trần Văn D", "Quản trị demo"];
const NV_ID = { "Nguyễn Văn A": "demo-nv", "Trần Văn D": "demo-nv2", "Quản trị demo": "demo-admin", "Lê Trưởng Phòng": "demo-tp" };
const kh = [];
for (let i = 1; i <= 620; i++) {
  kh.push({
    "Thứ tự hiển thị": i, "Tên KH CRM": "Khách hàng demo " + i, "Mã Lark": "KH" + String(i).padStart(4, "0"),
    "MST": "03" + String(1000000 + i), "SĐT chủ DN": "09" + String(10000000 + i), "Email": `kh${i}@demo.vn`,
    "Tỉnh/TP cũ": provs[i % 6], "Vùng miền": ["Bắc", "Nam", "Trung"][i % 3],
    "NVKD đang phụ trách": nvs[i % 3], "Nhóm kinh doanh phụ trách": groups[i % 5],
    "Địa chỉ (tỉnh cũ)": `${i} Đường số ${i % 20 + 1}, ${provs[i % 6]}`,
    "Doanh số 2026": i % 4 === 0 ? 0 : i * 1000000, "Sản lượng 2026": i % 4 === 0 ? 0 : i * 3,
    "Doanh số 2025": i * 700000, "Sản lượng 2025": i * 2,
    "Trạng thái khách hàng": i % 7 === 0 ? "Ngừng giao dịch" : "Đang giao dịch",
    "Công nợ hiện tại": i * 12000, ...(i % 9 ? { "Phân hạng khách hàng": ["Kim cương", "Bạch kim", "Vàng", "Bạc"][i % 4] } : {}),
    "Phụ trách mua hàng": "Anh Mua " + (i % 30 + 1), "Điện thoại mua hàng": "091" + String(2000000 + i),
  });
}
T("Khách hàng đại diện", "tbl_kh", [
  F("Thứ tự hiển thị", 2), F("Tên KH CRM"), F("Mã Lark"), F("MST"), F("SĐT chủ DN", 13), F("Email"), F("Tỉnh/TP cũ", 3, { options: provs }),
  F("Vùng miền", 3, { options: ["Bắc", "Trung", "Nam"] }), F("NVKD đang phụ trách", 18, { linkTable: "tbl_ns11" }), F("NVKD phụ trách", 19), F("Nhóm KD", 19),
  F("Nhóm kinh doanh phụ trách", 3, { options: ["Nhóm KD1", "Nhóm KD2", "Công ty", "Telesale"] }), F("Địa chỉ (tỉnh cũ)"),
  F("Doanh số 2026", 2), F("Sản lượng 2026", 2), F("Doanh số 2025", 2), F("Sản lượng 2025", 2), F("Trạng thái khách hàng", 3, { options: ["Đang giao dịch", "Ngừng giao dịch"] }),
  F("Công nợ hiện tại", 2), F("Logo doanh nghiệp", 17), F("Người phụ trách", 1), F("Phụ trách mua hàng"), F("Điện thoại mua hàng", 13), F("Thu hồi", 7), F("Nguyên nhân thu hồi"), F("Phân hạng khách hàng", 3, { options: ["Kim cương", "Bạch kim", "Vàng", "Bạc"] }),
],
// Liên kết tới "1.1. Hồ sơ nhân sự" (cột chính Mã NV): Lark trả record_ids + text = Mã NV
kh.map((r) => { const ns = { "Quản trị demo": ["tbl_ns11_r1", "TL001"], "Nguyễn Văn A": ["tbl_ns11_r2", "TL002"], "Trần Văn D": ["tbl_ns11_r3", "TL003"] }[r["NVKD đang phụ trách"]]; return { ...r, "NVKD đang phụ trách": [{ record_ids: [ns[0]], table_id: "tbl_ns11", text: ns[1], type: "text" }], "NVKD phụ trách": { type: 11, value: [{ id: "ou_x", name: r["NVKD đang phụ trách"] }] }, "Nhóm KD": { type: 3, value: ["LK-" + ({ "Nguyễn Văn A": "Nhóm KD1", "Trần Văn D": "Nhóm KD2" }[r["NVKD đang phụ trách"]] || "Vận hành")] } }; }));

const pnRows = [];
for (let i = 1; i <= 40; i++) pnRows.push({ "Tên Khách hàng Pháp nhân CRM": "Pháp nhân demo " + i, "Mã Bravo": "BR" + String(i).padStart(4, "0"), "Mã số thuế - Bravo": "04" + (2000000 + i), "1.1 Khách hàng đại diện": "Khách hàng demo " + ((i % 15) + 1), ...(i % 4 === 2 ? { "Hợp đồng nguyên tắc": { type: 17, value: [{ file_token: "demo-hd-" + i, name: "HDNT-" + i + ".pdf" }] } } : {}), "Điện thoại - Bravo": "08" + (30000000 + i), "Địa chỉ - Bravo": i + " Phố demo", "NVKD phụ trách (Công thức)": nvs[i % 3], "NVKD đang phụ trách - Đại diện": { type: 11, value: [{ id: "ou_y", name: "PN-" + nvs[i % 3] }] }, "Nhóm KD": { type: 3, value: ["PN-Nhóm"] }, "Tỉnh/TP": provs[i % 6], "Doanh số 2026": i % 3 ? i * 500000 : 0 });
T("Khách hàng pháp nhân", "tbl_pn", [F("Tên Khách hàng Pháp nhân CRM"), F("Mã Bravo"), F("Mã số thuế - Bravo"), F("1.1 Khách hàng đại diện", 18, { linkTable: "tbl_kh" }), F("Hợp đồng nguyên tắc", 19), F("Điện thoại - Bravo", 20), F("Địa chỉ - Bravo", 20), F("NVKD phụ trách (Công thức)"), F("NVKD đang phụ trách - Đại diện", 19), F("Nhóm KD", 19), F("Tỉnh/TP"), F("Doanh số 2026", 2), F("Người nhập (app)"), F("Người sửa (app)"), F("Điện thoại"), F("Địa chỉ"), F("Email"), F("Ngày trở thành khách hàng", 5)], pnRows);

const d = (n) => Date.now() + n * 864e5;
T("Kế hoạch thị trường", "tbl_kht", [
  F("Nội dung kế hoạch", 20), F("Tiêu đề kế hoạch"), F("Ngày dự kiến bắt đầu", 5), F("Ngày dự kiến kết thúc", 5), F("Số ngày dự kiến", 2), F("Tỉnh", 3, { options: provs }),
  F("Danh sách khách hàng dự kiến", 4), F("Phương tiện sử dụng", 3, { options: ["Xe công ty", "Xe cá nhân"] }), F("Lái xe", 3), F("BKS"),
  F("NVKD đề xuất", 11), F("Người tham gia cùng", 4), F("Nhóm kinh doanh", 3, { options: ["Nhóm KD1", "Nhóm KD2"] }), F("Người duyệt", 11),
  F("Trạng thái duyệt", 3, { options: ["Chờ duyệt", "Đã duyệt"] }), F("Người phê duyệt", 3), F("Người phê duyệt app", 11), F("Mục tiêu chuyến đi"), F("Ghi chú"), F("File đính kèm", 17),
  F("Tình trạng kế hoạch", 3, { options: ["Đang đề xuất", "Đã duyệt", "Đang diễn ra", "Đã hoàn thành"] }),
], [
  { "Nội dung kế hoạch": "Hà Nội 3 ngày", "Tiêu đề kế hoạch": "Thị trường Hà Nội", "Ngày dự kiến bắt đầu": d(-1), "Ngày dự kiến kết thúc": d(2), "Số ngày dự kiến": 4, "Tỉnh": "Hà Nội", "NVKD đề xuất": "Nguyễn Văn A", "Người tham gia cùng": "Nguyễn Văn A", "Nhóm kinh doanh": "Nhóm KD1", "Trạng thái duyệt": "Đã duyệt", "Người duyệt": "Quản trị demo", "Tình trạng kế hoạch": "Đang diễn ra" },
  { "Nội dung kế hoạch": "Đà Nẵng", "Tiêu đề kế hoạch": "Thị trường Đà Nẵng", "Ngày dự kiến bắt đầu": d(5), "Ngày dự kiến kết thúc": d(8), "Số ngày dự kiến": 4, "Tỉnh": "Đà Nẵng", "NVKD đề xuất": "Trần Văn D", "Người tham gia cùng": "Trần Văn D", "Nhóm kinh doanh": "Nhóm KD2", "Trạng thái duyệt": "Chờ duyệt", "Người phê duyệt": "Nguyễn Văn A", "Tình trạng kế hoạch": "Đang đề xuất" },
  { "Nội dung kế hoạch": "Hải Phòng", "Tiêu đề kế hoạch": "Thị trường Hải Phòng", "Ngày dự kiến bắt đầu": d(-12), "Ngày dự kiến kết thúc": d(-9), "Số ngày dự kiến": 4, "Tỉnh": "Hải Phòng", "NVKD đề xuất": "Nguyễn Văn A", "Người tham gia cùng": "Nguyễn Văn A", "Nhóm kinh doanh": "Nhóm KD1", "Trạng thái duyệt": "Đã duyệt", "Tình trạng kế hoạch": "Đã hoàn thành" },
]);
T("Thông tin thu thập thị trường", "tbl_tt", [
  F("Mã thu thập TT", 1005), F("Ngày tháng thực tế", 5), F("Thời gian vào", 5, { fmt: "yyyy/MM/dd HH:mm" }), F("Thời gian ra", 5, { fmt: "yyyy/MM/dd HH:mm" }),
  F("Nhân viên thu thập", 11), F("NV tạo (APP)"), F("Nhóm KD", 3, { options: ["Nhóm KD1", "Nhóm KD2"] }), F("Tỉnh", 3, { options: provs }), F("Khách hàng", 18, { linkTable: "tbl_kh" }),
  F("Ảnh kho xưởng", 17), F("Tổng tồn kho", 2), F("Số lượng tồn kho hàng liên doanh", 2), F("Thông tin thu thập"), F("Thông tin NCC, SP, Giá, Sản lượng"),
  F("Kế hoạch thị trường", 18, { linkTable: "tbl_kht" }), F("Máy cần nhập", 3, { options: ["Không có", "Máy 1 lớp", "Máy 3 lớp", "Panel trần", "Panel vách"] }),
  F("Máy 1 lớp", 2), F("Máy 3 lớp", 2), F("Panel trần", 2), F("Panel vách", 2), F("GPS vào"), F("GPS ra"), F("Lịch công việc tiếp theo", 5), F("Nội dung công việc của lịch tiếp theo"),
], Array.from({ length: 30 }, (_, i) => {
  const nv = i % 3 ? "Nguyễn Văn A" : "Trần Văn D", t = d(-(i % 12)) - 5 * 3600e3 + (i % 4) * 3600e3, open = i === 0;
  return { "Mã thu thập TT": "TT-" + String(i + 1).padStart(4, "0"), "Ngày tháng thực tế": t, "Thời gian vào": t, ...(open ? {} : { "Thời gian ra": t + (20 + (i * 13) % 70) * 6e4, "GPS ra": (21.02 + i / 1000).toFixed(5) + "," + (105.84 + i / 900).toFixed(5) }), "GPS vào": (21.02 + i / 1000).toFixed(5) + "," + (105.84 + i / 1000).toFixed(5) + " (±12m)",
    "Nhân viên thu thập": "Người cũ demo", "NV tạo (APP)": nv, "Nhóm KD": nv === "Trần Văn D" ? "Nhóm KD2" : "Nhóm KD1", "Tỉnh": i % 2 ? "Hà Nội" : "Hải Phòng", "Khách hàng": "Khách hàng demo " + ((i % 9) + 1), "Thông tin thu thập": "Ghi nhận giá lần " + (i + 1), "Kế hoạch thị trường": i % 2 ? "Hà Nội 3 ngày" : "Hải Phòng" };
}));
const tn = ["Rất tiềm năng", "Tiềm năng", "Không tiềm năng"];
const kq = ["Nghe máy", "Không nghe máy", "Hẹn gọi lại", "Đã gửi báo giá", "Từ chối"];
const teleRows = [];
for (let i = 1; i <= 45; i++) teleRows.push({ "Mã trao đổi": "TS-" + String(i).padStart(4, "0"), "Ngày tháng": d(-(i % 40)), "Khách hàng": "Khách hàng demo " + ((i % 18) + 1), "Người mua hàng": "Anh Mua " + ((i % 7) + 1), "Nội dung trao đổi": "Gọi giới thiệu báo giá lần " + i, "Tiềm năng của khách": tn[i % 3], "Người liên hệ": nvs[i % 3], "Tỉnh": provs[((i % 18) + 1) % 6], "Kênh": i % 4 ? "Gọi" : "Zalo", "Kết quả": kq[i % 5], "Lịch hẹn công việc tiếp theo": i % 5 === 2 ? d(i % 3 - 1) : undefined, "Nội dung công việc của lịch tiếp theo": i % 5 === 2 ? "Gửi báo giá chi tiết" : undefined, ...(i % 4 ? { "Bắt đầu": d(-(i % 40)) - 3600e3, "Kết thúc": d(-(i % 40)) - 3600e3 + (2 + (i * 7) % 13) * 6e4, "Thời lượng (phút)": 2 + (i * 7) % 13 } : {}), "Văn bản 5": "x", "Đơn giá": i * 1000, "Màu": "Xanh", "Tỷ trọng": 0.5, "Hành động": "Gọi" });
T("Telesale", "tbl_tele", [F("Mã NV tạo"), F("Mã NV sửa"), F("Thời gian sửa (app)", 5, { fmt: "yyyy/MM/dd HH:mm" }), F("Mã trao đổi"), F("Ngày tháng", 5), F("Khách hàng"), F("Người mua hàng"), F("Nội dung trao đổi"), F("Tiềm năng của khách", 3, { options: tn }), F("Kênh", 3, { options: ["Gọi", "Zalo"] }), F("Kết quả", 3, { options: kq }), F("Lịch hẹn công việc tiếp theo", 5), F("Nội dung công việc của lịch tiếp theo"), F("Bắt đầu", 5, { fmt: "yyyy/MM/dd HH:mm" }), F("Kết thúc", 5, { fmt: "yyyy/MM/dd HH:mm" }), F("Thời lượng (phút)", 2), F("Người liên hệ"), F("Tỉnh", 3, { options: provs }),
  F("Văn bản 5"), F("Đơn giá", 2), F("Màu"), F("Tỷ trọng", 2), F("Hành động"), F("Thời gian nhập (app)"), F("Thời gian sửa (app)")], teleRows);
T("Lịch sử liên hệ (khác)", "tbl_lsx", [F("Ghi chú")], [{ "Ghi chú": "Bảng khác - không được dùng" }]);
T("1.4. Người liên hệ", "tbl_lh", [F("Họ và tên"), F("Khách hàng"), F("Vai trò", 3, { options: ["Mua hàng", "Giám đốc", "Kế toán"] }), F("Điện thoại"), F("NVKD phụ trách"), F("Nhóm KD", 3, { options: ["Nhóm KD1", "Nhóm KD2"] }), F("Tình trạng làm việc", 3, { options: ["Đang làm việc", "Đã nghỉ việc"] })], Array.from({ length: 30 }, (_, i) => ({ "Họ và tên": "Anh Mua " + (i + 1) + (i === 3 ? " (phụ trách mua hàng khu vực miền Bắc, kiêm kế toán kho tổng)" : ""), "Khách hàng": "Khách hàng demo " + ((i % 18) + 1), "Vai trò": ["Mua hàng", "Giám đốc", "Kế toán"][i % 3], "Điện thoại": "090" + (1000000 + i), ...(i % 5 ? { "NVKD phụ trách": i % 2 ? "Nguyễn Văn A" : "Trần Văn D", "Nhóm KD": i % 2 ? "Nhóm KD1" : "Nhóm KD2" } : {}), "Tình trạng làm việc": i % 7 ? "Đang làm việc" : "Đã nghỉ việc" })));
T("Công việc nội bộ (khác)", "tbl_cvx", [F("Ghi chú")], [{ "Ghi chú": "Bảng khác - không được dùng" }]);
T("CRM2.12 TB Công việc", "tbl_cv", [F("Tên công việc"), F("Khách hàng"), F("Ngày hẹn", 5), F("Người thực hiện"), F("Trạng thái", 3, { options: ["Chưa làm", "Đang làm", "Hoàn thành"] })], [
  { "Tên công việc": "Gặp chốt đơn tháng 12", "Khách hàng": "Khách hàng demo 2", "Ngày hẹn": d(0), "Người thực hiện": "Quản trị demo", "Trạng thái": "Chưa làm" },
  { "Tên công việc": "Gửi hợp đồng nguyên tắc", "Khách hàng": "Khách hàng demo 5", "Ngày hẹn": d(-3), "Người thực hiện": "Quản trị demo", "Trạng thái": "Đang làm" },
  { "Tên công việc": "Trao đổi giá tôn quý 1", "Khách hàng": "Khách hàng demo 11", "Ngày hẹn": d(1), "Người thực hiện": "Quản trị demo", "Trạng thái": "Chưa làm" },
  { "Tên công việc": "Thăm kho", "Khách hàng": "Khách hàng demo 14", "Ngày hẹn": d(4), "Người thực hiện": "Quản trị demo", "Trạng thái": "Chưa làm" },
  { "Tên công việc": "Đã xong", "Khách hàng": "Khách hàng demo 8", "Ngày hẹn": d(-2), "Người thực hiện": "Quản trị demo", "Trạng thái": "Hoàn thành" },
]);
T("Lịch sử hành động liên quan đến KH", "tbl_hd", [F("Khách hàng"), F("Ngày", 5), F("Hành động"), F("Người thực hiện")],
  Array.from({ length: 120 }, (_, i) => ({ "Khách hàng": "Khách hàng demo " + (i * 5 + 2), "Ngày": d(-(i % 70)), "Hành động": i % 2 ? "Gặp trực tiếp" : "Gửi email", "Người thực hiện": nvs[i % 3] })));
T("CRM2.3 Lập kế hoạch tuần", "tbl_mt", [F("Mã mục tiêu tuần", 1005), F("Tuần", 5), F("Khách hàng"), F("Nhân viên"), F("Nhóm KD"), F("Mục tiêu thị trường"), F("Số lần thị trường", 2), F("Mục tiêu telesale"), F("Thực hiện Telesale", 2), F("Mục tiêu sản lượng giao hàng đặt", 2), F("Sản lượng bán hàng tồn", 2), F("Sản lượng hàng đặt ký mới", 2), F("Trạng thái", 3, { options: ["Nháp", "Đã duyệt"] })],
  [1, 2, 3, 4].map((i) => ({ "Mã mục tiêu tuần": "MT-" + String(i).padStart(4, "0"), "Tuần": Date.now() - ((new Date().getDay() + 6) % 7) * 864e5, "Khách hàng": "Khách hàng demo " + (i * 3), "Nhân viên": i % 2 ? "Quản trị demo" : "Nguyễn Văn A", "Mục tiêu thị trường": i === 1 ? "Ghé thăm, chốt đơn tôn 3 lớp" : undefined, "Mục tiêu sản lượng giao hàng đặt": i === 1 ? 120 : undefined, "Trạng thái": i === 3 ? "Đã duyệt" : "Nháp" })));
T("1.1. Hồ sơ nhân sự", "tbl_ns11", [F("Mã NV", 1, { primary: true }), F("Họ và tên"), F("Email login"), F("ID Lark"), F("Phòng"), F("Nhóm KD"), F("Trạng thái", 3, { options: ["Đang làm", "Nghỉ việc"] })], [
  { "Mã NV": "TL001", "Họ và tên": "Quản trị demo", "Email login": "admin@demo.vn", "ID Lark": "demo-admin", "Phòng": "Vận hành", "Trạng thái": "Đang làm" },
  { "Mã NV": "TL002", "Họ và tên": "Nguyễn Văn A", "Email login": "a@demo.vn", "ID Lark": "demo-nv", "Phòng": "Nhóm KD1", "Nhóm KD": "Nhóm KD1", "Trạng thái": "Đang làm" },
  { "Mã NV": "TL003", "Họ và tên": "Trần Văn D", "Email login": "d@demo.vn", "ID Lark": "demo-nv2", "Phòng": "Nhóm KD2", "Nhóm KD": "Nhóm KD2", "Trạng thái": "Đang làm" },
  { "Mã NV": "TL004", "Họ và tên": "Lê Trưởng Phòng", "Email login": "tp-khac@demo.vn", "ID Lark": "demo-tp", "Phòng": "Nhóm KD1", "Nhóm KD": "Nhóm KD1", "Trạng thái": "Đang làm" },
  { "Mã NV": "TL005", "Họ và tên": "Trần Thị B", "Email login": "b@demo.vn", "Phòng": "Nhóm KD2", "Nhóm KD": "Nhóm KD2", "Trạng thái": "Đang làm" },
  { "Mã NV": "TL006", "Họ và tên": "Phạm Đã Nghỉ", "Email login": "nghi@demo.vn", "Phòng": "Nhóm KD1", "Nhóm KD": "Nhóm KD1", "Trạng thái": "Nghỉ việc" },
]);
T("1.6 Hồ sơ nhân sự", "tbl_ns", [F("Họ và tên"), F("Mã nhân viên"), F("Tài khoản Lark", 11), F("Phòng"), F("Chức danh"), F("Email"), F("Trạng thái", 3, { options: ["Đang làm", "Nghỉ việc"] })], [
  { "Họ và tên": "Quản trị demo", "Mã nhân viên": "NV001", "Tài khoản Lark": [{ id: "demo-admin", name: "Quản trị demo" }], "Phòng": "Vận hành", "Chức danh": "Trưởng phòng", "Email": "admin@demo.vn", "Trạng thái": "Đang làm" },
  { "Họ và tên": "Nguyễn Văn A", "Mã nhân viên": "NV002", "Tài khoản Lark": [{ id: "demo-nv", name: "Nguyễn Văn A" }], "Phòng": "Nhóm KD1", "Chức danh": "NVKD", "Email": "a@demo.vn", "Trạng thái": "Đang làm" },
  { "Họ và tên": "Trần Văn D", "Mã nhân viên": "NV003", "Tài khoản Lark": [{ id: "demo-nv2", name: "Trần Văn D" }], "Phòng": "Nhóm KD2", "Chức danh": "NVKD", "Email": "d@demo.vn", "Trạng thái": "Đang làm" },
  { "Họ và tên": "Phạm Đã Nghỉ", "Mã nhân viên": "NV004", "Phòng": "Nhóm KD1", "Chức danh": "NVKD", "Email": "nghi@demo.vn", "Trạng thái": "Nghỉ việc" },
]);
T("Chuyển giao khách hàng (cũ)", "tbl_cg_old", [F("Ghi chú")], [{ "Ghi chú": "Bảng cũ - không được dùng" }]);
T("CRM2.5 Chuyển giao khách hàng", "tbl_cg", [F("Khách hàng", 18, { linkTable: "tbl_kh" }), F("Loại chuyển giao", 3, { options: ["Chuyển hẳn", "Chuyển tạm thời", "Thu hồi về công ty"] }), F("Tỉnh", 19), F("NV đang phụ trách", 19), F("NVKD nhận bàn giao", 11), F("Người phê duyệt", 11), F("Người phê duyệt app", 11), F("Lý do chuyển giao"), F("Ghi chú"), F("Ngày chuyển giao", 5), F("Trạng thái chuyển giao", 3, { options: ["Đang chuyển", "Đã chuyển"] }), F("Trạng thái duyệt", 3, { options: ["Duyệt", "Không phê duyệt"] })], [
  { "Khách hàng": "Khách hàng demo 7", "Loại chuyển giao": "Chuyển hẳn", "Tỉnh": "Hà Nội", "NV đang phụ trách": "Trần Văn D", "NVKD nhận bàn giao": [{ id: "ou_demo_nv", name: "Nguyễn Văn A" }], "Người phê duyệt app": [{ id: "ou_demo_admin", name: "Quản trị demo" }], "Ngày chuyển giao": Date.now() - 5 * 864e5, "Lý do chuyển giao": "Đổi địa bàn", "Trạng thái duyệt": "Duyệt", "Trạng thái chuyển giao": "Đã chuyển" },
  { "Khách hàng": "Khách hàng demo 9", "Loại chuyển giao": "Chuyển tạm thời", "Tỉnh": "Hải Phòng", "NV đang phụ trách": "Nguyễn Văn A", "NVKD nhận bàn giao": [{ id: "ou_demo_d", name: "Trần Văn D" }], "Ngày chuyển giao": Date.now() - 2 * 864e5, "Lý do chuyển giao": "Nghỉ phép dài ngày, cần người chăm sóc khách trong thời gian vắng mặt", "Trạng thái chuyển giao": "Đang chuyển", "Người phê duyệt app": [{ id: "demo-admin", name: "Quản trị demo" }] },
]);
T("CRM2.4.Lưu trữ tra cứu thông tin hợp đồng", "tbl_hdlt", [F("Số hợp đồng"), F("Khách hàng"), F("Loại hợp đồng", 3, { options: ["Nguyên tắc", "Kinh tế"] }), F("Ngày ký", 5), F("Ngày hết hạn", 5), F("Giá trị", 2), F("File hợp đồng", 17)], [
  { "Số hợp đồng": "HĐ-2026-001", "Khách hàng": "Khách hàng demo 3", "Loại hợp đồng": "Nguyên tắc", "Ngày ký": Date.now() - 40 * 864e5, "Ngày hết hạn": Date.now() + 325 * 864e5, "Giá trị": 500000000 },
  { "Số hợp đồng": "HĐ-2026-002", "Khách hàng": "Khách hàng demo 8", "Loại hợp đồng": "Kinh tế", "Ngày ký": Date.now() - 10 * 864e5, "Ngày hết hạn": Date.now() + 80 * 864e5, "Giá trị": 120000000 },
]);
// Chi tiết hợp đồng (module Theo dõi thực hiện) — dữ liệu cho Khách hàng 360. Cột tra cứu giữ dạng { type, value: [...] } như Lark
const ctRows = [], LK = (v) => ({ type: 1, value: [v] }), NH = [["Thép cuộn", "CB300 phi 10", 4.0e6], ["Thép tấm", "SS400 10mm", 4.1e6], ["Tôn mạ", "Tôn kẽm 0.45", 5.2e6], ["Thép hình", "H200", 4.6e6]];
for (let i = 0; i < 60; i++) {
  const k = 1 + (i % 4), [nh, sp, gia] = NH[(i * 7) % 4], sl = 10 + ((i * 13) % 50), ngay = Date.now() - (5 + i * 11) * 864e5, dg = Math.min(sl, i < 4 ? Math.floor(sl / 2) : sl);
  ctRows.push({ "Mã hợp đồng": "HD" + String(200 - i).padStart(5, "0"), "Ngày hợp đồng": LK(ngay), "Khách hàng đại diện": LK("Khách hàng demo " + k), "Khách hàng pháp nhân": LK("Pháp nhân demo " + k),
    "Nhóm hàng": nh, "Tên sản phẩm": sp, "Số lượng": LK(sl), "Đơn giá": LK(gia), "Giá trị": LK(sl * gia), "Số lượng đã giao(tấn)": dg, "Thành tiền chưa giao": (sl - dg) * gia, "Tình trạng hợp đồng": LK(dg < sl ? "Đang giao" : "Đã giao xong") });
}
T("2..Chi tiết hợp đồng", "tbl_ct", [F("Mã hợp đồng"), F("Ngày hợp đồng", 19), F("Khách hàng đại diện", 19), F("Khách hàng pháp nhân", 19), F("Nhóm hàng", 3), F("Tên sản phẩm", 3), F("Số lượng", 19), F("Đơn giá", 19), F("Giá trị", 19), F("Số lượng đã giao(tấn)", 20), F("Thành tiền chưa giao", 20), F("Tình trạng hợp đồng", 19)], ctRows);
// Đề xuất phân hạng khách hàng (công ty chép sẵn danh sách; NVKD điền đề xuất)
const HANG = ["1. KIM CƯƠNG", "2. BẠCH KIM", "3. VÀNG", "4. BẠC"];
T("CRM2.6 Đề xuất phân hạng khách hàng", "tbl_dxph", [F("Tên khách hàng", 18, { linkTable: "tbl_kh" }), F("Tỉnh", 19), F("NVKD phụ trách", 19), F("Nhóm kinh doanh", 19), F("Quý phân hạng", 3, { options: ["2027-Q1", "2027-Q2"] }),
  F("Phân hạng công ty đề xuất", 3, { options: HANG }), F("Phân hạng NVKD đề xuất", 3, { options: HANG }), F("Lý do"), F("Trạng thái duyệt", 3, { options: ["Duyệt", "Không duyệt"] }), F("Người duyệt")],
  [...Array.from({ length: 150 }, (_, j) => { const i = j + 1; return { "Tên khách hàng": i === 2 ? "CÔNG TY CỔ PHẦN CÔNG NGHIỆP VÀ THƯƠNG MẠI DỊCH VỤ XÂY DỰNG TIẾN LỢI MIỀN BẮC (demo 2)" : "Khách hàng demo " + i, "Tỉnh": provs[i % 6], "NVKD phụ trách": nvs[i % 3], "Nhóm kinh doanh": nvs[i % 3] === "Trần Văn D" ? "Nhóm KD2" : "Nhóm KD1", "Quý phân hạng": "2027-Q1",
    "Phân hạng công ty đề xuất": HANG[i % 4], ...(i % 5 === 0 ? { "Phân hạng NVKD đề xuất": HANG[Math.max(0, (i % 4) - 1)], "Lý do": "Sản lượng quý 4 tăng mạnh" } : {}), ...(i % 20 === 0 ? { "Trạng thái duyệt": i % 40 ? "Duyệt" : "Không duyệt", "Người duyệt": "Lê Trưởng Phòng" } : {}) }; }), { "Quý phân hạng": "2027-Q1", "Phân hạng công ty đề xuất": "4. BẠC" }]);
// Lịch tặng quà tết: NVKD điền 4 cột cuối; dòng 7 chưa có NVKD (theo khách), dòng 8 khách có 2 suất quà
T("Đề xuất quà tết", "tbl_qua", [F("STT", 1005), F("Tên khách hàng", 18, { linkTable: "tbl_kh" }), F("NVKD.", 19), F("Nhóm KD.", 19), F("Tỉnh", 19), F("Tình trạng đề xuất"), F("Tên suất quà", 3, { options: ["Vip", "Thường", "TM"] }), F("Số lượng", 2),
  F("Dự kiến lịch đi TT", 5), F("Hình thức", 3, { options: ["Tặng trực tiếp", "Gửi chuyển phát", "Khách tự nhận"] }), F("Tiến độ", 3, { options: ["Chưa thực hiện", "Đang thực hiện", "Đã hoàn thành"] }), F("Người đi cùng", 3), F("Thành tiền", 20), F("Miền", 19)],
  [...Array.from({ length: 64 }, (_, j) => { const i = j + 1, nv = nvs[(i === 9 ? 8 : i) % 3]; return { "STT": "ĐXQT" + (350 + i), "Tên khách hàng": "Khách hàng demo " + (i === 9 ? 8 : i), ...(i === 7 ? {} : { "NVKD.": { type: 11, value: [{ id: NV_ID[nv], name: nv }] }, "Nhóm KD.": nv === "Trần Văn D" ? "Nhóm KD2" : "Nhóm KD1" }), "Tỉnh": provs[i % 6], "Tình trạng đề xuất": "Đã chốt", "Tên suất quà": ["Vip", "Thường", "Thường", "TM", "Thường"][i % 5], "Số lượng": 1 + (i % 4), "Thành tiền": { type: 2, value: [[1500000, 779000, 779000, 500000, 779000][i % 5] * (1 + (i % 4))] }, "Miền": ["Miền Bắc", "Miền Nam", "Miền Bắc", "Miền Trung", "Miền Nam", "Miền Nam"][i % 6],
    ...(i % 6 === 0 || i % 5 === 0 ? { "Dự kiến lịch đi TT": d(20 + i % 4), "Hình thức": "Tặng trực tiếp", "Tiến độ": i % 12 ? "Chưa thực hiện" : "Đã hoàn thành", "Người đi cùng": "Lê Trưởng Phòng" } : {}) }; }),
  // mùa Tết trước (ngày tạo dòng tháng 12/2025 → Tết 2026)
  ...Array.from({ length: 9 }, (_, j) => ({ __ct: Date.UTC(2025, 11, 10 + j), "STT": "ĐXQT" + (100 + j), "Tên khách hàng": "Khách hàng demo " + (j + 1), "NVKD.": { type: 11, value: [{ id: NV_ID[nvs[(j + 1) % 3]], name: nvs[(j + 1) % 3] }] }, "Nhóm KD.": "Nhóm KD1", "Tỉnh": provs[j % 6], "Tên suất quà": "Thường", "Số lượng": 1, "Thành tiền": { type: 2, value: [700000] }, "Miền": "Miền Bắc", "Dự kiến lịch đi TT": Date.UTC(2026, 0, 20 + (j % 3)), "Hình thức": "Tặng trực tiếp", "Tiến độ": "Đã hoàn thành" }))]);
// Mục tiêu nhóm kinh doanh: mỗi dòng 1 nhóm + 1 nhóm sản phẩm; dòng trống nhóm sản phẩm là dòng tổng (app bỏ qua)
const MTN = [["Nhóm KD1", 1000, 400, 200], ["Nhóm KD2", 800, 300, 100], ["Telesale", 150, 0, 0]], MSP = ["Mạ màu", "Tôn mạ", "Cán nóng"];
T("2.6 MUC_TIEU", "tbl_mtnh", [F("san_luong", 2), F("trang_thai"), F("Nhóm KD", 3, { options: MTN.map((x) => x[0]) }), F("Nhóm kinh doanh", 19), F("Nhóm sản phẩm", 3, { options: MSP }), F("Ngày áp dụng", 5), F("Ngày kết thúc", 5)],
  [2026, 2027].flatMap((y, k) => { const t = { "trang_thai": "Đề xuất", "Ngày áp dụng": Date.UTC(y - 1, 11, 31, 17), "Ngày kết thúc": Date.UTC(y, 11, 30, 17) }; return MTN.flatMap(([g, ...n]) => [...n.map((v, i) => v && { ...t, "Nhóm KD": g, "Nhóm sản phẩm": MSP[i], "san_luong": v + k * 100 }).filter(Boolean), { ...t, "Nhóm KD": g, "san_luong": n.reduce((a, b) => a + b) }]); }));
T("Nhân sự CRM", "tbl_nscrm", [F("Họ và tên")], [{ "Họ và tên": "Bảng cũ - không được dùng" }]);

// Tạo bảng lúc đang chạy (nút "Tạo bảng" của Cơ hội bán hàng)
export const demoCol = ({ field_name, type, property: p = {} }, i) => F(field_name, type, { ...(p.options ? { options: p.options.map((o) => o.name) } : {}), ...(p.table_id ? { linkTable: p.table_id } : {}), ...(p.date_formatter ? { fmt: p.date_formatter } : {}), ...(i === 0 ? { primary: true } : {}) });
export function demoAddTable(name, cols) { const id = "tbl_app" + (tables.length + 1); T(name, id, cols.map((c, i) => demoCol(c, i)), []); return id; }
// Ô liên kết ghi bằng mã bản ghi → kèm tên để hiển thị giống Lark
const linkCell = (tid, ids) => { const t = tables.find((y) => y.id === tid); if (!t) return ids; const nf = t.fields.find((f) => /^Tên KH/.test(f.name)) || t.fields.find((f) => f.primary) || t.fields[0]; return [{ record_ids: ids, table_id: tid, text: ids.map((i) => { const r = t.rows.find((y) => y.__id === i); return r ? r[nf.name] : ""; }).filter(Boolean).join(", "), type: "text" }]; };

export const demoTables = () => tables.map(({ id, name }) => ({ id, name }));
export const demoFields = (id) => (tables.find((x) => x.id === id) || { fields: [] }).fields;
export function demoRecords(id) {
  const x = tables.find((y) => y.id === id);
  // ngày tạo giả: rải đều 120 ngày gần đây (bản ghi mới thêm = lúc thêm)
  return x ? x.rows.map((r, i) => ({ record_id: r.__id, created_time: r.__ct || Date.now() - ((i * 7) % 120) * 864e5, fields: Object.fromEntries(Object.entries(r).filter(([k]) => k !== "__ct")) })) : [];
}
export function demoWrite(id, recordId, fields) {
  const x = tables.find((y) => y.id === id);
  if (!x) return;
  // cột Người: app ghi [{id}] → thêm tên để hiển thị giống Lark
  const ID_NV = Object.fromEntries(perm.map((p) => [p.openId, p.name]));
  fields = Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, Array.isArray(v) && v.length && v[0] && v[0].id && !v[0].name ? v.map((u) => ({ id: u.id, name: ID_NV[u.id] || u.id })) : v]));
  for (const f of x.fields) { const v = fields[f.name]; if ((f.type === 18 || f.type === 21) && f.linkTable && Array.isArray(v) && v.length && v.every((i) => typeof i === "string")) fields[f.name] = linkCell(f.linkTable, v); }
  const n = (x.seq = Math.max(x.seq || 0, x.rows.length) + (recordId ? 0 : 1)); // số thứ tự không dùng lại sau khi xóa dòng
  if (recordId) Object.assign(x.rows.find((r) => r.__id === recordId) || {}, fields);
  else { const auto = {}; for (const f of x.fields) if (f.type === 1005 && fields[f.name] == null) auto[f.name] = "MT-" + String(n).padStart(4, "0"); x.rows.push({ ...fields, ...auto, __id: id + "_r" + n, __ct: Date.now() }); return id + "_r" + n; }
  return recordId;
}
export function demoDelete(id, recordId) {
  const x = tables.find((y) => y.id === id);
  if (x) x.rows = x.rows.filter((r) => r.__id !== recordId);
}
