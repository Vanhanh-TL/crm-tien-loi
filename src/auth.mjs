// Phiên đăng nhập (cookie ký HMAC) + bảng Phân quyền (Phan_quyen) với luồng "Chờ duyệt".
import { listTables, listFields, listRecords, createRecord, updateRecord, createField, cell, MAIN_ORG } from "./lark.mjs";
import { noAccent, STATUSES } from "./schema.mjs";
import { demoPerm } from "./demo.mjs";

export const COOKIE = "crm_session";
export const PERSON_COL = "Tài khoản Lark";
export const STAFF_LINK = "Hồ sơ nhân sự"; // cột Liên kết từ Phân quyền sang bảng Hồ sơ nhân sự
const enc = new TextEncoder();

export function getCookie(request, name) {
  const m = (request.headers.get("Cookie") || "").split(/;\s*/).find((c) => c.startsWith(name + "="));
  return m ? decodeURIComponent(m.slice(name.length + 1)) : "";
}

async function hmac(secret, data) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
  let s = ""; for (const b of sig) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
const b64 = (obj) => btoa(JSON.stringify(obj)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (s) => JSON.parse(atob(s.replace(/-/g, "+").replace(/_/g, "/")));

export async function makeSession(env, openId, org) {
  const payload = b64({ openId, org: org || MAIN_ORG, exp: Date.now() + 12 * 3600_000 });
  return `${payload}.${await hmac(env.SESSION_SECRET, payload)}`;
}
export async function readSession(env, request) {
  const raw = getCookie(request, COOKIE);
  if (!raw || !env.SESSION_SECRET) return null;
  const [payload, sig] = raw.split(".");
  if (!payload || !sig || (await hmac(env.SESSION_SECRET, payload)) !== sig) return null;
  try { const d = unb64(payload); return d.exp > Date.now() ? d : null; } catch { return null; }
}
export const sessionCookie = (v, maxAge = 12 * 3600) =>
  `${COOKIE}=${v}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAge}`;

// ---- Bảng Phân quyền ----
let permMeta = null; // { tableId, fields:Set }
let permCache = null; // { at, rows }

function permFlag(v) {
  const s = noAccent(String(cell(v) === true ? "co" : cell(v) || "")).trim();
  if (["co", "true", "x", "1", "yes"].includes(s)) return true;
  if (["khong", "false", "0", "no"].includes(s)) return false;
  return null;
}
// Cột Liên kết: Lark trả {link_record_ids:[...]} hoặc [{record_ids:[...]}]
function linkIds(v) {
  if (!v) return [];
  if (Array.isArray(v.link_record_ids)) return v.link_record_ids.map(String);
  if (Array.isArray(v)) return v.flatMap((x) => (x && Array.isArray(x.record_ids) ? x.record_ids : x && x.record_id ? [x.record_id] : [])).map(String);
  return [];
}
// Phòng: ưu tiên cột Tra cứu (vd "Phòng (tra cứu)", "Phòng ban" tra cứu từ Hồ sơ nhân sự); trống thì lấy cột "Phòng" như cũ.
// Cột Tra cứu / Công thức Lark trả dạng { type, value: [...] }
const isLookup = (v) => v != null && typeof v === "object" && !Array.isArray(v) && "value" in v;
function permDept(f) {
  const own = String(cell(f["Phòng"]) || "").trim();
  if (isLookup(f["Phòng"])) return own; // chính cột "Phòng" đã là Tra cứu
  for (const [k, v] of Object.entries(f)) {
    if (k === "Phòng" || !isLookup(v) || !/^(phong|nhom kd|bo phan)/.test(noAccent(k))) continue;
    const t = String(cell(v) || "").split(/,\s*/)[0].trim(); // nhiều giá trị → lấy cái đầu
    if (t) return t;
  }
  return own;
}
// Cột liên kết Phân quyền → Hồ sơ nhân sự: tên "Hồ sơ nhân sự" hoặc tên có chứa "hồ sơ nhân sự" (vd "1.1. Hồ sơ nhân sự")
const isStaffLinkName = (k) => k === STAFF_LINK || /ho so nhan su/.test(noAccent(k));
function staffLinkOf(f) {
  for (const [k, v] of Object.entries(f)) if (isStaffLinkName(k)) { const ids = linkIds(v); if (ids.length) return ids[0]; }
  return "";
}
export function normPerm(rec) {
  const f = rec.fields || {};
  const status = String(cell(f["Trạng thái"]) || "");
  return {
    recordId: rec.record_id,
    openId: String(cell(f["Mã Lark"]) || ""),
    org: String(cell(f["Tổ chức"]) || "") || MAIN_ORG,
    name: String(cell(f["Họ tên"]) || ""),
    email: String(cell(f["Email"]) || ""),
    role: String(cell(f["Vai trò"]) || ""),
    dept: permDept(f),
    scope: String(cell(f["Phạm vi xem"]) || ""),
    // Phân quyền chi tiết: xem dữ liệu của những người / nhóm cụ thể (phân cách bằng ;)
    viewNames: String(cell(f["Xem NVKD"]) || "").split(/[;\n]/).map((s) => s.trim()).filter(Boolean),
    viewGroups: String(cell(f["Xem nhóm"]) || "").split(/[;\n]/).map((s) => s.trim()).filter(Boolean),
    // Module được xem (tên module, phân cách bằng ;). Trống = xem mọi module như trước
    viewMods: String(cell(f["Xem module"]) || "").split(/[;\n]/).map((s) => s.trim()).filter(Boolean),
    // Module được sửa (tên module, phân cách ;). Trống = sửa được mọi module đang xem (nếu có Quyền sửa)
    editMods: String(cell(f["Sửa module"]) || "").split(/[;\n]/).map((s) => s.trim()).filter(Boolean),
    // Module được thêm dữ liệu mới (tên module, phân cách ;). Trống = chưa phân (theo Sửa module); "Không" = không thêm ở đâu
    addMods: String(cell(f["Thêm module"]) || "").trim() ? String(cell(f["Thêm module"])).split(/[;\n]/).map((s) => s.trim()).filter(Boolean) : null,
    canEdit: permFlag(f["Quyền sửa"]), canDelete: permFlag(f["Quyền xóa"]), // null = theo vai trò mặc định
    // Cột Người "Tài khoản Lark": để nhìn trong Base và đồng nhất với các bảng khác (khóa đăng nhập vẫn là Mã Lark)
    larkUser: Array.isArray(f[PERSON_COL]) && f[PERSON_COL].length ? String(f[PERSON_COL][0].id || "") : "",
    staffId: staffLinkOf(f),
    status,
    active: status === "Đang dùng",
  };
}

async function permTable(env) {
  if (permMeta) return permMeta;
  const want = noAccent(env.PERM_TABLE || "Phan_quyen").replace(/[\s_]+/g, "");
  const t = (await listTables(env)).find((x) => noAccent(x.name).replace(/[\s_]+/g, "") === want);
  if (!t) throw new Error(`Không thấy bảng "${env.PERM_TABLE}" trong Base. Hãy tạo bảng theo docs/ket-noi-lark-base.md`);
  permMeta = { tableId: t.id };
  return permMeta;
}

export function clearPermCache() { permCache = null; }

export async function loadPerm(env) {
  if (env.DEMO === "1") return demoPerm();
  if (permCache && Date.now() - permCache.at < 30_000) return permCache.rows;
  const { tableId } = await permTable(env);
  const rows = [];
  let pt = "";
  do {
    const r = await listRecords(env, tableId, pt, 500);
    rows.push(...r.items.map(normPerm));
    pt = r.hasMore ? r.pageToken : "";
  } while (pt);
  permCache = { at: Date.now(), rows };
  return rows;
}

export async function writePerm(env, recordId, fields) {
  if (env.DEMO === "1") return demoPerm(recordId, fields);
  const { tableId } = await permTable(env);
  // Tự tạo cột Quyền sửa / Quyền xóa (văn bản: Có / Không / trống = theo vai trò) nếu Base chưa có
  const need = ["Quyền sửa", "Quyền xóa", "Xem nhóm", "Xem NVKD", "Xem module", "Sửa module", "Thêm module"].filter((n) => n in fields);
  if (need.length || PERSON_COL in fields) {
    const have = new Set((await listFields(env, tableId)).map((x) => x.name));
    for (const n of need) if (!have.has(n)) await createField(env, tableId, { field_name: n, type: 1 });
    if (PERSON_COL in fields && !have.has(PERSON_COL)) { try { await createField(env, tableId, { field_name: PERSON_COL, type: 11, property: { multiple: false } }); } catch { delete fields[PERSON_COL]; } }
  }
  const clean = Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined));
  const write = (f) => (recordId ? updateRecord(env, tableId, recordId, f) : createRecord(env, tableId, f));
  try { await write(clean); }
  catch (e) { if (!(PERSON_COL in clean)) throw e; const { [PERSON_COL]: _, ...rest } = clean; await write(rest); } // tài khoản không gán được vào cột Người thì vẫn lưu phần còn lại
  clearPermCache();
}
// Giá trị cột Người cho một dòng phân quyền (chỉ người thuộc tổ chức chính mới gán được)
export const personOf = (openId, org) => (openId && (!org || org === MAIN_ORG) ? [{ id: openId }] : undefined);
// Điền bù cột "Tài khoản Lark" cho những người đã có Mã Lark (tổ chức chính) mà cột Người còn trống
export async function syncPermUsers(env) {
  if (env.DEMO === "1") return 0;
  const rows = (await loadPerm(env)).filter((r) => r.openId && r.org === MAIN_ORG && r.larkUser !== r.openId);
  if (!rows.length) return 0;
  const { tableId } = await permTable(env);
  const have = new Set((await listFields(env, tableId)).map((x) => x.name));
  if (!have.has(PERSON_COL)) await createField(env, tableId, { field_name: PERSON_COL, type: 11, property: { multiple: false } });
  let n = 0;
  for (const r of rows) { // từng dòng: một tài khoản lỗi không làm hỏng cả lô
    try { await updateRecord(env, tableId, r.recordId, { [PERSON_COL]: [{ id: r.openId }] }); n++; } catch { /* bỏ qua tài khoản không gán được */ }
  }
  clearPermCache();
  return n;
}

// Liên kết Phân quyền → Hồ sơ nhân sự: tìm đúng người theo Tài khoản Lark, rồi Email, rồi Họ tên (chỉ khi tên không trùng).
// Điền bù "Phòng" / "Họ tên" còn trống từ Hồ sơ nhân sự. staff: [{id, name, openId, email, dept}]
// staffT: {id, name} của bảng hồ sơ; staff: [{id, name, openId, lid, email, dept}]. Trả báo cáo để hiện trên trang Phân quyền.
export async function syncPermStaff(env, staffT, staff) {
  const rep = { table: (staffT && staffT.name) || "", field: "", total: 0, linked: 0, added: 0, unlinked: [], error: "" };
  if (!staffT || !staffT.id) { rep.error = "Không thấy bảng Hồ sơ nhân sự trong Base"; return rep; }
  if (!staff.length) { rep.error = `Bảng "${staffT.name}" chưa có dữ liệu`; return rep; }
  const demo = env.DEMO === "1";
  const rows = (await loadPerm(env)).filter((r) => r.status !== "Đã nghỉ");
  rep.total = rows.length;
  let fieldName = STAFF_LINK, tableId = "";
  if (!demo) {
    ({ tableId } = await permTable(env));
    const fl = await listFields(env, tableId);
    const cands = fl.filter((x) => (x.type === 18 || x.type === 21) && isStaffLinkName(x.name));
    let linkF = cands.find((x) => !x.linkTable || x.linkTable === staffT.id);
    if (!linkF && cands.length) { rep.error = `Cột "${cands[0].name}" trong Phân quyền đang liên kết tới bảng khác. Hãy xóa cột đó và tạo lại Liên kết tới bảng "${staffT.name}"`; return rep; }
    if (!linkF) {
      if (fl.some((x) => x.name === STAFF_LINK)) { rep.error = `Cột "${STAFF_LINK}" trong Phân quyền không phải kiểu Liên kết. Hãy đổi thành Liên kết tới bảng "${staffT.name}"`; return rep; }
      try { await createField(env, tableId, { field_name: STAFF_LINK, type: 18, property: { table_id: staffT.id, multiple: false } }); linkF = { name: STAFF_LINK }; }
      catch (e) { rep.error = `App không tự tạo được cột liên kết (${e.message}). Hãy tự thêm cột Liên kết một chiều tên "${STAFF_LINK}" tới bảng "${staffT.name}"`; return rep; }
    }
    fieldName = linkF.name;
  }
  rep.field = fieldName;
  const norm = (s) => noAccent(s || "").replace(/\s+/g, " ").trim();
  const byId = new Map(staff.map((s) => [s.id, s]));
  const nameCount = new Map(); for (const s of staff) if (s.name) nameCount.set(norm(s.name), (nameCount.get(norm(s.name)) || 0) + 1);
  // Thứ tự khớp: ID Lark (cột Người hoặc cột chữ "ID Lark") → Email login → Họ tên (chỉ khi không trùng ai)
  const find = (r) => {
    const mail = String(r.email || "").toLowerCase().trim();
    let s = r.openId && staff.find((x) => (x.openId && x.openId === r.openId) || (x.lid && x.lid === r.openId));
    if (s) return [s, ""];
    s = mail && staff.find((x) => x.email && x.email === mail);
    if (s) return [s, ""];
    const nc = r.name ? nameCount.get(norm(r.name)) || 0 : 0;
    if (nc === 1) return [staff.find((x) => norm(x.name) === norm(r.name)), ""];
    return [null, nc > 1 ? "Trùng tên với nhiều hồ sơ, hãy chọn tay" : !r.openId && !mail ? "Dòng phân quyền chưa có Mã Lark và Email" : "Không thấy Email / ID Lark trùng trong hồ sơ"];
  };
  for (const r of rows) {
    let s = r.staffId && byId.get(r.staffId), why = "";
    const fields = {};
    if (!s) {
      [s, why] = find(r);
      if (!s) { rep.unlinked.push({ name: r.name, email: r.email, status: r.status, reason: r.staffId ? "Đang liên kết tới hồ sơ không còn trong bảng. " + why : why }); continue; }
      fields[fieldName] = [s.id];
    }
    if (!r.dept && s.dept) fields["Phòng"] = s.dept;
    if (!r.name && s.name) fields["Họ tên"] = s.name;
    if (!fields[fieldName]) { rep.linked++; if (!Object.keys(fields).length) continue; }
    if (demo) { r.staffId = s.id; if (fields["Phòng"]) r.dept = s.dept; if (fields["Họ tên"]) r.name = s.name; if (fields[fieldName]) { rep.linked++; rep.added++; } continue; }
    try { await updateRecord(env, tableId, r.recordId, fields); if (fields[fieldName]) { rep.linked++; rep.added++; } }
    catch (e) {
      if (!fields[fieldName]) continue;
      try { await updateRecord(env, tableId, r.recordId, { [fieldName]: fields[fieldName] }); rep.linked++; rep.added++; }
      catch (e2) { rep.unlinked.push({ name: r.name, email: r.email, status: r.status, reason: "Lark không cho ghi: " + e2.message }); }
    }
  }
  if (rep.added && !demo) clearPermCache();
  return rep;
}

export async function currentUser(env, request) {
  const s = await readSession(env, request);
  if (!s) return null;
  const row = (await loadPerm(env)).find((r) => r.openId === s.openId && r.org === s.org && r.active);
  return row || null;
}

export const validStatus = (s) => STATUSES.includes(s);
