import {
  MAIN_ORG, orgByKey, orgEnv, listTables, listFields, listRecords, searchRecords, createRecord, updateRecord,
  deleteRecord, batchUsers, getRecord, sendBotCard, batchGetRecords, getTenantToken, batchCreate, batchUpdate, batchDelete, createTable, createField, deleteField, exchangeCode, getUserInfo, authorizeUrl, cell, baseToken, uploadMedia, tmpDownloadUrl,
} from "./lark.mjs";
import {
  getCookie, makeSession, sessionCookie, loadPerm, writePerm, clearPermCache, currentUser, readSession, validStatus, personOf, syncPermUsers, syncPermStaff, PERSON_COL,
} from "./auth.mjs";
import { VER, GROUPS, MODULES, moduleByKey, modulesFor, modAllowed, modEditable, modAddable, modOfEnt, PICK_MODULES, noAccent, OWNER_RE, DEPT_RE } from "./schema.mjs";
import { ENTITIES, GROUP_OPTIONS, NVKD_GROUPS, CH_TABLES, CH_STAGES, CH_OPEN, CH_SRC, CH_WHY, CH_KIND, CH_HOW, CH_MOVE, CH_DOC } from "./entities.mjs";
import { demoTables, demoFields, demoRecords, demoWrite, demoDelete, demoAddTable, demoCol } from "./demo.mjs";

const json = (o, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const err = (status, msg) => Object.assign(new Error(msg), { status });
const DASH_KEYS = ["khdaidien", "lienhe", "telesale", "cohoi"]; // thẻ tổng ở Tổng quan (đã bỏ Theo dõi thực hiện)
const PRIV = ["Admin", "SA"]; // thấy toàn bộ dữ liệu, sửa được "Người phụ trách"

function htmlMessage(title, body, status = 200) {
  return new Response(
    `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<style>body{font:14px system-ui,sans-serif;background:#0f2a4a;margin:0;min-height:100vh;display:grid;place-items:center}
.c{background:#fff;border-radius:12px;padding:32px;max-width:420px;text-align:center}h1{font-size:20px;margin:0 0 12px;color:#0f2a4a}
p{color:#475569;line-height:1.5}a{display:inline-block;margin-top:16px;background:#4588bf;color:#fff;padding:10px 20px;border-radius:8px;text-decoration:none}</style>
<div class="c"><h1>${esc(title)}</h1><p>${body}</p><a href="/auth/login">Đăng nhập lại</a></div></html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}

// ---------- Bảng dữ liệu ----------
let tablesCache = null;
const fieldsCache = new Map();

async function tables(env) {
  if (env.DEMO === "1") return demoTables();
  if (tablesCache && Date.now() - tablesCache.at < 300_000) return tablesCache.list;
  const list = await listTables(env);
  tablesCache = { at: Date.now(), list };
  return list;
}
async function fieldsOf(env, tableId) {
  if (env.DEMO === "1") return demoFields(tableId);
  const hit = fieldsCache.get(tableId);
  if (hit && Date.now() - hit.at < 300_000) return hit.list;
  const list = await listFields(env, tableId);
  fieldsCache.set(tableId, { at: Date.now(), list });
  return list;
}
// ---- 4 cột quản lý tạo / sửa trên app: bảng nào nối lên app thì tự tạo nếu chưa có ----
const AUDIT_COLS = [
  { name: "Mã NV tạo", type: 1, re: /^ma (nv|nhan vien) tao$/ },
  { name: "Thời gian tạo (app)", type: 5, re: /^thoi gian (tao|nhap)( \(app\))?$/, property: { date_formatter: "yyyy/MM/dd HH:mm" } },
  { name: "Mã NV sửa", type: 1, re: /^ma (nv|nhan vien) sua$/ },
  { name: "Thời gian sửa (app)", type: 5, re: /^thoi gian sua( \(app\))?$/, property: { date_formatter: "yyyy/MM/dd HH:mm" } },
];
const AUDIT_SKIP = /ho so nhan su|phan quyen|cau[ _]hinh|nhat ky/; // bảng đồng bộ / hệ thống: không thêm cột
const AUDIT_DONE = new Set();
const AUDIT_FAIL = new Map(); // tên bảng → lỗi (báo Admin)
// Trả về true nếu vừa tạo cột (cần đọc lại danh sách cột)
async function ensureAuditCols(env, table, fields, force) {
  if (!table || (!force && AUDIT_DONE.has(table.id)) || AUDIT_SKIP.test(noAccent(table.name))) return { made: [], have: [], fail: [] };
  AUDIT_DONE.add(table.id);
  const made = [], have = [], fail = [];
  for (const c of AUDIT_COLS) {
    const ex = fields.find((f) => c.re.test(noAccent(f.name)));
    if (ex) { have.push(ex.name); continue; }
    try {
      if (env.DEMO === "1") demoFields(table.id).push({ id: "f_" + c.name, name: c.name, type: c.type });
      else await createField(env, table.id, c.property ? { field_name: c.name, type: c.type, property: c.property } : { field_name: c.name, type: c.type });
      made.push(c.name);
    } catch (e) { fail.push(c.name + ": " + e.message); }
  }
  if (fail.length) AUDIT_FAIL.set(table.name, fail.join("; ")); else AUDIT_FAIL.delete(table.name);
  if (made.length) fieldsCache.delete(table.id);
  return { made, have, fail };
}
async function resolveTable(env, mod) {
  let map = {};
  try { map = JSON.parse(env.TABLE_MAP || "{}"); } catch { /* bỏ qua */ }
  const all = await tables(env);
  const o = map[mod.key] || (mod.alias && map[mod.alias]);
  if (o) return all.find((t) => t.id === o || noAccent(t.name) === noAccent(o)) || null;
  // "||" ngăn các phương án theo thứ tự ưu tiên: phương án đầu khớp bảng nào thì lấy bảng đó
  for (const alt of mod.match.split("||")) {
    const re = new RegExp(alt, "i");
    const t = all.find((x) => re.test(noAccent(x.name)));
    if (t) return t;
  }
  return null;
}

// ---- Cấu hình hiển thị cột thêm (Admin chọn trên app, lưu trong bảng "Cau_hinh_hien_thi" của Base) ----
const CFG_TABLE = { key: "cfghienthi", match: "cau[ _]hinh[ _]hien[ _]thi" };
const cfgDemo = [];
let cfgCache = null;
async function cfgTable(env, create) {
  let t = await resolveTable(env, CFG_TABLE);
  if (!t && create) {
    await createTable(env, "Cau_hinh_hien_thi", [
      { field_name: "Bảng", type: 1 }, { field_name: "Cột", type: 1 }, { field_name: "Nhãn", type: 1 },
      { field_name: "Chi tiết", type: 1 }, { field_name: "Danh sách", type: 1 }, { field_name: "Thứ tự", type: 2 },
    ]);
    tablesCache = null;
    t = await resolveTable(env, CFG_TABLE);
  }
  return t;
}
async function loadCfg(env, fresh) {
  if (env.DEMO === "1") return cfgDemo;
  if (!fresh && cfgCache && Date.now() - cfgCache.at < 60_000) return cfgCache.list;
  const list = [];
  try {
    const t = await cfgTable(env, false);
    if (t) {
      let pt = "";
      for (let i = 0; i < 3; i++) {
        const r = await listRecords(env, t.id, pt, 200);
        for (const x of r.items) {
          const f = x.fields || {}, yes = (s) => /^co$/.test(noAccent(String(cell(s) || "").trim()));
          const ent = String(cell(f["Bảng"]) || "").trim(), col = String(cell(f["Cột"]) || "").trim();
          if (ent && col) list.push({ id: x.record_id, ent, col, label: String(cell(f["Nhãn"]) || "").trim(), detail: yes(f["Chi tiết"]), hide: /^an$/.test(noAccent(String(cell(f["Chi tiết"]) || "").trim())), list: yes(f["Danh sách"]), order: Number(cell(f["Thứ tự"])) || 0 });
        }
        if (!r.hasMore) break; pt = r.pageToken;
      }
    }
  } catch { /* không đọc được cấu hình thì bỏ qua, app vẫn chạy bình thường */ }
  cfgCache = { at: Date.now(), list };
  return list;
}
const entCache = new Map();
let KH_TID = ""; // id bảng Khách hàng đại diện (để biết cột liên kết khách có trỏ đúng bảng không)
function kindOf(f) {
  switch (f.type) {
    case 1: case 13: return "text";
    case 2: return "num";
    case 3: return "sel";
    case 4: return "multi";
    case 5: return /HH/i.test(f.fmt || "") ? "datetime" : "date";
    case 7: return "bool";
    case 11: return "user";
    case 15: return "url";
    case 17: return "att";
    case 18: case 21: return "link";
    default: return "ro";
  }
}
async function resolveEnt(env, key, year) {
  const def = ENTITIES[key];
  if (!def) throw err(404, "Không có mục này");
  const ck = key + "|" + (year || "");
  const hit = entCache.get(ck);
  if (hit && Date.now() - hit.at < 300_000) return hit.v;
  const table = await resolveTable(env, { key, alias: def.mapKey, match: def.tableMatch });
  if (!table) return null;
  if (key === "kh") KH_TID = table.id;
  else if (!KH_TID && def.fields.some((fd) => fd.ref === "kh")) { const kt = await resolveTable(env, { key: "kh", alias: ENTITIES.kh.mapKey, match: ENTITIES.kh.tableMatch }).catch(() => null); if (kt) KH_TID = kt.id; }
  let fields = await fieldsOf(env, table.id);
  if (!def.readonly && (await ensureAuditCols(env, table, fields)).made.length) fields = await fieldsOf(env, table.id); // 4 cột tạo / sửa trên app
  // Ô nhập cần cột ghi được: chưa có thì tạo cột mới trong Base (một lần)
  if (def.autoCols && env.DEMO !== "1" && !autoColsDone.has(table.id)) {
    autoColsDone.add(table.id);
    let made = false;
    for (const [k, [name, type, property, any]] of Object.entries(def.autoCols)) {
      const fd = def.fields.find((x) => x.k === k);
      if (!fd) continue;
      const ok = fields.some((x) => (any || kindOf(x) !== "ro") && fd.al.some((al) => new RegExp(al).test(noAccent(x.name))));
      if (ok || fields.some((x) => noAccent(x.name) === noAccent(name))) continue;
      try { await createField(env, table.id, property ? { field_name: name, type, property } : { field_name: name, type }); made = true; } catch { /* thiếu quyền sửa cấu trúc bảng thì bỏ qua */ }
    }
    if (made) { fieldsCache.delete(table.id); fields = await fieldsOf(env, table.id); }
  }
  const years = [...new Set(fields.map((f) => /doanh so\s*(\d{4})/.exec(noAccent(f.name))).filter(Boolean).map((m) => +m[1]))].sort((a, b) => b - a);
  const cur = new Date().getFullYear();
  const y = year && years.includes(+year) ? +year : (years.includes(cur) ? cur : years[0]);
  const map = {}, claimed = new Set();
  for (const fd of def.fields) {
    for (const al of fd.al) {
      const re = new RegExp(al.replace("{Y}", y ? String(y) : "\\d{4}"));
      const f = fields.find((x) => !claimed.has(x.id) && re.test(noAccent(x.name)) && !(fd.w && kindOf(x) === "ro"));
      if (f) { map[fd.k] = f; claimed.add(f.id); break; }
    }
  }
  // Thu thập: ô Tỉnh ghi vào cột chữ, danh sách tỉnh để chọn lấy từ cột Tỉnh của bảng Khách hàng (dự phòng: từ cột tỉnh cũ của chính bảng)
  let provinces = null;
  if (key === "ttin") {
    const K = await resolveEnt(env, "kh").catch(() => null);
    provinces = [K && K.map.tinh, map.tinh, map.tinh_cu].map((f) => (f && f.options) || []).find((o) => o.length) || null;
  }
  // Đề xuất phân hạng: chưa nhận ra cột tên khách → lấy cột liên kết tới bảng Khách hàng, không có thì cột chính (cột đầu) của bảng
  if ((key === "dxph" || key === "qua") && !map.khach) {
    const f = fields.find((x) => !claimed.has(x.id) && KH_TID && x.linkTable === KH_TID) || fields.find((x) => !claimed.has(x.id) && x.primary);
    if (f) { map.khach = f; claimed.add(f.id); }
  }
  // cột thêm do Admin cấu hình (chỉ hiển thị): thêm vào danh sách/chi tiết
  let def2 = def;
  try {
    const cfg = (await loadCfg(env)).filter((c) => c.ent === key && (c.detail || c.list)).sort((a, b) => a.order - b.order);
    if (cfg.length) {
      const used = new Set(Object.values(map).map((f) => f.id)), ef = [], dk = [], lk = [];
      cfg.forEach((c, i) => {
        const f = fields.find((x) => x.name === c.col);
        if (!f || used.has(f.id)) return;
        const k = "x_" + i; map[k] = f; used.add(f.id);
        ef.push({ k, label: c.label || c.col, al: [], extra: true });
        if (c.detail) dk.push(k); if (c.list) lk.push(k);
      });
      def2 = { ...def, fields: [...def.fields, ...ef], list: [...def.list, ...lk], detail: dk.length ? [...def.detail, { title: "Thông tin bổ sung", keys: dk }] : def.detail };
    }
  } catch { /* bỏ qua */ }
  const v = { def: def2, key, table, fields, map, years, year: y, provinces };
  entCache.set(ck, { at: Date.now(), v });
  return v;
}

const autoColsDone = new Set();

// ---- Trang "Dọn cột": biết cột nào app dùng / cột nào là nguồn của cột app dùng → chặn xoá ----
const TYPE_VN = { 1: "chữ", 2: "số", 3: "tùy chọn", 4: "chọn nhiều", 5: "ngày", 7: "ô tích", 11: "Người", 13: "điện thoại", 15: "link", 17: "tệp", 18: "liên kết 1 chiều", 19: "tra cứu", 20: "công thức", 21: "liên kết 2 chiều", 22: "vị trí", 23: "nhóm", 1001: "ngày tạo", 1002: "ngày sửa", 1003: "người tạo", 1004: "người sửa", 1005: "số tự tăng" };
// Đọc 8 bảng của app: [{key, title, R, used: Map(fieldId → nhãn ô trên app)}]
async function colCtx(env) {
  const out = [];
  for (const [key, d] of Object.entries(ENTITIES)) {
    const R = await resolveEnt(env, key).catch(() => null);
    if (!R) continue;
    const used = new Map();
    for (const [k, f] of Object.entries(R.map)) if (!used.has(f.id)) used.set(f.id, (R.def.fields.find((fd) => fd.k === k) || { label: k }).label);
    out.push({ key, title: d.title, R, used });
  }
  return out;
}
const propStr = (f) => { try { return JSON.stringify(f.prop || {}); } catch { return ""; } };
// Trả { used: nhãn app dùng | "", lock: lý do không cho xoá | "", warn: cảnh báo }
function colCheck(ctx, me, f) {
  const n = noAccent(f.name), tid = me.R.table.id;
  const used = me.used.get(f.id) || "";
  if (used) return { used, lock: `App đang dùng cho ô "${used}"`, warn: "" };
  if (f.primary) return { used, lock: "Cột chính của bảng (Lark không cho xoá)", warn: "" };
  if (AUDIT_COLS.some((c) => c.re.test(n)) || /^(nguoi|thoi gian) (nhap|sua|tao)( ?\(app\))?$/.test(n)) return { used, lock: "Cột quản lý tạo / sửa của app", warn: "" };
  if (f.type === 1 && / \(app\)$/.test(n)) return { used, lock: "Cột chữ phụ app ghi thay cột tùy chọn", warn: "" };
  if (me.key === "kh" && f.type === 1 && /^ten (kh|khach hang)/.test(n)) return { used, lock: "App dùng để hiện tên khách ở các bảng liên kết", warn: "" };
  // cột khác (bất kỳ bảng nào của app) lấy dữ liệu từ cột này: tra cứu / công thức chứa mã cột
  const refsUsed = [], refsOther = [];
  for (const x of ctx) for (const g of x.R.fields) {
    if (g.id === f.id) continue;
    const s = propStr(g);
    let dep = s.includes(f.id);
    // cột liên kết: tra cứu cùng bảng trỏ sang bảng được liên kết có thể đi qua cột này
    if (!dep && (f.type === 18 || f.type === 21) && f.linkTable && x.R.table.id === tid && g.type === 19 && s.includes(f.linkTable)) dep = true;
    if (!dep) continue;
    const nm = `"${g.name}"` + (x.R.table.id === tid ? "" : ` (bảng ${x.title})`);
    if (x.used.has(g.id)) refsUsed.push(nm); else refsOther.push(nm);
  }
  if (refsUsed.length) return { used, lock: "Là nguồn dữ liệu của cột app đang dùng: " + refsUsed.slice(0, 3).join(", "), warn: "" };
  // liên kết 2 chiều: Lark xoá luôn cột cặp ở bảng kia → cặp đó app đang dùng thì chặn
  if (f.type === 21 && f.linkTable) {
    const o = ctx.find((x) => x.R.table.id === f.linkTable);
    if (o) {
      const back = o.R.fields.filter((g) => g.type === 21 && g.linkTable === tid);
      const exact = back.filter((g) => (g.prop && (g.prop.back_field_id === f.id || g.prop.back_field_name === f.name)) || propStr(g).includes(f.id));
      const pair = (exact.length ? exact : back).filter((g) => o.used.has(g.id));
      if (pair.length) return { used, lock: `Liên kết 2 chiều với cột "${pair[0].name}" (bảng ${o.title}) app đang dùng — xoá cột này Lark có thể xoá luôn cột đó. Nên đổi sang liên kết 1 chiều trong Lark`, warn: "" };
    }
  }
  const warn = [];
  if (refsOther.length) warn.push("Cột khác đang lấy dữ liệu từ cột này: " + refsOther.slice(0, 3).join(", ") + (refsOther.length > 3 ? "…" : ""));
  if (me.key === "kh" && /doanh so\s*\d{4}/.test(n)) warn.push("Dùng cho ô chọn năm doanh số");
  return { used, lock: "", warn: warn.join(". ") };
}

// Tệp đính kèm lấy qua cột tra cứu / công thức: {type:17, value:[{file_token,name,…}]} hoặc mảng tệp
function lookupAtts(raw) {
  const a = raw && typeof raw === "object" && !Array.isArray(raw) && Array.isArray(raw.value) && (raw.type === 17 || raw.value.some((x) => x && x.file_token)) ? raw.value : Array.isArray(raw) && raw.length && raw.every((x) => x && typeof x === "object" && x.file_token) ? raw : null;
  return a ? a.filter((x) => x && x.file_token).map((x) => ({ t: x.file_token, n: x.name })) : null;
}
// "extra" (quyền tải tệp) Lark kèm sẵn trong url / tmp_url của tệp: dùng để tải tệp thuộc bảng khác (cột tra cứu)
// Tìm tệp (file_token) trong giá trị cột ở mọi dạng Lark trả về (tra cứu {type,value}, mảng lồng nhau…)
function findAtt(raw, tok) {
  let hit = null;
  const walk = (x, d) => { if (hit || !x || d > 6) return; if (Array.isArray(x)) return x.forEach((y) => walk(y, d + 1)); if (typeof x === "object") { if (x.file_token === tok) { hit = x; return; } for (const v of Object.values(x)) if (v && typeof v === "object") walk(v, d + 1); } };
  walk(raw, 0);
  return hit;
}
// "extra" (quyền tải tệp) Lark kèm sẵn trong url / tmp_url của tệp: dùng để tải tệp thuộc bảng khác (cột tra cứu)
function attExtra(a) {
  for (const u of a ? [a.tmp_url, a.url] : []) { try { const x = u && new URL(u).searchParams.get("extra"); if (x) return JSON.parse(x); } catch { /* bỏ qua */ } }
  return null;
}// Tệp của cột tra cứu nằm ở bảng khác: tìm bảng + cột + bản ghi gốc chứa tệp để xin quyền tải đúng bảng gốc
const attSrcCache = new Map(); // tableId|fieldId → { at, map: file_token → record_id }
async function attSource(env, f, tok, depth = 0) {
  const all = await tables(env);
  const js = JSON.stringify(f.prop || {});
  const pairs = [...js.matchAll(/\$table\[(tbl\w+)\]\.\$field\[(fld\w+)\]/g)].map((m) => [m[1], m[2]]);
  const t1 = (js.match(/"table_id":"(tbl\w+)"/) || [])[1], f1 = (js.match(/"(?:target_field|field_id)":"(fld\w+)"/) || [])[1];
  if (t1 && f1) pairs.push([t1, f1]);
  let cands = [];
  for (const [tid, fid] of pairs) { const fl = await fieldsOf(env, tid).catch(() => []); const sf = fl.find((x) => x.id === fid); if (sf) cands.push({ tid, sf }); }
  if (!cands.length) { // không đọc được cấu hình tra cứu: thử các bảng có cột tệp (ưu tiên bảng hợp đồng)
    const ts = [...all].sort((a, b) => (/hop dong/.test(noAccent(b.name)) ? 1 : 0) - (/hop dong/.test(noAccent(a.name)) ? 1 : 0));
    for (const t of ts.slice(0, 40)) { const fl = await fieldsOf(env, t.id).catch(() => []); for (const sf of fl) if (sf.type === 17 && sf.id !== f.id) cands.push({ tid: t.id, sf }); }
  }
  let pages = 0;
  for (const { tid, sf } of cands) {
    if (sf.type === 19 && depth < 2) { const r = await attSource(env, sf, tok, depth + 1); if (r) return r; continue; }
    if (sf.type !== 17) continue;
    const ck = tid + "|" + sf.id;
    let hit = attSrcCache.get(ck);
    if (!hit || Date.now() - hit.at > 600_000 || !hit.map.has(tok)) {
      const map = new Map(), raw = new Map();
      let pt = "";
      for (let i = 0; i < 20 && pages < 60; i++, pages++) {
        const r = await searchRecords(env, tid, { fieldNames: [sf.name], pageToken: pt, pageSize: 500 });
        for (const it of r.items) for (const a of (it.fields && it.fields[sf.name]) || []) if (a && a.file_token) { map.set(a.file_token, it.record_id); raw.set(a.file_token, a); }
        if (map.has(tok) || !r.hasMore) break; pt = r.pageToken;
      }
      hit = { at: Date.now(), map, raw }; attSrcCache.set(ck, hit);
    }
    if (hit.map.has(tok)) return { tableId: tid, fieldId: sf.id, recordId: hit.map.get(tok), att: hit.raw && hit.raw.get(tok) };
  }
  return null;
}
function shapeVal(kind, raw) {
  if (raw == null) return "";
  if (kind === "ro") { const la = lookupAtts(raw); if (la) return la; }
  if (kind === "att") return Array.isArray(raw) ? raw.map((a) => ({ t: a.file_token, n: a.name })) : [];
  if (kind === "bool") return !!raw;
  if (kind === "text" && Array.isArray(raw)) return raw.map((x) => (x && x.text != null ? x.text : cell(x))).join("");
  if (kind === "num" || kind === "ro") {
    if (typeof raw === "number") return raw;
    const c = cell(raw);
    return c !== "" && !isNaN(Number(c)) ? Number(c) : c;
  }
  if ((kind === "date" || kind === "datetime") && typeof raw === "number") return raw;
  return cell(raw);
}

function shapeEnt(R, rec) {
  const v = {};
  for (const [k, f] of Object.entries(R.map)) {
    const raw = rec.fields ? rec.fields[f.name] : undefined;
    if (raw === undefined) continue;
    const s = shapeVal(kindOf(f), raw);
    if (s !== "" && !(Array.isArray(s) && !s.length)) v[k] = s;
  }
  if (R.key === "mtn" && typeof v.tu === "number") v.nam = String(new Date(v.tu + 7 * 3600e3).getUTCFullYear()); // giờ Việt Nam
  if (R.key === "ttkh") { if (!v.allnv && v.allnv_ten) v.allnv = v.allnv_ten; if (v.duyet_ten) v.nguoiduyet = v.duyet_ten; }
  if (R.key === "ttin" && !v.tinh && v.tinh_cu) v.tinh = v.tinh_cu;
  if (R.key === "kh" && !v.ten && (v.ten_dd || v.ten_t)) v.ten = v.ten_dd || v.ten_t;
  if (v.dskh == null && v.dskh_old != null) { v.dskh = v.dskh_old; v.dskh_fb = 1; } // kế hoạch cũ chỉ có dữ liệu ở cột cũ
  // thu thập: "Nhân viên thu thập" hiển thị theo cột Người nhập (app); dữ liệu cũ chưa có thì giữ cột cũ
  if (R.key === "mt" && v.tuan == null && v.tuan_d != null) v.tuan = v.tuan_d; // Tuần (công thức) chưa tính → theo ngày bắt đầu tuần
  if (R.key === "dxph" && typeof v.duyet === "boolean") { if (v.duyet) v.duyet = "Duyệt"; else delete v.duyet; } // cột Duyệt kiểu ô tích
  if (R.key === "qua") for (const k of ["hinhthuc", "tiendo", "nguoidi"]) { if (v[k] == null && v[k + "_cu"] != null) v[k] = v[k + "_cu"]; delete v[k + "_cu"]; } // cột "(app)" còn trống → cột gốc
  // thu thập: cột Khách hàng (liên kết 2 chiều) còn trống thì hiển thị tạm từ cột cũ
  if (R.key === "ttin" && v.khach == null) { const o = v.khach_old || v.khach_old2; if (o != null) { v.khach = o; v.khach_fb = 1; } }
  // Mã tài khoản Lark của người phụ trách (cột kiểu Người) → phân quyền theo mã, không phụ thuộc cách viết tên
  const u = [];
  for (const k of (R.def && R.def.ownerKeys) || []) {
    const f = R.map[k], raw = f && rec.fields ? rec.fields[f.name] : null;
    if (f && f.type === 11 && Array.isArray(raw)) for (const p of raw) if (p && p.id) u.push(String(p.id));
  }
  const out = u.length ? { id: rec.record_id, v, u } : { id: rec.record_id, v };
  if (rec.created_time) out.ct = Number(rec.created_time); // ngày tạo bản ghi (chỉ bảng khách hàng có)
  // Người phụ trách / người tạo theo Hồ sơ nhân sự: hiển thị Họ và tên, phân quyền theo Mã NV (c) và Phòng (d) — đúng cả người ngoài tổ chức
  if (STAFF_IX && R.def) {
    const codes = new Set(), depts = new Set();
    const keys = R.key === "kh" ? R.def.ownerKeys : [...R.def.ownerKeys, "manv"];
    for (const k of keys) {
      const f = R.map[k], raw = f && rec.fields ? rec.fields[f.name] : undefined;
      if (!f || raw == null) continue;
      const ss = staffFrom(f, raw, typeof v[k] === "string" ? v[k] : undefined);
      if (!ss.length) continue;
      for (const s of ss) { codes.add(staffKey(s)); if (s.dept) depts.add(noAccent(s.dept)); }
      v[k] = [...new Set(ss.map((s) => s.name || s.code))].join(", ");
    }
    if (codes.size) out.c = [...codes];
    if (depts.size) out.d = [...depts];
    // Mã NV sửa: chỉ đổi ra Họ và tên để hiển thị (không dùng để phân quyền)
    for (const k of R.key === "kh" ? ["manv_sua", "manv"] : R.key === "dxph" ? ["manv_sua", "nguoiduyet"] : ["manv_sua"]) { // khách hàng: Mã NV tạo cũng chỉ để hiển thị
      const fs = R.map[k], rs = fs && rec.fields ? rec.fields[fs.name] : undefined;
      if (fs && rs != null) { const ss = staffFrom(fs, rs, typeof v[k] === "string" ? v[k] : undefined); if (ss.length) v[k] = ss.map((s) => s.name || s.code).join(", "); }
    }
    // Mọi cột liên kết sang Hồ sơ nhân sự (vd "Người phê duyệt(APP)"): Base hiện Mã NV (cột chính), app hiện Họ và tên
    for (const [k, fl] of Object.entries(R.map)) {
      if (keys.includes(k) || !(fl.type === 18 || fl.type === 21) || fl.linkTable !== STAFF_IX.tableId) continue;
      const rl = rec.fields ? rec.fields[fl.name] : undefined;
      if (rl == null) continue;
      const ss = staffFrom(fl, rl, typeof v[k] === "string" ? v[k] : undefined);
      if (ss.length) v[k] = [...new Set(ss.map((s) => s.name || s.code))].join(", ");
    }
  }
  // Thu thập: "Nhân viên thu thập" hiển thị theo cột "NV tạo (APP)" (đã đổi Mã NV ra Họ và tên ở trên); chưa có thì theo Người nhập (app)
  if (R.key === "ttin" && (v.nvapp || v.nguoinhap || v.manv)) v.nv = v.nvapp || v.nguoinhap || v.manv; // tra cứu "NV tạo (APP)" trống (người ngoài tổ chức) → tên theo Mã NV tạo
  // Tên NVKD lấy từ cột tra cứu Họ và tên (vd "NVKD đang phụ trách tra cứu") nếu bảng có — ưu tiên để hiển thị / lọc / so tên dự phòng
  if (v.nvkd_ten != null && String(v.nvkd_ten).trim()) {
    v.nvkd = String(v.nvkd_ten); delete v.nvkd_ten;
    if (STAFF_IX && !out.c) { // liên kết chưa đọc ra hồ sơ → suy Mã NV / Phòng từ tên tra cứu (tên không trùng)
      const ss = staffFrom({ type: 1 }, v.nvkd, v.nvkd);
      if (ss.length) { out.c = ss.map(staffKey); const dd = ss.map((s) => noAccent(s.dept || "")).filter(Boolean); if (dd.length) out.d = dd; }
    }
  }
  if (STAFF_IX && R.def) {
    if (R.key === "kh") {
      const o = { c: out.c || [], d: out.d || [] };
      KH_OWN.byId.set(rec.record_id, o);
      if (v.ten) KH_OWN.byName.set(nrm(v.ten), o);
    } else if (R.map.khach && rec.fields) {
      const kid = deepLinkIds(rec.fields[R.map.khach.name]);
      if (kid.length) out.kid = kid;
    }
  }
  return out;
}

// Tùy chọn tham chiếu "1.6 Hồ sơ nhân sự" / "Họ và tên": chỉ lấy người có các cột điều kiện (công thức TRUE, NVKD…) không trống
const staffCache = new Map();
// Bảng liên kết: tên (cột chính) → record_id, dùng để ghi cột Liên kết bảng
const linkIdx = new Map();
async function linkIndex(env, tableId) {
  const hit = linkIdx.get(tableId);
  if (hit && Date.now() - hit.at < 300_000) return hit.m;
  const lf = await fieldsOf(env, tableId);
  // Khớp theo cột tên người (Họ và tên) nếu có, không thì theo các cột tên khách + cột chính; ghi vẫn bằng record_id
  const person = lf.find((x) => /^(ho va ten|ho ten)(\s|$)/.test(noAccent(x.name)) && [1, 3].includes(x.type));
  const cols = person ? [person] : nameCols(lf);
  const m = new Map();
  let pt = "";
  for (let i = 0; i < 8; i++) {
    const r = await searchRecords(env, tableId, { fieldNames: cols.map((c) => c.name), pageToken: pt });
    for (const x of r.items) {
      const shown = pickName(x.fields, cols);
      for (const c of cols) { const n = String(cell(x.fields && x.fields[c.name]) || ""); if (n && (c === cols[0] || !m.has(noAccent(n)))) m.set(noAccent(n), { id: x.record_id, name: shown }); }
    }
    if (!r.hasMore) break;
    pt = r.pageToken;
  }
  linkIdx.set(tableId, { at: Date.now(), m });
  return m;
}
// Lark chỉ trả record_id cho cột Liên kết bảng (không kèm tên) → tra tên từ cột chính của bảng được liên kết (nhớ 5 phút)
const lnCache = new Map();
// Lưu thêm vào bộ nhớ đệm dùng chung của Cloudflare (10 phút) để máy chủ mới khởi động không phải đọc lại cả bảng khách hàng
// Danh sách tên giữ 1 ngày trong bộ nhớ đệm Cloudflare; cũ hơn 10 phút thì vẫn dùng ngay và đọc lại ở nền.
// Chưa có bản nào (lần đầu trong ngày) và chỉ cần ít dòng → chỉ đọc đúng các dòng cần (không đọc cả bảng khách hàng)
async function linkNames(env, tableId, needIds) {
  const hit = lnCache.get(tableId);
  if (hit && Date.now() - hit.at < 300_000) return hit.m;
  return linkNamesLoad(env, tableId, needIds); // không dùng chung lệnh đang chạy giữa các yêu cầu (dễ treo trên Cloudflare)
}
const lnMiss = new Map(); // record_id đã đọc riêng mà không ra tên → hạn hỏi lại
const lnKey = (tableId) => `https://cache.local/ln3/${tableId}`;
const lnBusy = new Map();
function lnBg(env, tableId) {
  if (Date.now() - (lnBusy.get(tableId) || 0) < 40_000) return;
  lnBusy.set(tableId, Date.now());
  bg((async () => {
    const c = CC(), k = lnKey(tableId) + "/lock"; if (c && await c.match(k)) return; // máy chủ khác đang đọc
    if (c) await c.put(k, new Response("1", { headers: { "Cache-Control": "max-age=40" } }));
    await linkNamesSave(env, tableId);
  })());
}
async function linkNamesSave(env, tableId) {
  const m = await linkNamesFetch(env, tableId);
  const cache = typeof caches !== "undefined" ? caches.default : null;
  if (cache) await cache.put(lnKey(tableId), new Response(JSON.stringify([...m]), { headers: { "Content-Type": "application/json", "Cache-Control": "max-age=86400", "X-At": String(Date.now()) } }));
  return m;
}
async function linkNamesLoad(env, tableId, needIds) {
  const cache = typeof caches !== "undefined" ? caches.default : null;
  if (cache) {
    try {
      const h = await cache.match(lnKey(tableId));
      if (h) {
        const m = new Map(await h.json());
        lnCache.set(tableId, { at: Date.now(), m });
        if (Date.now() - (+h.headers.get("X-At") || 0) > 600_000) lnBg(env, tableId); // cũ → làm mới ở nền
        return m;
      }
    } catch { /* đọc lại từ Lark */ }
  }
  if (needIds && needIds.length && needIds.length <= 600) {
    const m = await linkNamesByIds(env, tableId, needIds); // chỉ các dòng cần
    lnBg(env, tableId); // đọc cả bảng ở nền cho lần sau
    return m;
  }
  return linkNamesSave(env, tableId);
}
// Các cột dùng làm tên hiển thị của bảng được liên kết, theo thứ tự ưu tiên: cột "Tên KH / Tên khách hàng…" (chữ → chọn → công thức), cuối cùng mới tới cột chính (mã)
function nameCols(lf) {
  const rank = { 1: 0, 3: 1, 20: 2 };
  const named = lf.filter((x) => x.type in rank && /^ten (kh|khach hang)/.test(noAccent(x.name))).sort((a, b) => rank[a.type] - rank[b.type]);
  const prim = lf.find((x) => x.primary) || lf[0];
  return named.includes(prim) ? named : [...named, prim];
}
function pickName(fields, cols) {
  for (const c of cols) { const n = String(cell(fields && fields[c.name]) || "").trim(); if (n) return n; }
  return "";
}
async function linkNamesByIds(env, tableId, ids) {
  const cols = nameCols(await fieldsOf(env, tableId)), m = new Map();
  for (const x of await batchGetRecords(env, tableId, ids)) { const n = pickName(x.fields, cols); if (n) m.set(x.record_id, n); }
  return m;
}
async function linkNamesFetch(env, tableId) {
  const cols = nameCols(await fieldsOf(env, tableId));
  const m = new Map();
  let pt = "";
  for (let i = 0; i < 45; i++) {
    const r = await searchRecords(env, tableId, { fieldNames: cols.map((c) => c.name), pageToken: pt, pageSize: 500 });
    for (const x of r.items) { const n = pickName(x.fields, cols); if (n) m.set(x.record_id, n); }
    if (!r.hasMore) break;
    pt = r.pageToken;
  }
  lnCache.set(tableId, { at: Date.now(), m });
  return m;
}
async function fillLinks(env, R, items, rows) {
  if (env.DEMO === "1" || !rows.length) return rows;
  const lf = Object.entries(R.map).filter(([, f]) => (f.type === 18 || f.type === 21) && f.linkTable && !(STAFF_IX && f.linkTable === STAFF_IX.tableId)); // liên kết Hồ sơ nhân sự: shapeEnt đã đổi ra Họ và tên
  if (!lf.length) return rows;
  const ids = (c) => { const o = []; const w = (x) => { if (!x) return; if (Array.isArray(x)) return x.forEach(w); if (typeof x === "object") for (const i of x.link_record_ids || x.record_ids || []) o.push(i); }; w(c); return o; };
  const byId = new Map(items.map((x) => [x.record_id, x]));
  // cần tra tên: Lark không kèm chữ, hoặc liên kết tới bảng khách hàng (chữ kèm theo là cột chính = mã KH001, không phải tên)
  const needName = (f, c) => !!c && ids(c).length > 0 && (!cell(c) || f.linkTable === KH_TID);
  // đọc tên của mọi cột liên kết cùng lúc (song song), không lần lượt từng cột
  const need = lf.filter(([, f]) => rows.some((r) => { const it = byId.get(r.id), c = it && it.fields && it.fields[f.name]; return needName(f, c); }));
  // mã dòng cần tên của từng bảng liên kết
  const want = new Map();
  for (const [, f] of need) { const s = want.get(f.linkTable) || new Set(); for (const r of rows) { const it = byId.get(r.id), c = it && it.fields && it.fields[f.name]; if (needName(f, c)) ids(c).forEach((i) => s.add(i)); } want.set(f.linkTable, s); }
  const names = new Map(await Promise.all([...want.keys()].map(async (t) => {
    try {
      const ws = [...want.get(t)];
      let nm = await linkNames(env, t, ws);
      const miss = ws.filter((i) => !nm.has(i) && !(lnMiss.get(i) > Date.now())); // khách mới thêm sau lần đọc danh sách tên → đọc riêng các dòng này
      miss.forEach((i) => lnMiss.set(i, Date.now() + 600_000)); // dòng đã xoá / không có tên: 10 phút không hỏi lại
      if (miss.length && miss.length <= 100) { try { const add = await linkNamesByIds(env, t, miss); if (add.size) { nm = new Map([...nm, ...add]); const h = lnCache.get(t); if (h) for (const [k, v] of add) h.m.set(k, v); } } catch { /* thiếu tên thì hiện như cũ */ } }
      return [t, nm];
    } catch { return [t, null]; }
  })));
  for (const [k, f] of need) {
    const todo = rows.filter((r) => { const it = byId.get(r.id), c = it && it.fields && it.fields[f.name]; return needName(f, c); });
    if (!todo.length) continue;
    const nm = names.get(f.linkTable); if (!nm) continue;
    rows = rows.map((r) => {
      if (!todo.includes(r)) return r;
      const t = ids(byId.get(r.id).fields[f.name]).map((i) => nm.get(i)).filter(Boolean).join(", ");
      if (!t) return r;
      const v = { ...r.v, [k]: t }; delete v[k + "_fb"];
      return { ...r, v };
    });
  }
  return rows;
}
// Bảng nhân sự DUY NHẤT của app: "Hồ sơ nhân sự" (bảng "Nhân sự CRM" không còn dùng). Đổi bảng khác: TABLE_MAP {"nhansu": "..."}
// Bảng "1.1. Hồ sơ nhân sự" (đồng bộ) là gốc; bảng 1.6 cũ chỉ dùng khi chưa có bảng 1.1
const STAFF_TABLE = { key: "nhansu", match: "^1\\.1\\.? ?ho so nhan su||1\\.1.*ho so nhan su||^ho so nhan su$||1\\.6.*ho so nhan su(?!.*cu)||ho so nhan su(?!.*cu)" };
// Các cột chuẩn trong Hồ sơ nhân sự (nhận theo tên, bỏ dấu)
function staffCols(fl) {
  const by = (re) => fl.find((f) => re.test(noAccent(f.name)));
  return {
    name: by(/^(ho va ten|ho ten)/) || fl.find((f) => f.primary),
    user: fl.find((f) => f.type === 11 && /tai khoan lark|tai khoan|lark/.test(noAccent(f.name))) || fl.find((f) => f.type === 11),
    email: by(/^email ?login|^mail ?login|email dang nhap/) || by(/^email|^e-mail|^mail/),
    lid: fl.find((f) => f.type !== 11 && /^(id lark|lark id|ma lark|open ?id|id dang nhap)/.test(noAccent(f.name))),
    dept: by(/^(phong|nhom kd|nhom|phong ban|bo phan)$/) || by(/^(phong|nhom kd|phong ban|bo phan)/),
    team: by(/^nhom kd$/) || by(/^nhom kinh doanh$/), // Nhóm KD: dùng để phân quyền Trưởng phòng / Xem thêm nhóm
    code: by(/^ma (nhan vien|nv|ns)/),
    status: by(/^(trang thai|tinh trang)( lam viec)?$/),
  };
}
const quitRe = /nghi viec|da nghi|thoi viec|ngung/;
// Đọc Hồ sơ nhân sự: [{id, name, openId, email, dept, code, quit}] (cache 5 phút)
let staffRowsCache = null;
async function loadStaff(env) {
  if (staffRowsCache && Date.now() - staffRowsCache.at < 300_000) return staffRowsCache;
  const t = await resolveTable(env, STAFF_TABLE);
  if (!t) return { t: null, rows: [] };
  const fl = await fieldsOf(env, t.id), c = staffCols(fl);
  const cols = Object.values(c).filter(Boolean);
  const rows = [];
  let pt = "";
  for (let i = 0; i < 6; i++) {
    const r = env.DEMO === "1" ? { items: demoRecords(t.id), hasMore: false } : await searchRecords(env, t.id, { fieldNames: [...new Set(cols.map((x) => x.name))], pageToken: pt });
    for (const rec of r.items) {
      const f = rec.fields || {}, u = c.user && Array.isArray(f[c.user.name]) ? f[c.user.name][0] : null;
      const lid = String(cell(c.lid && f[c.lid.name]) || "").trim();
      rows.push({
        id: rec.record_id, name: String(cell(c.name && f[c.name.name]) || "").trim(), lid,
        openId: u && u.id ? String(u.id) : "", larkName: u && u.name ? String(u.name) : "", avatar: (u && u.avatar_url) || "",
        email: String(cell(c.email && f[c.email.name]) || "").trim().toLowerCase(),
        // dept = "nhóm" dùng để phân quyền = cột Nhóm KD của hồ sơ (bảng không có cột Nhóm KD thì theo Phòng ban)
        phong: String(cell(c.dept && f[c.dept.name]) || "").trim(),
        dept: c.team ? String(cell(f[c.team.name]) || "").trim() : String(cell(c.dept && f[c.dept.name]) || "").trim(),
        code: String(cell(c.code && f[c.code.name]) || "").trim(),
        quit: !!(c.status && quitRe.test(noAccent(cell(f[c.status.name]) || ""))),
      });
    }
    if (!r.hasMore) break;
    pt = r.pageToken;
  }
  staffRowsCache = { at: Date.now(), t, rows, teamOpts: (c.team && c.team.options) || [] }; // teamOpts: lựa chọn của cột Nhóm KD
  STAFF_IX = buildStaffIx(t, rows);
  return staffRowsCache;
}
// ---- Chỉ mục Hồ sơ nhân sự (dùng đồng bộ khi dựng dòng / phân quyền). Khóa người = Mã NV (không có Mã NV thì "#record_id") ----
let STAFF_IX = null;
const nrm = (s) => noAccent(String(s || "")).replace(/\s+/g, " ").trim();
const staffKey = (s) => s.code || "#" + s.id;
function buildStaffIx(t, rows) {
  if (!t) return null;
  const byId = new Map(), byCode = new Map(), byName = new Map(), byOpen = new Map();
  for (const s of rows) {
    byId.set(s.id, s);
    if (s.code) byCode.set(nrm(s.code), s);
    if (s.name) { const k = nrm(s.name); byName.set(k, [...(byName.get(k) || []), s]); }
    if (s.openId) byOpen.set(s.openId, s);
    if (s.lid) byOpen.set(s.lid, s);
  }
  return { tableId: t.id, byId, byCode, byName, byOpen };
}
// Tìm các mã record_id nằm sâu trong giá trị liên kết / tra cứu
function deepLinkIds(x, out = []) {
  if (!x) return out;
  if (Array.isArray(x)) { x.forEach((y) => deepLinkIds(y, out)); return out; }
  if (typeof x === "object") {
    for (const i of x.link_record_ids || x.record_ids || []) out.push(String(i));
    if (x.value) deepLinkIds(x.value, out);
  }
  return out;
}
// Từ một ô bất kỳ (liên kết Hồ sơ nhân sự, tra cứu, Người, chữ tên / Mã NV) → danh sách hồ sơ nhân sự
function staffFrom(f, raw, text) {
  const ix = STAFF_IX; if (!ix || raw == null) return [];
  const out = [];
  const push = (s) => { if (s && !out.includes(s)) out.push(s); };
  if ((f.type === 18 || f.type === 21 || kindOf(f) === "ro")) for (const id of deepLinkIds(raw)) push(ix.byId.get(id));
  if (f.type === 11 && Array.isArray(raw)) for (const p of raw) if (p && p.id) push(ix.byOpen.get(String(p.id)));
  if (!out.length) {
    for (const t of String(text != null ? text : cell(raw)).split(/\s*[,;\n]\s*/)) {
      if (!t) continue;
      const k = nrm(t), byN = ix.byName.get(k);
      push(ix.byCode.get(k) || (byN && byN.length === 1 ? byN[0] : null));
    }
  }
  return out;
}
// ---- Phê duyệt: loại phiếu, cột trạng thái, cột người phê duyệt ----
const fdVN = (ms) => (typeof ms === "number" ? new Date(ms + 7 * 3600e3).toISOString().slice(0, 10).split("-").reverse().join("/") : String(ms || ""));
const APPROVALS = [
  { key: "ttkh", name: "Kế hoạch thị trường", status: "duyet", alt: "tinhtrang", okVal: "Duyệt", noVal: "Không phê duyệt", noSender: true,
    // tin bot: tiêu đề (dòng đậm) · NVKD đề xuất = người tạo phiếu · ngày bắt đầu · số ngày · người duyệt
    msg: (v) => ["NVKD đề xuất: " + (v.manv || v.nvkd || "(chưa rõ)"), "Ngày dự kiến: " + fdVN(v.start), "Số ngày dự kiến: " + (v.songay || (typeof v.start === "number" && typeof v.end === "number" ? Math.floor((v.end + 7 * 3600e3) / 864e5) - Math.floor((v.start + 7 * 3600e3) / 864e5) + 1 : "")), "Người duyệt: " + (v.nguoiduyet || v.nguoipheduyet_app || v.nguoipheduyet || "(chưa rõ)")].join("\n"),
    date: (v) => [v.start, v.ngaydx, v.end].find((x) => typeof x === "number") || 0, // ngày bắt đầu (không có thì ngày đề xuất)
    // phiếu mới tạo (trạng thái duyệt + tình trạng đều trống) và chưa kết thúc → coi là chờ duyệt
    blank: (v) => { const e = typeof v.end === "number" ? v.end : typeof v.start === "number" ? v.start : 0; return !e || e >= Date.now() - 864e5; },
    who: ["nguoipheduyet_app", "nguoipheduyet", "nguoiduyet"], noteKey: "lydo",
    title: (v) => v.tieude || v.noidung || ("Kế hoạch thị trường" + (v.tinh ? " " + v.tinh : "")),
    info: (v) => [v.allnv || v.nvkd, v.tinh, v.start ? fdVN(v.start) + (v.end ? " – " + fdVN(v.end) : "") : "", (v.nguoipheduyet || v.nguoipheduyet_app) ? "Người duyệt: " + (v.nguoipheduyet || v.nguoipheduyet_app) : ""].filter(Boolean).join(" · ") },
  { key: "cg", name: "Chuyển giao khách hàng", status: "trangthai", who: ["nguoipheduyet_app", "nguoipheduyet"], noteKey: "ghichu", okVal: "Duyệt", noVal: "Không phê duyệt",
    // phiếu mới tạo (trạng thái duyệt trống) → chờ duyệt. "Ngày chuyển giao" là cột tra cứu, lúc vừa tạo có thể chưa có → dùng Thời gian nhập (app)
    blank: (v) => { const d = typeof v.ngay === "number" ? v.ngay : typeof v.tgtao === "number" ? v.tgtao : typeof v.tgnhap === "number" ? v.tgnhap : 0; return d >= AP_SINCE; },
    title: (v) => v.khach || "Chuyển giao khách hàng",
    // tin bot: Mã chuyển giao · Loại · NVKD bàn giao → NVKD nhận bàn giao · Lý do (không hiện ngày chuyển giao)
    msg: (v) => [v.ma ? "Mã chuyển giao: " + v.ma : "", v.loai ? "Loại chuyển giao: " + v.loai : "", "NVKD bàn giao: " + (v.nvbg || v.nvcu || v._nvkh || "(chưa rõ)"), "NVKD nhận bàn giao: " + (v.nvnhan || "(chưa rõ)"), v.lydo ? "Lý do: " + v.lydo : ""].filter(Boolean).join("\n"),
    info: (v) => [v.loai, (v.nvcu || "?") + " → " + (v.nvnhan || "?"), v.lydo, v.ngay ? fdVN(v.ngay) : "", (v.nguoipheduyet || v.nguoipheduyet_app) ? "Người duyệt: " + (v.nguoipheduyet || v.nguoipheduyet_app) : ""].filter(Boolean).join(" · ") },
];
// Phiếu chờ duyệt: trạng thái kiểu "Chờ duyệt / Đang duyệt / Chưa duyệt / Đề xuất…"; trạng thái duyệt trống thì xem cột phụ (vd Tình trạng kế hoạch "Đang đề xuất")
const apTest = (s) => { const x = noAccent(String(s || "")).trim(); if (!x) return null; if (/da (phe )?duyet|tu choi|khong (phe )?duyet|huy|hoan thanh|dong y|dien ra/.test(x)) return false; return /cho|dang (phe |xet )?duyet|chua (phe )?duyet|de xuat|^moi$|xu ly|approving|pending/.test(x); };
const apPending = (s, alt) => { const a = apTest(s); return a == null ? apTest(alt) === true : a; };
// Mốc ngày: phiếu trước mốc không đưa vào Phê duyệt (mặc định 01/12/2026; đổi bằng biến APPROVAL_SINCE = "YYYY-MM-DD")
let AP_SINCE = Date.UTC(2026, 11, 1) - 7 * 3600e3;
const apOld = (cfg, v, ct) => { if (!cfg.date) return false; const d = cfg.date(v) || ct || 0; return !!d && d < AP_SINCE; };
const apIs = (cfg, v) => { const a = apTest(v[cfg.status]); if (a != null) return a; const b = cfg.alt ? apTest(v[cfg.alt]) : null; if (b != null) return b; return !!(cfg.blank && cfg.blank(v)); };
// Người đăng nhập có phải người phê duyệt của phiếu (cột Người / liên kết Hồ sơ nhân sự / chữ tên)
function apMine(R, cfg, rec, user, acc) {
  const me = nrm(user.name);
  for (const k of cfg.who) {
    const f = R.map[k], raw = f && rec.fields ? rec.fields[f.name] : undefined;
    if (!f || raw == null || raw === "") continue;
    if (f.type === 11 && Array.isArray(raw) && raw.some((p) => p && p.id && p.id === user.openId)) return true;
    if (acc.code && staffFrom(f, raw).some((s) => staffKey(s) === acc.code)) return true;
    if (me && String(cell(raw) || "").split(/\s*[,;\n]\s*/).some((x) => nrm(x) === me)) return true;
  }
  return false;
}
// ---- Bot nhắn người phê duyệt khi có phiếu chờ duyệt ----
// Người nhận = người ở cột "Người phê duyệt" của phiếu. Tìm mã Lark theo thứ tự: dòng Phân quyền đã nối hồ sơ (người đã đăng nhập, đúng tổ chức)
// → cột Người trong Hồ sơ nhân sự → ID Lark → Email login. Người ngoài tổ chức được bot của tổ chức đó gửi.
const NOTI = new Map(); // record_id → kết quả gửi gần nhất (hiện ở tab Phê duyệt)
const DEMO_SENT = []; // DEMO: không gửi thật, chỉ ghi lại để kiểm tra
async function apTargets(env, R, cfg, rec) {
  const out = [], seen = new Set();
  const add = (t) => { const k = t.org + "|" + t.type + "|" + t.id; if (t.id && !seen.has(k)) { seen.add(k); out.push(t); } };
  const perms = await loadPerm(env).catch(() => []);
  // Lần lượt các cột người phê duyệt (ưu tiên "Người phê duyệt app"), cột đầu tiên có người là cột dùng để gửi
  for (const k of cfg.who) {
    const f = R.map[k], raw = f && rec.fields ? rec.fields[f.name] : undefined;
    if (!f || raw == null || raw === "" || (Array.isArray(raw) && !raw.length)) continue;
    await apTargetsOf(env, f, raw, perms, add, out);
    if (out.length) break;
  }
  return out;
}
async function apTargetsOf(env, f, raw, perms, add, out) {
  if (f.type === 11 && Array.isArray(raw)) {
    for (const p of raw) if (p && p.id) {
      const pr = perms.find((x) => x.openId === p.id); // người đã đăng nhập: gửi bằng bot đúng tổ chức
      add({ org: (pr && pr.org) || MAIN_ORG, type: "open_id", id: p.id, name: p.name || (pr && pr.name) || "" });
    }
    if (out.length) return;
  }
  await loadStaff(env).catch(() => null);
  const ss = STAFF_IX ? staffFrom(f, raw, String(cell(raw) || "")) : [];
  for (const s of ss) {
    const p = perms.find((x) => x.staffId && x.staffId === s.id && x.openId && x.active !== false);
    if (p) { add({ org: p.org || MAIN_ORG, type: "open_id", id: p.openId, name: s.name }); continue; }
    if (s.openId) { add({ org: MAIN_ORG, type: "open_id", id: s.openId, name: s.name }); continue; }
    const lid = String(s.lid || "").trim();
    if (/^ou_/.test(lid)) { add({ org: MAIN_ORG, type: "open_id", id: lid, name: s.name }); continue; }
    if (s.email) { add({ org: MAIN_ORG, type: "email", id: s.email, name: s.name }); continue; }
    if (lid) add({ org: MAIN_ORG, type: "user_id", id: lid, name: s.name });
  }
  if (!out.length) { // cột chữ tên người: so với Phân quyền theo tên
    const names = String(cell(raw) || "").split(/\s*[,;\n]\s*/).map(nrm).filter(Boolean);
    for (const p of perms) if (p.openId && names.includes(nrm(p.name))) add({ org: p.org || MAIN_ORG, type: "open_id", id: p.openId, name: p.name });
  }
  return out;
}
// Người phê duyệt luôn lưu vào cột "Người phê duyệt(APP)", KHÔNG ghi cột "Người phê duyệt" cũ (Lark không cho ghi qua API).
// Form cũ (hoặc trình duyệt còn bản cũ) gửi ô nguoipheduyet → chuyển giá trị sang cột (APP).
async function apFillApp(env, R, input, f) {
  const fa = R.map.nguoipheduyet_app, fs = R.map.nguoipheduyet;
  if (!fa || !fs || fa === fs || kindOf(fa) === "ro" || input.nguoipheduyet == null) return;
  delete f[fs.name]; // không bao giờ ghi cột cũ khi đã có cột (APP)
  if (input.nguoipheduyet_app != null && input.nguoipheduyet_app !== "") return;
  const vals = (Array.isArray(input.nguoipheduyet) ? input.nguoipheduyet : [input.nguoipheduyet]).map((x) => String(x && typeof x === "object" ? x.id || x.name || "" : x)).filter(Boolean);
  if (!vals.length) return;
  await loadStaff(env).catch(() => null);
  const perms = await loadPerm(env).catch(() => []);
  const staffOf = (x) => STAFF_IX && (STAFF_IX.byId.get(x) || STAFF_IX.byOpen.get(x) || STAFF_IX.byCode.get(nrm(x)) || ((STAFF_IX.byName.get(nrm(x)) || []).length === 1 ? STAFF_IX.byName.get(nrm(x))[0] : null));
  if (fa.type === 11) { // cột Người: đổi sang tài khoản Lark
    const ids = [];
    for (const x of vals) {
      if (/^ou_/.test(x)) { ids.push({ id: x }); continue; }
      const s = staffOf(x);
      const p = (s && perms.find((y) => y.staffId === s.id && y.openId && (y.org || MAIN_ORG) === MAIN_ORG)) || perms.find((y) => y.active && y.openId && (y.org || MAIN_ORG) === MAIN_ORG && nrm(y.name) === nrm(s ? s.name : x));
      const oid = (p && p.openId) || (s && s.openId) || (s && /^ou_/.test(String(s.lid || "")) ? String(s.lid) : "") || (env.DEMO === "1" && /^demo-/.test(x) ? x : "");
      if (oid) ids.push({ id: oid });
    }
    if (ids.length) f[fa.name] = ids.slice(0, 1);
    return;
  }
  // cột chữ / tùy chọn / liên kết: ghi Họ và tên (liên kết Hồ sơ nhân sự: ghi bản ghi nhân sự)
  const s = staffOf(vals[0]), name = s ? s.name : vals[0];
  const k = kindOf(fa);
  if (k === "link") { if (s && STAFF_IX && fa.linkTable === STAFF_IX.tableId) f[fa.name] = [s.id]; return; }
  const v = toLark(fa, name);
  if (v !== undefined && v !== null) f[fa.name] = v;
}async function notifyApprover(env, R, cfg, recId, user, origin, fresh) {
  const rec = env.DEMO === "1" ? demoRecords(R.table.id).find((r) => r.record_id === recId) : await getRecord(env, R.table.id, recId).catch(() => null);
  if (!rec) { bg(logAct(env, user, "Lỗi gửi tin phê duyệt", R.def.title, recId, "Không đọc được phiếu vừa lưu")); return { ok: false, err: "Không đọc được phiếu" }; }
  const s = shapeEnt(R, rec);
  // phiếu vừa tạo trên app, trạng thái duyệt còn trống → luôn coi là chờ duyệt (cột tra cứu ngày có thể chưa kịp tính)
  const pend = apIs(cfg, s.v) || (fresh && apTest(s.v[cfg.status]) == null && (!cfg.alt || apTest(s.v[cfg.alt]) == null));
  if (!pend) { if (fresh) bg(logAct(env, user, "Bỏ qua gửi tin phê duyệt", R.def.title, cfg.title(s.v), "Phiếu không ở trạng thái chờ duyệt")); return { ok: false, skip: true, err: "Phiếu không ở trạng thái chờ duyệt" }; }
  const ts = await apTargets(env, R, cfg, rec);
  if (!ts.length) { const r = { ok: false, at: Date.now(), err: "Chưa có người ở cột Người phê duyệt app / Người phê duyệt, hoặc không tìm thấy mã Lark / email của người đó trong Hồ sơ nhân sự" }; NOTI.set(recId, r); bg(logAct(env, user, "Lỗi gửi tin phê duyệt", R.def.title, cfg.title(s.v), r.err)); return r; }
  const sv = (await fillLinks(env, R, [rec], [s]))[0] || s;
  // chuyển giao vừa tạo: cột tra cứu "NVKD bàn giao / đang phụ trách" Lark chưa kịp tính → đọc NVKD phụ trách ngay trên bản ghi khách hàng
  if (cfg.key === "cg" && !sv.v.nvbg && !sv.v.nvcu && R.map.khach && env.DEMO !== "1") {
    try {
      const kid = deepLinkIds(rec.fields[R.map.khach.name])[0], K = kid && await resolveEnt(env, "kh");
      if (K) { const kr = await getRecord(env, K.table.id, kid); const ks = (await fillLinks(env, K, [kr], [shapeEnt(K, kr)]))[0]; sv.v._nvkh = String((ks && (ks.v.nvkd_ten || ks.v.nvkd)) || ""); }
    } catch { /* không đọc được khách: để "(chưa rõ)" */ }
  }
  const card = {
    config: { wide_screen_mode: true },
    header: { template: "orange", title: { tag: "plain_text", content: `${cfg.name} chờ bạn phê duyệt` } },
    elements: [
      { tag: "div", text: { tag: "lark_md", content: `**${cfg.title(sv.v)}**\n${cfg.msg ? cfg.msg(sv.v) : cfg.info(sv.v).replace(/ · Người duyệt: [^·]*$/, "")}${cfg.noSender ? "" : "\nNgười gửi: " + (user.name || "")}` } },
      { tag: "action", actions: [{ tag: "button", type: "primary", text: { tag: "plain_text", content: "Mở để duyệt" }, url: origin + "/#duyet" }] },
    ],
  };
  const sent = [], fail = [];
  for (const t of ts) {
    try {
      if (env.DEMO === "1") DEMO_SENT.push({ to: t, card });
      else await sendBotCard(orgEnv(env, t.org), t.type, t.id, card);
      sent.push(t.name || t.id);
    } catch (e) { fail.push((t.name || t.id) + ": " + e.message); }
  }
  const r = { ok: !!sent.length, at: Date.now(), to: sent.join(", "), err: fail.join("; ") };
  NOTI.set(recId, r);
  bg(logAct(env, user, sent.length ? "Gửi tin phê duyệt" : "Lỗi gửi tin phê duyệt", R.def.title, cfg.title(sv.v), sent.length ? "Đã nhắn: " + r.to + (r.err ? " · Lỗi: " + r.err : "") : r.err));
  return r;
}
// Lịch sử liên hệ: chỉ mục phiếu (thu thập / telesale) theo khách hàng (record_id và tên), giữ 3 phút trong bộ nhớ
const HIST = new Map();
const PKC = new Map(); // Việc của tôi → danh sách khách của kế hoạch đã tính (60 giây; xoá khi có phiếu mới / sửa)
async function histIndex(env, R) {
  const h = HIST.get(R.table.id);
  if (h && Date.now() - h.at < 180_000) return h;
  const cols = [R.map.khach, R.map.khach_old, R.map.khach_old2].filter(Boolean).map((f) => f.name);
  const byId = new Map(), byName = new Map();
  const add = (mp, k, it) => { const a = mp.get(k); if (a) { if (a[a.length - 1] !== it) a.push(it); } else mp.set(k, [it]); };
  let pt = "";
  for (let i = 0; i < 12; i++) {
    const r = await rawPage(env, R, pt, false);
    for (const it of r.items) {
      const fl = it.fields || {};
      for (const c of cols) {
        for (const id of deepLinkIds(fl[c])) add(byId, id, it);
        for (const x of String(cell(fl[c]) || "").split(/\s*[,;\n]\s*/)) if (x) add(byName, nrm(x), it);
      }
    }
    if (!r.hasMore) break; pt = r.pageToken;
  }
  const v = { at: Date.now(), byId, byName };
  HIST.set(R.table.id, v);
  return v;
}
// ---- Giảm tải 3 tab chi tiết khách hàng (Pháp nhân / Lịch sử chuyển giao / Lịch sử liên hệ) ----
const CC = () => (typeof caches !== "undefined" ? caches.default : null);
// (A) Hồ sơ khách rút gọn (tên, người phụ trách, nhóm…) lưu theo từng trang danh sách khách → kiểm quyền / lấy tên mà không đọc lại từ Lark
const khIxSaved = new Map(); // trang nào vừa lưu bản rút gọn (mỗi trang tối đa 1 lần / phút)
const khIxKey = (t, pt) => `https://cache.local/khix/${t}/${encodeURIComponent(pt || "")}`;
function saveKhIx(env, K, pt, rows, next) {
  const cache = CC(); if (!cache || env.DEMO === "1") return;
  const keys = [...new Set(["ten", "pn", "thuhoi", K.def.groupKey, ...(K.def.ownerKeys || [])].filter(Boolean))];
  const slim = rows.map((x) => ({ id: x.id, v: Object.fromEntries(keys.filter((k) => x.v[k] != null && x.v[k] !== "").map((k) => [k, x.v[k]])), c: x.c, d: x.d, u: x.u, kid: x.kid }));
  bg(cache.put(khIxKey(K.table.id, pt), new Response(JSON.stringify({ rows: slim, next: next || "" }), { headers: { "Content-Type": "application/json", "Cache-Control": "max-age=600" } })));
}
// Hồ sơ khách để kiểm quyền: bản rút gọn trong bộ nhớ đệm; không có, hoặc bản rút gọn báo không có quyền → đọc lại từ Lark (không chặn nhầm người mới được giao)
async function khRowFor(env, K, id, acc) {
  const cache = CC();
  if (cache && env.DEMO !== "1") {
    try {
      let pt = "";
      for (let i = 0; i < 20; i++) {
        const h = await cache.match(khIxKey(K.table.id, pt)); if (!h) break;
        const d = await h.json(), r = d.rows.find((x) => x.id === id);
        if (r) { if (entVisible(acc, K.def, r)) return r; break; }
        if (!d.next) break; pt = d.next;
      }
    } catch { /* đọc từ Lark */ }
  }
  const rec = env.DEMO === "1" ? demoRecords(K.table.id).find((r) => r.record_id === id) : await getRecord(env, K.table.id, id);
  if (!rec) throw err(404, "Không thấy khách hàng");
  const krow = shapeEnt(K, rec);
  if (!entVisible(acc, K.def, krow)) throw err(403, "Không có quyền xem khách hàng này");
  return krow;
}
// (B, C) Kết quả từng tab lưu theo từng khách (dùng chung giữa các máy chủ Cloudflare). Ghi qua app → đánh dấu "vừa ghi",
// kết quả lưu trước lúc đó (hoặc trong 15 giây sau đó, khi việc ghi có thể chưa xong) bị bỏ qua và tính lại
const TAB_TTL = { legal: 600, transfers: 300, history: 300, collect: 300, contracts: 600, presence: 900 }; // presence: quá 60 giây thì hiện ngay bản cũ và tính lại ở nền
// ---- Khách hàng 360: hợp đồng của một khách (bảng "Chi tiết hợp đồng" — module Theo dõi thực hiện) ----
// Bảng có nhiều cột tra cứu / công thức và cột khách là cột tra cứu → không lọc thẳng được: đọc 1 lượt các cột cần dùng,
// lập chỉ mục tên khách → dòng (giữ 10 phút trong bộ nhớ), kết quả từng khách lưu chung 10 phút (tabGet/tabPut)
const numOf = (x) => {
  if (x == null || x === "") return null;
  if (typeof x === "number") return Number.isFinite(x) ? x : null;
  if (typeof x === "string") { const n = Number(x.replace(/[^\d.,-]/g, "").replace(/,/g, "")); return x.trim() && Number.isFinite(n) ? n : null; }
  if (Array.isArray(x)) { let s = null; for (const y of x) { const n = numOf(y); if (n != null) s = (s || 0) + n; } return s; }
  if (typeof x === "object") return "value" in x ? numOf(x.value) : "text" in x ? numOf(x.text) : null;
  return null;
};
const dateOf = (x) => { const n = numOf(Array.isArray(x) ? x[0] : x && typeof x === "object" && Array.isArray(x.value) ? x.value[0] : x); return n && n > 1e11 ? n : null; };
const CT_COLS = {
  ngay: [/^ngay hop dong$/, /^ngay$/], ma: [/^ma hop dong$/], kh: [/^khach hang dai dien$/], khtxt: [/^khach hang$/],
  pn: [/^khach hang phap nhan$/], nhom: [/^nhom hang$/], sp: [/^ten san pham$/], sl: [/^so luong$/, /^so luong\.$/, /^sl$/],
  dagiao: [/^so luong da giao/], dongia: [/^don gia$/], giatri: [/^gia tri$/, /^thanh tien cua don$/], chuagiao: [/^thanh tien chua giao$/],
  slcon: [/^sl con lai chua giao$/, /^sl chua giao$/], tinhtrang: [/^tinh trang hop dong$/, /^trang thai$/, /^tinh trang/],
};
let CT_IX = null, CT_NOF = 0; // CT_NOF: lúc Lark từ chối lọc theo cột khách (lọc lỗi → đọc cả bảng trong 1 giờ)
async function contractCols(env, t) {
  const fl = await fieldsOf(env, t.id), col = {};
  for (const [k, res] of Object.entries(CT_COLS)) for (const re of res) { const f = fl.find((x) => re.test(noAccent(x.name))); if (f) { col[k] = f; break; } }
  return col;
}
function contractRow(it, col) {
  const f = it.fields || {}, g = (k) => (col[k] ? f[col[k].name] : undefined), s = (k) => String(cell(g(k)) || "").trim();
  return { row: { id: it.record_id, ngay: dateOf(g("ngay")), ma: s("ma"), pn: s("pn"), nhom: s("nhom"), sp: s("sp"), sl: numOf(g("sl")), dagiao: numOf(g("dagiao")), dongia: numOf(g("dongia")),
    giatri: numOf(g("giatri")), chuagiao: numOf(g("chuagiao")), slcon: numOf(g("slcon")), tinhtrang: s("tinhtrang") },
  kh: [...new Set([cell(g("kh")), cell(g("khtxt"))].flatMap((x) => String(x || "").split(/\s*[;\n]\s*|,\s+(?=\S)/)).map(nrm).filter(Boolean))] };
}
// Hợp đồng của 1 khách: thử lọc thẳng trên Lark theo cột khách (ít dữ liệu, ít CPU); Lark không cho lọc thì dùng chỉ mục cả bảng
async function contractsFor(env, t, name) {
  const col = await contractCols(env, t), key = nrm(name), names = [...new Set(Object.values(col).map((f) => f.name))];
  const kc = col.kh || col.khtxt;
  if (!kc) return { missing: true };
  if (env.DEMO !== "1" && Date.now() - CT_NOF > 3600_000 && !(CT_IX && CT_IX.t === t.id && Date.now() - CT_IX.at < 600_000)) {
    try {
      const out = []; let pt = "", cut = false;
      for (let i = 0; i < 10; i++) {
        const r = await searchRecords(env, t.id, { fieldNames: names, pageToken: pt, pageSize: 500, filter: { conjunction: "and", conditions: [{ field_name: kc.name, operator: "contains", value: [String(name)] }] } });
        for (const it of r.items) { const x = contractRow(it, col); if (x.kh.includes(key)) out.push(x.row); }
        if (!r.hasMore) break; pt = r.pageToken; if (i === 9) cut = true;
      }
      return { rows: out, cols: Object.keys(col), cut };
    } catch { CT_NOF = Date.now(); }
  }
  const ix = await contractIndex(env, t, col, names);
  return { rows: ix.by.get(key) || [], cols: Object.keys(col), cut: ix.cut };
}
async function contractIndex(env, t, col, names) {
  if (CT_IX && CT_IX.t === t.id && Date.now() - CT_IX.at < 600_000) return CT_IX;
  const by = new Map(); let cut = false, pt = "";
  for (let i = 0; i < 30; i++) {
    const r = env.DEMO === "1" ? { items: demoRecords(t.id), hasMore: false } : await searchRecords(env, t.id, { fieldNames: names, pageToken: pt, pageSize: 500 });
    for (const it of r.items) { const x = contractRow(it, col); for (const n of x.kh) { const a = by.get(n); if (a) a.push(x.row); else by.set(n, [x.row]); } }
    if (!r.hasMore) break; pt = r.pageToken; if (i === 29) cut = true;
  }
  CT_IX = { t: t.id, at: Date.now(), by, cut };
  return CT_IX;
}
const tabKey = (kind, id) => `https://cache.local/khtab/${kind}/${encodeURIComponent(id)}`;
const TAB_VER = "https://cache.local/khtab-ver";
// vk: chỉ tính lại khi bảng vk vừa được ghi qua app (mục Ai vừa check-out chỉ phụ thuộc bảng thu thập)
async function tabGet(env, kind, id, vk) {
  const cache = CC(); if (!cache || env.DEMO === "1") return null;
  try {
    const h = await cache.match(tabKey(kind, id)); if (!h) return null;
    const d = await h.json();
    const v = await cache.match(TAB_VER + (vk ? "/" + vk : "")), ver = v ? +(await v.text()) || 0 : 0;
    return d.at - ver > 15_000 ? d.data : null;
  } catch { return null; }
}
function tabPut(env, kind, id, data) {
  const cache = CC(); if (!cache || env.DEMO === "1") return;
  bg(cache.put(tabKey(kind, id), new Response(JSON.stringify({ at: Date.now(), data }), { headers: { "Content-Type": "application/json", "Cache-Control": `max-age=${TAB_TTL[kind] || 300}` } })));
}
// Ghi qua app vào bảng khách / pháp nhân / chuyển giao / thị trường / telesale → các tab tính lại ngay
const TAB_ENTS = new Set(["kh", "pn", "cg", "ttin", "tele", "ttkh"]);
async function tabBump(env, key) {
  const cache = CC(); if (!cache || env.DEMO === "1") return;
  try { for (const u of key === "ttin" ? [TAB_VER, TAB_VER + "/ttin"] : [TAB_VER]) await cache.put(u, new Response(String(Date.now()), { headers: { "Cache-Control": "max-age=86400" } })); } catch { /* bỏ qua */ }
  HIST.clear();
}
const warmHist = (env) => bg(Promise.all(["ttin", "tele"].map((k) => resolveEnt(env, k).then((R) => R && R.map.khach && histIndex(env, R)).catch(() => null))));
// Khách hàng → người phụ trách (Mã NV, Phòng): để NVKD phụ trách khách xem được telesale / thị trường… của khách mình
const KH_OWN = { at: 0, byId: new Map(), byName: new Map() };
// soft (danh sách, đếm số): chưa có bản lưu nào thì không chờ đọc cả bảng khách; hiện trước phiếu của chính mình, app tự tải lại khi đọc xong
async function ensureKhOwn(env, soft) {
  if (Date.now() - KH_OWN.at < 180_000) return;
  const K = await resolveEnt(env, "kh").catch(() => null); if (!K) return;
  const cache = env.DEMO === "1" ? null : CC();
  if (cache && STAFF_IX) {
    try {
      const h = await cache.match(khOwnKey(K.table.id));
      if (h) {
        for (const [id, ten, c, d] of await h.json()) { const o = { c, d }; KH_OWN.byId.set(id, o); if (ten) KH_OWN.byName.set(ten, o); }
        const age = Date.now() - (+h.headers.get("X-At") || 0);
        KH_OWN.at = age > 600_000 ? Date.now() - 170_000 : Date.now(); // bản quá cũ: 10 giây sau xem lại
        if (age > 600_000) OLDN++;
        if (age > 180_000) khOwnBg(env, K, cache); // cũ hơn 3 phút → dùng ngay, đọc lại ở nền
        return;
      }
      if (soft) { OLDN++; khOwnBg(env, K, cache); return; }
    } catch { /* đọc lại từ Lark */ }
  }
  await khOwnLoad(env, K);
}
const khOwnBg = (env, K, cache) => bg((async () => { const k = khOwnKey(K.table.id) + "/lock"; if (await cache.match(k)) return; await cache.put(k, new Response("1", { headers: { "Cache-Control": "max-age=30" } })); await khOwnLoad(env, K); })());
// Chỉ đọc các cột cần để biết người phụ trách (không đọc cả bảng khách hàng mấy chục cột), rồi lưu bản gọn 10 phút dùng chung
const khOwnKey = (t) => `https://cache.local/khown/${t}`;
async function khOwnLoad(env, K) {
  const keep = new Set([...(K.def.ownerKeys || []), "ten", "ten_dd", "ten_t", "nvkd_ten"]);
  const S = { ...K, map: Object.fromEntries(Object.entries(K.map).filter(([k]) => keep.has(k))) }, out = [];
  let pt = "", done = false;
  for (let i = 0; i < 20; i++) {
    const r = await rawPage(env, S, pt, false);
    for (const it of r.items) { const x = shapeEnt(S, it); out.push([x.id, nrm(x.v.ten || ""), x.c || [], x.d || []]); }
    if (!r.hasMore) { done = true; break; }
    pt = r.pageToken;
  }
  KH_OWN.at = Date.now();
  const cache = env.DEMO === "1" ? null : CC();
  if (cache && STAFF_IX && done) bg(cache.put(khOwnKey(K.table.id), new Response(JSON.stringify(out), { headers: { "Content-Type": "application/json", "Cache-Control": "max-age=" + OLD_KEEP, "X-At": String(Date.now()) } })));
}
function khOwnOf(row) {
  const out = { c: [], d: [] };
  const add = (o) => { if (o) { out.c.push(...o.c); out.d.push(...o.d); } };
  for (const id of row.kid || []) add(KH_OWN.byId.get(id));
  if (!out.c.length && row.v && row.v.khach) { const k = nrm(row.v.khach); add(KH_OWN.byName.get(k)); if (!out.c.length) for (const p of String(row.v.khach).split(/,\s*/)) add(KH_OWN.byName.get(nrm(p))); }
  return out;
}
// Nối Phân quyền ↔ Hồ sơ nhân sự ngay (fresh: đọc lại hồ sơ, không dùng bộ nhớ đệm)
async function linkStaffNow(env, fresh) {
  if (fresh) staffRowsCache = null;
  const s = await loadStaff(env);
  return syncPermStaff(env, s.t, s.rows);
}
async function staffOptions(env, need) {
  const ck = need.join("|");
  const hit = staffCache.get(ck);
  if (hit && Date.now() - hit.at < 300_000) return hit.v;
  const t = await resolveTable(env, STAFF_TABLE);
  if (!t) return [];
  const fl = await fieldsOf(env, t.id);
  const sc = staffCols(fl), nameF = sc.name;
  // điều kiện: cột đúng tên (vd "NVKD", công thức "TRUE") hoặc ô tích "Là NVKD"
  const conds = need.map((n) => fl.find((f) => noAccent(f.name) === n) || fl.find((f) => noAccent(f.name) === "la " + n)).filter(Boolean);
  const stF = sc.status;
  const names = [nameF.name, ...conds.map((c) => c.name), stF && stF.name].filter(Boolean);
  const empty = (x) => x == null || x === "" || x === false || (Array.isArray(x) && !x.length) || (typeof x === "object" && !Array.isArray(x) && cell(x) === "");
  const out = [];
  let pt = "";
  for (let i = 0; i < 4; i++) {
    const r = env.DEMO === "1" ? { items: demoRecords(t.id), hasMore: false } : await searchRecords(env, t.id, { fieldNames: names, pageToken: pt });
    for (const rec of r.items) {
      const fl2 = rec.fields || {};
      if (conds.some((c) => empty(fl2[c.name]))) continue;
      if (stF && quitRe.test(noAccent(cell(fl2[stF.name]) || ""))) continue; // người đã nghỉ việc không hiện trong danh sách chọn
      const n = String(cell(fl2[nameF.name]) || "").trim();
      if (n) out.push(n);
    }
    if (!r.hasMore) break;
    pt = r.pageToken;
  }
  const v = [...new Set(out)].sort((a, b) => a.localeCompare(b, "vi"));
  staffCache.set(ck, { at: Date.now(), v });
  return v;
}

// Ảnh đại diện: lấy từ cột kiểu Người trong "Hồ sơ nhân sự" (áp được cho cả cột liên kết theo tên) và từ chính các cột Người của bảng đang đọc
let avCache = null, avWarn = "";
async function staffAvatars(env) {
  if (env.DEMO === "1") return {};
  if (avCache && Date.now() - avCache.at < 600_000) return avCache.m;
  const m = {}, ids = {}; // ids: open_id → [tên khóa]
  try {
    // Ảnh theo cột Người (Tài khoản Lark) và tên ở cột "Họ và tên" của cùng dòng trong Hồ sơ nhân sự
    const t = await resolveTable(env, STAFF_TABLE);
    if (t) {
      const fl = await fieldsOf(env, t.id);
      const uf = fl.filter((f) => f.type === 11), prim = fl.find((f) => f.primary);
      if (uf.length) {
        let pt = "";
        for (let i = 0; i < 3; i++) {
          const r = await searchRecords(env, t.id, { fieldNames: [...uf.map((f) => f.name), prim && prim.name].filter(Boolean), pageToken: pt });
          for (const rec of r.items) for (const u of uf) {
            const arr = rec.fields && rec.fields[u.name];
            if (!Array.isArray(arr)) continue;
            for (const p of arr) {
              if (!p) continue;
              const pn = prim && cell(rec.fields[prim.name]);
              const keys = [noAccent(p.name), pn && noAccent(pn)].filter(Boolean);
              if (p.id) ids[p.id] = keys;
              for (const k of keys) if (p.avatar_url) m[k] = p.avatar_url; // ảnh mặc định, sẽ bị thay bằng ảnh thật nếu đọc được danh bạ
            }
          }
          if (!r.hasMore) break;
          pt = r.pageToken;
        }
      }
    }
  } catch { /* không có ảnh thì hiện chữ cái đầu */ }
  // Ảnh thật từ danh bạ Lark (cột Người trong Base chỉ trả ảnh mặc định giống nhau)
  avWarn = "";
  try {
    const real = await batchUsers(env, Object.keys(ids));
    for (const [id, url] of Object.entries(real)) for (const k of ids[id] || []) m[k] = url;
    if (!Object.keys(real).length && Object.keys(ids).length) avWarn = "Danh bạ không trả ảnh nào (thiếu quyền đọc danh bạ hoặc phạm vi dữ liệu liên hệ)";
  } catch (e) { avWarn = e.message; }
  avCache = { at: Date.now(), m };
  return m;
}function pageAvatars(R, items) {
  const out = {};
  for (const [, f] of Object.entries(R.map)) {
    if (kindOf(f) !== "user") continue;
    for (const rec of items) {
      const arr = rec.fields && rec.fields[f.name];
      if (Array.isArray(arr)) for (const p of arr) if (p && p.avatar_url && p.name) out[noAccent(p.name)] = p.avatar_url;
    }
  }
  return out;
}

// ---- Mục tiêu nhóm kinh doanh (Mục tiêu kinh doanh → Kế hoạch và mục tiêu) — chỉ xem, nhập trong Base ----
// Bảng "2.6 MUC_TIEU", số mục tiêu ở cột "san_luong". Không thấy bảng này thì mới tìm bảng khác theo CỘT ("Nhóm sản phẩm", "Nhóm KD" / "Nhóm kinh doanh", "Ngày áp dụng").
// Muốn đổi bảng: TABLE_MAP {"mtnhom": "tên bảng"}
const MTNH_TABLE = { key: "mtnhom", match: "^(crm ?)?2\\.6[. _-]*muc[ _]tieu$||^(?!.*khach).*2\\.6[. _-]*muc[ _]tieu||^[\\d. ]*muc[ _]tieu$" };
async function mtNhomCols(env, t, why) {
  const fl = await fieldsOf(env, t.id), nm = (f) => noAccent(f.name).replace(/[_\s]+/g, " ").trim(), by = // "nhom_kd" = "Nhóm KD"
    (...l) => { for (const re of l) { const f = fl.find((x) => re.test(nm(x))); if (f) return f; } return null; };
  const c = { sp: by(/^nhom (san pham|sp)/), nhom: by(/^nhom kd/, /^nhom kinh doanh/), tu: by(/^ngay ap dung/, /^(thoi gian|bat dau) ap dung/) };
  if (!c.sp || !c.nhom || !c.tu) { if (why) Object.assign(why, { table: t.name, need: [!c.nhom && "Nhóm KD", !c.sp && "Nhóm sản phẩm", !c.tu && "Ngày áp dụng"].filter(Boolean), cols: fl.map((x) => x.name) }); return null; }
  c.nhom2 = fl.find((x) => x !== c.nhom && /^nhom (kd|kinh doanh)/.test(nm(x))); // hai cột nhóm (một chọn tay, một tra cứu): cột đầu trống thì lấy cột kia
  c.den = by(/^ngay ket thuc/, /^(thoi gian )?ket thuc/); c.dagiao = by(/da giao/);
  // Cột số mục tiêu: "san_luong" (bất kể kiểu cột); không có thì cột kiểu Số có chữ "mục tiêu", rồi "sản lượng / chỉ tiêu / kế hoạch", rồi công thức / tra cứu cùng tên, cuối cùng là cột Số còn lại
  const rest = fl.filter((x) => !Object.values(c).includes(x) && !/^(stt|so thu tu|ma|loai|ten|nhom|nam|quy|thang|ngay|ghi chu|nguoi)( |$|\.)|con lai|ty le|phan tram|%|don gia|gia tri|doanh so|doanh thu/.test(nm(x)));
  const isN = (x) => x.type === 2, isF = (x) => x.type === 19 || x.type === 20;
  c.mt = rest.find((x) => [1, 2, 19, 20].includes(x.type) && /^san luong$/.test(nm(x))) || rest.find((x) => isN(x) && /muc tieu/.test(nm(x))) || rest.find((x) => isN(x) && /san luong|so luong|chi tieu|ke hoach/.test(nm(x))) || rest.find((x) => isF(x) && /muc tieu|san luong|chi tieu|ke hoach/.test(nm(x))) || rest.find(isN) || null;
  return c;
}
let MTNH = null; // bảng đã nhận ra (giữ 5 phút)
async function mtNhomTable(env, why) {
  if (MTNH && env.DEMO !== "1" && Date.now() - MTNH.at < 300_000) return MTNH.v;
  const set = await resolveTable(env, MTNH_TABLE);
  const rank = (n) => (/muc tieu/.test(n) ? (/nhom/.test(n) ? 0 : /khach hang|tuan/.test(n) ? 9 : 1) : /chi tieu|ke hoach/.test(n) ? (/thi truong|tuan/.test(n) ? 9 : 2) : /nhom (kd|kinh doanh)|san luong/.test(n) ? 3 : 9);
  const list = set ? [set] : (await tables(env)).map((t) => ({ t, r: rank(noAccent(t.name)) })).filter((x) => x.r < 9).sort((a, b) => a.r - b.r).slice(0, 12).map((x) => x.t);
  for (let i = 0; i < list.length; i += 4) { // đọc cột 4 bảng một lượt cho nhanh
    const part = list.slice(i, i + 4), cs = await Promise.all(part.map((t) => mtNhomCols(env, t, t === set ? why : null).catch((e) => { if (t === set) throw e; return null; })));
    const j = cs.findIndex(Boolean), t = part[j], c = cs[j];
    if (c) { const v = { key: "mtnhom", table: t, map: Object.fromEntries(Object.entries(c).filter(([, f]) => f)) }; MTNH = { at: Date.now(), v }; return v; }
  }
  return null;
}
const gKey = (s) => nrm(s).replace(/^(nhom|phong) /, ""); // "Nhóm KD1" = "KD1"
const gSplit = (s) => String(s || "").split(/\s*[,;\n]\s*/).filter(Boolean);
async function mtNhom(env, user, acc, fresh) {
  if (fresh) { MTNH = null; tablesCache = null; }
  const why = {}, R = await mtNhomTable(env, why); if (!R) return { missing: true, lack: user.role === "Admin" && why.table ? why : undefined };
  if (fresh) { fieldsCache.delete(R.table.id); const c = await mtNhomCols(env, R.table).catch(() => null); if (c) R.map = Object.fromEntries(Object.entries(c).filter(([, f]) => f)); }
  const items = []; let pt = "";
  for (let i = 0; i < 6; i++) { const r = await rawPage(env, R, pt, fresh); items.push(...r.items); if (!r.hasMore) break; pt = r.pageToken; }
  const M = R.map, S = (f, k) => (M[k] ? String(cell(f[M[k].name]) || "").trim() : ""), N = (f, k) => { if (!M[k]) return null; const x = cell(f[M[k].name]); return numOf(typeof x === "string" && /^\s*\d{1,3}(\.\d{3})+\s*$/.test(x) ? x.replace(/\./g, "") : f[M[k].name]); }, D = (f, k) => // cột kiểu chữ ghi "22.000" là 22 nghìn
    (M[k] ? dateOf(f[M[k].name]) : null);
  const all = [], miss = { nhom: 0, nam: 0, so: 0 };
  for (const it of items) {
    const f = it.fields || {}, s = S(f, "sp"); if (!s) continue; // dòng trống nhóm sản phẩm = dòng tổng: bỏ qua, app tự cộng
    const g = S(f, "nhom") || S(f, "nhom2"), tu = D(f, "tu"), n = N(f, "mt");
    if (!g) { miss.nhom++; continue; }
    if (!tu) { miss.nam++; continue; }
    if (n == null) miss.so++;
    all.push({ g, s, y: new Date(tu + 7 * 3600e3).getUTCFullYear(), tu, den: D(f, "den") || tu, n: n || 0, d: N(f, "dagiao") || 0 }); // năm theo Ngày áp dụng, giờ Việt Nam
  }
  // Admin, SA: mọi nhóm · còn lại: nhóm của mình (Nhóm KD trong Hồ sơ nhân sự) và "Xem thêm nhóm" trong Phân quyền
  const my = user.staffDept || user.dept || "", mine = new Set([my, ...(user.viewGroups || [])].flatMap(gSplit).map(gKey).filter(Boolean));
  const see = acc.full ? all : all.filter((x) => gSplit(x.g).some((g) => mine.has(gKey(g))));
  const sum = new Map();
  for (const x of see) { const k = [x.y, gKey(x.g), nrm(x.s)].join("|"), o = sum.get(k); if (o) { o.n += x.n; o.d += x.d; } else sum.set(k, { y: x.y, g: x.g, s: x.s, n: x.n, d: x.d }); }
  const rows = [...sum.values()];
  // Thứ tự nhóm, sản phẩm: theo thứ tự lựa chọn của cột trong Base
  const ord = (vals, f, key) => { const o = (f && f.options) || [], at = (v) => { const i = o.findIndex((x) => key(x) === key(v)); return i < 0 ? 999 : i; }; return [...new Map(vals.map((v) => [key(v), o[at(v)] || v])).values()].sort((a, b) => at(a) - at(b) || a.localeCompare(b, "vi", { numeric: true })); };
  const gs = ord(rows.map((x) => x.g), M.nhom, gKey), sps = ord(rows.map((x) => x.s), M.sp, nrm);
  for (const x of rows) { x.g = gs.find((g) => gKey(g) === gKey(x.g)) || x.g; x.s = sps.find((s) => nrm(s) === nrm(x.s)) || x.s; }
  const notes = [];
  if (user.role === "Admin") {
    if (!M.mt) notes.push("Chưa nhận ra cột số mục tiêu (cần cột tên san_luong)");
    if (miss.nam) notes.push(miss.nam + " dòng chưa có Ngày áp dụng nên chưa biết thuộc năm nào, đang không hiện");
    if (miss.nhom) notes.push(miss.nhom + " dòng chưa có nhóm kinh doanh, đang không hiện");
    if (miss.so && M.mt) notes.push(miss.so + " dòng chưa có số mục tiêu");
    const dup = new Set(); // cùng nhóm, cùng sản phẩm mà thời gian chồng nhau: dễ là nhập trùng
    all.forEach((a, i) => { for (const b of all.slice(i + 1)) if (gKey(a.g) === gKey(b.g) && nrm(a.s) === nrm(b.s) && a.y === b.y && a.tu <= b.den && b.tu <= a.den) dup.add(a.g + " – " + a.s + " (" + a.y + ")"); });
    if (dup.size) notes.push("Có hơn một dòng trùng thời gian, app đang cộng cả vào: " + [...dup].slice(0, 5).join(", ") + (dup.size > 5 ? "…" : ""));
    const have = new Set(STAFF_IX ? [...STAFF_IX.byId.values()].filter((s) => !s.quit).flatMap((s) => gSplit(s.dept)).map(gKey) : []);
    const none = have.size ? gs.filter((g) => !gSplit(g).some((x) => have.has(gKey(x)))) : [];
    if (none.length) notes.push("Hồ sơ nhân sự chưa có ai thuộc: " + none.join(", ") + ". Nhân viên các nhóm này sẽ không thấy mục tiêu, kiểm tra lại cột Nhóm KD trong hồ sơ");
  }
  return { full: acc.full, my, gs, sps, rows, hasD: !!M.dagiao, notes, table: user.role === "Admin" ? R.table.name : undefined, col: user.role === "Admin" && M.mt ? M.mt.name : undefined };
}

// Phân quyền xem theo VAI TRÒ (không theo cột "Phạm vi xem"):
// Admin, SA: toàn bộ · Trưởng phòng: mọi nhân viên cùng Nhóm KD trong Hồ sơ nhân sự · Nhân viên / Chỉ xem: chỉ của mình
// + "Xem thêm nhóm" / "Xem thêm nhân viên" tích trong Phân quyền
function access(u) {
  const full = PRIV.includes(u.role);
  const myTeam = u.role === "Trưởng phòng" ? (u.staffDept || u.dept || "") : ""; // Nhóm KD theo hồ sơ; hồ sơ trống thì theo nhóm chọn trong Phân quyền
  return {
    full, admin: u.role === "Admin", openId: u.org === MAIN_ORG || !u.org ? u.openId || "" : "",
    code: u.staffCode || "", // Mã NV của người đăng nhập (từ Phân quyền → Hồ sơ nhân sự)
    codes: [u.staffCode, ...(u.viewCodes || [])].filter(Boolean),
    names: [u.name, ...(u.viewNames || [])].filter(Boolean).map(noAccent),
    groups: [...new Set([...(u.viewGroups || []), myTeam].filter(Boolean).map(noAccent))],
  };
}
const AUD_KEYS = ["nguoinhap", "tgnhap", "nguoisua"]; // thời gian sửa + Mã NV sửa: mọi người đều xem được
// Chỉ Admin được thấy lịch sử bản ghi (người nhập/sửa, thời gian)
function scrub(acc, row) {
  if (!row) return row;
  const { u, c, d, kid, ...rest } = row; // mã tài khoản / Mã NV / Phòng chỉ dùng để phân quyền, không gửi về máy
  if (acc.admin) return rest;
  const v = { ...rest.v }; for (const k of AUD_KEYS) delete v[k];
  return { ...rest, v };
}
// NVKD phụ trách khách của dòng đề xuất phân hạng: theo Mã NV của khách (Hồ sơ nhân sự) hoặc tên ở cột NVKD phụ trách
function dxOwner(acc, user, row) {
  const ko = khOwnOf(row);
  if (acc.code && (ko.c.includes(acc.code) || (row.c || []).includes(acc.code))) return true;
  const me = noAccent(user.name || "").trim();
  return !!me && String(row.v.nvkd || "").split(/\s*[,;\n]\s*/).some((n) => noAccent(n).trim() === me);
}
// NVKD phụ trách đúng dòng này: theo cột NVKD của dòng (tài khoản Lark → Mã NV trong Hồ sơ nhân sự → đúng họ tên, phân biệt dấu);
// cột NVKD còn trống thì theo NVKD đang phụ trách khách. "Xem thêm nhân viên / nhóm" chỉ cho xem, không cho sửa
const nameKey = (s) => String(s || "").normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();
function rowOwner(R, rec, row, acc, user) {
  const f = R.map.nvkd, raw = f && rec.fields ? rec.fields[f.name] : null, txt = String(cell(raw) || "").trim();
  if (!txt && !deepLinkIds(raw).length) return !!acc.code && khOwnOf(row).c.includes(acc.code);
  // cột Người, hoặc cột tra cứu ra Người: so theo tài khoản Lark (tên trên Lark có thể khác tên trong hồ sơ)
  const ppl = (Array.isArray(raw) ? raw : raw && Array.isArray(raw.value) ? raw.value : []).filter((p) => p && /^(ou_|demo-)/.test(String(p.id || "")));
  if (ppl.length) {
    if (acc.openId && ppl.some((p) => p.id === acc.openId)) return true;
    if (acc.code && STAFF_IX && ppl.some((p) => { const s = STAFF_IX.byOpen.get(String(p.id)); return s && staffKey(s) === acc.code; })) return true;
  }
  const ss = staffFrom(f, raw), ns = txt.split(/\s*[,;\n]\s*/).filter(Boolean);
  if (acc.code && ss.some((s) => staffKey(s) === acc.code)) return true;
  if (acc.code && ss.length >= Math.max(1, ns.length)) return false; // đã nhận ra đủ người phụ trách trong hồ sơ, không có mình
  const me = STAFF_IX && user.staffId && STAFF_IX.byId.get(user.staffId);
  const mine = [user.name, me && me.name].filter(Boolean).map(nameKey);
  // hồ sơ có nhiều người trùng tên mà tài khoản Lark không khớp → không nhận theo tên
  const dup = (n) => ppl.length > 0 && !!acc.openId && !!STAFF_IX && (STAFF_IX.byName.get(nrm(n)) || []).length > 1;
  return ns.some((n) => mine.includes(nameKey(n)) && !dup(n));
}
// Danh sách công ty lập sẵn trong Base, app chỉ cho NVKD phụ trách điền vài cột (keys); không thêm / xóa dòng trên app
const QUA_DONE = "Đã hoàn thành"; // giá trị ghi khi tích nút Tiến độ ở Lịch tặng quà tết
const LISTED = {
  dxph: { keys: ["nvdx", "lydo"], act: "Đề xuất phân hạng", fixed: "Danh sách đề xuất phân hạng do công ty lập trong Base, app chỉ điền đề xuất của NVKD", deny: "Chỉ NVKD phụ trách khách hàng này được đề xuất phân hạng", own: (R, rec, row, acc, user) => dxOwner(acc, user, row) },
  qua: { keys: ["lich", "hinhthuc", "tiendo", "nguoidi"], act: "Lịch tặng quà tết", fixed: "Danh sách quà tết do công ty lập trong Base, app chỉ điền lịch, hình thức, tiến độ, người đi cùng", deny: "Bạn chỉ sửa được khách hàng mình phụ trách", own: rowOwner, byMod: true }, // byMod: theo cả "Sửa module" trong Phân quyền
};
// Hạng NVKD chọn chưa có trong danh sách lựa chọn của cột "Phân hạng NVKD đề xuất" (cột công ty có mà cột này thiếu, hoặc hai cột viết khác kiểu):
// cùng hạng viết khác kiểu ("1. KIM CƯƠNG" / "Kim cương") → ghi theo đúng tên của cột; hạng công ty có dùng mà cột này thiếu → add: ghi thẳng, Lark tự thêm vào cột
const hangKey = (s) => noAccent(String(s || "")).replace(/^\s*\d+\s*[.)\-:]?\s*/, "").replace(/\s+/g, " ").trim();
// ---- Duyệt đề xuất phân hạng: chỉ Admin (mọi dòng) và Trưởng phòng (khách của nhóm mình) thấy và duyệt ----
const onlyHide = (R, user, rows) => { const h = R.def.fields.filter((x) => x.only && !x.only.includes(user.role)).map((x) => x.k); return h.length ? rows.map((r) => { const v = { ...r.v }; for (const k of h) delete v[k]; return { ...r, v }; }) : rows; };
function dxCan(user, row) {
  if (user.role === "Admin") return true;
  const my = user.role === "Trưởng phòng" ? noAccent(user.staffDept || user.dept || "") : ""; if (!my) return false;
  const ko = khOwnOf(row), c = [...(row.c || []), ...ko.c], d = [...(row.d || []), ...ko.d];
  return c.length ? d.includes(my) : noAccent(row.v.nhom || "").split(/\s*[,;]\s*/).includes(my); // không xác định được NVKD thì theo cột Nhóm kinh doanh
}
// v = null: lượt này không duyệt, nhưng NVKD đổi hạng sau khi đã duyệt thì bỏ kết quả duyệt cũ để duyệt lại. Trả về { f: cột cần ghi, set: giá trị để app hiện }
function dxDuyet(R, user, acc, row, input, v) {
  const f = R.map.duyet, w = R.map.nguoiduyet, kd = f ? kindOf(f) : "", canW = ["sel", "multi", "text", "bool"].includes(kd), opts = (f && f.options) || [];
  if (v == null) {
    if (!canW || !("nvdx" in input) || hangKey(input.nvdx) === hangKey(row.v.nvdx) || apTest(row.v.duyet) !== false) return null;
    v = "";
  } else {
    if (!f) throw err(400, 'Bảng chưa có cột "Trạng thái duyệt". Thêm cột này trong Base rồi bấm Làm mới');
    if (!canW) throw err(400, `Cột "${f.name}" là công thức / tra cứu, app không ghi được. Hãy duyệt trong Base.`);
    if (v && !("nvdx" in input ? input.nvdx : row.v.nvdx) && !opts.some((o) => R.def.rank.nvdx.includes(hangKey(o)))) throw err(400, "Khách này chưa có hạng NVKD đề xuất nên chưa duyệt được");
    if (v && !opts.length && !["Duyệt", "Không duyệt"].includes(v)) throw err(400, "Giá trị duyệt không hợp lệ");
  }
  const out = {}, set = {}, wait = opts.find((o) => apTest(o) === true) || "", on = !!v && apTest(v) === false; // bỏ duyệt: cột có sẵn lựa chọn "Chờ duyệt" thì về đó, không thì để trống
  out[f.name] = kd === "bool" ? on : toLark(f, v || wait); set.duyet = kd === "bool" ? (on ? "Duyệt" : "") : v || wait;
  const kw = w ? kindOf(w) : "ro";
  if (kw !== "ro") { // Người duyệt = người vừa bấm duyệt
    const s = STAFF_IX && user.staffId ? STAFF_IX.byId.get(user.staffId) : null, name = (s && s.name) || user.name || "";
    const x = !on ? null : kw === "text" ? name : kw === "sel" || kw === "multi" ? ((o) => (kw === "multi" ? [o] : o))((w.options || []).find((y) => nrm(y) === nrm(name)) || name)
      : kw === "user" ? (acc.openId ? [{ id: acc.openId }] : null) : kw === "link" ? (s && w.linkTable === STAFF_IX.tableId ? [s.id] : null) : undefined;
    if (x !== undefined) { out[w.name] = x; set.nguoiduyet = x == null ? "" : name; }
  }
  return { f: out, set };
}
async function dxHang(env, R, val) {
  const f = R.map.nvdx, c = R.map.ctdx, v = String(val).trim(), eq = (x) => normOpt(x || "") === normOpt(v), same = (x) => hangKey(x) === hangKey(v);
  if (!f || !["sel", "multi"].includes(kindOf(f)) || !(f.options || []).length || f.options.some(eq)) return { v };
  const o = f.options.find(same); if (o) return { v: o };
  const cty = ((c && c.options) || []).find(eq) || ((c && c.options) || []).find(same); if (cty) return { v: cty, add: true };
  if (R.def.rank.nvdx.includes(hangKey(v))) return { v, add: true };
  let pt = ""; // cột công ty là tra cứu / công thức (không có danh sách lựa chọn): xem giá trị trong các dòng
  for (let i = 0; c && i < 20; i++) {
    const r = await rawPage(env, R, pt, false);
    if (r.items.some((x) => eq(String(cell(x.fields && x.fields[c.name]) || "")))) return { v, add: true };
    if (!r.hasMore) break; pt = r.pageToken;
  }
  return { v }; // giá trị lạ: để buildFields báo lỗi
}
function entVisible(acc, def, row) {
  if (acc.full) return true;
  if (acc.openId && row.u && row.u.includes(acc.openId)) return true;
  // Theo Hồ sơ nhân sự: mình là người phụ trách / người tạo (Mã NV), hoặc là NVKD phụ trách khách của bản ghi
  const ko = row.v && row.v.khach != null || row.kid ? khOwnOf(row) : null;
  if (acc.codes.length) {
    if (row.c && row.c.some((x) => acc.codes.includes(x))) return true;
    if (ko && ko.c.some((x) => acc.codes.includes(x))) return true;
  }
  if (acc.groups.length && [...(row.d || []), ...(ko ? ko.d : [])].some((x) => acc.groups.includes(x))) return true; // Trưởng phòng / Xem nhóm: theo Phòng trong hồ sơ
  for (const k of def.ownerKeys) {
    const t = noAccent(row.v[k] || "");
    if (t && acc.names.some((n) => t.includes(n))) return true;
  }
  const g = noAccent(row.v[def.groupKey] || "");
  if (def.looseVis && !g && !(row.u && row.u.length) && !(row.c && row.c.length) && !def.ownerKeys.some((k) => row.v[k])) return true; // dòng chưa gán người / nhóm: ai cũng xem
  // Cột "Nhóm KD" gõ trên phiếu chỉ dùng khi phiếu không xác định được người (theo hồ sơ); so đúng tên nhóm
  if ((row.c && row.c.length) || (ko && ko.c.length)) return false;
  return !!g && acc.groups.some((x) => g.split(/\s*[,;]\s*/).includes(x));
}

// Lấy một trang dữ liệu thô từ Lark (dùng chung giữa người dùng; lọc quyền làm SAU khi lấy). Mỗi trang lưu 2 bản ở bộ nhớ đệm Cloudflare:
// - bản mới, giữ 3 phút: dùng luôn;
// - bản dự phòng ("/stale"), giữ 3 ngày (qua cuối tuần): hết 3 phút thì màn hình danh sách hiện ngay bản này, đọc bản mới ở nền (refreshRaw) và báo app tải lại (đầu trả về X-Old).
// Ghi qua app → trang chứa dòng đó bị đánh dấu X-Dirty: không hiện bản cũ của trang này nữa, lần đọc sau lấy thẳng từ Lark.
let OLDN = 0; // tăng mỗi lần dùng bản cũ
const OLD_KEEP = 259200; // giây
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
async function pgRead(env, R, pt) {
  const o = { pageToken: pt, pageSize: 500, auto: WITH_CT.has(R.key) }; // khách hàng: kèm ngày tạo (Tổng quan: khách mới trong tháng)
  try { return await searchRecords(env, R.table.id, { ...o, fieldNames: [...new Set(Object.values(R.map).map((f) => f.name))] }); }
  catch (e) { // 99992402: Lark từ chối danh sách cột → đọc lại không lọc cột (chậm hơn nhưng chắc chắn chạy)
    if (!/99992402|validation/i.test(e.message)) throw e;
    return searchRecords(env, R.table.id, o);
  }
}
// at: lúc bắt đầu đọc trang này từ Lark
async function pgPut(c, k, r, at) {
  const cur = await c.match(k + "/stale").catch(() => null), dirty = cur ? +cur.headers.get("X-Dirty") || 0 : 0;
  if (cur && !dirty && (+cur.headers.get("X-At") || 0) > at) return; // đã có bản đọc sau bản này
  if (dirty > at) return; // đọc trước lúc ghi: không lưu
  const s = JSON.stringify(r), young = dirty && at - dirty < 4000; // vừa ghi qua app xong: Lark có thể chưa trả số mới → chỉ giữ 10 giây
  const h = (age) => ({ headers: { "Cache-Control": "max-age=" + age, "Content-Type": "application/json", "X-At": String(at), "X-Next": encodeURIComponent(r.hasMore ? r.pageToken : "") } }); // X-Next: mã trang kế tiếp (rawDrop dùng để tìm trang)
  await c.put(k, new Response(s, h(young ? 10 : 180)));
  if (!young) await c.put(k + "/stale", new Response(s, h(OLD_KEEP)));
}
async function pgDirty(c, k, txt, h) {
  await c.put(k + "/stale", new Response(txt, { headers: { "Cache-Control": "max-age=" + OLD_KEEP, "Content-Type": "application/json", "X-At": h.headers.get("X-At") || "0", "X-Next": h.headers.get("X-Next") || "", "X-Dirty": String(Date.now()) } }));
  await c.delete(k);
}
// Đọc lại cả bảng ở nền rồi thay bản lưu. Trang đầu thay SAU CÙNG: trong lúc đọc dở, người khác vẫn xem trọn bộ bản cũ
// since: trang nào đã đọc sau mốc này thì bỏ qua → bảng quá dài đọc một lượt không hết thì lượt sau đọc tiếp phần còn lại. Trả về false = đang có lượt khác đọc
async function refreshRun(env, R, since) {
  const c = CC(), k0 = rawKey(R, ""), lock = k0 + "/lock"; if (!c || env.DEMO === "1") return true;
  if (!(await c.match(k0 + "/stale"))) return true; // chưa ai mở bảng này
  if (await c.match(lock)) return false;
  await c.put(lock, new Response("1", { headers: { "Cache-Control": "max-age=40" } }));
  const t0 = Date.now(); let pt = "", head = null;
  try {
    for (let i = 0; i < 45; i++) {
      const o = await c.match(rawKey(R, pt) + "/stale");
      if (o && !o.headers.get("X-Dirty") && (+o.headers.get("X-At") || 0) >= since) { pt = decodeURIComponent(o.headers.get("X-Next") || ""); if (!pt) break; continue; }
      const at = Date.now(), r = await pgRead(env, R, pt);
      if (i) await pgPut(c, rawKey(R, pt), r, at); else head = { r, at };
      if (!r.hasMore || Date.now() - t0 > 22_000) break; // Cloudflare cho việc nền tối đa 30 giây
      pt = r.pageToken;
    }
    if (head) await pgPut(c, k0, head.r, head.at);
  } finally { await c.delete(lock); }
  return true;
}
const RFAT = new Map();
function refreshRaw(env, R) { const k = rawKey(R, ""), now = Date.now(); if (now - (RFAT.get(k) || 0) < 15_000) return; RFAT.set(k, now); bg(refreshRun(env, R, now - 100_000)); }
// Sau khi ghi qua app: bỏ bản lưu của trang có dòng vừa ghi (all: cả bảng), 5 giây sau đọc lại cả bảng ở nền cho mọi người
function rawTouch(env, R, id, all) {
  if (env.DEMO === "1" || !CC()) return;
  const at = Date.now() + (id ? -100_000 : 3000); // sửa 1 dòng: chỉ đọc lại trang đó (và trang đã cũ); thêm / xóa: đọc lại cả bảng
  bg((async () => { if (all) await rawDropAll(env, R); else if (id) await rawDrop(env, R, id); for (const w of [5000, 9000]) { await nap(w); if (await refreshRun(env, R, at)) break; } })());
}
async function rawDropAll(env, R) {
  const c = CC(); if (!c || env.DEMO === "1") return;
  try {
    let pt = "";
    for (let i = 0; i < 45; i++) {
      const k = rawKey(R, pt), h = (await c.match(k)) || (await c.match(k + "/stale")); if (!h) break;
      const nx = decodeURIComponent(h.headers.get("X-Next") || ""); await pgDirty(c, k, await h.text(), h); if (!nx) break; pt = nx;
    }
  } catch { /* bỏ qua */ }
}
// Bỏ bản lưu tạm của một trang (sau khi ghi qua app) để lần đọc sau lấy dữ liệu mới
const WITH_CT = new Set(["kh", "qua"]); // bảng đọc kèm ngày tạo bản ghi: khách mới trong tháng, mùa Tết của dòng quà
const rawKey = (R, pt) => { const names = [...new Set(Object.values(R.map).map((f) => f.name))]; return `https://cache.local/${R.table.id}/${encodeURIComponent(pt || "")}/${names.length}/${names.join("|").length}${WITH_CT.has(R.key) ? "/ct" : ""}`; };
// id: chỉ bỏ đúng trang đang chứa dòng vừa sửa (bảng dài hơn 500 dòng có nhiều trang); không có id thì bỏ trang đầu
async function rawDrop(env, R, id) {
  const c = CC(); if (!c || env.DEMO === "1") return;
  try {
    let pt = "";
    for (let i = 0; id && i < 45; i++) {
      const k = rawKey(R, pt), h = (await c.match(k)) || (await c.match(k + "/stale")); // trang đã bị bỏ trước đó: đọc bản dự phòng để biết trang kế tiếp
      if (!h) break;
      const txt = await h.text();
      if (txt.includes(`"record_id":"${id}"`)) return await pgDirty(c, k, txt, h);
      const nx = decodeURIComponent(h.headers.get("X-Next") || ""); if (!nx) break;
      pt = nx;
    }
    const k0 = rawKey(R, ""), h0 = (await c.match(k0)) || (await c.match(k0 + "/stale"));
    if (h0) await pgDirty(c, k0, await h0.text(), h0);
  } catch { /* bỏ qua */ }
}
// old = true: hết 3 phút thì nhận luôn bản dự phòng và đọc bản mới ở nền. Chỉ dùng cho màn hình danh sách / tổng hợp, không dùng khi kiểm tra trước lúc ghi
async function rawPage(env, R, pt, fresh, old) {
  if (env.DEMO === "1") return { items: demoRecords(R.table.id), hasMore: false, pageToken: "" };
  const ckey = rawKey(R, pt), cache = typeof caches !== "undefined" ? caches.default : null;
  if (cache && !fresh) {
    const hit = await cache.match(ckey);
    if (hit) return hit.json();
    if (old) {
      const o = await cache.match(ckey + "/stale").catch(() => null);
      if (o && !o.headers.get("X-Dirty") && Date.now() - (+o.headers.get("X-At") || 0) < OLD_KEEP * 1000) { OLDN++; refreshRaw(env, R); return o.json(); }
    }
  }
  // Dùng chung qua bộ nhớ đệm Cloudflare (ở trên), KHÔNG chia sẻ lệnh đang chạy giữa các yêu cầu: yêu cầu bị hủy sẽ làm người chờ treo → lỗi 500
  return (async () => {
    let r; const at = Date.now();
    try {
      r = await pgRead(env, R, pt);
    } catch (e) {
      // Lark quá tải / lỗi tạm: dùng bản lưu gần nhất thay vì báo lỗi
      const o = cache && await cache.match(ckey + "/stale").catch(() => null);
      if (o) { OLDN++; return o.json(); }
      throw e;
    }
    if (cache) await pgPut(cache, ckey, r, at);
    return r;
  })();
}

// Chỉ mục ngược: bản ghi thu thập → kế hoạch (theo cột liên kết ở bảng kế hoạch), dùng khi cột "Kế hoạch" bên bảng thu thập để trống
let planIdx = { at: 0, m: null };
async function planIndex(env, C) {
  if (planIdx.m && Date.now() - planIdx.at < 120_000) return planIdx.m;
  const P = await resolveEnt(env, "ttkh");
  const m = new Map();
  if (P) {
    const links = P.fields.filter((f) => (f.type === 18 || f.type === 21) && f.linkTable === C.table.id);
    const walk = (x, fn) => { if (!x) return; if (Array.isArray(x)) return x.forEach((y) => walk(y, fn)); if (typeof x === "object") for (const i of x.link_record_ids || x.record_ids || []) fn(i); };
    if (links.length) {
      let pt = "";
      for (let i = 0; i < 4; i++) {
        const r = await rawPage(env, P, pt, false);
        for (const rec of r.items) {
          const title = String(shapeEnt(P, rec).v.tieude || shapeEnt(P, rec).v.noidung || "") || rec.record_id;
          for (const l of links) walk(rec.fields && rec.fields[l.name], (id) => { if (!m.has(id)) m.set(id, title); });
        }
        if (!r.hasMore) break; pt = r.pageToken;
      }
    }
  }
  planIdx = { at: Date.now(), m };
  return m;
}

function entMeta(R, user) {
  const { def } = R;
  const adm = user && user.role === "Admin";
  const see = (fd) => !fd.only || !!(user && fd.only.includes(user.role)); // cột chỉ dành cho vài vai trò: người khác không biết là có
  const fieldMeta = def.fields.filter((fd) => (adm || !AUD_KEYS.includes(fd.k)) && see(fd)).map((fd) => {
    const f = R.map[fd.k];
    const pv = fd.k === "tinh" && f && R.provinces; // ô Tỉnh của phiếu thu thập: chọn từ danh sách
    return {
      // cột tham chiếu (liên kết bảng, hoặc cột chữ chọn 1 giá trị) → ô tìm kiếm theo tên
      k: fd.k, label: fd.label, found: !!f || !!(fd.from && R.map[fd.from]), kind: f ? (fd.ref && (kindOf(f) === "link" || (fd.one && kindOf(f) === "text")) ? (fd.one ? "sel" : "multi") : [1001, 1002].includes(f.type) ? "datetime" : kindOf(f)) : fd.from && R.map[fd.from] ? "text" : "none", ...(pv ? { kind: "sel" } : {}), viaLink: !!(f && fd.ref && kindOf(f) === "link"), options: pv || (f && f.options),
      rows: fd.rows, plans: fd.plans, yearly: fd.yearly, single: fd.single, ref: fd.ref,
      // khách hàng: app tìm ngay trên danh sách khách đã tải (cột chữ, hoặc liên kết tới đúng bảng Khách hàng đại diện)
      localKh: !!(f && fd.ref === "kh" && (kindOf(f) === "text" || (kindOf(f) === "link" && KH_TID && f.linkTable === KH_TID))),
    };
  });
  return {
    // Form có ô Người phê duyệt nhưng bảng chưa có cột (APP) ghi được → báo ngay trên form, kèm các cột "duyệt" đang có
    apHint: def.form.some((x) => x.k === "nguoipheduyet_app") && !R.map.nguoipheduyet_app
      ? "Bảng \"" + R.table.name + "\" chưa có cột ghi được tên \"Người phê duyệt(APP)\" (liên kết Hồ sơ nhân sự hoặc kiểu Người). Cột đang có: " +
        (R.fields.filter((x) => /duyet/.test(noAccent(x.name))).map((x) => x.name + " (" + ({ 1: "chữ", 3: "tùy chọn", 4: "chọn nhiều", 11: "Người", 18: "liên kết", 21: "liên kết 2 chiều", 19: "tra cứu", 20: "công thức" }[x.type] || "kiểu " + x.type) + ")").join(", ") || "không có")
      : "",
    key: R.key, title: def.title, table: R.table.name, fields: fieldMeta, list: def.list, listLabels: def.listLabels || {}, listAlt: def.listAlt || {},
    filters: def.filters, totals: def.totals, detail: adm ? def.detail : def.detail.filter((s) => !s.keys.every((k) => AUD_KEYS.includes(k))), cond: def.cond || [], sort: def.sort || null, rank: def.rank || null,
    form: def.form.filter((x) => !x.roles || x.roles.includes(user.role)).map((x) => ({ k: x.k, req: !!x.req })),
    years: R.years, year: R.year, nvkdGroups: NVKD_GROUPS,
    missing: def.fields.filter((fd) => !R.map[fd.k] && see(fd)).map((fd) => fd.label),
  };
}

// Đưa giá trị về đúng tên tuỳ chọn trong Base (bỏ khác biệt khoảng trắng / dạng dấu); không có trong danh sách thì báo rõ
const normOpt = (s) => String(s).normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();
function canonOpt(f, v) {
  const s = String(v);
  if (!f.options || !f.options.length) return s;
  const o = f.options.find((x) => normOpt(x) === normOpt(s));
  if (!o) throw err(400, `Giá trị "${s}" không có trong danh sách của cột "${f.name}". Thêm tuỳ chọn này trong Base hoặc chọn giá trị khác.`);
  return o;
}

function toLark(f, v) {
  const k = kindOf(f);
  if (Array.isArray(v)) v = v.filter((x) => x !== "" && x != null);
  if (v === null || v === "" || (Array.isArray(v) && !v.length)) return null;
  switch (k) {
    case "text": return String(v);
    case "num": { const n = Number(v); return Number.isFinite(n) ? n : undefined; }
    case "sel": return canonOpt(f, Array.isArray(v) ? v[0] : v);
    case "multi": return (Array.isArray(v) ? v.map(String) : String(v).split(",").map((s) => s.trim()).filter(Boolean)).map((x) => canonOpt(f, x));
    case "date": case "datetime": { const t = typeof v === "number" ? v : Date.parse(v); return Number.isFinite(t) ? t : undefined; }
    case "bool": return v === true || v === "true";
    case "user": return (Array.isArray(v) ? v : [v]).map((id) => ({ id: String(id) }));
    case "url": return { link: String(v), text: String(v) };
    case "att": return (Array.isArray(v) ? v : [v]).map((t) => ({ file_token: String(t) }));
    case "link": { const ids = (Array.isArray(v) ? v : [v]).map(String).filter((x) => /^rec[A-Za-z0-9]+$/.test(x) || /^tbl_\w+_r\d+$/.test(x)); return ids.length ? ids : undefined; } // tbl_…_r1: mã bản ghi của bản DEMO
    default: return undefined;
  }
}
function buildFields(R, input, forCreate) {
  const out = {};
  for (const [k, v] of Object.entries(input || {})) {
    let f = R.map[k];
    if (!f) continue;
    const fdef = R.def.fields.find((d) => d.k === k);
    if (fdef && fdef.ref) f = { ...f, options: undefined };
    const x = toLark(f, v);
    if (x === undefined || (forCreate && x === null)) continue;
    out[f.name] = x;
  }
  return out;
}

// Ghi bản ghi; nếu Lark từ chối do cột chọn (1 hoặc nhiều giá trị), lưu phần còn lại rồi ghi từng cột chọn riêng để chỉ rõ cột lỗi
// Bản ghi do app ghi nên cột hệ thống "Người tạo" của Lark luôn là ứng dụng. Ghi người dùng thật vào các cột riêng (nếu bảng có):
// "Người nhập (app)", "Thời gian nhập (app)" khi thêm; "Người sửa (app)", "Thời gian sửa (app)" khi sửa. Kiểu Người hoặc Văn bản (thời gian: Ngày hoặc Văn bản)
function stampAudit(fields, out, user, creating) {
  const find = (re, types) => (fields || []).find((f) => re.test(noAccent(f.name)) && types.includes(f.type));
  const who = (c) => { if (!c) return; if (c.type === 11) { if (user.openId && user.org === MAIN_ORG) out[c.name] = [{ id: user.openId }]; } else out[c.name] = user.name || user.email || ""; };
  const when = (c) => { if (!c) return; out[c.name] = c.type === 5 ? Date.now() : new Date().toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }); };
  if (creating) {
    who(find(/^nguoi nhap( \(app\))?$/, [1, 11]));
    for (const c of (fields || []).filter((f) => /^thoi gian (nhap|tao)( \(app\))?$/.test(noAccent(f.name)) && [1, 5].includes(f.type))) when(c); // Thời gian tạo (app)
    const mc = find(/^ma (nv|nhan vien) tao$/, [1]); // Mã NV người tạo (trong hoặc ngoài tổ chức) theo Hồ sơ nhân sự
    if (mc && user.staffCode && !user.staffCode.startsWith("#")) out[mc.name] = user.staffCode;
  }
  else {
    who(find(/^nguoi sua( \(app\))?$/, [1, 11])); when(find(/^thoi gian sua( \(app\))?$/, [1, 5]));
    const ms = find(/^ma (nv|nhan vien) sua$/, [1]); // Mã NV người sửa theo Hồ sơ nhân sự
    if (ms && user.staffCode && !user.staffCode.startsWith("#")) out[ms.name] = user.staffCode;
  }
}
// Ghi kèm dấu vết; nếu Lark từ chối riêng phần dấu vết (ví dụ cột Người không nhận) thì ghi lại không có dấu vết để không mất dữ liệu
async function writeAudited(env, R, id, f, stamp) {
  let w;
  if (!Object.keys(stamp).length) w = await writeRobust(env, R, id, f);
  else try { w = await writeRobust(env, R, id, { ...f, ...stamp }); }
  catch (e) { if (!/Lark 12540/.test(e.message)) throw e; w = await writeRobust(env, R, id, f); }
  rawTouch(env, R, id);
  return w;
}
// ---- Tuần (ISO, thứ Hai đầu tuần, giờ Việt Nam) cho Mục tiêu tuần ----
const VN = 7 * 3600e3;
function isoWeek(ms) {
  const d = new Date(ms + VN); const day = (d.getUTCDay() + 6) % 7;
  const th = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day + 3));
  const y = th.getUTCFullYear(), w = 1 + Math.round((th - Date.UTC(y, 0, 4)) / 864e5 / 7 - ((new Date(Date.UTC(y, 0, 4)).getUTCDay() + 6) % 7 - 3) / 7);
  return { y, w };
}
const wkKey = (y, w) => `${y}-W${String(w).padStart(2, "0")}`;
function parseWeek(s) { const m = String(s || "").match(/^(\d{4})-W(\d{1,2})$/); if (!m) return null; const y = +m[1], w = +m[2]; return w >= 1 && w <= 53 ? { y, w, key: wkKey(y, w) } : null; }
function weekMonday(y, w) { const j4 = Date.UTC(y, 0, 4), dj = (new Date(j4).getUTCDay() + 6) % 7; return j4 - dj * 864e5 + (w - 1) * 7 * 864e5 - VN; }
// Giá trị ghi vào cột Tuần tùy kiểu cột: Ngày → thứ Hai đầu tuần; Số → số tuần; Chữ → "Tuần 50/2026"; Chọn → tuỳ chọn có đúng số tuần
function weekValue(f, y, w) {
  const k = kindOf(f);
  if (k === "date" || k === "datetime") return weekMonday(y, w);
  if (k === "num") return w;
  if (k === "sel" || k === "multi") {
    const o = (f.options || []).find((x) => { const n = noAccent(x); return new RegExp(`(^|\\D)0?${w}(\\D|$)`).test(n.replace(/\b(19|20)\d\d\b/g, " ")) && (!/\b(19|20)\d\d\b/.test(n) || n.includes(String(y))); });
    const v = o || `Tuần ${w}/${y}`; // chưa có lựa chọn cho tuần này: Lark tự thêm lựa chọn mới khi ghi
    return k === "multi" ? [v] : v;
  }
  return `Tuần ${w}/${y}`;
}
// Khóa tuần "2026-W50" của một giá trị cột Tuần (ngày, số tuần, hoặc chữ "Tuần 50/2026")
function weekKey(v, yDef) {
  if (typeof v === "number") { if (v > 1e11) { const x = isoWeek(v); return wkKey(x.y, x.w); } return v >= 1 && v <= 53 ? wkKey(yDef, v) : ""; }
  const s = noAccent(v || ""); if (!s) return "";
  const y = (s.match(/\b(19|20)\d\d\b/) || [])[0], rest = s.replace(/\b(19|20)\d\d\b/g, " ");
  const w = (rest.match(/(?:tuan|w|week)\s*0?(\d{1,2})/) || rest.match(/\b0?(\d{1,2})\b/) || [])[1];
  if (w) return wkKey(y ? +y : yDef, +w);
  const t = Date.parse(s.replace(/\//g, "-")); return Number.isFinite(t) ? weekKey(t, yDef) : "";
}
// Nhóm (Nhóm KD theo hồ sơ) của một dòng Phân quyền; chưa nối hồ sơ thì theo cột "Phòng" của Phân quyền
const permTeam = (p) => { const s = p && p.staffId && STAFF_IX && STAFF_IX.byId.get(p.staffId); return noAccent((s && s.dept) || (p && p.dept) || ""); };
// Trưởng phòng gán NVKD: chỉ người trong phòng/nhóm của mình (Admin, SA gán ai cũng được)
async function checkAssign(env, R, user, input) {
  if (user.role !== "Trưởng phòng" || !R.def.assign) return;
  for (const k of R.def.assign) {
    const f = R.map[k], v = input[k];
    if (f && v != null && v !== "" && STAFF_IX && kindOf(f) === "link" && f.linkTable === STAFF_IX.tableId) { // liên kết Hồ sơ nhân sự: cùng Phòng trong hồ sơ
      const mine = noAccent(user.staffDept || user.dept || "");
      for (const id of [].concat(v)) { const s = STAFF_IX.byId.get(String(id)); if (!s || (String(id) !== user.staffId && noAccent(s.dept || "") !== mine)) throw err(403, "Trưởng phòng chỉ gán được nhân viên trong phòng/nhóm của mình"); }
      continue;
    }
    if (!f || v == null || v === "" || kindOf(f) !== "user") continue;
    const mine = noAccent(user.staffDept || user.dept || "");
    const ok = new Set((await loadPerm(env)).filter((p) => p.active && p.openId && (p.openId === user.openId || (mine && permTeam(p) === mine))).map((p) => p.openId));
    for (const id of [].concat(v)) if (!ok.has(String(id))) throw err(403, "Trưởng phòng chỉ gán được nhân viên trong phòng/nhóm của mình");
  }
}
// Cột Người (tài khoản Lark) của Base chính chỉ nhận mã Lark của tổ chức chính: bỏ mã của người tổ chức khác
// (vd app tự điền "Người đề xuất / Người liên hệ" = chính người nhập) → tránh lỗi Lark 1254066 UserFieldConvFail
async function dropForeignUsers(env, R, user, input) {
  const keys = Object.keys(input).filter((k) => R.map[k] && kindOf(R.map[k]) === "user" && input[k] != null && input[k] !== "");
  if (!keys.length) return;
  const bad = new Set();
  if (user.org && user.org !== MAIN_ORG && user.openId) bad.add(user.openId);
  for (const p of await loadPerm(env).catch(() => [])) if (p.openId && (p.org || MAIN_ORG) !== MAIN_ORG) bad.add(p.openId);
  if (!bad.size) return;
  for (const k of keys) {
    const ids = [].concat(input[k]).map((x) => (x && typeof x === "object" ? x.id : x)).filter(Boolean).map(String);
    const keep = ids.filter((id) => !bad.has(id));
    if (keep.length !== ids.length) input[k] = keep.length ? keep : null;
  }
}
// Gán người đang dùng vào một cột người (Người / liên kết nhân sự / chữ / tuỳ chọn) nếu còn trống
async function selfValue(env, R, k, user, input) {
  const f = R.map[k]; if (!f || (input[k] != null && input[k] !== "")) return;
  const kd = kindOf(f);
  if (kd === "user") { if (user.openId && user.org === MAIN_ORG) input[k] = [user.openId]; }
  else if (kd === "link" && STAFF_IX && f.linkTable === STAFF_IX.tableId) { if (user.staffId) input[k] = [user.staffId]; } // liên kết Hồ sơ nhân sự: đúng hồ sơ đã nối
  else if (kd === "link" && f.linkTable && env.DEMO !== "1") { try { const r = (await linkIndex(env, f.linkTable)).get(noAccent(user.name || "")); if (r) input[k] = [r.id]; } catch { /* để trống */ } }
  else if (kd === "text") input[k] = user.name || "";
  else if ((kd === "sel" || kd === "multi") && user.name && (f.options || []).some((o) => normOpt(o) === normOpt(user.name))) input[k] = user.name;
}
// Telesale thêm mới: Ngày liên hệ = hôm nay, Người liên hệ = người đang nhập (nếu để trống), Tỉnh lấy theo khách hàng đã chọn
// Chuyển giao: ngày chuyển giao = hôm nay; Tỉnh / NV đang phụ trách (nếu là cột ghi được, không phải tra cứu) lấy theo khách hàng đã chọn
async function cgDefaults(env, R, input) {
  const empty = (v) => v == null || v === "" || (Array.isArray(v) && !v.length);
  const wr = (k) => R.map[k] && kindOf(R.map[k]) !== "ro";
  if (wr("ngay") && empty(input.ngay)) input.ngay = Date.now();
  if (!(wr("tinh") && empty(input.tinh)) && !(wr("nvcu") && empty(input.nvcu))) return;
  const K = await resolveEnt(env, "kh").catch(() => null);
  const kv = Array.isArray(input.khach) ? input.khach[0] : input.khach;
  if (!K || !kv) return;
  let rec = null;
  if (/^rec[A-Za-z0-9]+$|^tbl_\w+_r\d+$/.test(String(kv))) rec = env.DEMO === "1" ? demoRecords(K.table.id).find((r) => r.record_id === kv) : await getRecord(env, K.table.id, String(kv)).catch(() => null);
  else { let pt = ""; for (let i = 0; i < 16 && !rec; i++) { const r = await rawPage(env, K, pt, false); rec = r.items.find((it) => noAccent(String(shapeEnt(K, it).v.ten || "")) === noAccent(String(kv))) || null; if (!r.hasMore) break; pt = r.pageToken; } }
  if (!rec) return;
  const s = shapeEnt(K, rec);
  if (wr("tinh") && empty(input.tinh) && s.v.tinh) input.tinh = s.v.tinh;
  if (wr("nvcu") && empty(input.nvcu)) {
    if (kindOf(R.map.nvcu) === "user") { const raw = rec.fields && K.map.nvkd && rec.fields[K.map.nvkd.name]; const ids = Array.isArray(raw) ? raw.map((p) => p && p.id).filter(Boolean) : []; if (ids.length) input.nvcu = ids; }
    else if (s.v.nvkd) input.nvcu = s.v.nvkd;
  }
}
async function teleDefaults(env, R, user, input) {
  const empty = (v) => v == null || v === "" || (Array.isArray(v) && !v.length);
  const kd = (k) => (R.map[k] ? kindOf(R.map[k]) : "none");
  const okSel = (f, v) => !f.options || !f.options.length || f.options.some((o) => normOpt(o) === normOpt(v));
  if (["date", "datetime"].includes(kd("ngay")) && empty(input.ngay)) input.ngay = Date.now();
  if (empty(input.nguoilh)) {
    const f = R.map.nguoilh, k = kd("nguoilh");
    if (k === "user") { if (user.openId && user.org === MAIN_ORG) input.nguoilh = [user.openId]; }
    else if (k === "link" && STAFF_IX && f.linkTable === STAFF_IX.tableId) { if (user.staffId) input.nguoilh = [user.staffId]; }
    else if (k === "link" && f.linkTable && env.DEMO !== "1") { try { const r = (await linkIndex(env, f.linkTable)).get(noAccent(user.name || "")); if (r) input.nguoilh = [r.id]; } catch { /* để trống */ } }
    else if (k === "text") input.nguoilh = user.name || "";
    else if ((k === "sel" || k === "multi") && user.name && okSel(f, user.name)) input.nguoilh = user.name;
  }
  if (["text", "sel", "multi"].includes(kd("tinh")) && empty(input.tinh) && !empty(input.khach)) {
    try {
      const K = await resolveEnt(env, "kh");
      if (!K || !K.map.tinh) return;
      const kv = String(Array.isArray(input.khach) ? input.khach[0] : input.khach);
      let rec = null;
      if (env.DEMO === "1") rec = demoRecords(K.table.id).find((r) => r.record_id === kv || (K.map.ten && String(cell(r.fields[K.map.ten.name])) === kv));
      else if (/^rec[A-Za-z0-9]+$/.test(kv)) rec = await getRecord(env, K.table.id, kv);
      else if (K.map.ten) rec = (await searchRecords(env, K.table.id, { fieldNames: [K.map.ten.name, K.map.tinh.name], filter: { conjunction: "and", conditions: [{ field_name: K.map.ten.name, operator: "is", value: [kv] }] }, pageSize: 5 })).items[0];
      const tv = rec && String(cell(rec.fields && rec.fields[K.map.tinh.name]) || "").split(/,\s*/)[0];
      if (tv && (kd("tinh") === "text" || okSel(R.map.tinh, tv))) input.tinh = tv;
    } catch { /* không lấy được tỉnh thì để trống */ }
  }
}
// Tìm gần đúng: bỏ dấu, bỏ ký tự lạ; khớp khi mọi từ gõ vào có trong tên (đầu từ / giữa từ / sai 1–2 ký tự), hoặc gõ liền không dấu cách
function lev(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; }
  return p[b.length];
}
function fuzzyScore(q, s) {
  const clean = (x) => noAccent(x).replace(/[^a-z0-9]+/g, " ").trim();
  const qs = clean(q).split(" ").filter(Boolean); if (!qs.length) return 0;
  const t = clean(s), words = t.split(" "), compact = words.join(""), qc = qs.join("");
  if (compact.includes(qc)) return 100 - Math.min(40, compact.indexOf(qc));
  let sc = 0;
  for (const w of qs) {
    if (words.some((x) => x.startsWith(w))) { sc += 10; continue; }
    if (t.includes(w)) { sc += 8; continue; }
    const tol = w.length >= 7 ? 2 : w.length >= 3 ? 1 : 0;
    if (tol && words.some((x) => lev(x, w) <= tol || lev(x.slice(0, w.length), w) <= tol)) { sc += 4; continue; }
    return 0;
  }
  return sc;
}
// Chặn trùng tên khi thêm/sửa (bỏ dấu, bỏ khác biệt khoảng trắng và hoa thường)
async function dupName(env, R, key, name, selfId) {
  const f = R.map[key], n0 = String(name == null ? "" : name).trim();
  if (!f || !n0) return;
  const norm = (s) => noAccent(String(s)).replace(/\s+/g, " ").trim();
  const items = env.DEMO === "1"
    ? demoRecords(R.table.id)
    : (await searchRecords(env, R.table.id, { fieldNames: [f.name], filter: { conjunction: "and", conditions: [{ field_name: f.name, operator: "contains", value: [n0] }] }, pageSize: 50 })).items;
  const hit = items.find((r) => r.record_id !== selfId && norm(cell(r.fields[f.name])) === norm(n0));
  if (hit) throw err(409, `"${cell(hit.fields[f.name])}" đã có trong hệ thống, không thể thêm trùng tên khách hàng`);
}
// Chặn check-in trùng: người này đã check-in đúng khách hàng đó (trong 2 ngày) mà chưa check-out
async function dupCheckin(env, R, user, input) {
  const kid = Array.isArray(input.khach) ? input.khach[0] : "";
  if (!kid || !R.map.khach || !R.map.gpsin) return;
  const names = [R.map.gpsin.name, R.map.khach.name, R.map.ra && R.map.ra.name, R.map.vao && R.map.vao.name, R.map.nguoinhap && R.map.nguoinhap.name].filter(Boolean);
  const mcol = R.fields.find((x) => x.type === 1 && /^ma (nv|nhan vien) tao$/.test(noAccent(x.name))), code = String(user.staffCode || "");
  if (mcol) names.push(mcol.name); // bảng không có cột "Người nhập": nhận phiếu của ai theo Mã NV tạo
  const conds = [{ field_name: R.map.gpsin.name, operator: "isNotEmpty", value: [] }];
  if (R.map.ra) conds.push({ field_name: R.map.ra.name, operator: "isEmpty", value: [] });
  let items = [];
  try { items = (await searchRecords(env, R.table.id, { fieldNames: names, filter: { conjunction: "and", conditions: conds }, pageSize: 100 })).items; } catch { return; }
  const me = noAccent(user.name || ""), now = Date.now();
  const ids = (c) => { const o = []; const w = (x) => { if (!x) return; if (Array.isArray(x)) return x.forEach(w); if (typeof x === "object" && x.link_record_ids) o.push(...x.link_record_ids); }; w(c); return o; };
  const mine = (c) => { if (!R.map.nguoinhap) return true; const arr = Array.isArray(c) ? c : [c]; return arr.some((p) => p && ((p.id && p.id === user.openId) || (me && noAccent(String(p.name || p.text || p)) === me))); };
  const hit = items.find((x) => {
    const f = x.fields || {};
    if (R.map.ra && f[R.map.ra.name]) return false;
    const vao = R.map.vao ? Number(f[R.map.vao.name]) : 0;
    if (vao && now - vao > 2 * 864e5) return false;
    const who = mcol ? String(cell(f[mcol.name]) || "").trim() : "";
    return ids(f[R.map.khach.name]).includes(kid) && (who && code && !code.startsWith("#") ? nrm(who) === nrm(code) : mine(R.map.nguoinhap ? f[R.map.nguoinhap.name] : null));
  });
  if (hit) throw err(409, "Bạn đã check-in khách hàng này và chưa check-out. Hãy mở phiếu đang ở khách và bấm Check-out, không tạo thêm phiếu mới.");
}
// Nhật ký hoạt động: ghi vào bảng "Nhat_ky_app" (nếu có) ở nền, không làm chậm thao tác
async function logAct(env, user, action, mod, rec, detail) {
  if (env.DEMO === "1") return;
  try {
    const t = await resolveTable(env, { key: "nhatky", match: "nhat[ _]ky[ _]app||nhat[ _]ky[ _]hoat[ _]dong" });
    if (!t) return;
    const fl = await fieldsOf(env, t.id), set = {};
    const put = (re, v, kinds) => { const c = fl.find((f) => re.test(noAccent(f.name)) && kinds.includes(f.type)); if (c) set[c.name] = v; };
    const now = Date.now(), vn = new Date(now).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
    put(/^(thoi gian|ngay gio)/, now, [5]); put(/^(thoi gian|ngay gio)/, vn, [1]);
    put(/^(nguoi dung|nguoi thuc hien)/, user.name || "", [1]);
    if (user.openId && user.org === MAIN_ORG) put(/^(nguoi dung|nguoi thuc hien)/, [{ id: user.openId }], [11]);
    put(/^email/, user.email || "", [1]);
    put(/^hanh dong/, action, [1]); put(/^(muc|module|bang)/, mod, [1]);
    put(/^(ban ghi|doi tuong)/, String(rec || ""), [1]); put(/^(chi tiet|noi dung|ghi chu)/, String(detail || "").slice(0, 900), [1]);
    if (Object.keys(set).length) await createRecord(env, t.id, set);
  } catch { /* nhật ký lỗi không được làm hỏng thao tác chính */ }
}
const bg = (p) => { const q = p.catch(() => {}); try { const c = globalThis.__ctx; if (c && c.waitUntil) c.waitUntil(q); } catch { /* yêu cầu đã xong: bỏ qua việc nền */ } };// Đọc lại đúng bản ghi vừa lưu (1 lượt gọi) để app cập nhật ngay, không phải tải lại cả danh sách
async function savedRow(env, R, id, acc) {
  if (!id || env.DEMO === "1") return null;
  try {
    const rec1 = await getRecord(env, R.table.id, id);
    const row = (await fillLinks(env, R, [rec1], [shapeEnt(R, rec1)]))[0];
    return entVisible(acc, R.def, row) ? scrub(acc, row) : null;
  } catch { return null; }
}
async function writeRobust(env, R, recordId, fields) {
  const run = (fl) => (recordId ? updateRecord(env, R.table.id, recordId, fl) : createRecord(env, R.table.id, fl));
  try {
    const r = await run(fields);
    return { id: (r && r.record_id) || recordId, failed: [] };
  } catch (e) {
    if (!/12540\d\d|FieldConvFail/.test(e.message)) throw e;
    const safe = {}, risky = [];
    for (const [k, v] of Object.entries(fields)) {
      const fld = R.fields.find((x) => x.name === k);
      if (fld && (fld.type === 3 || fld.type === 4)) risky.push([k, v]); else safe[k] = v;
    }
    if (!risky.length) throw e;
    let r;
    try { r = await run(safe); } catch { throw e; }
    const id = (r && r.record_id) || recordId;
    const failed = [];
    for (const [k, v] of risky) {
      try { await updateRecord(env, R.table.id, id, { [k]: v }); } catch (x) {
        // Cột "tùy chọn tham khảo" Lark không cho ghi qua API → ghi sang cột chữ phụ tên "<tên cột> (app)" nếu có
        const hn = noAccent(k) + " (app)";
        const h = R.fields.find((f) => f.type === 1 && noAccent(f.name) === hn);
        const txt = Array.isArray(v) ? v.join(", ") : String(v);
        if (h) { try { await updateRecord(env, R.table.id, id, { [h.name]: txt }); continue; } catch { /* báo lỗi bên dưới */ } }
        failed.push({ col: k, value: txt.slice(0, 60), msg: "Lark không cho ghi cột này qua API. Tạo thêm cột chữ tên: " + k + " (app)" });
      }
    }
    return { id, failed };
  }
}
// ---------- Đăng nhập ----------
async function handleCallback(env, request, url) {
  const code = url.searchParams.get("code"), state = url.searchParams.get("state");
  const [stateId, stateOrg] = String(getCookie(request, "crm_state") || "").split(".");
  if (!code || !state || state !== stateId) return htmlMessage("Phiên đăng nhập hết hạn", "Bấm đăng nhập lại.", 400);
  const org = orgByKey(env, stateOrg) ? stateOrg : MAIN_ORG;
  const oenv = orgEnv(env, org);
  const token = await exchangeCode(oenv, code, `${url.origin}/auth/callback`);
  const info = await getUserInfo(token.access_token);

  clearPermCache();
  let rows = await loadPerm(env);
  let row = rows.find((r) => r.openId === info.open_id && r.org === org);

  if (!row) {
    const mails = [info.email, info.enterprise_email].filter(Boolean).map((x) => x.toLowerCase());
    const pre = rows.find((r) => r.status === "Đã mời" && !r.openId && r.email && mails.includes(r.email.toLowerCase()));
    if (pre) {
      await writePerm(env, pre.recordId, { "Mã Lark": info.open_id, "Tổ chức": org === MAIN_ORG ? null : org, "Trạng thái": "Đang dùng", [PERSON_COL]: personOf(info.open_id, org) });
      rows = await loadPerm(env);
      row = rows.find((r) => r.openId === info.open_id && r.org === org);
    }
  }

  const hasAdmin = rows.some((r) => r.role === "Admin" && r.active);
  if (!hasAdmin) {
    await writePerm(env, row ? row.recordId : null, {
      "Họ tên": (row && row.name) || info.name || "Admin", "Mã Lark": info.open_id,
      "Tổ chức": org === MAIN_ORG ? null : org, "Vai trò": "Admin", "Phạm vi xem": "Toàn công ty", "Trạng thái": "Đang dùng", [PERSON_COL]: personOf(info.open_id, org),
    });
    row = { openId: info.open_id, active: true };
  } else if (!row) {
    await writePerm(env, null, {
      "Họ tên": info.name || "Người dùng mới", "Email": info.enterprise_email || info.email || undefined,
      "Mã Lark": info.open_id, "Tổ chức": org === MAIN_ORG ? undefined : org, "Trạng thái": "Chờ duyệt", [PERSON_COL]: personOf(info.open_id, org),
    });
    bg(linkStaffNow(env, true)); // nối hồ sơ ngay để Admin thấy Mã NV / Phòng khi duyệt
    return htmlMessage("Đã gửi yêu cầu truy cập", `Chào ${esc(info.name || "bạn")}, yêu cầu của bạn đã được gửi tới admin. Bạn sẽ dùng được app sau khi admin duyệt.`, 403);
  }
  if (!row.active) {
    const pending = row.status === "Chờ duyệt";
    return htmlMessage(
      pending ? "Đang chờ admin duyệt" : "Tài khoản đã ngừng sử dụng",
      pending ? "Yêu cầu truy cập của bạn đang chờ admin duyệt." : "Vui lòng liên hệ admin nếu cần dùng lại.", 403);
  }
  // Nối ngay với Hồ sơ nhân sự (theo ID Lark / Email login) nếu dòng phân quyền chưa nối; điền Email đăng nhập nếu còn trống
  if (!row.staffId) {
    const mail = info.enterprise_email || info.email || "";
    bg((async () => { if (row.recordId && !row.email && mail) await writePerm(env, row.recordId, { "Email": mail }); await linkStaffNow(env, true); })());
  }
  return new Response(null, { status: 302, headers: [
    ["Location", "/"],
    ["Set-Cookie", sessionCookie(await makeSession(env, row.openId, org))],
    ["Set-Cookie", "crm_state=; Path=/auth; Max-Age=0"],
    // ảnh đại diện Lark của người đăng nhập (hiện ở góc trên, không cần gọi thêm Lark)
    ...(/^https:\/\//.test(info.avatar_thumb || info.avatar_url || "") ? [["Set-Cookie", `crm_av=${encodeURIComponent(info.avatar_thumb || info.avatar_url)}; Path=/; Max-Age=2592000; Secure; SameSite=Lax`]] : []),
  ] });
}

// ---------- Xem trước theo người / vai trò (chỉ Admin thật) ----------
let permSyncAt = 0;
const ROLE_DEFAULT_SCOPE = { Admin: "Toàn công ty", SA: "Toàn công ty", "Trưởng phòng": "Phòng ban", "Nhân viên": "Chỉ bản thân", "Chỉ xem": "Chỉ bản thân" };
async function applyPreview(env, request, user) {
  let p = request.headers.get("X-Preview");
  try { if (p) p = decodeURIComponent(p); } catch { /* giữ nguyên */ }
  if (!p || user.role !== "Admin") return user;
  const [kind, val] = [p.slice(0, 2), p.slice(2)];
  const perms = await loadPerm(env);
  if (kind === "u:") {
    const t = perms.find((r) => r.recordId === val);
    if (t) return { ...t, preview: true, realName: user.name };
  } else if (kind === "r:") {
    // Xem trước theo vai trò = xem như một nhân viên THẬT đang giữ vai trò đó (đúng tên, phòng, phạm vi xem, quyền chi tiết).
    // Trước đây giữ tên/phòng của admin nên "Chỉ bản thân"/"Phòng ban" lọc theo dữ liệu của admin → sai.
    const same = perms.filter((r) => r.active && noAccent(r.role) === noAccent(val));
    const t = same.find((r) => r.openId !== user.openId) || same[0];
    if (t) return { ...t, preview: true, realName: user.name, previewNote: `vai trò ${val}, như ${t.name}` + (same.length > 1 ? ` (1 trong ${same.length} người)` : "") };
    if (ROLE_DEFAULT_SCOPE[val]) return { ...user, name: "(chưa có ai giữ vai trò này)", openId: "", dept: "", role: val, scope: ROLE_DEFAULT_SCOPE[val], viewNames: [], viewGroups: [], viewMods: [], canEdit: null, canDelete: null, preview: true, realName: user.name, previewNote: `vai trò ${val}, chưa có nhân viên nào` };
  }
  return user;
}

// ---------- API ----------
// ===== Cơ hội bán hàng: 3 bảng riêng (CH_TABLES), ghi kèm dòng hàng và lịch sử trao đổi =====
const CH_NONE = "Chưa kết nối dữ liệu Cơ hội bán hàng. Admin mở module Cơ hội bán hàng rồi bấm Tạo bảng.";
const CH_OFF = "Bạn chưa được cấp quyền xem Cơ hội bán hàng";
// Bảng vừa tạo ở máy chủ khác thì danh sách bảng ở đây còn cũ (giữ 5 phút) → đọc lại một lần trước khi báo chưa kết nối
async function chEnt(env, key) {
  const R = await resolveEnt(env, key);
  if (R || !tablesCache || Date.now() - tablesCache.at < 5000) return R;
  tablesCache = null;
  return resolveEnt(env, key);
}
async function chSet(env) {
  const C = await chEnt(env, "ch"), L = C && await chEnt(env, "chct"), H = L && await chEnt(env, "chls");
  if (!chOk(C, L, H)) throw err(404, CH_NONE);
  return { C, L, H };
}
const chOk = (C, L, H) => !!(C && L && H && C.map.ma && C.map.khach && C.map.giaidoan && L.map.so && H.map.so); // đủ bảng, đủ cột chính
// Giá trị app → cột Base. Cột lựa chọn ghi thẳng (giá trị đã kiểm ở trên), ô trống khi sửa = xóa giá trị cũ
function rawSet(R, o, creating) {
  const out = {};
  for (const [k, v] of Object.entries(o)) {
    const f = R.map[k], kd = f ? kindOf(f) : "ro";
    if (v === undefined || kd === "ro") continue;
    if (v === null || v === "" || (Array.isArray(v) && !v.length)) { if (!creating) out[f.name] = null; continue; }
    if (["num", "date", "datetime"].includes(kd)) { const n = Number(v); if (Number.isFinite(n)) out[f.name] = n; } else out[f.name] = kd === "link" || kd === "multi" ? [].concat(v).map(String) : String(v);
  }
  return out;
}
async function chWrite(env, R, id, f, stamp) {
  if (env.DEMO === "1") return demoWrite(R.table.id, id, { ...f, ...stamp });
  const w = await writeAudited(env, R, id, f, stamp);
  if (w.failed && w.failed.length) throw err(400, "Chưa ghi được cột: " + w.failed.map((x) => x.col).join(", "));
  return w.id;
}
const chGone = async (env, R, ids) => { if (!ids.length) return; if (env.DEMO === "1") ids.forEach((i) => demoDelete(R.table.id, i)); else await batchDelete(env, R.table.id, ids); };
// Các dòng của một phiếu (theo mã phiếu), đọc thẳng từ Base
async function chRows(env, R, code) {
  if (!code || !R.map.so) return [];
  const col = R.map.so.name; let items = [], pt = "";
  if (env.DEMO === "1") items = demoRecords(R.table.id).filter((r) => String(cell(r.fields[col]) || "") === code);
  else for (let i = 0; i < 4; i++) {
    const r = await searchRecords(env, R.table.id, { fieldNames: [...new Set(Object.values(R.map).map((f) => f.name))], filter: { conjunction: "and", conditions: [{ field_name: col, operator: "is", value: [code] }] }, pageToken: pt });
    items.push(...r.items); if (!r.hasMore) break; pt = r.pageToken;
  }
  return items.map((x) => shapeEnt(R, x));
}
const chLines = async (env, L, code) => (await chRows(env, L, code)).filter((r) => !r.v.loai || r.v.loai === CH_DOC[0]).sort((a, b) => (a.v.thutu || 0) - (b.v.thutu || 0)).map((r) => ({ id: r.id, ...r.v }));
const chLogs = async (env, H, code) => (await chRows(env, H, code)).sort((a, b) => (b.v.ngay || 0) - (a.v.ngay || 0)).map((r) => ({ id: r.id, ...r.v }));
// Một cơ hội (kiểm quyền xem)
async function chGet(env, C, id, acc) {
  const rec = env.DEMO === "1" ? demoRecords(C.table.id).find((r) => r.record_id === id) : await getRecord(env, C.table.id, id).catch(() => new Promise((r) => setTimeout(r, 700)).then(() => getRecord(env, C.table.id, id)).catch(() => null)); // vừa ghi xong Lark có thể trả chậm: đọc lại một lần
  if (!rec) throw err(404, "Không thấy cơ hội này, có thể đã bị xóa");
  if (!acc.full) await ensureKhOwn(env).catch(() => null);
  const row = (await fillLinks(env, C, [rec], [shapeEnt(C, rec)]))[0];
  if (!entVisible(acc, C.def, row)) throw err(403, "Bạn không có quyền xem cơ hội này");
  return { row, khId: deepLinkIds(rec.fields[C.map.khach.name])[0] || "", nvId: C.map.nvkd ? deepLinkIds(rec.fields[C.map.nvkd.name])[0] || "" : "" };
}
async function chFull(env, S, id, acc) {
  const g = await chGet(env, S.C, id, acc), code = g.row.v.ma || "";
  const [lines, logs] = await Promise.all([chLines(env, S.L, code), chLogs(env, S.H, code)]);
  return { id, row: scrub(acc, g.row), khId: g.khId, nvId: g.nvId, lines, logs };
}
// Dòng hàng người dùng nhập: bỏ dòng trống, app tự tính thành tiền
function chClean(list) {
  const out = [];
  (Array.isArray(list) ? list : []).slice(0, 200).forEach((x, i) => {
    const s = (k, n = 200) => String(x[k] == null ? "" : x[k]).replace(/\s+/g, " ").trim().slice(0, n);
    const num = (k, lb) => { const t = s(k); if (!t) return 0; const n = Number(t); if (!Number.isFinite(n) || n < 0) throw err(400, `Dòng hàng ${i + 1}: ${lb} không hợp lệ`); return n; };
    const r = { id: s("id"), nhomsp: s("nhomsp"), sp: s("sp"), size: s("size"), kieu: CH_KIND.includes(x.kieu) ? x.kieu : "", sl: num("sl", "số lượng"), gia: num("gia", "đơn giá"), ghichu: s("ghichu", 500) };
    if (!r.nhomsp && !r.sp && !r.size && !r.sl && !r.gia && !r.ghichu) return;
    if (!r.nhomsp && !r.sp) throw err(400, `Dòng hàng ${i + 1}: cần nhập Nhóm sản phẩm hoặc Sản phẩm`);
    r.tien = Math.round(r.sl * r.gia); out.push(r);
  });
  return out;
}
const chSum = (l) => { const n = l.map((x) => [x.sp || x.nhomsp, x.size].filter(Boolean).join(" ")); return { hang: n.slice(0, 6).join("; ") + (n.length > 6 ? ` và ${n.length - 6} mặt hàng khác` : ""), tongsl: l.reduce((a, x) => a + x.sl, 0) || null, tongtien: l.reduce((a, x) => a + x.tien, 0) || null }; };
const chLineSet = (L, code, x, i, creating) => rawSet(L, { so: code, loai: CH_DOC[0], thutu: i + 1, nhomsp: x.nhomsp, sp: x.sp, size: x.size, kieu: x.kieu, sl: x.sl || null, gia: x.gia || null, tien: x.tien || null, ghichu: x.ghichu }, creating);
async function chAddLines(env, L, sets) { if (!sets.length) return; if (env.DEMO === "1") sets.forEach((f) => demoWrite(L.table.id, null, f)); else await batchCreate(env, L.table.id, sets); }
// Lưu lại danh sách hàng: dòng còn giữ thì sửa, dòng mới thì thêm, dòng đã bỏ thì xóa
async function chSaveLines(env, L, code, lines) {
  const old = await chLines(env, L, code), keep = new Set(lines.map((x) => x.id).filter((i) => old.some((o) => o.id === i)));
  const upd = [], add = [];
  lines.forEach((x, i) => { if (keep.has(x.id)) upd.push({ id: x.id, fields: chLineSet(L, code, x, i, false) }); else add.push(chLineSet(L, code, x, i, true)); });
  await chAddLines(env, L, add);
  if (upd.length) { if (env.DEMO === "1") upd.forEach((u) => demoWrite(L.table.id, u.id, u.fields)); else await batchUpdate(env, L.table.id, upd); }
  await chGone(env, L, old.filter((o) => !keep.has(o.id)).map((o) => o.id));
}
// Mã cơ hội lấy theo cột STT do Lark tự tăng → hai người bấm Lưu cùng lúc cũng không trùng mã
async function chCode(env, C, id) {
  let n = "";
  if (C.map.stt) { const rec = env.DEMO === "1" ? demoRecords(C.table.id).find((r) => r.record_id === id) : await getRecord(env, C.table.id, id).catch(() => null); n = (String(cell(rec && rec.fields[C.map.stt.name]) || "").match(/\d+/) || [""])[0]; }
  return "CH-" + (n ? n.padStart(4, "0") : Date.now().toString(36).toUpperCase());
}
async function chLog(env, H, code, user, x) {
  const f = rawSet(H, { so: code, ngay: x.ngay || Date.now(), hinhthuc: x.hinhthuc, noidung: x.noidung, giaidoan: x.giaidoan, hentiep: x.hentiep, viechen: x.viechen, nguoi: user.name || "" }, true), stamp = {};
  stampAudit(H.fields, stamp, user, true);
  await chWrite(env, H, null, f, stamp);
  return Object.fromEntries(Object.entries({ id: "", so: code, ngay: x.ngay || Date.now(), hinhthuc: x.hinhthuc, noidung: x.noidung, giaidoan: x.giaidoan, hentiep: x.hentiep, viechen: x.viechen, nguoi: user.name || "" }).filter(([, y]) => y != null && y !== ""));
}
const chPut = (d, n) => { if (n && !d.logs.some((z) => z.noidung === n.noidung && Math.abs((z.ngay || 0) - n.ngay) < 60_000)) d.logs = [n, ...d.logs].sort((a, b) => (b.ngay || 0) - (a.ngay || 0)); return d; };
// Sau khi ghi: bỏ bản lưu tạm để danh sách, Khách hàng 360 và nhắc hẹn đọc lại số mới
async function chBump(env, C, user) {
  HIST.delete(C.table.id);
  const c = CC(); if (!c || env.DEMO === "1") return;
  try {
    await rawDropAll(env, C); rawTouch(env, C);
    await c.delete(new Request("https://cache.local/mycus2/" + encodeURIComponent(noAccent(user.name || "")) + "/" + new Date().toISOString().slice(0, 10)));
  } catch { /* bỏ qua: bản lưu tạm tự hết hạn sau 3 phút */ }
}
const chDay = (v, lb) => { if (v == null || v === "") return null; const n = typeof v === "number" ? v : Date.parse(v); if (!Number.isFinite(n)) throw err(400, `${lb} không hợp lệ`); return n; };
const chPick = (C, k, base, v) => { const s = String(v == null ? "" : v).trim(); if (!s) return null; const o = [...((C.map[k] && C.map[k].options) || []), ...base].find((x) => normOpt(x) === normOpt(s)); if (!o) throw err(400, `Giá trị "${s}" không có trong danh sách`); return o; };
// Các ô của phiếu cơ hội (thêm và sửa dùng chung). cur = null khi thêm mới
async function chFields(env, C, user, acc, x, cur) {
  const out = {}, s = (k, n = 1000) => String(x[k] == null ? "" : x[k]).trim().slice(0, n);
  let krow = null;
  if (!cur || ("khach" in x && String([].concat(x.khach)[0] || "") !== cur.khId)) {
    const kid = String([].concat(x.khach == null ? "" : x.khach)[0] || "");
    if (!/^rec[A-Za-z0-9]+$|^tbl_\w+_r\d+$/.test(kid)) throw err(400, "Cần chọn Khách hàng từ danh sách gợi ý");
    const K = await resolveEnt(env, "kh"); if (!K) throw err(404, "Chưa thấy bảng Khách hàng đại diện");
    krow = await khRowFor(env, K, kid, acc);
    out.khach = kindOf(C.map.khach) === "link" ? [kid] : krow.v.ten || "";
  }
  // NVKD: Admin, SA, Trưởng phòng được chọn; để trống = NVKD đang phụ trách khách; nhân viên tự lên cơ hội thì là chính mình
  const pick = [...PRIV, "Trưởng phòng"].includes(user.role), nv = pick && x.nvkd ? String([].concat(x.nvkd)[0]) : "";
  if (nv || !cur) {
    if (nv) await checkAssign(env, C, user, { nvkd: [nv] });
    const own = pick && krow ? (krow.c || [])[0] || "" : "", ix = STAFF_IX;
    const same = (ix && ix.byName.get(nrm(user.name))) || []; // tài khoản chưa nối hồ sơ: theo họ tên nếu không trùng ai
    const st = ix && ((nv && ix.byId.get(nv)) || (own && (own[0] === "#" ? ix.byId.get(own.slice(1)) : ix.byCode.get(nrm(own)))) || (user.staffId && ix.byId.get(user.staffId)) || (same.length === 1 && same[0])) || null;
    if (nv && !st) throw err(400, "Không thấy NVKD đã chọn trong Hồ sơ nhân sự");
    if (!st && !acc.full) throw err(400, "Tài khoản của bạn chưa nối với Hồ sơ nhân sự nên chưa ghi được NVKD phụ trách. Nhờ Admin nối trong mục Phân quyền.");
    if (st) { out.nvkd = kindOf(C.map.nvkd || {}) === "link" ? [st.id] : st.name; out.nhom = st.dept || user.staffDept || ""; }
  }
  if ("nguon" in x) out.nguon = chPick(C, "nguon", CH_SRC, x.nguon);
  if ("ngaychot" in x) out.ngaychot = chDay(x.ngaychot, "Ngày dự kiến chốt");
  if ("hentiep" in x) out.hentiep = chDay(x.hentiep, "Ngày hẹn tiếp");
  if ("viechen" in x) out.viechen = s("viechen", 300);
  if ("ghichu" in x) out.ghichu = s("ghichu", 2000);
  if (!cur && x.phieu) out.phieu = s("phieu", 120);
  return out;
}
// Đổi giai đoạn: Không chốt phải có lý do; Chốt / Không chốt thì ghi ngày kết thúc; mở lại thì xóa ngày và lý do
function chStage(C, x, cur) {
  const g = String(x.giaidoan || "").trim(), old = cur.giaidoan || CH_STAGES[0];
  if (!g || (g === old && !("lydo" in x))) return null;
  if (!CH_STAGES.includes(g)) throw err(400, "Giai đoạn không hợp lệ");
  const out = { giaidoan: g };
  if (g === "Không chốt") { out.lydo = chPick(C, "lydo", CH_WHY, x.lydo || cur.lydo); if (!out.lydo) throw err(400, "Cần chọn lý do không chốt"); } else out.lydo = null;
  if (CH_OPEN.includes(g)) out.ngayxong = null; else { if (g !== old) out.ngayxong = Date.now(); out.hentiep = null; out.viechen = null; }
  return { set: out, moved: g !== old, text: `${old} → ${g}` + (out.lydo ? ` (lý do: ${out.lydo})` : "") };
}
// ---- Kết nối dữ liệu: xem tình trạng 3 bảng, tạo bảng / cột còn thiếu (chỉ Admin bấm) ----
async function chStatus(env) {
  tablesCache = null;
  const kt = await resolveTable(env, { key: "kh", alias: ENTITIES.kh.mapKey, match: ENTITIES.kh.tableMatch }), st = await resolveTable(env, STAFF_TABLE), x = { kh: kt ? kt.id : "", staff: st ? st.id : "" }, out = [];
  for (const t of CH_TABLES) {
    const d = ENTITIES[t.key], tb = await resolveTable(env, { key: t.key, alias: d.mapKey, match: d.tableMatch }), cols = t.cols(x); let lack = [];
    if (tb) { fieldsCache.delete(tb.id); const fl = await fieldsOf(env, tb.id); lack = cols.filter(([k, name]) => !fl.some((f) => noAccent(f.name) === noAccent(name) || d.fields.find((y) => y.k === k).al.some((al) => new RegExp(al).test(noAccent(f.name))))); }
    out.push({ key: t.key, name: t.name, what: t.what, table: tb ? tb.name : "", id: tb ? tb.id : "", lack, cols });
  }
  return { kh: kt ? kt.name : "", staff: st ? st.name : "", list: out };
}
const chCol = ([, field_name, type, property]) => (property ? { field_name, type, property } : { field_name, type });
async function chCreate(env) {
  const s = await chStatus(env), done = [], fail = [];
  if (!s.kh) throw err(400, "Chưa thấy bảng Khách hàng đại diện trong Base nên chưa tạo được");
  const why = (e) => (/91403|1254302|1254304|forbidden|permission/i.test(e.message) ? "Ứng dụng chưa có quyền sửa Base. Mở Base → … → Thêm ứng dụng, cho quyền Có thể chỉnh sửa, rồi bấm lại. " : "") + "(" + e.message + ")";
  for (const t of s.list) {
    if (!t.id) {
      try {
        if (env.DEMO === "1") demoAddTable(t.name, t.cols.map(chCol));
        else {
          try { await createTable(env, t.name, t.cols.map(chCol)); }
          catch (e) { // Lark từ chối tạo kèm cột liên kết / số tự tăng: tạo bảng với cột thường trước, thêm các cột đó sau
            if (/91403|1254302|1254304|125429[01]|forbidden|permission/i.test(e.message)) throw e;
            const hard = (c) => c[2] === 18 || c[2] === 1005, tid = await createTable(env, t.name, t.cols.filter((c) => !hard(c)).map(chCol));
            for (const c of t.cols.filter(hard)) try { await createField(env, tid, chCol(c)); } catch (e2) { fail.push(`${t.name}, cột ${c[1]}: ${why(e2)}`); }
          }
        }
        done.push("Bảng " + t.name);
      } catch (e) { fail.push(`${t.name}: ${why(e)}`); }
      continue;
    }
    for (const c of t.lack) try { if (env.DEMO === "1") demoFields(t.id).push(demoCol(chCol(c))); else await createField(env, t.id, chCol(c)); done.push(`Cột ${c[1]} (${t.table})`); } catch (e) { fail.push(`${t.table}, cột ${c[1]}: ${why(e)}`); }
  }
  tablesCache = null; for (const k of [...entCache.keys()]) if (/^ch(ct|ls)?\|/.test(k)) entCache.delete(k);
  return { done, fail };
}

async function api(env, request, url, user) {
  const path = url.pathname, method = request.method, old0 = OLDN; // OLDN !== old0: yêu cầu này có dùng bản lưu cũ
  let m;
  const isJson = (request.headers.get("Content-Type") || "").includes("json");
  const body = ["POST", "PATCH", "PUT"].includes(method) && isJson ? await request.json().catch(() => ({})) : {};
  const admin = user.role === "Admin";
  if (user.preview && method !== "GET") throw err(403, "Đang ở chế độ xem trước, không ghi được dữ liệu");
  // Gắn Mã NV / Phòng theo Hồ sơ nhân sự (dòng Phân quyền đã nối) để phân quyền theo người trong hồ sơ
  await loadStaff(env).catch(() => null);
  if (STAFF_IX) {
    const me = user.staffId && STAFF_IX.byId.get(user.staffId);
    user = { ...user, staffCode: me ? staffKey(me) : "", staffDept: me ? me.dept : "",
      viewCodes: (user.viewNames || []).map((n) => { const a = STAFF_IX.byName.get(nrm(n)) || (STAFF_IX.byCode.get(nrm(n)) ? [STAFF_IX.byCode.get(nrm(n))] : []); return a.length === 1 ? staffKey(a[0]) : ""; }).filter(Boolean) };
  }
  const acc = access(user);
  const canWrite = admin || (user.canEdit != null ? user.canEdit : user.role !== "Chỉ xem");
  const canDelete = admin || user.canDelete === true;
  // Quyền sửa theo module ("Sửa module" trong Phân quyền): bảng ent thuộc module nào thì theo module đó
  const canEditMod = (m) => canWrite && modEditable(user, m);
  const canEditEnt = (ent) => canEditMod(modOfEnt(ent));
  // Quyền thêm dữ liệu mới theo module ("Thêm module" trong Phân quyền), tách riêng với quyền sửa
  const canAddMod = (m) => canWrite && modAddable(user, m);
  const canAddEnt = (ent) => canAddMod(modOfEnt(ent));
  const NO_EDIT = "Bạn chỉ có quyền xem ở mục này";
  const NO_ADD = "Bạn chưa được cấp quyền thêm dữ liệu mới ở mục này";

  if (path === "/api/boot") {
    const perms = admin ? await loadPerm(env) : [];
    return json({
      user: { avatar: user.preview ? "" : (() => { try { const a = decodeURIComponent(getCookie(request, "crm_av") || ""); return /^https:\/\//.test(a) && a.length < 1000 ? a : ""; } catch { return ""; } })(), name: user.name, role: user.role, dept: user.dept, scope: user.scope, org: user.org, openId: user.openId, mainOrg: !user.org || user.org === MAIN_ORG }, // mainOrg: mã Lark ghi được vào cột Người của Base chính
      groups: GROUPS.filter((g) => !g.admin || admin),
      modules: modulesFor(user).map(({ key, group, title, icon, type, ents, parent, tabs, def }) => ({ key, group, title, icon, type, ents, parent, tabs, def })),
      canWrite: canWrite && !user.preview, canDelete: canDelete && !user.preview,
      editMods: modulesFor(user).filter((m) => canEditMod(m)).map((m) => m.key), // module được sửa
      addMods: user.preview ? [] : modulesFor(user).filter((m) => canAddMod(m)).map((m) => m.key), // module được thêm dữ liệu mới
      pendingUsers: admin ? perms.filter((p) => p.status === "Chờ duyệt").length : 0,
      colWarn: admin ? [...AUDIT_FAIL].map(([table, err]) => ({ table, err })) : [], // bảng không tự tạo được 4 cột tạo / sửa
      demo: env.DEMO === "1", ver: VER,
      preview: user.preview ? { name: user.name, role: user.role, dept: user.dept, scope: user.scope || ROLE_DEFAULT_SCOPE[user.role] || "", note: user.previewNote || "" } : null,
    });
  }
  // Tên + phòng/nhóm của nhân sự (cho báo cáo theo phòng ban). Không trả thông tin khác.
  if (path === "/api/staff") {
    // Nhóm của nhân viên = cột Nhóm KD trong Hồ sơ nhân sự (tra theo họ tên và tên Lark); người chỉ có ở Phân quyền thì theo Phân quyền
    const out = new Map();
    try { for (const s of (await loadStaff(env)).rows) { if (s.quit || !s.dept) continue; for (const n of [s.name, s.larkName]) if (n && !out.has(noAccent(n))) out.set(noAccent(n), { name: n, dept: s.dept }); } } catch { /* không có hồ sơ thì theo Phân quyền */ }
    for (const p of await loadPerm(env)) if (p.active && p.name && !out.has(noAccent(p.name))) out.set(noAccent(p.name), { name: p.name, dept: p.staffDept || p.dept || "" });
    return json({ staff: [...out.values()] });
  }
  if (path === "/api/mtnhom") {
    if (!modAllowed(user, moduleByKey("muctieu"))) throw err(403, "Bạn chưa được cấp quyền xem mục này");
    const d = await mtNhom(env, user, acc, url.searchParams.get("fresh") === "1");
    if (d.missing && !d.lack && admin) d.tables = (await tables(env)).map((t) => t.name);
    return json(d);
  }
  if (path === "/api/preview-options") {
    if (!admin && !user.preview) throw err(403, "Không đủ quyền");
    const act = (await loadPerm(env)).filter((p) => p.active);
    // Vai trò lấy từ bảng Phân quyền (đúng tên đang dùng), kèm số người; thêm các vai trò mặc định chưa ai giữ
    const rc = new Map();
    for (const p of act) if (p.role) rc.set(p.role, (rc.get(p.role) || 0) + 1);
    for (const r of Object.keys(ROLE_DEFAULT_SCOPE)) if (![...rc.keys()].some((x) => noAccent(x) === noAccent(r))) rc.set(r, 0);
    return json({
      users: act.map((p) => ({ id: p.recordId, name: p.name, role: p.role, dept: p.dept, scope: p.scope })),
      roles: [...rc].map(([name, n]) => ({ name, n })),
    });
  }

  if (path === "/api/dashboard") {
    const ck = new Request("https://cache.local/dash2/" + (acc.full ? "f" : "n") + (admin ? "a" : "u") + "/" + DASH_KEYS.filter((k) => { const md = moduleByKey(k); return md && modAllowed(user, md); }).join(",")), cc = typeof caches !== "undefined" ? caches.default : null;
    if (cc && env.DEMO !== "1") { const hit = await cc.match(ck); if (hit) return new Response(hit.body, { headers: { "Content-Type": "application/json; charset=utf-8" } }); }
    // Admin/SA: tổng cả bảng. Người khác: app đếm từng trang theo phạm vi xem (NVKD phụ trách / người tạo phiếu / nhóm) qua /api/dashcount
    const cards = (await Promise.all(DASH_KEYS.map(async (k) => {
      const mod = moduleByKey(k);
      if (!mod || !modAllowed(user, mod)) return null;
      let n = null;
      try {
        const t = await resolveTable(env, { key: mod.ents ? mod.ents[0] : mod.key, alias: mod.key, match: mod.match });
        if (!t) return { key: k, title: mod.title.replace(/^[\d.\s]+/, ""), count: null };
        if (acc.full) {
          if (env.DEMO === "1") n = demoRecords(t.id).length;
          else n = (await listRecords(env, t.id, "", 1)).total ?? null;
        }
      } catch { n = null; }
      return { key: k, title: mod.title.replace(/^[\d.\s]+/, ""), count: n, lazy: !acc.full };
    }))).filter(Boolean);
    const out = { cards, pendingUsers: admin ? (await loadPerm(env)).filter((p) => p.status === "Chờ duyệt").length : 0 };
    if (cc && env.DEMO !== "1") bg(cc.put(ck, new Response(JSON.stringify(out), { headers: { "Content-Type": "application/json", "Cache-Control": "max-age=120" } })));
    return json(out);
  }

  // Tổng quan (người không xem toàn bộ): đếm 1 trang của một mục theo phạm vi xem — phiếu mình là NVKD phụ trách / mình tạo (Mã NV tạo),
  // Trưởng phòng thêm nhân viên cùng Nhóm KD. Mỗi lượt gọi chỉ 1 trang (giống tải danh sách) để không quá giới hạn xử lý của Cloudflare
  if (path === "/api/dashcount" && method === "GET") {
    const k = url.searchParams.get("k") || "", pt = url.searchParams.get("pt") || "";
    const mod = DASH_KEYS.includes(k) ? moduleByKey(k) : null;
    if (!mod) throw err(404, "Không có mục này");
    if (!modAllowed(user, mod)) throw err(403, "Bạn chưa được cấp quyền xem mục này");
    if (mod.ents) {
      const R = await resolveEnt(env, mod.ents[0]);
      if (!R) return json({ n: 0, next: "" });
      const r = await rawPage(env, R, pt, false, true);
      if (!acc.full && R.key !== "kh" && R.map.khach) await ensureKhOwn(env, true).catch(() => null);
      const rows = await fillLinks(env, R, r.items, r.items.map((x) => shapeEnt(R, x)));
      const n = rows.filter((x) => entVisible(acc, R.def, x) && !(R.key === "kh" && x.v.thuhoi && !admin)).length;
      return json({ n, next: r.hasMore ? r.pageToken : "" });
    }
    const t = await resolveTable(env, mod);
    if (!t) return json({ n: 0, next: "" });
    const fields = await fieldsOf(env, t.id);
    const ownerF = fields.find((f) => OWNER_RE.test(noAccent(f.name)) && [1, 11, 3, 18, 21].includes(f.type));
    const deptF = fields.find((f) => DEPT_RE.test(noAccent(f.name)) && [1, 3].includes(f.type));
    const codeF = fields.find((f) => AUDIT_COLS[0].re.test(noAccent(f.name)));
    const vis = (rec) => {
      if (acc.full) return true;
      const fl = rec.fields || {};
      if (codeF && acc.codes.length && acc.codes.includes(String(cell(fl[codeF.name]) || "").trim())) return true; // mình (hoặc người được xem thêm) tạo phiếu
      if (deptF && acc.groups.length && acc.groups.includes(noAccent(cell(fl[deptF.name])))) return true;
      if (!ownerF) return false;
      const v = noAccent(cell(fl[ownerF.name]));
      return !!v && acc.names.some((nm) => v.includes(nm));
    };
    const r = env.DEMO === "1" ? { items: demoRecords(t.id), hasMore: false, pageToken: "" } : await listRecords(env, t.id, pt, 500);
    return json({ n: r.items.filter(vis).length, next: r.hasMore ? r.pageToken : "" });
  }

  // Ai đang ở khách / vừa check-out (theo phạm vi xem của người dùng): dùng cho Tổng quan và tab Thu thập
  if (path === "/api/presence" && method === "GET") {
    try {
      const R = await resolveEnt(env, "ttin");
      if (!R || !R.map.gpsin || env.DEMO === "1") return json({ open: [], recent: [], ready: !!(R && R.map.gpsin) });
      const names = [...new Set(Object.values(R.map).map((f) => f.name))], gname = R.map.gpsin.name;
      // Dùng chung 1 bản cho mọi người (60 giây; check-in / check-out qua app làm mới ngay), lọc theo quyền RIÊNG từng người mỗi lần
      const answer = (B) => {
        const now = Date.now(), me = noAccent(user.name || ""), only = url.searchParams.get("mine") === "1", rows = B.rows.filter((x) => entVisible(acc, R.def, x) && (!only || (!!me && noAccent(String(x.v.nvapp || x.v.nguoinhap || x.v.nv || "")) === me) || (!!acc.code && (x.c || []).includes(acc.code))));
        const open = rows.filter((x) => !x.v.ra && now - (x.v.vao || 0) < 3 * 864e5).sort((a, b) => (b.v.vao || 0) - (a.v.vao || 0)).slice(0, 60);
        const recent = only ? [] : rows.filter((x) => x.v.ra && now - x.v.ra < 864e5).sort((a, b) => b.v.ra - a.v.ra).slice(0, 40);
        const shape = (x) => { const o = B.ex[x.id] || {}, nv = String(x.v.nvapp || x.v.nguoinhap || x.v.nv || ""); return { id: x.id, plan: o.plan || "", ma: x.v.ma, nv, mine: (!!me && noAccent(nv) === me) || (!!acc.code && (x.c || []).includes(acc.code)), khach: x.v.khach || "", tinh: x.v.tinh || "", diachi: (o.kid && B.addr[o.kid]) || "", vao: x.v.vao, ra: x.v.ra, gpsin: x.v.gpsin, gpsout: x.v.gpsout, row: scrub(acc, x) }; };
        return json({ ready: true, open: open.map(shape), recent: recent.map(shape), at: B.at });
      };
      const mineOnly = url.searchParams.get("mine") === "1", hit = url.searchParams.get("fresh") === "1" ? null : await tabGet(env, "presence", R.table.id, "ttin");
      if (hit && !acc.full && R.map.khach) await ensureKhOwn(env, true).catch(() => null); // dùng bản lưu: vẫn cần biết ai phụ trách khách để lọc đúng quyền
      if (hit && Date.now() - hit.at < 60_000) return answer(hit);
      const read = async () => {
      let items = [], pt = "";
      try {
        const conds = [{ field_name: gname, operator: "isNotEmpty", value: [] }];
        if (R.map.vao) conds.push({ field_name: R.map.vao.name, operator: "isGreater", value: ["ExactDate", String(Date.now() - 3 * 864e5)] });
        for (let i = 0; i < 3; i++) {
          const r = await searchRecords(env, R.table.id, { fieldNames: names, filter: { conjunction: "and", conditions: conds }, pageToken: pt, pageSize: 200 });
          items.push(...r.items); if (!r.hasMore) break; pt = r.pageToken;
        }
      } catch {
        items = []; pt = "";
        for (let i = 0; i < 4; i++) { const r = await rawPage(env, R, pt, true); items.push(...r.items.filter((x) => x.fields && x.fields[gname])); if (!r.hasMore) break; pt = r.pageToken; }
      }
      return items; };
      // ?mine=1 (Việc của tôi / nút Check-in, Check-out): chỉ phiếu đang mở của chính mình → bỏ bớt dòng trước khi tra tên liên kết, không đọc địa chỉ
      if (mineOnly) {
        const me0 = noAccent(user.name || ""), t0 = Date.now(), items = await read();
        const sh = items.map((x) => [x, shapeEnt(R, x)]).filter(([, s]) => s.v.gpsin && !s.v.ra && t0 - (s.v.vao || 0) < 3 * 864e5 && ((!!me0 && noAccent(String(s.v.nvapp || s.v.nguoinhap || s.v.nv || "")) === me0) || (!!acc.code && (s.c || []).includes(acc.code))));
        const rs = await fillLinks(env, R, sh.map((x) => x[0]), sh.map((x) => x[1]));
        const byId0 = new Map(sh.map(([x]) => [x.record_id, x]));
        const planOf = (id) => { let p = ""; const w = (y) => { if (!y || p) return; if (Array.isArray(y)) return y.forEach(w); if (typeof y === "object" && y.link_record_ids) p = y.link_record_ids[0] || ""; }; if (R.map.kehoach) w(byId0.get(id).fields[R.map.kehoach.name]); return p; };
        return json({ ready: true, open: rs.map((x) => ({ id: x.id, plan: planOf(x.id), ma: x.v.ma, nv: String(x.v.nvapp || x.v.nguoinhap || x.v.nv || ""), mine: true, khach: x.v.khach || "", tinh: x.v.tinh || "", vao: x.v.vao, ra: x.v.ra, gpsin: x.v.gpsin, row: scrub(acc, x) })), recent: [] });
      }
      // Bản dùng chung: mọi phiếu có GPS đang mở (3 ngày) / vừa check-out (24 giờ), CHƯA lọc quyền (lọc trong answer)
      const build = async () => {
      const now = Date.now(), items = await read(), byId = new Map(items.map((x) => [x.record_id, x]));
      const keep = (await fillLinks(env, R, items, items.map((x) => shapeEnt(R, x)))).filter((x) => x.v.gpsin && ((!x.v.ra && now - (x.v.vao || 0) < 3 * 864e5) || (x.v.ra && now - x.v.ra < 864e5)));
      const linkOf = (y) => { let id = ""; const w = (z) => { if (!z || id) return; if (Array.isArray(z)) return z.forEach(w); if (typeof z === "object" && z.link_record_ids) id = z.link_record_ids[0] || ""; }; w(y); return id; };
      const ex = {};
      for (const x of keep) { const raw = byId.get(x.id); ex[x.id] = { kid: R.map.khach ? linkOf(raw.fields[R.map.khach.name]) : "", plan: R.map.kehoach ? linkOf(raw.fields[R.map.kehoach.name]) : "" }; }
      // địa chỉ khách hàng (đọc theo mã liên kết, tối đa 100 khách = 1 lệnh Lark)
      const addr = {}, K = await resolveEnt(env, "kh");
      if (K && R.map.khach && R.map.khach.linkTable === K.table.id) {
        const kids = [...new Set(Object.values(ex).map((o) => o.kid).filter(Boolean))].slice(0, 100);
        if (kids.length) { try { for (const rec of await batchGetRecords(env, K.table.id, kids)) { const s = shapeEnt(K, rec); addr[rec.record_id] = s.v.diachi_moi || s.v.tinh || ""; } } catch { /* thiếu địa chỉ thì bỏ qua */ } }
      }
      const B = { at: now, rows: keep, ex, addr };
      tabPut(env, "presence", R.table.id, B);
      return B; };
      if (hit) { OLDN++; if (Date.now() - PRES_AT > 20_000) { PRES_AT = Date.now(); bg(build()); } return answer(hit); } // bản dưới 15 phút: hiện ngay, tính lại ở nền
      return answer(await build());
    } catch (e) { return json({ open: [], recent: [], error: e.message }); }
  }

  // Cấu hình hiển thị (chỉ Admin): cột thêm của 4 bảng chính + mọi bảng khác trong Base (bật lên menu, ẩn cột)
  if (path === "/api/display-config") {
    if (!admin) throw err(403, "Chỉ Admin được cấu hình hiển thị");
    const ENTS = ["kh", "pn", "ttkh", "ttin", "tele"];
    if (method === "GET") {
      const cfgAll = await loadCfg(env, true);
            const out = [];
      for (const key of ENTS) {
        const R = await resolveEnt(env, key);
        if (!R) { out.push({ key, title: ENTITIES[key].title, missing: true, columns: [] }); continue; }
        const core = new Set(Object.entries(R.map).filter(([k]) => !k.startsWith("x_")).map(([, f]) => f.id));
        const columns = R.fields.filter((f) => !core.has(f.id) && !/^(nguoi|thoi gian) (nhap|sua)( \(app\))?$/.test(noAccent(f.name)))
          .map((f) => ({ name: f.name, type: f.type, kind: kindOf(f), cfg: cfgAll.find((c) => c.ent === key && c.col === f.name) || null }));
        out.push({ key, title: ENTITIES[key].title, table: R.table.name, columns });
      }
      return json({ entities: out, hasTable: env.DEMO === "1" || !!(await cfgTable(env, false)) });
    }
    if (method === "POST") {
      const ent = String(body.ent || ""), col = String(body.col || "");
      if (!ENTS.includes(ent) || !col) throw err(400, "Thiếu thông tin");
      let rec;
      {
        const R = await resolveEnt(env, ent);
        if (!R || !R.fields.some((f) => f.name === col)) throw err(404, "Không thấy cột này trong Base");
        rec = { ent, col, label: String(body.label || "").trim().slice(0, 80), detail: !!body.detail, list: !!body.list, order: Number(body.order) || 0, raw: body.detail ? "Có" : "Không" };
      }
      if (env.DEMO === "1") {
        const o = { ...rec, hide: rec.raw === "Ẩn" };
        const i = cfgDemo.findIndex((c) => c.ent === ent && c.col === col);
        if (i >= 0) cfgDemo[i] = { ...cfgDemo[i], ...o }; else cfgDemo.push({ id: "c" + (cfgDemo.length + 1), ...o });
      } else {
        const t = await cfgTable(env, true);
        if (!t) throw err(500, "Không tạo được bảng cấu hình");
        fieldsCache.delete(t.id);
        const ex = (await loadCfg(env, true)).find((c) => c.ent === ent && c.col === col);
        const f = { "Bảng": ent, "Cột": col, "Nhãn": rec.label, "Chi tiết": rec.raw, "Danh sách": rec.list ? "Có" : "Không", "Thứ tự": rec.order };
        if (ex) await updateRecord(env, t.id, ex.id, f); else await createRecord(env, t.id, f);
      }
      cfgCache = null; entCache.clear();
      bg(logAct(env, user, "Cấu hình hiển thị", ent, col, rec.raw));
      return json({ ok: true });
    }
  }
  if (path === "/api/avatars") { const a = await staffAvatars(env); return json({ avatars: a, warn: admin ? avWarn : undefined }); }

  // Khách hàng pháp nhân thuộc một khách hàng đại diện (theo cột liên kết trong bảng pháp nhân)
  // Thu hồi khách hàng: đánh dấu cột "Thu hồi" + ghi cột "Nguyên nhân thu hồi"; khách thu hồi không tính vào tổng, không hiện để chọn, chỉ Admin còn thấy.
  // Người có quyền Sửa ở Khách hàng 360 được thu hồi khách mình xem được (bắt buộc nhập nguyên nhân); Bỏ thu hồi: chỉ Admin
  if ((m = path.match(/^\/api\/e\/kh\/([^/]+)\/recall$/)) && method === "POST") {
    if (!body.on && !admin) throw err(403, "Chỉ Admin được bỏ thu hồi khách hàng");
    if (!canEditEnt("kh")) throw err(403, NO_EDIT);
    const K = await resolveEnt(env, "kh");
    if (!K || !K.map.thuhoi) throw err(400, "Bảng khách hàng đại diện chưa có cột \"Thu hồi\" (kiểu Hộp kiểm). Thêm cột này trong Base rồi thử lại.");
    if (kindOf(K.map.thuhoi) !== "bool") throw err(400, `Cột "${K.map.thuhoi.name}" cần là kiểu Hộp kiểm (checkbox)`);
    const on = !!body.on, reason = String(body.reason || "").trim().slice(0, 2000);
    const krow = await khRowFor(env, K, m[1], acc); // không xem được khách này thì không thu hồi được
    const f = { [K.map.thuhoi.name]: on };
    if (on) {
      if (!reason) throw err(400, "Cần nhập nguyên nhân thu hồi");
      const rf = K.map.lydothuhoi;
      if (!rf || kindOf(rf) === "ro") throw err(400, "Bảng khách hàng đại diện chưa có cột \"Nguyên nhân thu hồi\" ghi được. Thêm cột Văn bản tên này trong Base rồi thử lại.");
      const rv = toLark(rf, kindOf(rf) === "multi" ? [reason] : reason);
      if (rv === undefined || rv === null) throw err(400, `Cột "${rf.name}" cần là kiểu Văn bản hoặc Tùy chọn`);
      f[rf.name] = rv;
    }
    const stamp = {}; stampAudit(K.fields, stamp, user, false);
    await tabBump(env);
    if (env.DEMO === "1") demoWrite(K.table.id, m[1], { ...f, ...stamp });
    else {
      const w = await writeAudited(env, K, m[1], f, stamp);
      if (w.failed.length) throw err(400, "Đã đánh dấu thu hồi nhưng chưa ghi được nguyên nhân: " + w.failed[0].msg);
      await rawDrop(env, K, m[1]);
    }
    bg(logAct(env, user, on ? "Thu hồi" : "Bỏ thu hồi", K.def.title, String(krow.v.ten || m[1]), on ? "Nguyên nhân: " + reason : ""));
    return json({ ok: true, on, reason });
  }
  if ((m = path.match(/^\/api\/e\/kh\/([^/]+)\/legal$/)) && method === "GET") {
    const K = await resolveEnt(env, "kh"), P = await resolveEnt(env, "pn");
    if (!K || !P) return json({ meta: null, rows: [], note: "Chưa thấy bảng khách hàng pháp nhân" });
    const krow = await khRowFor(env, K, m[1], acc);
    const hit = await tabGet(env, "legal", m[1]);
    if (hit) return json({ meta: entMeta(P, user), rows: hit.rows.map((x) => scrub(acc, x)), note: hit.note });
    // Xem được khách hàng đại diện thì xem được mọi pháp nhân của khách đó (không lọc lại theo NVKD của bảng pháp nhân:
    // cột NVKD bên pháp nhân thường là công thức/để trống nên lọc lại sẽ làm mất pháp nhân)
    const norm = (s) => noAccent(String(s || "")).replace(/\s+/g, " ").trim();
    const khName = norm(krow.v.ten), khIds = new Set([m[1]]);
    const pnNames = new Set(String(krow.v.pn || "").split(/\s*[,;\n]\s*/).map(norm).filter(Boolean));
    // Pháp nhân thuộc khách này nếu: cột liên kết trỏ tới khách (theo mã bản ghi), hoặc tên khách đại diện ghi ở cột đó trùng tên,
    // hoặc tên pháp nhân nằm trong cột "Pháp nhân" của khách đại diện
    const links = P.fields.filter((f) => (f.type === 18 || f.type === 21) && f.linkTable === K.table.id);
    const ddCols = [...new Set([...links.map((f) => f.name), P.map.dd && P.map.dd.name].filter(Boolean))];
    const idsOf = (x, out) => { if (!x) return out; if (Array.isArray(x)) { x.forEach((y) => idsOf(y, out)); return out; } if (typeof x === "string" && /^rec[A-Za-z0-9]+$|^tbl_\w+_r\d+$/.test(x)) out.push(x); else if (typeof x === "object") for (const i of x.link_record_ids || x.record_ids || []) out.push(i); return out; };
    const mine = (it) => {
      const f = it.fields || {};
      for (const c of ddCols) {
        const v = f[c]; if (v == null) continue;
        if (idsOf(v, []).some((i) => khIds.has(i))) return true;
        if (khName && String(cell(v) || "").split(/\s*[,;\n]\s*/).some((t) => norm(t) === khName)) return true;
      }
      return pnNames.size && P.map.ten ? pnNames.has(norm(cell(f[P.map.ten.name]))) : false;
    };
    if (!ddCols.length && !pnNames.size) return json({ meta: entMeta(P, user), rows: [], note: "Bảng pháp nhân chưa có cột liên kết tới khách hàng đại diện" });
    // Quét bảng pháp nhân (dùng chung bộ nhớ đệm với danh sách pháp nhân); cột liên kết chưa có trong danh sách cột thì đọc kèm
    const extra = ddCols.filter((c) => !Object.values(P.map).some((f) => f.name === c));
    const found = [];
    let pt = "";
    for (let i = 0; i < 20; i++) {
      const r = extra.length && env.DEMO !== "1"
        ? await searchRecords(env, P.table.id, { fieldNames: [...new Set([...Object.values(P.map).map((f) => f.name), ...extra])], pageToken: pt })
        : await rawPage(env, P, pt, false);
      for (const it of r.items) if (mine(it)) found.push(it);
      if (!r.hasMore) break; pt = r.pageToken;
    }
    const all = await fillLinks(env, P, found, found.map((x) => shapeEnt(P, x)));
    const note = !all.length ? (pnNames.size ? "Có tên pháp nhân ở khách hàng nhưng chưa tìm thấy trong bảng pháp nhân" : `Chưa có pháp nhân nào liên kết tới khách hàng này (cột "${ddCols.join('", "')}" của bảng pháp nhân)`)
      : pnNames.size > all.length ? `Cột pháp nhân của khách ghi ${pnNames.size} tên, tìm thấy ${all.length}` : undefined;
    tabPut(env, "legal", m[1], { rows: all, note });
    return json({ meta: entMeta(P, user), rows: all.map((x) => scrub(acc, x)), note });
  }

  // Việc của tôi: (1) khách hàng hẹn hôm nay / quá hạn (bảng Công việc + hẹn tiếp theo của Telesale)
  // (2) khách hàng mình phụ trách quá 30 ngày chưa có hành động nào (bảng Hoạt động với KH + Thị trường + Telesale)
  if (path === "/api/my/customers" && method === "GET") {
    const me = noAccent(user.name || "");
    const cc = typeof caches !== "undefined" && env.DEMO !== "1" ? caches.default : null;
    const ck = new Request("https://cache.local/mycus2/" + encodeURIComponent(me) + "/" + new Date().toISOString().slice(0, 10));
    if (cc && url.searchParams.get("fresh") !== "1") { const h = await cc.match(ck); if (h) return new Response(h.body, { headers: { "Content-Type": "application/json; charset=utf-8" } }); }
    const DAY = 864e5, tz = 7 * 3600e3, now = Date.now();
    const d0 = Math.floor((now + tz) / DAY) * DAY - tz, d1 = d0 + DAY - 1; // đầu / cuối ngày hôm nay (giờ Việt Nam)
    const norm = (s) => noAccent(String(s || "")).replace(/\s+/g, " ").trim();
    const mine = (s) => !!me && norm(s).includes(me);
    const linkIds = (c) => { const o = []; const w = (x) => { if (!x) return; if (Array.isArray(x)) return x.forEach(w); if (typeof x === "object") for (const i of x.link_record_ids || x.record_ids || []) o.push(i); }; w(c); return o; };
    // Đọc các bảng cùng lúc (early), xử lý lần lượt sau (scan)
    const pull = async (R) => { const o = []; let pt = ""; for (let i = 0; i < 16; i++) { const r = await rawPage(env, R, pt, false, true); o.push(...r.items); if (!r.hasMore) break; pt = r.pageToken; } return o; };
    const got = new Map(), early = (R) => { if (R) { const p = pull(R); p.catch(() => null); got.set(R, p); } return R; };
    const scan = async (R, fn) => { for (const it of await (got.get(R) || pull(R))) fn(it); };
    // bảng chung (không khai báo thực thể): tự dò cột theo tên
    const plain = async (modKey) => {
      const mod = moduleByKey(modKey); if (!mod) return null;
      const t = await resolveTable(env, mod).catch(() => null); if (!t) return null;
      const fl = await fieldsOf(env, t.id), n = (f) => noAccent(f.name);
      const pick = (res, types) => { for (const re of res) { const f = fl.find((x) => re.test(n(x)) && (!types || types.includes(x.type))); if (f) return f; } return null; };
      return { t, fl, pick };
    };
    const K = early(await resolveEnt(env, "kh")), ent = (k) => resolveEnt(env, k).catch(() => null);
    const [TT, TL, O, H, C] = await Promise.all([ent("ttin"), ent("tele"), modAllowed(user, moduleByKey("cohoi")) ? ent("ch") : null, plain("hoatdongkh"), plain("congviec")]);
    if (TT && TT.map.khach) early(TT);
    if (TL && TL.map.khach) early(TL);
    if (O && O.map.khach && O.map.hentiep) early(O);
    // Bảng Hoạt động với KH, bảng Công việc: chọn cột cần dùng rồi đọc luôn
    const HP = H && (() => {
      const kf = H.pick([/^khach hang/, /khach hang/]), df = H.pick([/^ngay/, /thoi gian/, /ngay/], [5, 1001, 1002]) || H.fl.find((f) => [5, 1001, 1002].includes(f.type));
      const wf = H.pick([/hanh dong/, /noi dung/, /^loai/], [1, 3]);
      return kf && df ? { kf, df, wf, R: early({ table: H.t, map: { k: kf, d: df, ...(wf ? { w: wf } : {}) } }) } : null;
    })();
    const CP = C && (() => {
      const df = C.pick([/hen/, /han chot|deadline|han hoan thanh/, /ngay thuc hien|ngay lam/, /^ngay/, /thoi gian/], [5]);
      const kf = C.pick([/^khach hang/, /khach hang/]);
      const wf = C.pick([/nguoi (thuc hien|phu trach|duoc giao|nhan)/, /nhan vien|nvkd/, /phu trach/], [1, 3, 4, 11, 18, 21]);
      const tf = C.pick([/ten cong viec/, /^cong viec/, /noi dung/, /tieu de/, /mo ta/], [1]) || C.fl.find((f) => f.primary);
      const sf = C.pick([/trang thai|tinh trang/], [1, 3]);
      const map = { d: df }; if (kf) map.k = kf; if (wf) map.w = wf; if (tf) map.t = tf; if (sf) map.s = sf;
      return { df, kf, wf, tf, sf, R: df ? early({ table: C.t, map }) : null };
    })();
    const khs = [];
    if (K) await scan(K, (it) => { const s = shapeEnt(K, it); if (s.v.ten && !s.v.thuhoi && mine(s.v.nvkd)) khs.push(s); }); // khách đã thu hồi: bỏ qua
    const byName = new Map(khs.map((k) => [norm(k.v.ten), k])), byId = new Map(khs.map((k) => [k.id, k]));
    const last = new Map(); // id khách → { t, src, what }
    const touch = (kid, t, src, what) => { if (!kid || typeof t !== "number" || t > now + DAY) return; const o = last.get(kid); if (!o || t > o.t) last.set(kid, { t, src, what }); };
    const khOf = (c) => { const ids = linkIds(c).filter((i) => byId.has(i)); if (ids.length) return ids; const s = String(cell(c) || ""); return s.split(/\s*[,;\n]\s*/).map((x) => byName.get(norm(x))).filter(Boolean).map((k) => k.id); };
    const today = [], upcoming = []; // hôm nay + quá hạn / từ ngày mai trở đi (tab Lịch hẹn)
    // lịch hẹn / việc quá hạn: chỉ tính từ 01/12/2026 (phiếu cũ hơn bỏ qua); đổi mốc bằng biến HEN_SINCE (yyyy-mm-dd)
    const henFrom = Date.parse((env.HEN_SINCE || "2026-12-01") + "T00:00:00+07:00") || 0;
    const pad = (k) => k ? { tinh: k.v.tinh || "", phutrachmua: k.v.phutrachmua || "", dtmua: k.v.dtmua || "", sdtdn: k.v.sdtdn || "" } : {};
    // Thị trường + Telesale
    for (const [key, R] of [["ttin", TT], ["tele", TL]]) {
      if (!R || !R.map.khach) continue;
      const latest = new Map();
      await scan(R, (it) => {
        const s = shapeEnt(R, it), fl = it.fields || {};
        const ids = [R.map.khach, R.map.khach_old, R.map.khach_old2].filter(Boolean).flatMap((f) => khOf(fl[f.name]));
        for (const kid of ids) touch(kid, s.v.ngay, key === "tele" ? "Telesale" : "Thị trường", key === "tele" ? s.v.noidung : (s.v.thongtin || s.v.giatt || s.v.tinhhinh));
        // telesale: theo dõi lần mới nhất của từng khách (khách mình phụ trách, hoặc do chính mình gọi)
        if (ids.length || mine(key === "tele" ? s.v.nguoilh : s.v.nv)) { const lk = ids[0] || "n:" + norm(s.v.khach); const o = latest.get(lk); if (!o || (s.v.ngay || 0) > (o.v.ngay || 0)) latest.set(lk, s); }
      });
      // hẹn tiếp theo của lần telesale / thị trường mới nhất rơi vào hôm nay hoặc đã quá hạn
      for (const [lk, s] of latest) if (typeof s.v.hengoilai === "number" && s.v.hengoilai >= henFrom) { const k = byId.get(lk) || byName.get(norm(s.v.khach)) || null; (s.v.hengoilai > d1 ? upcoming : today).push({ src: key === "tele" ? "Telesale" : "Thị trường", kh: k ? k.v.ten : s.v.khach || "", khId: k ? k.id : "", ...pad(k), at: s.v.hengoilai, late: s.v.hengoilai < d0, what: s.v.congviec || s.v.noidung || "", status: s.v.ketqua || "", buyer: s.v.nguoimua || "" }); }
    }
    // Cơ hội bán hàng còn đang theo: ngày hẹn tiếp nhắc NVKD phụ trách (chưa có NVKD thì nhắc người tạo)
    if (O && O.map.khach && O.map.hentiep) {
      const its = [], rs = [];
      await scan(O, (it) => {
        const s = shapeEnt(O, it), fl = it.fields || {};
        for (const kid of khOf(fl[O.map.khach.name])) touch(kid, s.v.lancuoi, "Cơ hội", s.v.ndcuoi);
        if (!CH_OPEN.includes(s.v.giaidoan || CH_STAGES[0]) || typeof s.v.hentiep !== "number" || s.v.hentiep < henFrom) return;
        const ow = O.map.nvkd ? staffFrom(O.map.nvkd, fl[O.map.nvkd.name], s.v.nvkd) : [];
        if (ow.length && acc.code ? ow.some((x) => staffKey(x) === acc.code) : s.v.nvkd ? mine(s.v.nvkd) : !!acc.code && (s.c || []).includes(acc.code)) { its.push(it); rs.push(s); }
      });
      for (const s of await fillLinks(env, O, its, rs)) { const k = byId.get((s.kid || [])[0]) || byName.get(norm(s.v.khach)) || null; (s.v.hentiep > d1 ? upcoming : today).push({ src: "Cơ hội", chId: s.id, kh: k ? k.v.ten : s.v.khach || "", khId: k ? k.id : (s.kid || [])[0] || "", ...pad(k), at: s.v.hentiep, late: s.v.hentiep < d0, what: s.v.viechen || s.v.hang || "", status: s.v.giaidoan || "", buyer: "" }); }
    }
    // Bảng Hoạt động với KH: chỉ dùng để biết lần hành động gần nhất
    if (HP) {
      const { kf, df, wf } = HP;
      await scan(HP.R, (it) => { const fl = it.fields || {}; const t = Number(fl[df.name]); for (const kid of khOf(fl[kf.name])) touch(kid, t, "Hoạt động", wf ? cell(fl[wf.name]) : ""); });
    }
    // Bảng Công việc: việc có ngày hẹn hôm nay (hoặc quá hạn chưa xong) của mình
    let taskNote = "";
    if (CP) {
      const { df, kf, wf, tf, sf } = CP;
      if (!df) taskNote = "Bảng Công việc chưa có cột ngày (Ngày hẹn / Hạn) nên chưa lấy được việc hôm nay";
      else {
        await scan(CP.R, (it) => {
          const fl = it.fields || {}, t = Number(fl[df.name]);
          if (!Number.isFinite(t) || t < henFrom) return;
          const st = sf ? String(cell(fl[sf.name]) || "") : "";
          const done = /hoan thanh|da xong|xong|huy|dong/.test(noAccent(st));
          if (t < d0 && (!sf || done)) return; // quá hạn chỉ hiện khi còn chưa xong
          if (t >= d0 && done) return;
          if (wf && !mine(cell(fl[wf.name]))) return;
          const kids = kf ? khOf(fl[kf.name]) : [];
          const k = kids.length ? byId.get(kids[0]) : null;
          if (wf || k) (t > d1 ? upcoming : today).push({ src: "Công việc", kh: k ? k.v.ten : (kf ? String(cell(fl[kf.name]) || "") : ""), khId: k ? k.id : "", ...pad(k), at: t, late: t < d0, what: tf ? String(cell(fl[tf.name]) || "") : "", status: st });
        });
      }
    }
    today.sort((a, b) => a.at - b.at); upcoming.sort((a, b) => a.at - b.at);
    const stale = khs.map((k) => { const l = last.get(k.id); return { kh: k.v.ten, khId: k.id, ...pad(k), last: l ? l.t : 0, src: l ? l.src : "", what: l ? String(l.what || "").slice(0, 160) : "" }; })
      .filter((x) => x.last < now - 30 * DAY).sort((a, b) => a.last - b.last);
    const out = { today, upcoming: upcoming.slice(0, 300), upcomingTotal: upcoming.length, stale: stale.slice(0, 300), staleTotal: stale.length, mine: khs.length, taskNote, hasTasks: !!C, hasActs: !!H };
    if (cc && OLDN === old0) bg(cc.put(ck, new Response(JSON.stringify(out), { headers: { "Content-Type": "application/json", "Cache-Control": "max-age=120" } }))); // tính từ bản cũ thì không lưu kết quả
    return json(out);
  }

  // Khách hàng 360: hợp đồng của khách (chỉ người được xem module "Theo dõi thực hiện" mới thấy số liệu mua bán)
  if ((m = path.match(/^\/api\/e\/kh\/([^/]+)\/contracts$/)) && method === "GET") {
    const K = await resolveEnt(env, "kh");
    if (!K) return json({ missing: true, note: "Chưa thấy bảng khách hàng" });
    const krow = await khRowFor(env, K, m[1], acc);
    const mod = moduleByKey("hopdong");
    if (!mod || !modAllowed(user, mod)) return json({ denied: true, note: "Bạn chưa được cấp quyền xem hợp đồng" });
    const t = await resolveTable(env, mod).catch(() => null);
    if (!t) return json({ missing: true, note: "Chưa thấy bảng chi tiết hợp đồng" });
    const hit = await tabGet(env, "contracts", m[1]);
    if (hit) return json(hit);
    const ct = await contractsFor(env, t, krow.v.ten || "");
    if (ct.missing) return json({ missing: true, note: "Bảng hợp đồng chưa có cột Khách hàng đại diện" });
    const rows = ct.rows.slice().sort((a, b) => (b.ngay || 0) - (a.ngay || 0));
    const out = { rows, cols: ct.cols, table: t.name, cut: ct.cut };
    tabPut(env, "contracts", m[1], out);
    return json(out);
  }
  // Tab "Lịch sử chuyển giao" của khách hàng đại diện: các phiếu Chuyển giao có khách này, mới nhất trước
  if ((m = path.match(/^\/api\/e\/kh\/([^/]+)\/transfers$/)) && method === "GET") {
    const K = await resolveEnt(env, "kh");
    const R = await resolveEnt(env, "cg").catch(() => null);
    if (!K || !R || !R.map.khach) return json({ meta: null, rows: [], note: "Chưa thấy bảng Chuyển giao khách hàng" });
    const krow = await khRowFor(env, K, m[1], acc);
    const hit = await tabGet(env, "transfers", m[1]);
    if (hit) return json({ meta: entMeta(R, user), rows: hit.map((x) => scrub(acc, x)) });
    const ix = await histIndex(env, R);
    const name = nrm(krow.v.ten);
    const hits = [...new Set([...(ix.byId.get(m[1]) || []), ...((name && ix.byName.get(name)) || [])])];
    const all = await fillLinks(env, R, hits, hits.map((x) => shapeEnt(R, x)));
    const t = (r) => (typeof r.v.ngayduyet === "number" ? r.v.ngayduyet : typeof r.v.ngay === "number" ? r.v.ngay : 0);
    all.sort((a, b) => t(b) - t(a));
    tabPut(env, "transfers", m[1], all);
    return json({ meta: entMeta(R, user), rows: all.map((x) => scrub(acc, x)) });
  }
  // Lịch sử liên hệ của một khách hàng đại diện: các phiếu Thị trường (thu thập) và Telesale có cột Khách hàng trỏ tới khách này
  if ((m = path.match(/^\/api\/e\/kh\/([^/]+)\/history$/)) && method === "GET") {
    const K = await resolveEnt(env, "kh");
    if (!K) return json({});
    const krow = await khRowFor(env, K, m[1], acc);
    const name = nrm(krow.v.ten);
    const hit = await tabGet(env, "history", m[1]); // { ttin: [dòng], tele: [dòng] } chưa lọc theo người xem
    const out = {}, save = {};
    await Promise.all(["ttin", "tele"].map(async (key) => {
      const R = await resolveEnt(env, key).catch(() => null);
      if (!R || !R.map.khach) return;
      let all = hit && hit[key];
      if (!all) {
        const ix = await histIndex(env, R); // chỉ mục khách → phiếu (giữ 3 phút), không quét lại cả bảng mỗi lần mở
        const hits = [...new Set([...(ix.byId.get(m[1]) || []), ...((name && ix.byName.get(name)) || [])])];
        all = await fillLinks(env, R, hits, hits.map((x) => shapeEnt(R, x)));
      }
      save[key] = all;
      // khách hàng xem được thì xem được toàn bộ lịch sử liên hệ của khách đó (kể cả do người khác ghi)
      out[key] = { meta: entMeta(R, user), rows: all.map((x) => scrub(acc, x)) };
    }));
    if (!hit) tabPut(env, "history", m[1], save);
    return json(out);
  }

  // Thông tin thu thập (bảng 2.11) gắn với một kế hoạch, theo cột liên kết trong bảng kế hoạch
  if ((m = path.match(/^\/api\/e\/ttkh\/([^/]+)\/collect$/)) && method === "GET") {
    const P = await resolveEnt(env, "ttkh"), C = await resolveEnt(env, "ttin");
    if (!P || !C) return json({ meta: null, rows: [], note: "Chưa thấy bảng kế hoạch hoặc bảng thu thập" });
    if (env.DEMO === "1") return json({ meta: entMeta(C, user), rows: [] });
    // Đã có kết quả lưu sẵn của kế hoạch này (dùng chung giữa các máy chủ, 5 phút): kiểm quyền theo bản rút gọn của kế hoạch;
    // bản rút gọn báo không có quyền thì đọc lại kế hoạch từ Lark để chắc chắn
    const hit = await tabGet(env, "collect", m[1]);
    if (hit && !acc.full && C.map.khach) await ensureKhOwn(env, true).catch(() => null);
    const outRows = (all) => all.filter((x) => entVisible(acc, C.def, x)).map((x) => scrub(acc, x));
    if (hit && entVisible(acc, P.def, hit.plan)) return json({ meta: entMeta(C, user), rows: outRows(hit.rows) });
    const rec = await getRecord(env, P.table.id, m[1]);
    const prow = shapeEnt(P, rec);
    if (!entVisible(acc, P.def, prow)) throw err(403, "Không có quyền xem kế hoạch này");
    if (hit) return json({ meta: entMeta(C, user), rows: outRows(hit.rows) });
    const links = P.fields.filter((f) => (f.type === 18 || f.type === 21) && f.linkTable === C.table.id);
    const kcol = C.map.kehoach && C.map.kehoach.name; // cột "Kế hoạch thị trường." bên bảng thu thập (phiếu nhập từ app ghi vào đây)
    if (!links.length && !kcol) return json({ meta: entMeta(C, user), rows: [], note: "Chưa có cột liên kết giữa kế hoạch và thông tin thu thập" });
    const ids = new Set();
    const walk = (x) => { if (!x) return; if (Array.isArray(x)) return x.forEach(walk); if (typeof x === "object") for (const i of x.link_record_ids || x.record_ids || []) ids.add(i); };
    for (const l of links) walk(rec.fields && rec.fields[l.name]);
    // Quét các trang đã có cache của bảng thu thập (chỉ các cột cần dùng) nhanh hơn nhiều so với đọc từng bản ghi đầy đủ
    // gộp cả hai chiều: bản ghi nằm trong cột liên kết của kế hoạch HOẶC có cột Kế hoạch trỏ về kế hoạch này
    let recs = [];
    {
      const need = new Set(ids), got = new Set(); let pt = "", ok = false;
      const back = (it) => { if (!kcol) return false; let hit = false; const w = (x) => { if (!x) return; if (Array.isArray(x)) return x.forEach(w); if (typeof x === "object") for (const i of x.link_record_ids || x.record_ids || []) if (i === m[1]) hit = true; }; w(it.fields && it.fields[kcol]); return hit; };
      for (let i = 0; i < 8; i++) {
        const r = await rawPage(env, C, pt, false);
        for (const it of r.items) if ((need.has(it.record_id) || back(it)) && !got.has(it.record_id)) { got.add(it.record_id); recs.push(it); }
        if (!r.hasMore) { ok = true; break; }
        pt = r.pageToken;
      }
      if (!ok) { const more = await batchGetRecords(env, C.table.id, [...ids].filter((i) => !got.has(i))); recs.push(...more); }
    }
    const all = await fillLinks(env, C, recs, recs.map((x) => shapeEnt(C, x)));
    const pk = [...new Set([P.def.groupKey, ...(P.def.ownerKeys || [])].filter(Boolean))];
    tabPut(env, "collect", m[1], { plan: { id: prow.id, v: Object.fromEntries(pk.filter((k) => prow.v[k] != null).map((k) => [k, prow.v[k]])), c: prow.c, d: prow.d, u: prow.u, kid: prow.kid }, rows: all });
    return json({ meta: entMeta(C, user), rows: outRows(all) });
  }

  // ---- Mục tiêu tuần: thêm hàng loạt theo danh sách khách hàng đã chọn ----
  if (path === "/api/e/mt/bulk" && method === "POST") {
    if (!canAddEnt("mt")) throw err(403, NO_ADD);
    const R = await resolveEnt(env, "mt");
    if (!R) throw err(404, "Chưa thấy bảng Mục tiêu tuần trong Base");
    const tname = R.table.name;
    if (!R.map.khach) throw err(400, `Bảng "${tname}" chưa có cột Khách hàng ghi được (cột Khách hàng đang là công thức/tra cứu, hoặc tên cột khác). Cần một cột tên "Khách hàng" kiểu Liên kết tới bảng khách hàng đại diện hoặc Văn bản.`);
    if (!R.map.tuan && !R.map.tuan_d) throw err(400, `Bảng "${tname}" chưa có cột Tuần (hoặc cột ngày bắt đầu tuần)`);
    const wk = parseWeek(body.week);
    if (!wk) throw err(400, "Chọn tuần");
    const list = (Array.isArray(body.kh) ? body.kh : []).filter((x) => x && (x.id || x.name)).slice(0, 300);
    if (!list.length) throw err(400, "Chưa chọn khách hàng");
    const kk = kindOf(R.map.khach), me = noAccent(user.name || "");
    // Cột Tuần: ghi được thì ghi giá trị tuần; là công thức thì ghi thứ Hai của tuần vào cột ngày (Tuần tự tính)
    const tk = R.map.tuan ? kindOf(R.map.tuan) : "ro";
    const base0 = {};
    if (tk !== "ro") base0.tuan = weekValue(R.map.tuan, wk.y, wk.w);
    if (R.map.tuan_d && ["date", "datetime"].includes(kindOf(R.map.tuan_d)) && (tk === "ro" || R.map.tuan_d !== R.map.tuan)) base0.tuan_d = weekMonday(wk.y, wk.w);
    if (!("tuan" in base0) && !("tuan_d" in base0)) throw err(400, `Cột "${R.map.tuan.name}" là công thức, app không ghi được. Thêm cột ngày (vd "Ngày bắt đầu tuần") để app ghi, rồi cho cột Tuần tính từ cột ngày đó.`);
    // Khách hàng là liên kết tới bảng KHÁC bảng khách hàng đại diện → tìm theo tên trong bảng đó
    const K = kk === "link" ? await resolveEnt(env, "kh") : null;
    const otherLink = kk === "link" && R.map.khach.linkTable && K && R.map.khach.linkTable !== K.table.id;
    const lidx = otherLink && env.DEMO !== "1" ? await linkIndex(env, R.map.khach.linkTable) : null;
    // Chống trùng: khách đã có mục tiêu trong tuần này (của cùng nhân viên) thì bỏ qua
    const have = new Set(), norm = (s) => noAccent(String(s || "")).replace(/\s+/g, " ").trim();
    let pt = "";
    for (let i = 0; i < 20; i++) {
      const r = await rawPage(env, R, pt, true);
      for (const it of r.items) {
        const s = shapeEnt(R, it);
        if (weekKey(s.v.tuan, wk.y) !== wk.key) continue;
        if (R.map.nv && s.v.nv && me && !norm(s.v.nv).includes(me)) continue;
        const raw = it.fields && it.fields[R.map.khach.name];
        const w = (x) => { if (!x) return; if (Array.isArray(x)) return x.forEach(w); if (typeof x === "string" && /^rec[A-Za-z0-9]+$|^tbl_\w+_r\d+$/.test(x)) return have.add("id:" + x); if (typeof x === "object") for (const id of x.link_record_ids || x.record_ids || []) have.add("id:" + id); }; w(raw);
        for (const n of String(cell(raw) || "").split(/\s*[,;\n]\s*/)) if (n) have.add("n:" + norm(n));
      }
      if (!r.hasMore) break; pt = r.pageToken;
    }
    const base = { ...base0 };
    if (R.map.nv) await selfValue(env, R, "nv", user, base);
    if (R.map.nhom && user.dept) { const k = kindOf(R.map.nhom); if (k === "text" || ((k === "sel" || k === "multi") && (R.map.nhom.options || []).some((o) => normOpt(o) === normOpt(user.dept)))) base.nhom = user.dept; }
    const stamp = {}; stampAudit(R.fields, stamp, user, true);
    const recs = [], skipped = [], failed = [], made = [];
    for (const x of list) {
      if ((x.id && have.has("id:" + x.id)) || have.has("n:" + norm(x.name))) { skipped.push(x.name || x.id); continue; }
      let kv = x.name;
      if (kk === "link") {
        if (!otherLink) kv = [x.id];
        else { const hit = lidx && lidx.get(noAccent(x.name || "")); if (!hit) { failed.push(`${x.name} (không thấy trong bảng mà cột "${R.map.khach.name}" liên kết tới)`); continue; } kv = [hit.id]; }
      }
      const { tuan: tv, ...rest } = base;
      const f = buildFields(R, { ...rest, khach: kv }, true);
      // Tuần ghi thẳng (không qua kiểm tra danh sách lựa chọn): ô chọn chưa có tuần này thì Lark tự thêm lựa chọn mới
      if (tv !== undefined) f[R.map.tuan.name] = tk === "date" || tk === "datetime" ? Number(tv) : tv;
      if (!f[R.map.khach.name]) { failed.push(`${x.name || x.id} (cột "${R.map.khach.name}" không ghi được)`); continue; }
      recs.push({ ...f, ...stamp }); made.push(x.name || x.id);
      have.add("id:" + x.id); have.add("n:" + norm(x.name));
    }
    if (recs.length) {
      if (env.DEMO === "1") recs.forEach((f) => demoWrite(R.table.id, null, f));
      else {
        const cols = Object.keys(recs[0]).map((n) => `"${n}"`).join(", ");
        try {
          try { await batchCreate(env, R.table.id, recs); }
          catch (e) { if (!/Lark 12540/.test(e.message) || !Object.keys(stamp).length) throw e; await batchCreate(env, R.table.id, recs.map((f) => { const o = { ...f }; for (const k of Object.keys(stamp)) delete o[k]; return o; })); }
        } catch (e) {
          if (e.status === 429) throw e;
          throw err(400, `Lark không cho tạo bản ghi trong bảng "${tname}" (${e.message}). Các cột app đang ghi: ${cols}. Kiểm tra kiểu các cột này trong Base.`);
        }
        await rawDropAll(env, R); rawTouch(env, R);
      }
      bg(logAct(env, user, "Thêm hàng loạt", R.def.title, `Tuần ${wk.w}/${wk.y}`, made.join(", ")));
    }
    // Bản ghi mới không có cột người nào (Nhân viên / Người nhập) → người chỉ xem dữ liệu của mình sẽ không thấy dòng vừa thêm
    const owned = recs.length && (Object.keys(recs[0]).includes(R.map.nv && R.map.nv.name) || (R.map.nguoinhap && Object.keys(recs[0]).includes(R.map.nguoinhap.name)));
    const warn = recs.length && !owned && !acc.full ? `Bảng "${tname}" chưa có cột Nhân viên / Người nhập ghi được, nên bạn có thể không thấy các dòng vừa thêm. Thêm cột "Nhân viên" (kiểu Người) vào bảng.` : "";
    return json({ ok: true, created: made.length, skipped, failed, warn });
  }
  // ---- Mục tiêu tuần: lưu các ô mục tiêu đã sửa trên lưới (nhiều dòng một lần) ----
  if (path === "/api/e/mt/save" && method === "POST") {
    // nhập các ô mục tiêu ngay sau khi thêm khách vào tuần là một phần của việc lập mục tiêu → có quyền Thêm hoặc Sửa đều được
    if (!canEditEnt("mt") && !canAddEnt("mt")) throw err(403, NO_EDIT);
    const R = await resolveEnt(env, "mt");
    if (!R) throw err(404, "Chưa thấy bảng Mục tiêu tuần trong Base");
    const allow = new Set(R.def.targets);
    const rows = (Array.isArray(body.rows) ? body.rows : []).filter((x) => x && x.id).slice(0, 500);
    if (!rows.length) return json({ ok: true, saved: 0 });
    const ids = rows.map((x) => String(x.id));
    const recs = env.DEMO === "1" ? demoRecords(R.table.id).filter((r) => ids.includes(r.record_id)) : await batchGetRecords(env, R.table.id, ids);
    const shaped = await fillLinks(env, R, recs, recs.map((x) => shapeEnt(R, x)));
    const ok = new Map(shaped.filter((x) => entVisible(acc, R.def, x)).map((x) => [x.id, x]));
    const stamp = {}; stampAudit(R.fields, stamp, user, false);
    const upd = [], denied = [];
    for (const x of rows) {
      const cur = ok.get(String(x.id));
      if (!cur) { denied.push(x.id); continue; }
      if (!admin && /da duyet|(?<!(khong|cho|dang|chua) )phe duyet|^duyet$|da chot|khoa/.test(noAccent(cur.v.trangthai || "").trim())) { denied.push(cur.v.ma || x.id); continue; }
      const input = Object.fromEntries(Object.entries(x.fields || {}).filter(([k]) => allow.has(k)));
      const f = buildFields(R, input, false);
      if (Object.keys(f).length) upd.push({ id: String(x.id), fields: { ...f, ...stamp } });
    }
    if (upd.length) {
      if (env.DEMO === "1") upd.forEach((u) => demoWrite(R.table.id, u.id, u.fields));
      else {
        try { await batchUpdate(env, R.table.id, upd); }
        catch (e) { if (!/Lark 12540/.test(e.message) || !Object.keys(stamp).length) throw e; await batchUpdate(env, R.table.id, upd.map((u) => { const o = { ...u.fields }; for (const k of Object.keys(stamp)) delete o[k]; return { id: u.id, fields: o }; })); }
      }
      await rawDropAll(env, R); rawTouch(env, R);
      bg(logAct(env, user, "Sửa hàng loạt", R.def.title, upd.length + " dòng", upd.map((u) => u.id).join(", ")));
    }
    return json({ ok: true, saved: upd.length, denied });
  }

  // ---- Cơ hội bán hàng ----
  if (path === "/api/cohoi" || path.startsWith("/api/cohoi/")) {
    if (!modAllowed(user, moduleByKey("cohoi"))) throw err(403, CH_OFF);
    if (path === "/api/cohoi/setup") {
      if (!admin) throw err(403, "Không đủ quyền");
      const res = method === "POST" ? await chCreate(env) : {}, s = await chStatus(env);
      if (res.done && res.done.length) bg(logAct(env, user, "Tạo bảng", "Cơ hội bán hàng", res.done.join(", "), (res.fail || []).join("; ")));
      return json({ ...res, kh: s.kh, staff: s.staff, tables: s.list.map((t) => ({ name: t.name, what: t.what, table: t.table, lack: t.lack.map((c) => c[1]) })), ready: s.list.every((t) => t.id && !t.lack.length) });
    }
    const S = await chSet(env), { C, L, H } = S;
    // Lựa chọn cho form: nhóm sản phẩm lấy theo bảng mục tiêu nhóm (để sau này so được với mục tiêu), tên hàng và size đã từng nhập
    if (path === "/api/cohoi/opts" && method === "GET") {
      const uniq = (l) => { const o = new Map(); for (const x of l) { const t = String(x || "").trim(); if (t && !o.has(normOpt(t))) o.set(normOpt(t), t); } return [...o.values()]; };
      const nhom = [], sp = [], size = [];
      const M = await mtNhomTable(env).catch(() => null);
      if (M && M.map.sp) { if ((M.map.sp.options || []).length) nhom.push(...M.map.sp.options); else try { for (const it of (await rawPage(env, M, "", false)).items) nhom.push(cell(it.fields && it.fields[M.map.sp.name])); } catch { /* không đọc được thì cho gõ tay */ } }
      try { for (const it of (await rawPage(env, L, "", false)).items) { const v = shapeEnt(L, it).v; nhom.push(v.nhomsp); sp.push(v.sp); size.push(v.size); } } catch { /* chưa có dòng hàng nào */ }
      const o = (k, base) => uniq([...((C.map[k] && C.map[k].options) || base)]);
      return json({ nhomsp: uniq(nhom), sp: uniq(sp).slice(0, 300), size: uniq(size).slice(0, 300), kieu: CH_KIND, nguon: o("nguon", CH_SRC), lydo: o("lydo", CH_WHY), hinhthuc: CH_HOW, giaidoan: CH_STAGES, open: CH_OPEN });
    }
    if (path === "/api/cohoi" && method === "POST") {
      if (!canAddEnt("ch")) throw err(403, NO_ADD);
      const lines = chClean(body.lines), f = await chFields(env, C, user, acc, body.fields || {}, null), lg = body.log && String(body.log.noidung || "").trim() ? body.log : null, stamp = {};
      Object.assign(f, chSum(lines), { giaidoan: lg ? CH_STAGES[1] : CH_STAGES[0] });
      if (lg) { f.lancuoi = Number(lg.ngay) || Date.now(); f.ndcuoi = String(lg.noidung).trim().slice(0, 500); }
      stampAudit(C.fields, stamp, user, true);
      let nl = null;
      const id = await chWrite(env, C, null, rawSet(C, f, true), stamp);
      try {
        const code = await chCode(env, C, id);
        await chWrite(env, C, id, rawSet(C, { ma: code }, false), {});
        await chAddLines(env, L, lines.map((x, i) => chLineSet(L, code, x, i, true)));
        if (lg) nl = await chLog(env, H, code, user, { ngay: f.lancuoi, hinhthuc: CH_HOW.includes(lg.hinhthuc) ? lg.hinhthuc : "Khác", noidung: String(lg.noidung).trim().slice(0, 2000), giaidoan: f.giaidoan, hentiep: f.hentiep, viechen: f.viechen });
      } catch (e) { await chGone(env, C, [id]).catch(() => null); throw err(500, "Chưa lưu được, bạn bấm Lưu lại giúp. (" + e.message + ")"); } // không để lại cơ hội thiếu hàng
      await chBump(env, C, user);
      const d = chPut(await chFull(env, S, id, acc), nl);
      if (env.DEMO !== "1" && d.lines.length < lines.length) d.lines = lines; // Lark chưa kịp trả dòng vừa ghi
      bg(logAct(env, user, "Thêm", "Cơ hội bán hàng", d.row.v.ma, [d.row.v.khach, f.hang].filter(Boolean).join(" · ")));
      return json({ ok: true, ...d });
    }
    if ((m = path.match(/^\/api\/cohoi\/([^/]+)(\/log)?$/))) {
      const id = m[1];
      if (method === "GET" && !m[2]) return json({ meta: entMeta(C, user), ...(await chFull(env, S, id, acc)) });
      const cur = await chGet(env, C, id, acc), v = cur.row.v;
      if (method === "DELETE" && !m[2]) {
        if (!canDelete) throw err(403, "Bạn chưa được cấp quyền xóa");
        if (!canEditEnt("ch")) throw err(403, NO_EDIT);
        const [a, b] = await Promise.all([chRows(env, L, v.ma), chRows(env, H, v.ma)]);
        await chGone(env, C, [id]);
        let note = ""; try { await chGone(env, L, a.filter((x) => !x.v.loai || x.v.loai === CH_DOC[0]).map((x) => x.id)); await chGone(env, H, b.map((x) => x.id)); } catch (e) { note = "Đã xóa cơ hội nhưng còn sót dòng hàng hoặc lịch sử trong Base: " + e.message; }
        await chBump(env, C, user);
        bg(logAct(env, user, "Xóa", "Cơ hội bán hàng", v.ma || id, [v.khach, v.hang].filter(Boolean).join(" · ")));
        return json({ ok: true, note });
      }
      const isLog = method === "POST" && !!m[2];
      if (!isLog && method !== "PATCH") throw err(405, "Không hỗ trợ");
      if (isLog ? !(canAddEnt("ch") || canEditEnt("ch")) : !canEditEnt("ch")) throw err(403, NO_EDIT);
      let code = v.ma || ""; const add = {};
      if (!code) { code = await chCode(env, C, id); add.ma = code; } // dòng thêm tay trong Base chưa có mã
      const x = isLog ? body : body.fields || {}, st = chStage(C, x, v), stamp = {};
      const f = isLog ? {} : await chFields(env, C, user, acc, x, cur);
      let lines = null, nl = null;
      if (isLog) {
        const nd = String(body.noidung || "").trim().slice(0, 2000); if (!nd) throw err(400, "Cần nhập nội dung trao đổi");
        const ngay = chDay(body.ngay, "Ngày trao đổi") || Date.now(); if (ngay > Date.now() + 864e5) throw err(400, "Ngày trao đổi không được sau hôm nay");
        f.hentiep = chDay(body.hentiep, "Ngày hẹn tiếp"); f.viechen = String(body.viechen || "").trim().slice(0, 300);
        if (!(typeof v.lancuoi === "number" && v.lancuoi > ngay)) { f.lancuoi = ngay; f.ndcuoi = nd.slice(0, 500); }
        if (st) Object.assign(f, st.set);
        nl = await chLog(env, H, code, user, { ngay, hinhthuc: CH_HOW.includes(body.hinhthuc) ? body.hinhthuc : "Khác", noidung: nd + (st && st.moved ? `\n(${st.text})` : ""), giaidoan: f.giaidoan || v.giaidoan || CH_STAGES[0], hentiep: f.hentiep, viechen: f.viechen });
      } else {
        if (Array.isArray(body.lines)) { lines = chClean(body.lines); await chSaveLines(env, L, code, lines); Object.assign(f, chSum(lines)); }
        if (st) { Object.assign(f, st.set); if (st.moved) nl = await chLog(env, H, code, user, { hinhthuc: CH_MOVE, noidung: st.text + (String(x.note || "").trim() ? "\n" + String(x.note).trim().slice(0, 1000) : ""), giaidoan: f.giaidoan }); }
      }
      const set = rawSet(C, { ...f, ...add }, false);
      if (Object.keys(set).length) { stampAudit(C.fields, stamp, user, false); await chWrite(env, C, id, set, stamp); }
      await chBump(env, C, user);
      const d = chPut(await chFull(env, S, id, acc), nl);
      if (lines && env.DEMO !== "1") d.lines = lines.map((y, i) => ({ ...y, thutu: i + 1, id: (d.lines[i] && d.lines.length === lines.length && d.lines[i].id) || y.id }));
      bg(logAct(env, user, isLog ? "Ghi trao đổi" : "Sửa", "Cơ hội bán hàng", code, [v.khach, st && st.moved ? st.text : "", isLog ? f.ndcuoi : Object.keys(set).join(", ")].filter(Boolean).join(" · ")));
      return json({ ok: true, ...d });
    }
    throw err(404, "Không có API này");
  }
  // Khách hàng 360: các cơ hội của một khách
  if ((m = path.match(/^\/api\/e\/kh\/([^/]+)\/cohoi$/)) && method === "GET") {
    if (!modAllowed(user, moduleByKey("cohoi"))) return json({ denied: true, rows: [], note: CH_OFF });
    const K = await resolveEnt(env, "kh"), C = await chEnt(env, "ch");
    if (!K || !C || !C.map.khach) return json({ missing: true, rows: [], note: CH_NONE });
    await khRowFor(env, K, m[1], acc);
    if (!acc.full) await ensureKhOwn(env).catch(() => null);
    const hits = []; let pt = "";
    for (let i = 0; i < 12; i++) { const r = await rawPage(env, C, pt, false); for (const it of r.items) if (deepLinkIds(it.fields && it.fields[C.map.khach.name]).includes(m[1])) hits.push(it); if (!r.hasMore) break; pt = r.pageToken; }
    const rows = (await fillLinks(env, C, hits, hits.map((x) => shapeEnt(C, x)))).filter((x) => entVisible(acc, C.def, x)).sort((a, b) => (b.v.tgtao || 0) - (a.v.tgtao || 0));
    return json({ meta: entMeta(C, user), rows: rows.map((x) => scrub(acc, x)) });
  }

  // ---- Thực thể ----
  if ((m = path.match(/^\/api\/e\/([a-z]+)(?:\/([^/]+))?$/))) {
    if (ENTITIES[m[1]] && ENTITIES[m[1]].inner) throw err(404, "Không có mục này"); // bảng con: chỉ đọc kèm phiếu chính
    if (m[1] === "ch" && !modAllowed(user, moduleByKey("cohoi"))) throw err(403, CH_OFF);
    let R = m[1] === "ch" ? await chEnt(env, "ch") : await resolveEnt(env, m[1], url.searchParams.get("y"));
    if (R && R.key === "ch" && !chOk(R, await chEnt(env, "chct"), await chEnt(env, "chls"))) R = null; // thiếu bảng hoặc cột chính: hiện phần kết nối
    if (R && R.def.custom && method !== "GET") throw err(405, "Mục này lưu bằng form riêng, hãy tải lại app (Ctrl+F5)");
    if (!R) return json({ missing: true, entity: m[1], hint: `Chưa thấy bảng ứng với "${ENTITIES[m[1]] ? ENTITIES[m[1]].title : m[1]}" trong Base`, tables: admin ? (await tables(env)).map((t) => t.name) : undefined });
    if (!m[2] && method === "GET") {
      if (url.searchParams.get("only") === "meta") return json({ meta: entMeta(R, user), rows: [], next: "" });
      const pt = url.searchParams.get("pt") || "";
      // Đọc cùng lúc, không chờ lần lượt: dòng của bảng, NVKD phụ trách khách (để xem được phiếu của khách mình), tên khách (đề xuất phân hạng dài cả nghìn dòng)
      const side = [];
      if (!acc.full && R.key !== "kh" && R.map.khach) side.push(ensureKhOwn(env, true).catch(() => null));
      if (R.key === "dxph" && env.DEMO !== "1" && KH_TID && R.map.khach && R.map.khach.linkTable === KH_TID) side.push(linkNames(env, KH_TID).catch(() => null));
      const r = await rawPage(env, R, pt, url.searchParams.get("fresh") === "1", true);
      if (R.key === "kh" && !pt) warmHist(env); // chuẩn bị sẵn Lịch sử liên hệ để mở chi tiết khách nhanh
      await Promise.all(side);
      // Cột liên kết có record_id nhưng không kèm tên (Lark không trả text) → tra tên từ bảng được liên kết
      let nameOf = null;
      if (false) {
        const fn = R.map.dskh.name, ids = (c) => { const o = []; const w = (x) => { if (!x) return; if (Array.isArray(x)) return x.forEach(w); if (typeof x === "object") for (const i of x.link_record_ids || x.record_ids || []) o.push(i); }; w(c); return o; };
        if (r.items.some((x) => x.fields && x.fields[fn] && !cell(x.fields[fn]) && ids(x.fields[fn]).length)) {
          try { const idx = await linkIndex(env, R.map.dskh.linkTable); const rev = new Map([...idx.values()].map((o) => [o.id, o.name])); nameOf = (x) => ids(x.fields[fn]).map((i) => rev.get(i)).filter(Boolean).join(", "); } catch { nameOf = null; }
        }
      }
      let rows = await fillLinks(env, R, r.items, r.items.map((x) => { const s = shapeEnt(R, x); if (nameOf && !s.v.dskh_fb && !s.v.dskh) { const t = nameOf(x); if (t) s.v.dskh = t; } return s; }));
      if (R.key === "kh" && !url.searchParams.get("y") && OLDN === old0) { const sk = R.table.id + "|" + (pt || ""), last = khIxSaved.get(sk) || 0; if (Date.now() - last > 60_000) { khIxSaved.set(sk, Date.now()); saveKhIx(env, R, pt, rows, r.hasMore ? r.pageToken : ""); } }
      if (R.key === "qua") { const by = new Map(r.items.map((x) => [x.record_id, x])); rows = rows.map((x) => (rowOwner(R, by.get(x.id), x, acc, user) ? { ...x, own: true } : x)); } // own: dòng người đang đăng nhập được sửa
      if (R.key === "dxph" && user.role === "Trưởng phòng") rows = rows.map((x) => (dxCan(user, x) ? { ...x, ap: 1 } : x)); // ap: dòng Trưởng phòng được duyệt
      rows = onlyHide(R, user, rows.filter((x) => (x.own || entVisible(acc, R.def, x)) && !(R.key === "kh" && x.v.thuhoi && !admin)).map((x) => scrub(acc, x))); // khách đã thu hồi: chỉ Admin còn thấy
      if (R.key === "ttin" && env.DEMO !== "1" && rows.some((x) => !x.v.kehoach)) {
        try { const pi = await planIndex(env, R); rows = rows.map((x) => (x.v.kehoach || !pi.has(x.id) ? x : { ...x, v: { ...x.v, kehoach: pi.get(x.id) } })); } catch { /* không có tên kế hoạch thì để trống */ }
      }
      const avatars = {}, meta = pt ? undefined : entMeta(R, user);
      if (meta && R.key === "qua" && !(R.map.nguoidi && (R.map.nguoidi.options || []).length)) meta.people = await staffOptions(env, []).catch(() => []); // cột Người đi cùng không có sẵn lựa chọn → chọn theo Hồ sơ nhân sự
      return json({ meta, rows, next: r.hasMore ? r.pageToken : "", scanned: r.items.length, avatars });
    }
    if (!canWrite) throw err(403, "Bạn chỉ có quyền xem");
    // Đề xuất phân hạng, Lịch tặng quà tết: danh sách do công ty chép sẵn trong Base. Chỉ NVKD phụ trách (hoặc Admin) được ghi,
    // và chỉ các cột khai báo ở LISTED; không thêm / xóa dòng trên app
    const L = LISTED[R.key];
    if (L) {
      if (!m[2] || method !== "PATCH") throw err(403, L.fixed);
      if (L.byMod && !canEditEnt(R.key)) throw err(403, NO_EDIT);
      const rec = env.DEMO === "1" ? demoRecords(R.table.id).find((r) => r.record_id === m[2]) : await getRecord(env, R.table.id, m[2]).catch(() => null);
      if (!rec) throw err(404, "Không thấy dòng này trong Base");
      await ensureKhOwn(env).catch(() => null);
      const row = (await fillLinks(env, R, [rec], [shapeEnt(R, rec)]))[0];
      const ap = R.key === "dxph" && !!body.fields && "duyet" in body.fields; // duyệt đề xuất phân hạng
      if (ap && !dxCan(user, row)) throw err(403, "Chỉ Admin hoặc Trưởng phòng của nhóm này được duyệt");
      if (!admin && !(ap && !L.keys.some((k) => k in body.fields)) && !L.own(R, rec, row, acc, user)) throw err(403, L.deny);
      const input = {}; for (const k of L.keys) if (body.fields && k in body.fields) input[k] = body.fields[k] == null ? "" : body.fields[k];
      // Nút tích Tiến độ: cột lựa chọn trong Base chưa có mục "Đã hoàn thành" thì ghi thẳng, Lark tự thêm mục này vào cột
      const td = R.key === "qua" && R.map.tiendo, tdNew = !!td && kindOf(td) === "sel" && (td.options || []).length > 0 && normOpt(input.tiendo || "") === normOpt(QUA_DONE) && !td.options.some((x) => normOpt(x) === normOpt(QUA_DONE));
      const hg = R.key === "dxph" && input.nvdx ? await dxHang(env, R, input.nvdx) : null;
      const inp = { ...input }; if (tdNew) delete inp.tiendo;
      if (hg) { if (hg.add) delete inp.nvdx; else inp.nvdx = hg.v; }
      const f = buildFields(R, inp, false);
      if (hg && hg.add) f[R.map.nvdx.name] = kindOf(R.map.nvdx) === "multi" ? [hg.v] : hg.v;
      if (tdNew) { f[td.name] = QUA_DONE; fieldsCache.delete(R.table.id); }
      for (const k of Object.keys(input)) if (!R.map[k] || !(R.map[k].name in f)) throw err(400, `Chưa ghi được cột "${R.def.fields.find((x) => x.k === k).label}": ${R.map[k] ? "giá trị không hợp lệ" : "bảng chưa có cột này hoặc cột không cho nhập"}`);
      const dv = R.key === "dxph" ? dxDuyet(R, user, acc, row, input, ap ? String(body.fields.duyet == null ? "" : body.fields.duyet).trim() : null) : null, dvSee = !!dv && ["Admin", "Trưởng phòng"].includes(user.role);
      if (dv) Object.assign(f, dv.f);
      if (!Object.keys(f).length) throw err(400, "Chưa nhập dữ liệu");
      const stamp = {}; stampAudit(R.fields, stamp, user, false);
      const set = hg || dvSee ? { ...(hg ? { nvdx: hg.v } : {}), ...(dvSee ? dv.set : {}) } : undefined; // tên hạng thực tế ghi vào Base (app hiện đúng tên này), kết quả duyệt
      if (env.DEMO === "1") { demoWrite(R.table.id, m[2], { ...f, ...stamp }); return json({ ok: true, failed: [], set }); }
      const w = await writeAudited(env, R, m[2], f, stamp);
      if (hg && hg.add && !w.failed.some((x) => x.col === R.map.nvdx.name)) R.map.nvdx.options.push(hg.v); // Lark vừa thêm hạng này vào cột
      // Cột lựa chọn tham chiếu Lark không cho ghi: tạo cột chữ "<tên cột> (app)" rồi ghi vào đó, lần sau app dùng luôn cột này
      if (R.key === "qua" && w.failed.length) {
        const left = [];
        for (const x of w.failed) {
          const n = x.col + " (app)";
          if (!R.fields.some((c) => noAccent(c.name) === noAccent(n))) try { await createField(env, R.table.id, { field_name: n, type: 1 }); } catch { /* người khác vừa tạo cột này: cứ ghi */ }
          try { await updateRecord(env, R.table.id, m[2], { [n]: f[x.col] == null ? null : String(f[x.col]) }); }
          catch { left.push(x); }
        }
        w.failed = left; fieldsCache.delete(R.table.id); for (const k of [...entCache.keys()]) if (k.startsWith("qua|")) entCache.delete(k);
      }
      await rawDrop(env, R, m[2]); // trang có dòng này đọc lại ngay lần sau (không phải chờ hết 3 phút)
      if (dv && !dvSee) w.failed = w.failed.filter((x) => !(x.col in dv.f)); // nhân viên không thấy phần duyệt
      bg(logAct(env, user, ap ? "Duyệt phân hạng" : L.act, R.def.title, String(row.v.khach || m[2]), ap ? R.map.duyet.name + ": " + (dv.set.duyet || "(bỏ duyệt)") : Object.entries(f).map(([k, x]) => (R.key === "qua" ? k + ": " + (typeof x === "number" ? fdVN(x) : x == null ? "(xóa)" : x) : k)).join(", ")));
      return json({ ok: true, failed: w.failed, set }); // app tự cập nhật dòng trên máy, không đọc lại bản ghi (bớt 1 lệnh Lark)
    }
    // Thêm mới theo quyền Thêm; sửa / xoá theo quyền Sửa
    if (R.def.readonly) throw err(403, "Mục này chỉ xem trên app, hãy nhập / sửa trong Base");
    const isNew = !m[2] && method === "POST";
    if (isNew ? !canAddEnt(R.key) : !canEditEnt(R.key)) {
      // Ngoại lệ: phiếu thu thập do chính mình check-in, chưa check-out → người có quyền Thêm vẫn được lưu nháp / check-out phiếu đó
      let own = false;
      if (method === "PATCH" && m[2] && R.key === "ttin" && canAddEnt("ttin") && R.map.ra && env.DEMO !== "1") {
        const cur = await getRecord(env, R.table.id, m[2]).catch(() => null), f0 = (cur && cur.fields) || {};
        const me = noAccent(user.name || ""), ni = R.map.nguoinhap && f0[R.map.nguoinhap.name], mc = R.map.manv && f0[R.map.manv.name];
        const byPerson = [].concat(ni || []).some((p) => p && ((p.id && p.id === user.openId) || (me && noAccent(String(p.name || p.text || p)) === me)));
        const byCode = !!user.staffCode && String(cell(mc) || "").trim() === user.staffCode;
        own = !f0[R.map.ra.name] && (byPerson || byCode);
      }
      if (!own) throw err(403, isNew ? NO_ADD : NO_EDIT);
    }
    if (TAB_ENTS.has(R.key)) await tabBump(env, R.key); // ghi khách / pháp nhân / chuyển giao / liên hệ → 3 tab chi tiết khách tính lại
    if (!m[2] && method === "POST") {
      const input = { ...(body.fields || {}) };
      for (const fm of R.def.form) {
        if (fm.roles && !fm.roles.includes(user.role)) {
          delete input[fm.k];
          if (fm.selfIfHidden && R.map[fm.k]) await selfValue(env, R, fm.k, user, input); // không được gán người khác → mặc định là người nhập
        } else if (!body.draft && fm.req && (input[fm.k] == null || input[fm.k] === "" || (Array.isArray(input[fm.k]) && !input[fm.k].length))) {
          throw err(400, `Cần nhập: ${R.def.fields.find((x) => x.k === fm.k).label}`);
        }
      }
      if (R.key === "tele") await teleDefaults(env, R, user, input);
      if (R.key === "cg") await cgDefaults(env, R, input);
      await checkAssign(env, R, user, input);
      if (R.key === "mt") await selfValue(env, R, "nv", user, input);
      await dropForeignUsers(env, R, user, input);
      const f = buildFields(R, input, true);
      // trường bắt buộc đã nhập nhưng không chuyển được sang giá trị Lark (vd cột liên kết nhận tên thay vì mã bản ghi) → báo lỗi, không lưu phiếu thiếu
      for (const fm of R.def.form) {
        const v = input[fm.k], col = R.map[fm.k];
        if (!fm.req || !col || v == null || v === "" || (Array.isArray(v) && !v.length)) continue;
        if (!(col.name in f)) throw err(400, `Chưa ghi được "${R.def.fields.find((x) => x.k === fm.k).label}": hãy chọn lại từ danh sách gợi ý`);
      }
      if (APPROVALS.some((x) => x.key === R.key)) await apFillApp(env, R, input, f).catch(() => null);
      if (!Object.keys(f).length) throw err(400, "Chưa nhập dữ liệu");
      const stamp = {}; stampAudit(R.fields, stamp, user, true);
      if (R.def.unique) await dupName(env, R, R.def.unique, input[R.def.unique]);
      const apCfg = !body.draft && APPROVALS.find((x) => x.key === R.key);
      if (env.DEMO === "1") { const nid = demoWrite(R.table.id, null, { ...f, ...stamp }); if (apCfg && nid) await notifyApprover(env, R, apCfg, nid, user, url.origin).catch(() => null); return json({ ok: true, failed: [] }); }
      if (body.draft && R.key === "ttin") await dupCheckin(env, R, user, input);
      const w = await writeAudited(env, R, null, f, stamp);
      HIST.delete(R.table.id); PKC.clear(); // phiếu mới hiện ngay ở Lịch sử liên hệ / danh sách khách của kế hoạch
      if (apCfg && w.id) bg(notifyApprover(env, R, apCfg, w.id, user, url.origin, true)); // nhắn người phê duyệt
      bg(logAct(env, user, "Thêm", R.def.title, input[R.def.unique || "ten"] || input.tieude || w.id, Object.keys(f).join(", ")));
      return json({ ok: true, failed: w.failed, id: w.id, row: body.fast ? null : await savedRow(env, R, w.id, acc) });
    }
    if (m[2] && method === "PATCH") {
      const input = { ...(body.fields || {}) };
      for (const fm of R.def.form) if (fm.roles && !fm.roles.includes(user.role)) delete input[fm.k];
      await checkAssign(env, R, user, input);
      await dropForeignUsers(env, R, user, input);
      const f = buildFields(R, input, false);
      if (APPROVALS.some((x) => x.key === R.key)) await apFillApp(env, R, input, f).catch(() => null);
      if (R.def.unique && input[R.def.unique] != null) await dupName(env, R, R.def.unique, input[R.def.unique], m[2]);
      if (env.DEMO === "1") { const st0 = {}; if (Object.keys(f).length) stampAudit(R.fields, st0, user, false); demoWrite(R.table.id, m[2], { ...f, ...st0 }); return json({ ok: true, failed: [] }); }
      if (body.checkout && R.key === "ttin" && R.map.ra) { const cur = await getRecord(env, R.table.id, m[2]); if (cur && cur.fields && cur.fields[R.map.ra.name]) throw err(409, "Phiếu này đã check-out rồi, không check-out thêm được"); }
      const stamp = {}; if (Object.keys(f).length) stampAudit(R.fields, stamp, user, false);
      const w = await writeAudited(env, R, m[2], f, stamp);
      HIST.delete(R.table.id); PKC.clear();
      const apCfg = APPROVALS.find((x) => x.key === R.key);
      if (apCfg && apCfg.who.some((k) => input[k] != null && input[k] !== "")) bg(notifyApprover(env, R, apCfg, m[2], user, url.origin)); // đổi người phê duyệt → nhắn người mới
      bg(logAct(env, user, "Sửa", R.def.title, input[R.def.unique || "ten"] || m[2], Object.keys(f).join(", ")));
      return json({ ok: true, failed: w.failed, row: body.fast ? null : await savedRow(env, R, w.id || m[2], acc) });
    }
    if (m[2] && method === "DELETE") {
      if (!canDelete) throw err(403, "Bạn chưa được cấp quyền xóa");
      if (env.DEMO === "1") demoDelete(R.table.id, m[2]); else await deleteRecord(env, R.table.id, m[2]);
      await rawDrop(env, R, m[2]); rawTouch(env, R);
      bg(logAct(env, user, "Xóa", R.def.title, m[2], ""));
      return json({ ok: true });
    }
  }

  // Gợi ý cho ô chọn: người (cột Người) hoặc bản ghi liên kết
  if (path === "/api/lookup" && method === "GET") {
    const R = await resolveEnt(env, url.searchParams.get("e"));
    const f = R && R.map[url.searchParams.get("k")];
    if (!f) throw err(404, "Không có trường này");
    const q = url.searchParams.get("q") || "";
    const kind = kindOf(f);
    const fdef0 = R.def.fields.find((d) => d.k === url.searchParams.get("k"));
    // Cột Người chọn theo Hồ sơ nhân sự (vd Người phê duyệt (app), NVKD nhận): hiện "Tên (Mã NV) – Phòng", ghi mã Lark của người đó
    if (fdef0 && fdef0.ref === "staff" && kind === "user") {
      await loadStaff(env).catch(() => null);
      const perms = await loadPerm(env).catch(() => []);
      const tp = user.role === "Trưởng phòng" && R.def.assign && R.def.assign.includes(url.searchParams.get("k"));
      const mine = noAccent(user.staffDept || user.dept || ""), qq = nrm(q);
      const out = [], seen = new Set();
      // thêm người trong Phân quyền (có tài khoản Lark cùng tổ chức) mà Hồ sơ nhân sự chưa nối được → danh sách không bị trống
      const addPerms = () => {
        for (const p of perms) {
          if (out.length >= 60) break;
          if (!p.active || !p.openId || (p.org || MAIN_ORG) !== MAIN_ORG || seen.has(p.openId)) continue;
          if (qq && !nrm(p.name).includes(qq)) continue;
          if (tp && mine && permTeam(p) !== mine && p.openId !== user.openId) continue;
          seen.add(p.openId); out.push({ id: p.openId, label: p.name }); // chỉ hiện tên
        }
      };
      if (!STAFF_IX || !STAFF_IX.byId.size) { addPerms(); return json(out); }
      {
        for (const s of STAFF_IX.byId.values()) {
          if (s.quit) continue;
          if (qq && !nrm(s.name).includes(qq) && !nrm(s.code || "").includes(qq)) continue;
          if (tp && mine && noAccent(s.dept || "") !== mine) continue;
          const p = perms.find((y) => y.staffId === s.id && y.openId && (y.org || MAIN_ORG) === MAIN_ORG);
          const oid = (p && p.openId) || s.openId || (/^ou_/.test(String(s.lid || "")) ? String(s.lid) : "");
          if (!oid || seen.has(oid)) continue; // cột Người chỉ nhận người có tài khoản Lark cùng tổ chức
          seen.add(oid); out.push({ id: oid, label: s.name || s.code }); // chỉ hiện tên
          if (out.length >= 60) break;
        }
        addPerms();
        return json(out);
      }
    }
    // Cột liên kết sang Hồ sơ nhân sự (cột chính có thể là Mã NV): bỏ qua nhánh dưới, dùng nhánh tìm theo Họ và tên / Mã NV ở sau (lưu bản ghi nhân sự)
    if (fdef0 && fdef0.ref === "staff" && kind === "link") await loadStaff(env).catch(() => null);
    const staffLink = kind === "link" && STAFF_IX && f.linkTable === STAFF_IX.tableId;
    if (fdef0 && fdef0.ref === "staff" && !staffLink) {
      const list = await staffOptions(env, fdef0.need || []);
      const nq = noAccent(q);
      if (kind === "link" && f.linkTable && env.DEMO !== "1") {
        const idx = await linkIndex(env, f.linkTable);
        return json(list.filter((n) => noAccent(n).includes(nq) && idx.has(noAccent(n))).slice(0, 80).map((n) => { const r = idx.get(noAccent(n)); return { id: r.id, label: r.name }; }));
      }
      return json(list.filter((n) => noAccent(n).includes(nq)).slice(0, 80).map((n) => ({ id: n, label: n })));
    }
    // Người mua hàng (Telesale): tìm trong bảng Người liên hệ (lọc theo khách hàng đã chọn nếu được); cột liên kết thì tìm ở bảng được liên kết
    if (fdef0 && fdef0.ref === "contact" && kind !== "link") {
      const t = await resolveTable(env, moduleByKey("lienhe"));
      const nq = noAccent(q), khq = url.searchParams.get("kh") || "";
      const own = async () => { // dự phòng: các tên đã từng nhập ở chính cột này
        const s = new Set(); let pt = "";
        for (let i = 0; i < 4; i++) { const r = await rawPage(env, R, pt, false); for (const x of r.items) { const n = String(cell(x.fields && x.fields[f.name]) || "").trim(); if (n && noAccent(n).includes(nq)) s.add(n); } if (!r.hasMore) break; pt = r.pageToken; }
        return [...s].sort((a, b) => a.localeCompare(b, "vi")).slice(0, 50);
      };
      if (!t) return json((await own()).map((n) => ({ id: n, label: n })));
      const lf = await fieldsOf(env, t.id);
      const nameF = lf.find((x) => /^(ho va ten|ho ten|ten nguoi lien he|nguoi lien he|ten lien he)/.test(noAccent(x.name)) && [1, 3].includes(x.type)) || lf.find((x) => x.primary) || lf[0];
      const khF = lf.find((x) => /khach hang|cong ty|doanh nghiep/.test(noAccent(x.name)) && x !== nameF);
      if (env.DEMO === "1") {
        return json(demoRecords(t.id).filter((r) => noAccent(cell(r.fields[nameF.name])).includes(nq) && (!khq || !khF || noAccent(cell(r.fields[khF.name])).includes(noAccent(khq)))).slice(0, 50).map((r) => { const n = String(cell(r.fields[nameF.name])); return { id: n, label: n + (khF && cell(r.fields[khF.name]) ? " · " + cell(r.fields[khF.name]) : "") }; }));
      }
      const run = async (withKh) => {
        const conds = q ? [{ field_name: nameF.name, operator: "contains", value: [q] }] : [];
        if (withKh && khF && khq) conds.push({ field_name: khF.name, operator: khF.type === 3 ? "is" : "contains", value: [khq] });
        const r = await searchRecords(env, t.id, { fieldNames: [nameF.name, khF && khF.name].filter(Boolean), filter: conds.length ? { conjunction: "and", conditions: conds } : undefined, pageSize: 50 });
        return r.items.map((x) => { const n = String(cell(x.fields[nameF.name]) || "").trim(), k2 = khF ? String(cell(x.fields[khF.name]) || "") : ""; return { id: n, label: n + (k2 ? " · " + k2 : "") }; }).filter((x) => x.id);
      };
      let out = [];
      try { out = await run(true); } catch { out = []; }
      if (!out.length && khq) { try { out = await run(false); } catch { out = []; } }
      if (!out.length) out = (await own()).map((n) => ({ id: n, label: n }));
      return json(out);
    }
    const K0 = fdef0 && fdef0.ref === "kh" ? await resolveEnt(env, "kh") : null;
    if (K0 && !(kind === "link" && f.linkTable && f.linkTable !== K0.table.id)) {
      // Tùy chọn tham chiếu: khách hàng đại diện (kế hoạch: lọc theo Tỉnh/TP cũ đang chọn; Telesale: tìm theo tên)
      const K = K0;
      const nameF = (kind === "link" ? K.fields.find((x) => x.primary) : null) || K.fields.find((x) => /^ten khach hang dai dien/.test(noAccent(x.name)) && x.type === 1) || K.map.ten || K.fields.find((x) => x.primary);
      const provF = K.map.tinh;
      const provs = (url.searchParams.get("tinh") || "").split("|").filter(Boolean);
      if (!nameF) return json([]);
      // Không lọc theo tỉnh: tìm gần đúng theo tên / mã Lark / MST / SĐT (chưa gõ gì thì không hiện danh sách)
      if (!provs.length && R.key !== "ttkh") {
        if (!q.trim() && R.key === "cg") { // chuyển giao: bấm vào ô là hiện sẵn danh sách khách (trang đầu), gõ để tìm thêm
          const r = await rawPage(env, K, "", false), list = [];
          for (const it of r.items) { const s = shapeEnt(K, it), n = String(s.v.ten || cell(it.fields && it.fields[nameF.name]) || ""); if (n && !s.v.thuhoi && entVisible(acc, K.def, s)) list.push({ id: kind === "link" ? it.record_id : n, label: n + (s.v.tinh ? " · " + s.v.tinh : "") }); }
          return json(list.sort((a, b) => a.label.localeCompare(b.label, "vi")).slice(0, 30));
        }
        if (!q.trim()) return json([]);
        const found = [];
        let pt = "";
        for (let i = 0; i < 16; i++) {
          const r = await rawPage(env, K, pt, false);
          for (const it of r.items) {
            const s = shapeEnt(K, it), n = String(s.v.ten || cell(it.fields && it.fields[nameF.name]) || "");
            if (!n || s.v.thuhoi) continue; // khách đã thu hồi không hiện để chọn
            const sc = Math.max(fuzzyScore(q, n), ...[s.v.malark, s.v.mst, s.v.sdtdn, s.v.dtmua].filter(Boolean).map((x) => (noAccent(String(x)).replace(/\s/g, "").includes(noAccent(q).replace(/\s/g, "")) ? 90 : 0)));
            if (sc > 0) found.push({ id: kind === "link" ? it.record_id : n, label: n + (s.v.tinh ? " · " + s.v.tinh : ""), sc });
          }
          if (!r.hasMore) break; pt = r.pageToken;
        }
        found.sort((a, b) => b.sc - a.sc || a.label.localeCompare(b.label, "vi"));
        return json(found.slice(0, 30).map(({ id, label }) => ({ id, label })));
      }
      const provOp = provF && provF.type === 3 ? "is" : "contains"; // cột Chọn một chỉ nhận "is", Chọn nhiều/văn bản dùng "contains"
      const provConds = !provF ? [] : provs.map((p) => ({ field_name: provF.name, operator: provOp, value: [p] }));
      const filter = !provConds.length ? undefined : provConds.length === 1 ? { conjunction: "and", conditions: provConds } : { conjunction: "or", conditions: provConds };
      const cols = [...new Set([K.map.ten, K.map.ten_dd, K.map.ten_t, K.map.thuhoi, nameF].filter(Boolean).map((c) => c.name))];
      // Lọc theo tỉnh ở Lark, còn tên thì lọc ở app (tên có thể nằm ở nhiều cột)
      const out = []; let pt = "";
      for (let i = 0; i < 16 && out.length < 50; i++) {
        const r = env.DEMO === "1"
          ? { items: demoRecords(K.table.id).filter((x) => !provs.length || !provF || provs.some((p) => noAccent(cell(x.fields[provF.name])).includes(noAccent(p)))), hasMore: false }
          : await searchRecords(env, K.table.id, { fieldNames: cols, filter, pageToken: pt, pageSize: 500 });
        for (const x of r.items) {
          const s = shapeEnt(K, x), n = String(s.v.ten || cell(x.fields && x.fields[nameF.name]) || "");
          if (!n || s.v.thuhoi || (q.trim() && !fuzzyScore(q, n))) continue;
          out.push({ id: kind === "link" ? x.record_id : n, label: n });
          if (out.length >= 50) break;
        }
        if (!r.hasMore) break; pt = r.pageToken;
      }
      return json(out);
    }
    if (kind === "user") {
      // Trưởng phòng chỉ gán được người trong phòng/nhóm của mình
      const tp = user.role === "Trưởng phòng" && R.def.assign && R.def.assign.includes(url.searchParams.get("k"));
      const mine = noAccent(user.staffDept || user.dept || "");
      const list = (await loadPerm(env)).filter((p) => p.active && p.org === MAIN_ORG && p.openId && noAccent(p.name).includes(noAccent(q)) && (!tp || p.openId === user.openId || (mine && permTeam(p) === mine)));
      return json(list.slice(0, 30).map((p) => ({ id: p.openId, label: p.name })));
    }
    if (kind === "link" && STAFF_IX && f.linkTable === STAFF_IX.tableId) {
      // Liên kết Hồ sơ nhân sự: chọn theo Họ và tên / Mã NV (trong và ngoài tổ chức), bỏ người nghỉ việc; Trưởng phòng chỉ người cùng Phòng
      const tp = user.role === "Trưởng phòng" && R.def.assign && R.def.assign.includes(url.searchParams.get("k"));
      const mine = noAccent(user.staffDept || user.dept || ""), qq = nrm(q);
      const list = (staffRowsCache ? staffRowsCache.rows : []).filter((s) => !s.quit && (s.name || s.code)
        && (!qq || nrm(s.name).includes(qq) || nrm(s.code).includes(qq))
        && (!tp || s.id === user.staffId || noAccent(s.dept || "") === mine));
      return json(list.slice(0, 30).map((s) => ({ id: s.id, label: s.name || s.code }))); // chỉ hiện tên (vẫn tìm được theo Mã NV)
    }
    if (kind === "link" && f.linkTable) {
      // Hiện TÊN để chọn (không hiện mã): tên lấy theo các cột "Tên KH / Tên khách hàng…", ghi vẫn bằng mã bản ghi
      const cols = nameCols(await fieldsOf(env, f.linkTable)), need = cols.map((c) => c.name);
      const nq = noAccent(q.trim()), out = [], seen = new Set();
      const add = (id, n) => { if (n && !seen.has(id) && (!nq || noAccent(n).includes(nq)) && out.length < 30) { seen.add(id); out.push({ id, label: n }); } };
      if (env.DEMO === "1") { for (const r of demoRecords(f.linkTable)) add(r.record_id, pickName(r.fields, cols)); return json(out); }
      const conds = [];
      // thu thập: khách hàng lọc theo Tỉnh đã chọn ở trên
      const tinhQ = url.searchParams.get("tinh") || "";
      if (tinhQ && R.key === "ttin" && url.searchParams.get("k") === "khach") {
        const K = await resolveEnt(env, "kh");
        if (K && K.table.id === f.linkTable && K.map.tinh) conds.push({ field_name: K.map.tinh.name, operator: K.map.tinh.type === 3 ? "is" : "contains", value: [tinhQ] });
      }
      const filterOf = (extra) => (conds.length || extra ? { conjunction: "and", conditions: extra ? [...conds, extra] : conds } : undefined);
      // 1) tìm ngay trên Lark ở các cột chữ (thấy được cả dòng mới thêm)
      if (nq) for (const c of cols.filter((x) => x.type === 1).slice(0, 2)) {
        try { const r = await searchRecords(env, f.linkTable, { fieldNames: need, filter: filterOf({ field_name: c.name, operator: "contains", value: [q.trim()] }), pageSize: 30 }); for (const x of r.items) add(x.record_id, pickName(x.fields, cols)); } catch { /* cột không lọc được */ }
      }
      // 2) tên nằm ở cột chọn / công thức: lọc ở app
      if (out.length < 30 && !conds.length && nq) {
        for (const [id, n] of await linkNames(env, f.linkTable)) add(id, n);
      } else if (out.length < 30) {
        let pt = "";
        for (let i = 0; i < 6 && out.length < 30; i++) {
          const r = await searchRecords(env, f.linkTable, { fieldNames: need, filter: filterOf(), pageToken: pt, pageSize: nq ? 500 : 100 });
          for (const x of r.items) add(x.record_id, pickName(x.fields, cols));
          if (!r.hasMore) break; pt = r.pageToken;
        }
      }
      return json(out);
    }
    return json([]);
  }

  // ---- Phê duyệt (tab ở Công việc của tôi): phiếu "Chờ duyệt" của Kế hoạch thị trường, Chuyển giao. Thêm loại phiếu: thêm vào APPROVALS ----
  if (path.startsWith("/api/approvals") && env.APPROVAL_SINCE) { const t = Date.parse(env.APPROVAL_SINCE + "T00:00:00+07:00"); if (t) AP_SINCE = t; }
  if (path === "/api/approvals" && method === "GET") {
    const priv = admin || PRIV.includes(user.role);
    const groups = []; let count = 0;
    for (const cfg of APPROVALS) {
      const R = await resolveEnt(env, cfg.key).catch(() => null);
      if (!R || !R.map[cfg.status]) continue;
      const items = [], recs = [], seen = new Map();
      let pt = "";
      for (let i = 0; i < 20; i++) {
        const r = await rawPage(env, R, pt, url.searchParams.get("fresh") === "1", true);
        for (const it of r.items) {
          const s = shapeEnt(R, it), sv = String(s.v[cfg.status] || "").trim() || "(trống)";
          if (apOld(cfg, s.v, s.ct)) continue; // trước mốc ngày: bỏ qua hẳn
          seen.set(sv, (seen.get(sv) || 0) + 1);
          if (apIs(cfg, s.v)) recs.push([it, s]);
        }
        if (!r.hasMore) break; pt = r.pageToken;
      }
      const shaped = await fillLinks(env, R, recs.map((x) => x[0]), recs.map((x) => x[1]));
      shaped.forEach((s, i) => {
        const mine = apMine(R, cfg, recs[i][0], user, acc);
        if (!mine && !priv) return;
        count++;
        items.push({ id: s.id, mine, can: mine || priv, noti: NOTI.get(s.id) || null, status: String(s.v[cfg.status] || ""), title: cfg.title(s.v), info: cfg.info(s.v), row: scrub(acc, s) });
      });
      groups.push({ key: cfg.key, title: cfg.name, meta: entMeta(R, user), canWrite: kindOf(R.map[cfg.status]) !== "ro" && canWrite,
        note: kindOf(R.map[cfg.status]) === "ro" ? `Cột "${R.map[cfg.status].name}" là công thức / tra cứu nên app không ghi được: hãy duyệt trong Base.` : "", items,
        col: R.map[cfg.status].name, seen: [...seen].sort((a, b) => b[1] - a[1]).slice(0, 10), hidden: recs.length - items.length });
    }
    return json({ groups, count, since: AP_SINCE, sent: env.DEMO === "1" ? DEMO_SENT.slice(-5) : undefined });
  }
  // Đã gửi duyệt (Công việc của tôi): phiếu do chính mình tạo, kèm kết quả duyệt, từ mốc AP_SINCE; mới nhất lên trên
  if (path === "/api/approvals/mine" && method === "GET") {
    const me = nrm(user.name), same = (x) => !!me && String(x || "").split(/\s*[,;\n]\s*/).some((n) => nrm(n) === me), groups = [];
    for (const cfg of APPROVALS) {
      const R = await resolveEnt(env, cfg.key).catch(() => null);
      if (!R || !R.map[cfg.status]) continue;
      // người gửi = Mã NV tạo; phiếu chưa có mã thì theo Người nhập (app), rồi tới NVKD đề xuất (kế hoạch thị trường)
      const own = (rec, v) => {
        const mf = R.map.manv, raw = mf && rec.fields ? cell(rec.fields[mf.name]) : "";
        if (raw) return (!!acc.code && staffFrom(mf, rec.fields[mf.name]).some((s) => staffKey(s) === acc.code)) || same(v.manv);
        if (v.nguoinhap) return same(v.nguoinhap);
        return cfg.key === "ttkh" && same(v.nvkd);
      };
      const at = (s) => [s.v.ngaytao, s.v.tgtao, s.v.tgnhap, s.v.ngaydx, s.v.ngay, s.v.start].find((x) => typeof x === "number") || s.ct || 0;
      const recs = []; let pt = "";
      for (let i = 0; i < 20; i++) {
        const r = await rawPage(env, R, pt, url.searchParams.get("fresh") === "1", true);
        for (const it of r.items) {
          const s = shapeEnt(R, it);
          if (!own(it, s.v) || apOld(cfg, s.v, s.ct) || (!cfg.date && at(s) && at(s) < AP_SINCE)) continue;
          recs.push([it, s]);
        }
        if (!r.hasMore) break; pt = r.pageToken;
      }
      const shaped = await fillLinks(env, R, recs.map((x) => x[0]), recs.map((x) => x[1]));
      const items = shaped.map((s) => {
        const txt = String(s.v[cfg.status] || (cfg.alt && s.v[cfg.alt]) || "").trim(), n = noAccent(txt);
        const st = apIs(cfg, s.v) ? "wait" : /tu choi|khong|huy/.test(n) ? "no" : /duyet|dong y|dien ra|hoan thanh/.test(n) ? "ok" : "other";
        return { id: s.id, at: at(s), st, status: txt, title: cfg.title(s.v), info: cfg.info(s.v), noti: st === "wait" ? NOTI.get(s.id) || null : null, row: scrub(acc, s) };
      }).sort((a, b) => b.at - a.at);
      groups.push({ key: cfg.key, title: cfg.name, meta: entMeta(R, user), total: items.length, wait: items.filter((x) => x.st === "wait").length, items: items.slice(0, 200) });
    }
    return json({ groups, since: AP_SINCE, noCode: !user.staffCode || user.staffCode.startsWith("#") }); // noCode: tài khoản chưa có Mã NV → phiếu tạo ra không ghi được người tạo
  }
  // Gửi lại tin cho người phê duyệt (phiếu tạo thẳng trong Base, hoặc người duyệt chưa thấy tin)
  if ((m = path.match(/^\/api\/approvals\/(\w+)\/([^/]+)\/notify$/)) && method === "POST") {
    const cfg = APPROVALS.find((x) => x.key === m[1]);
    if (!cfg) throw err(404, "Không có loại phiếu này");
    if (!canWrite) throw err(403, "Bạn chỉ có quyền xem");
    const R = await resolveEnt(env, cfg.key);
    const r = await notifyApprover(env, R, cfg, m[2], user, url.origin);
    if (!r.ok) throw err(400, r.err || "Chưa gửi được tin");
    return json(r);
  }
  if ((m = path.match(/^\/api\/approvals\/(\w+)\/([^/]+)$/)) && method === "POST") {
    const cfg = APPROVALS.find((x) => x.key === m[1]);
    if (!cfg) throw err(404, "Không có loại phiếu này");
    if (!canWrite) throw err(403, "Bạn chỉ có quyền xem");
    const R = await resolveEnt(env, cfg.key);
    if (TAB_ENTS.has(cfg.key)) await tabBump(env); // duyệt chuyển giao → Lịch sử chuyển giao tính lại
    const sf = R && R.map[cfg.status];
    if (!sf) throw err(400, "Bảng chưa có cột trạng thái duyệt");
    if (kindOf(sf) === "ro") throw err(400, `Cột "${sf.name}" là công thức / tra cứu, app không ghi được. Hãy duyệt trong Base.`);
    const rec = env.DEMO === "1" ? demoRecords(R.table.id).find((r) => r.record_id === m[2]) : await getRecord(env, R.table.id, m[2]);
    if (!rec) throw err(404, "Không thấy phiếu");
    const s = shapeEnt(R, rec);
    // trạng thái duyệt còn trống (phiếu mới, cột ngày tra cứu có thể chưa tính / khác dạng) → vẫn cho duyệt
    if (!apIs(cfg, s.v) && !(apTest(s.v[cfg.status]) == null && (!cfg.alt || apTest(s.v[cfg.alt]) == null))) throw err(409, `Phiếu này không còn chờ duyệt (đang là "${s.v[cfg.status] || "trống"}")`);
    if (!(admin || PRIV.includes(user.role) || apMine(R, cfg, rec, user, acc))) throw err(403, "Bạn không phải người phê duyệt của phiếu này");
    const ok = body.action === "ok";
    // Ghi đúng giá trị "Phê duyệt" / "Không phê duyệt" (dùng lựa chọn sẵn có nếu trùng tên, khác hoa thường / dấu)
    const opts = sf.options || [];
    const want = ok ? cfg.okVal || "Phê duyệt" : cfg.noVal || "Không phê duyệt";
    const val = opts.find((o) => noAccent(o).trim() === noAccent(want)) || want;
    const fields = { [sf.name]: kindOf(sf) === "multi" ? [val] : val };
    const nf = cfg.noteKey && R.map[cfg.noteKey];
    if (!ok && body.note && nf && kindOf(nf) === "text") { const old = String(s.v[cfg.noteKey] || ""); fields[nf.name] = (old ? old + "\n" : "") + "Từ chối (" + (user.name || "") + "): " + String(body.note); } // ghi thêm, không xóa nội dung cũ
    const stamp = {}; stampAudit(R.fields, stamp, user, false);
    if (env.DEMO === "1") demoWrite(R.table.id, m[2], { ...fields, ...stamp });
    else await writeAudited(env, R, m[2], fields, stamp);
    bg(logAct(env, user, ok ? "Duyệt" : "Từ chối", R.def.title, cfg.title(s.v), val + (body.note ? " — " + body.note : "")));
    return json({ ok: true, value: val });
  }

  // Kế hoạch đang diễn ra mà người dùng được tham gia (cho form Thu thập thông tin)
  if (path === "/api/plans/active" && method === "GET") {
    const R = await resolveEnt(env, "ttkh");
    if (!R) return json([]);
    const out = [];
    let pt = "";
    for (let i = 0; i < 3; i++) {
      const r = await rawPage(env, R, pt, false);
      for (const rec of r.items) {
        const row = shapeEnt(R, rec);
        if (!/dang dien ra/.test(noAccent(row.v.tinhtrang || ""))) continue;
        const mine = acc.full || [row.v.nvkd, row.v.thamgia, row.v.thamgia_u, row.v.allnv].some((t) => { const n = noAccent(t || ""); return n && acc.names.some((x) => n.includes(x)); });
        if (mine) out.push({ id: row.id, label: row.v.noidung || row.v.tieude || row.id, tinh: row.v.tinh || "", nv: row.v.allnv || row.v.nvkd || "",
          nkh: R.map.dskh ? deepLinkIds(rec.fields && rec.fields[R.map.dskh.name]).length : 0 }); // số khách trong "Danh sách khách hàng dự kiến"
      }
      if (!r.hasMore) break;
      pt = r.pageToken;
    }
    return json(out);
  }

  // Việc của tôi → khách hàng trong "Danh sách khách hàng dự kiến" của một kế hoạch + trạng thái đã ghé (theo phiếu thu thập gắn kế hoạch này)
  if ((m = path.match(/^\/api\/plans\/([^/]+)\/customers$/)) && method === "GET") {
    const P = await resolveEnt(env, "ttkh");
    if (!P || !P.map.dskh) return json({ items: [], note: "Bảng kế hoạch chưa có cột Danh sách khách hàng dự kiến" });
    const hit = PKC.get(m[1] + "|" + user.openId + "|" + user.name);
    if (hit && Date.now() - hit.at < 60_000) return json(hit.data); // kết quả vừa tính (xoá ngay khi có phiếu thu thập mới / sửa)
    // kế hoạch: đọc từ trang danh sách đã lưu đệm (Danh sách kế hoạch đang diễn ra vừa đọc) → không gọi Lark; không thấy mới đọc theo mã
    let prec = null;
    if (env.DEMO === "1") prec = demoRecords(P.table.id).find((r) => r.record_id === m[1]);
    else {
      let pt = "";
      for (let i = 0; i < 3 && !prec; i++) { const r = await rawPage(env, P, pt, false); prec = r.items.find((x) => x.record_id === m[1]) || null; if (!r.hasMore) break; pt = r.pageToken; }
      if (!prec) prec = await getRecord(env, P.table.id, m[1]).catch(() => null);
    }
    if (!prec) throw err(404, "Không thấy kế hoạch");
    const prow = shapeEnt(P, prec);
    const inPlan = acc.full || [prow.v.nvkd, prow.v.thamgia, prow.v.thamgia_u, prow.v.allnv].some((t) => { const n = noAccent(t || ""); return n && acc.names.some((x) => n.includes(x)); });
    if (!inPlan) throw err(403, "Bạn không tham gia kế hoạch này");
    const kids = [...new Set(deepLinkIds(prec.fields && prec.fields[P.map.dskh.name]))].slice(0, 200);
    if (!kids.length) return json({ items: [], note: prow.v.dskh_old ? "Kế hoạch này ghi khách hàng ở cột dữ liệu cũ (dạng chữ) nên chưa hiện được danh sách" : "Kế hoạch chưa chọn khách hàng dự kiến" });
    const [K, T] = await Promise.all([resolveEnt(env, "kh"), resolveEnt(env, "ttin").catch(() => null)]);
    // phiếu thu thập gắn kế hoạch này: chỉ tìm phiếu từ ngày bắt đầu kế hoạch (trừ 2 ngày) và chỉ lấy vài cột → nhanh, không quét cả bảng
    const loadVisits = async () => {
      if (!T || !T.map.kehoach || !T.map.khach) return [];
      if (env.DEMO === "1") return demoRecords(T.table.id);
      const st = [prow.v.start, prow.v.ngaydx].find((x) => typeof x === "number");
      if (!st) { const h = await histIndex(env, T).catch(() => null); return h ? [...new Set(kids.flatMap((k) => h.byId.get(k) || []))] : []; }
      const from = String(st - 2 * 864e5), names = [...new Set(["khach", "kehoach", "vao", "ra", "ngay", "manv", "nguoinhap", "nv"].map((k) => T.map[k] && T.map[k].name).filter(Boolean))];
      const conds = ["vao", "ngay"].filter((k) => T.map[k] && ["date", "datetime"].includes(kindOf(T.map[k]))).map((k) => ({ field_name: T.map[k].name, operator: "isGreater", value: ["ExactDate", from] }));
      if (!conds.length) { const h = await histIndex(env, T).catch(() => null); return h ? [...new Set(kids.flatMap((k) => h.byId.get(k) || []))] : []; }
      const out = []; let pt = "";
      for (let i = 0; i < 6; i++) {
        const r = await searchRecords(env, T.table.id, { fieldNames: names, filter: { conjunction: "or", conditions: conds }, pageToken: pt, pageSize: 500 });
        out.push(...r.items); if (!r.hasMore) break; pt = r.pageToken;
      }
      return out;
    };
    // tên, tỉnh, địa chỉ khách (đọc theo mã, 100 khách / lệnh) — chạy song song với tìm phiếu thu thập
    const [krecs, vrecs] = await Promise.all([
      !K ? [] : env.DEMO === "1" ? demoRecords(K.table.id).filter((r) => kids.includes(r.record_id)) : batchGetRecords(env, K.table.id, kids).catch(() => []),
      loadVisits().catch(() => []),
    ]);
    const info = new Map();
    for (const r of krecs) { const s = shapeEnt(K, r); info.set(r.record_id, { name: s.v.ten || "", tinh: s.v.tinh || "", diachi: s.v.diachi_moi || "", buyer: s.v.phutrachmua || "" }); }
    const visits = new Map();
    if (T && T.map.kehoach) {
      const mineV = vrecs.filter((it) => deepLinkIds(it.fields && it.fields[T.map.kehoach.name]).includes(m[1]));
      const list = (kid) => mineV.filter((it) => deepLinkIds(it.fields && it.fields[T.map.khach.name]).includes(kid));
      const now = Date.now();
      for (const kid of kids) {
        const vs = list(kid).map((it) => shapeEnt(T, it));
        if (!vs.length) continue;
        const t = (x) => x.v.ra || x.v.vao || x.v.ngay || x.ct || 0;
        vs.sort((a, b) => t(b) - t(a));
        const open = vs.find((x) => x.v.vao && !x.v.ra && now - x.v.vao < 3 * 864e5);
        const last = open || vs[0];
        const nv = String(last.v.manv || last.v.nguoinhap || last.v.nv || "").split(/\s*,\s*/)[0];
        visits.set(kid, { status: open ? "open" : "done", n: vs.length, at: t(last), who: nv, ttin: last.id, mine: !!nv && noAccent(nv) === noAccent(user.name || "") });
      }
    }
    const items = kids.map((id) => ({ id, ...(info.get(id) || { name: "(không đọc được khách hàng)", tinh: "" }), visit: visits.get(id) || null }));
    const data = { items, plan: { id: prow.id, label: prow.v.noidung || prow.v.tieude || prow.id, tinh: prow.v.tinh || "" } };
    if (PKC.size > 300) PKC.clear();
    PKC.set(m[1] + "|" + user.openId + "|" + user.name, { at: Date.now(), data });
    return json(data);
  }

  // Tải ảnh/tệp lên Base
  if (path === "/api/upload" && method === "POST") {
    if (!canWrite) throw err(403, "Bạn chỉ có quyền xem");
    const fd = await request.formData();
    const file = fd.get("file");
    if (!file || typeof file === "string") throw err(400, "Thiếu tệp");
    if (file.size > 20 * 1024 * 1024) throw err(400, "Tệp quá 20 MB");
    const mime = file.type || "";
    const bytes = await file.arrayBuffer();
    if (env.DEMO === "1") return json({ token: "demo-" + Date.now(), name: file.name });
    const token = await uploadMedia(env, { name: file.name, mime, bytes, parentType: mime.startsWith("image/") ? "bitable_image" : "bitable_file" });
    return json({ token, name: file.name });
  }

  // Xem ảnh/tệp: chuyển hướng tới link tạm của Lark (kiểm tra quyền xem bản ghi bằng việc phải đăng nhập)
  if (path === "/api/file" && method === "GET") {
    const R = await resolveEnt(env, url.searchParams.get("e"));
    const f = R && R.map[url.searchParams.get("k")];
    const rec = url.searchParams.get("r"), tok = url.searchParams.get("t");
    if (!f || !rec || !tok) throw err(400, "Thiếu tham số");
    if (env.DEMO === "1") return new Response("demo", { status: 404 });
    let extra = { bitablePerm: { tableId: R.table.id, attachments: { [f.id]: { [rec]: [tok] } } } };
    let att = null;
    if (kindOf(f) === "ro") { // tệp lấy qua cột tra cứu: quyền tải theo bảng gốc, lấy từ chính bản ghi trên máy chủ (không nhận từ trình duyệt)
      let r0 = null;
      try { r0 = await getRecord(env, R.table.id, rec); } catch { r0 = null; }
      att = r0 && findAtt(r0.fields && r0.fields[f.name], tok);
      if (!att) { // đọc theo trang danh sách (cùng dạng dữ liệu đã hiện trên app)
        let pt = "";
        for (let i = 0; i < 20 && !att; i++) { const r = await rawPage(env, R, pt, false); const it = r.items.find((x) => x.record_id === rec); if (it) { r0 = it; att = findAtt(it.fields && it.fields[f.name], tok); break; } if (!r.hasMore) break; pt = r.pageToken; }
      }
      if (!att) throw err(404, "Không thấy tệp trong bản ghi");
      if (R.def && R.key !== "pn" && !entVisible(acc, R.def, shapeEnt(R, r0))) throw err(403, "Không có quyền xem tệp này");
      extra = attExtra(att);
    }
    let u = "";
    try { u = await tmpDownloadUrl(env, tok, extra); } catch { u = ""; }
    let srcInfo = att ? "chưa tìm thấy bảng gốc chứa tệp" : "";
    if (!u && att) { // tìm bảng / bản ghi gốc chứa tệp rồi xin quyền tải theo bảng đó
      try {
        const src = await attSource(env, f, tok);
        if (src) {
          srcInfo = `bảng gốc: ${((await tables(env)).find((t) => t.id === src.tableId) || {}).name || src.tableId}`;
          const ex2 = (src.att && attExtra(src.att)) || { bitablePerm: { tableId: src.tableId, attachments: { [src.fieldId]: { [src.recordId]: [tok] } } } };
          try { u = await tmpDownloadUrl(env, tok, ex2); } catch { u = ""; }
          if (!u && src.att && attExtra(src.att)) { try { u = await tmpDownloadUrl(env, tok, { bitablePerm: { tableId: src.tableId, attachments: { [src.fieldId]: { [src.recordId]: [tok] } } } }); } catch { u = ""; } }
        }
      } catch { /* thử cách dự phòng bên dưới */ }
    }
    if (!u && att) { try { u = await tmpDownloadUrl(env, tok, null); } catch { u = ""; } }
    if (!u && att && att.url) { // dự phòng: tải qua máy chủ bằng url Lark kèm sẵn
      const res = await fetch(att.url, { headers: { Authorization: `Bearer ${await getTenantToken(env)}` } });
      if (res.ok) return new Response(res.body, { headers: { "Content-Type": res.headers.get("Content-Type") || "application/octet-stream", "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(att.name || "tep")}`, "Cache-Control": "private, max-age=600" } });
    }
    if (!u) throw err(404, `Lark không cho tải tệp này (ứng dụng cần quyền đọc bảng chứa tệp gốc${srcInfo ? " — " + srcInfo : ""})`);
    return new Response(null, { status: 302, headers: { Location: u, "Cache-Control": "private, max-age=600" } });
  }

  // ---- Bảng dữ liệu chung (module chưa có thực thể riêng) ----
  if ((m = path.match(/^\/api\/m\/([a-z0-9]+)(?:\/([^/]+))?$/))) {
    const mod = moduleByKey(m[1]);
    if (!mod || mod.type !== "table" || (mod.adminOnly && !admin)) throw err(404, "Không có mục này");
    if (!modAllowed(user, mod)) throw err(403, "Bạn chưa được cấp quyền xem mục này");
    const t = await resolveTable(env, mod);
    if (!t) return json({ missing: true, module: mod.title, hint: `Chưa thấy bảng khớp "${mod.match}" trong Base` });
    await ensureAuditCols(env, t, await fieldsOf(env, t.id)); // 4 cột tạo / sửa trên app
    const fields = (await fieldsOf(env, t.id)).filter((f) => (admin || !/^nguoi (nhap|sua)( \(app\))?$/.test(noAccent(f.name))));
    const ownerF = fields.find((f) => OWNER_RE.test(noAccent(f.name)) && [1, 11, 3, 18, 21].includes(f.type));
    const deptF = fields.find((f) => DEPT_RE.test(noAccent(f.name)) && [1, 3].includes(f.type));
    const vis = (rec) => {
      if (acc.full) return true;
      const fl = rec.fields || {};
      if (deptF && acc.groups.length && acc.groups.includes(noAccent(cell(fl[deptF.name])))) return true;
      if (!ownerF) return !deptF || !acc.groups.length ? true : false;
      const v = noAccent(cell(fl[ownerF.name]));
      return !!v && acc.names.some((n) => v.includes(n));
    };
    const shape = (rec) => {
      const row = { id: rec.record_id, v: {} };
      for (const fl of fields) { const raw = rec.fields ? rec.fields[fl.name] : undefined; if (raw !== undefined) row.v[fl.name] = shapeVal(kindOf(fl), raw); }
      return row;
    };
    // Hồ sơ nhân sự: chỉ hiện người đang làm việc (bỏ trạng thái nghỉ việc / thôi việc / ngừng) và cột Nhóm KD không trống
    const sc = mod.key === "nhansu" ? staffCols(fields) : null;
    const keepStaff = (rec) => {
      if (!sc) return true;
      const fl = rec.fields || {};
      if (sc.status && quitRe.test(noAccent(cell(fl[sc.status.name])))) return false;
      if (sc.team && !String(cell(fl[sc.team.name]) || "").trim()) return false;
      return true;
    };
    if (!m[2] && method === "GET") {
      const items = [];
      let pt = url.searchParams.get("pt") || "", more = false;
      for (let i = 0; i < 3 && items.length < 150; i++) {
        // nhật ký: lấy bản ghi mới nhất trước (nếu đọc theo thứ tự cũ, 150 dòng đầu là dòng cũ nên dòng mới không hiện)
        const tf = mod.key === "nhatky" ? fields.find((f) => f.type === 5 || f.type === 1001) : null;
        const r = env.DEMO === "1" ? { items: demoRecords(t.id), hasMore: false, pageToken: "" }
          : tf ? await searchRecords(env, t.id, { sort: [{ field_name: tf.name, desc: true }], pageToken: pt, pageSize: 100 })
          : await listRecords(env, t.id, pt, 200);
        items.push(...r.items.filter(vis).filter(keepStaff).map(shape));
        pt = r.pageToken; more = r.hasMore;
        if (!more) break;
      }
      return json({
        table: t.name,
        fields: fields.map((f) => ({ name: f.name, type: f.type, primary: f.primary, options: f.options, editable: ["text", "num", "sel", "multi", "date", "datetime", "bool"].includes(kindOf(f)) })),
        rows: items, next: more ? pt : "",
      });
    }
    if (!canWrite) throw err(403, "Bạn chỉ có quyền xem");
    if (!m[2] && method === "POST" ? !canAddMod(mod) : !canEditMod(mod)) throw err(403, !m[2] && method === "POST" ? NO_ADD : NO_EDIT);
    const toFields = (inp) => {
      const out = {};
      for (const f of fields) if (f.name in inp && ["text", "num", "sel", "multi", "date", "datetime", "bool"].includes(kindOf(f))) { const x = toLark(f, inp[f.name]); if (x !== undefined) out[f.name] = x; }
      return out;
    };
    if (!m[2] && method === "POST") {
      const f = toFields(body.fields || {});
      if (!Object.keys(f).length) throw err(400, "Chưa nhập dữ liệu");
      if (env.DEMO === "1") { const st0 = {}; stampAudit(fields, st0, user, true); demoWrite(t.id, null, { ...f, ...st0 }); }
      else {
        const stamp = {}; stampAudit(fields, stamp, user, true);
        try { await createRecord(env, t.id, { ...f, ...stamp }); } catch (e) { if (!Object.keys(stamp).length || !/Lark 12540/.test(e.message)) throw e; await createRecord(env, t.id, f); }
        bg(logAct(env, user, "Thêm", t.name, "", Object.keys(f).join(", ")));
      }
      return json({ ok: true });
    }
    if (m[2] && method === "PATCH") {
      const f = toFields(body.fields || {});
      if (env.DEMO === "1") { const st0 = {}; if (Object.keys(f).length) stampAudit(fields, st0, user, false); demoWrite(t.id, m[2], { ...f, ...st0 }); }
      else {
        const stamp = {}; if (Object.keys(f).length) stampAudit(fields, stamp, user, false);
        try { await updateRecord(env, t.id, m[2], { ...f, ...stamp }); } catch (e) { if (!Object.keys(stamp).length || !/Lark 12540/.test(e.message)) throw e; await updateRecord(env, t.id, m[2], f); }
        bg(logAct(env, user, "Sửa", t.name, m[2], Object.keys(f).join(", ")));
      }
      return json({ ok: true });
    }
    if (m[2] && method === "DELETE") {
      if (!canDelete) throw err(403, "Bạn chưa được cấp quyền xóa");
      if (env.DEMO === "1") demoDelete(t.id, m[2]); else await deleteRecord(env, t.id, m[2]);
      bg(logAct(env, user, "Xóa", t.name, m[2], ""));
      return json({ ok: true });
    }
  }

  // ---- Admin: phân quyền / duyệt ----
  if (path === "/api/permissions" && method === "GET") {
    if (!admin) throw err(403, "Không đủ quyền");
    if (Date.now() - permSyncAt > 600_000) { permSyncAt = Date.now(); bg(syncPermUsers(env).catch(() => 0).then(() => linkStaffNow(env))); } // điền bù "Tài khoản Lark" + nối hồ sơ ở nền (10 phút/lần)
    const st = await loadStaff(env).catch(() => ({ t: null, rows: [] }));
    const sById = new Map(st.rows.map((s) => [s.id, s]));
    return json({
      rows: (await loadPerm(env)).map(({ recordId, name, email, role, dept, scope, status, org, viewNames, viewGroups, viewMods, editMods, addMods, canEdit, canDelete, larkUser, openId, staffId }) => {
        const s = staffId && sById.get(staffId);
        return { recordId, name, email, role, dept, scope, status, org, viewNames, viewGroups, viewMods: viewMods || [], editMods: editMods || [], addMods: Array.isArray(addMods) ? addMods : null, canEdit, canDelete, linked: !!larkUser && larkUser === openId,
          staff: s ? { code: s.code, name: s.name, dept: s.dept, phong: s.phong, quit: s.quit } : null };
      }),
      staffTable: st.t ? st.t.name : "",
      // Nhóm KD: lấy đúng các lựa chọn của cột "Nhóm KD" trong Hồ sơ nhân sự (cột không phải dạng chọn thì lấy các giá trị đang có)
      groupOptions: (st.teamOpts && st.teamOpts.length ? st.teamOpts : [...new Set(st.rows.filter((s) => !s.quit && s.dept).map((s) => s.dept))].sort((a, b) => a.localeCompare(b, "vi"))),
      // Nhân viên để tích "Xem thêm nhân viên": người đang làm, có điền cột Nhóm KD trong hồ sơ
      staffList: st.rows.filter((s) => !s.quit && s.name && s.dept).map((s) => ({ code: s.code, name: s.name, team: s.dept })).sort((a, b) => a.name.localeCompare(b.name, "vi")),
      modules: PICK_MODULES(),
    });
  }
  // Admin: tạo cột "Mã NV tạo", "Mã NV sửa", "Thời gian sửa (app)" ở mọi bảng app đang nối (bảng đã có cột thì bỏ qua); dry=chạy thử
if (path === "/api/admin/ensure-cols" && method === "POST") {
    if (!admin) throw err(403, "Không đủ quyền");
    const dry = body.dry !== false;
    const seen = new Map(); // table_id → { bảng, tên mục }; đọc bảng trực tiếp (không qua resolveEnt để chạy thử không tạo cột)
    for (const [key, def] of Object.entries(ENTITIES)) { if (def.inner) continue; const t = await resolveTable(env, { key, alias: def.mapKey, match: def.tableMatch }).catch(() => null); if (t && !seen.has(t.id)) seen.set(t.id, { table: t, mod: def.title }); }
    for (const md of MODULES) {
      if (!md.match || md.type === "entity" || md.type === "dashboard" || md.type === "perm") continue;
      const t = await resolveTable(env, md).catch(() => null);
      if (t && !seen.has(t.id)) seen.set(t.id, { table: t, mod: md.title });
    }
    const rows = [];
    await loadStaff(env).catch(() => null);
    for (const [tid, { table, mod }] of seen) {
      if ((STAFF_IX && tid === STAFF_IX.tableId) || AUDIT_SKIP.test(noAccent(table.name))) continue; // Hồ sơ nhân sự (bảng đồng bộ), bảng hệ thống: không thêm cột
      fieldsCache.delete(tid);
      const fields = await fieldsOf(env, tid).catch(() => []);
      if (dry) {
        const add = [], have = [];
        for (const c of AUDIT_COLS) { const ex = fields.find((f) => c.re.test(noAccent(f.name))); if (ex) have.push(ex.name); else add.push(c.name); }
        rows.push({ table: table.name, mod, add, have, fail: [] });
      } else {
        const r = await ensureAuditCols(env, table, fields, true);
        rows.push({ table: table.name, mod, add: r.made, have: r.have, fail: r.fail });
      }
    }
    if (!dry) { entCache.clear(); bg(logAct(env, user, "Tạo cột", "Hệ thống", "Mã NV tạo / Thời gian tạo / Mã NV sửa / Thời gian sửa", rows.filter((r) => r.add.length).map((r) => r.table).join(", "))); }
    return json({ dry, rows, demo: env.DEMO === "1" });
  }
  // Admin: điền bù "Mã NV tạo" cho bản ghi cũ — lấy người tạo từ Người nhập (app) rồi tới các cột người phụ trách; dry=chạy thử
  if (path === "/api/admin/fill-manv" && method === "POST") {
    if (!admin) throw err(403, "Không đủ quyền");
    const dry = body.dry !== false;
    staffRowsCache = null; await loadStaff(env);
    if (!STAFF_IX) throw err(400, "Không thấy bảng Hồ sơ nhân sự");
    const out = [];
    for (const key of Object.keys(ENTITIES).filter((k) => k !== "kh" && !ENTITIES[k].inner)) {
      const R = await resolveEnt(env, key).catch(() => null);
      const rep = { key, title: ENTITIES[key].title, table: R ? R.table.name : "", total: 0, have: 0, fill: 0, miss: 0, missNames: [], note: "" };
      out.push(rep);
      if (!R) { rep.note = "Chưa kết nối bảng"; continue; }
      const mf = R.map.manv;
      if (!mf) { rep.note = 'Bảng chưa có cột "Mã NV tạo" (app tự tạo khi mở mục này lần đầu; nếu vẫn chưa có hãy thêm cột Văn bản tên "Mã NV tạo")'; continue; }
      const cand = ["nguoinhap", ...R.def.ownerKeys.filter((k) => k !== "nguoinhap")].filter((k) => R.map[k]);
      const upd = [], miss = new Map();
      let pt = "";
      for (let i = 0; i < 40; i++) {
        const r = env.DEMO === "1" ? { items: demoRecords(R.table.id), hasMore: false } : await searchRecords(env, R.table.id, { fieldNames: [...new Set([mf.name, ...cand.map((k) => R.map[k].name)])], pageToken: pt, pageSize: 500 });
        for (const it of r.items) {
          rep.total++;
          const f0 = it.fields || {};
          if (cell(f0[mf.name])) { rep.have++; continue; }
          let s = null, seen = "";
          for (const k of cand) { const raw = f0[R.map[k].name]; if (raw == null || raw === "") continue; seen = seen || String(cell(raw) || ""); const ss = staffFrom(R.map[k], raw); if (ss.length) { s = ss[0]; break; } }
          if (s && s.code) { upd.push({ id: it.record_id, fields: { [mf.name]: s.code } }); rep.fill++; }
          else { rep.miss++; const n = seen || "(trống)"; miss.set(n, (miss.get(n) || 0) + 1); }
        }
        if (!r.hasMore) break;
        pt = r.pageToken;
      }
      rep.missNames = [...miss.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([n, c]) => `${n} (${c})`);
      if (!dry && upd.length) {
        if (env.DEMO === "1") for (const u of upd) demoWrite(R.table.id, u.id, u.fields);
        else { try { await batchUpdate(env, R.table.id, upd); await rawDropAll(env, R); rawTouch(env, R); } catch (e) { rep.note = "Lỗi ghi: " + e.message; rep.fill = 0; } }
      }
    }
    return json({ dry, rows: out });
  }
  // Admin bấm "Nối hồ sơ nhân sự": chạy ngay, trả báo cáo ai đã nối / chưa nối và lý do
  if (path === "/api/permissions/link-staff" && method === "POST") {
    if (!admin) throw err(403, "Không đủ quyền");
    permSyncAt = Date.now();
    await syncPermUsers(env).catch(() => 0);
    return json(await linkStaffNow(env, true));
  }
  if ((m = path.match(/^\/api\/permissions\/([^/]+)$/)) && method === "PATCH") {
    if (!admin) throw err(403, "Không đủ quyền");
    const target = (await loadPerm(env)).find((r) => r.recordId === m[1]);
    if (!target) throw err(404, "Không thấy hồ sơ");
    if (target.openId === user.openId && body.status && body.status !== "Đang dùng") throw err(400, "Không thể tự khóa tài khoản của mình");
    if (target.openId === user.openId && body.role && body.role !== "Admin") throw err(400, "Không thể tự hạ quyền của mình");
    const fields = {};
    if (body.role !== undefined) fields["Vai trò"] = body.role || null;
    if (body.dept !== undefined) fields["Phòng"] = body.dept || null;
    if (body.scope !== undefined) fields["Phạm vi xem"] = body.scope || null;
    if (Array.isArray(body.viewNames)) fields["Xem NVKD"] = body.viewNames.join(";") || null;
    const flag = (v) => (v === "yes" ? "Có" : v === "no" ? "Không" : null);
    if (body.canEdit !== undefined) fields["Quyền sửa"] = flag(body.canEdit);
    if (body.canDelete !== undefined) fields["Quyền xóa"] = flag(body.canDelete);
    if (Array.isArray(body.viewGroups)) fields["Xem nhóm"] = body.viewGroups.join(";") || null;
    if (Array.isArray(body.viewMods)) fields["Xem module"] = body.viewMods.join(";") || null; // tên module, phân cách ;
    if (Array.isArray(body.editMods)) fields["Sửa module"] = body.editMods.join(";") || null;
    if (Array.isArray(body.addMods)) fields["Thêm module"] = body.addMods.join(";") || "Không"; // "Không" = không thêm ở module nào (trống = chưa phân, theo Sửa)
    if (body.status !== undefined) {
      if (!validStatus(body.status)) throw err(400, "Trạng thái không hợp lệ");
      if (body.status === "Đang dùng") {
        const role = body.role !== undefined ? body.role : target.role;
        const dept = body.dept !== undefined ? body.dept : target.dept;
        if (!role) throw err(400, "Cần chọn Vai trò trước khi duyệt");
        const s = target.staffId && STAFF_IX && STAFF_IX.byId.get(target.staffId);
        if (role === "Trưởng phòng" && !dept && !(s && s.dept)) throw err(400, "Trưởng phòng cần có Nhóm KD (trong hồ sơ hoặc chọn ở ô Nhóm KD)");
      }
      fields["Trạng thái"] = body.status;
      if (body.status === "Đang dùng" && target.openId && target.larkUser !== target.openId) fields[PERSON_COL] = personOf(target.openId, target.org); // duyệt → gán cột Người
    }
    await writePerm(env, target.recordId, fields);
    if (body.status === "Đang dùng" && !target.staffId) await linkStaffNow(env, true).catch(() => null); // duyệt → nối hồ sơ ngay
    return json({ ok: true });
  }

  // Quản trị: xem dữ liệu thô của một bản ghi để dò lỗi cột (vd /api/debug-raw?e=ttkh&q=KHTT-365&f=du kien)
  if (path === "/api/debug-raw" && method === "GET") {
    if (!admin) throw err(403, "Không đủ quyền");
    const R = await resolveEnt(env, url.searchParams.get("e") || "ttkh");
    if (!R) throw err(404, "Không thấy bảng");
    const q = noAccent(url.searchParams.get("q") || ""), fre = new RegExp(noAccent(url.searchParams.get("f") || "."), "i");
    const out = []; let pt = "";
    for (let i = 0; i < 8 && out.length < 3; i++) {
      const r = await rawPage(env, R, pt, true);
      for (const it of r.items) { if (out.length >= 3) break; const s = shapeEnt(R, it); if (noAccent(String(s.v.tieude || s.v.ten || s.v.ma || it.record_id)).includes(q)) out.push({ id: it.record_id, fields: Object.fromEntries(R.fields.filter((f) => fre.test(noAccent(f.name))).map((f) => [f.name + " [type " + f.type + "]", it.fields ? it.fields[f.name] : undefined])) }); }
      if (!r.hasMore) break; pt = r.pageToken;
    }
    return json({ table: R.table.name, found: out });
  }

  // Kiểm tra kết nối: bảng và cột nào đã khớp
  if (path === "/api/tables" && method === "GET") {
    if (!admin) throw err(403, "Không đủ quyền");
    const all = await tables(env);
    const map = [];
    for (const mod of (true ? MODULES.filter((x) => x.type === "table") : [])) {
      const t = await resolveTable(env, mod);
      map.push({ module: mod.title, table: t ? t.name : null });
    }
    return json({ tables: all.map((t) => t.name), map });
  }
  // Cấu hình thô của các cột chọn / liên kết (để xem tùy chọn tham chiếu, điều kiện lọc…)
  if (path === "/api/field-props" && method === "GET") {
    if (!admin) throw err(403, "Không đủ quyền");
    const R = await resolveEnt(env, url.searchParams.get("e") || "ttkh");
    if (!R) throw err(404, "Không thấy bảng");
    return json(R.fields.filter((f) => [3, 4, 11, 18, 21].includes(f.type)).map((f) => {
      const p = { ...(f.prop || {}) };
      if (Array.isArray(p.options)) p.options = `(${p.options.length} tùy chọn) ` + p.options.slice(0, 5).map((o) => o.name).join(", ");
      return { name: f.name, type: f.type, property: p };
    }));
  }
  // Kiểm kê liên kết giữa Base và app (chỉ đọc, chỉ Admin). Thêm ?html=1 để xem dạng bảng.
  if (path === "/api/link-audit" && method === "GET") {
    if (!admin) throw err(403, "Không đủ quyền");
    const tl = await tables(env);
    const byId = new Map(tl.map((t) => [t.id, t]));
    const TN = { 1: "Văn bản", 2: "Số", 3: "Chọn một", 4: "Chọn nhiều", 5: "Ngày", 7: "Hộp chọn", 11: "Người", 13: "SĐT", 15: "URL", 17: "Tệp", 18: "Liên kết bảng", 19: "Tra cứu", 20: "Công thức", 21: "Liên kết 2 chiều", 1005: "Tự tăng" };
    const REF_RE = /khach hang|\bkh\b|nvkd|nhan vien|nhan su|nguoi phu trach|phap nhan|nguoi lien he|co hoi|hop dong|muc tieu|ke hoach|nguoi tham gia|nguoi phe duyet|lai xe|nguoi duyet/;
    const SKIP_RE = /^(ten|trang thai|tinh trang|tieu de|noi dung|ghi chu|dia chi|so |ngay|sdt|dien thoai|email|mst|ma |doanh so|san luong|nhom|vung|tinh|file|anh|muc tieu chuyen)/;
    const CODE_RE = /^(ma|id|stt|so thu tu|code)\b|\bma\b.*(lark|kh)/;
    // Gói Free chỉ cho ~50 lượt gọi/lần → chia bảng thành trang 20 bảng
    const SZ = 20, pg = Math.max(1, +url.searchParams.get("page") || 1), pages = Math.ceil(tl.length / SZ) || 1;
    const part = tl.slice((pg - 1) * SZ, pg * SZ);
    const fl = new Map();
    for (let i = 0; i < part.length; i += 8) {
      await Promise.all(part.slice(i, i + 8).map(async (t) => { try { fl.set(t.id, await fieldsOf(env, t.id)); } catch (e) { fl.set(t.id, { error: e.message }); } }));
    }
    const issues = [], tabs = [];
    const add = (sev, table, col, msg) => issues.push({ sev, table, col: col || "", msg });
    for (const t of part) {
      const fs = fl.get(t.id);
      if (!Array.isArray(fs)) { add("loi", t.name, "", "Không đọc được cột: " + (fs && fs.error)); continue; }
      const prim = fs.find((f) => f.primary);
      if (prim && CODE_RE.test(noAccent(prim.name))) add("canh bao", t.name, prim.name, "Cột chính (cột đầu tiên) có vẻ là mã, nên là cột tên để các bảng liên kết hiện tên");
      if (prim && prim.type !== 1 && prim.type !== 1005 && prim.type !== 20) add("canh bao", t.name, prim.name, "Cột chính kiểu " + (TN[prim.type] || prim.type) + ", nên là Văn bản");
      const cols = [];
      for (const f of fs) {
        const nn = noAccent(f.name), isLink = f.type === 18 || f.type === 21;
        const target = isLink && f.linkTable ? (byId.get(f.linkTable) || {}).name || f.linkTable : "";
        cols.push({ name: f.name, type: TN[f.type] || String(f.type), target, primary: !!f.primary });
        if (isLink) {
          const tf = fl.get(f.linkTable) || (fieldsCache.get(f.linkTable) || {}).list;
          const tp = Array.isArray(tf) && tf.find((x) => x.primary);
          if (tp && CODE_RE.test(noAccent(tp.name))) add("canh bao", t.name, f.name, `Liên kết tới "${target}" nhưng cột chính của bảng đó là "${tp.name}" (mã) nên sẽ hiện mã thay vì tên`);
          if (f.type === 21) add("thong tin", t.name, f.name, "Liên kết 2 chiều (hai bảng cùng thấy nhau)");
        } else if ((f.type === 1 || f.type === 3 || f.type === 4 || f.type === 11) && REF_RE.test(nn) && !SKIP_RE.test(nn) && !f.primary) {
          if (f.type === 11) { add("thong tin", t.name, f.name, "Cột Người (tài khoản Lark), khác với Liên kết tới bảng nhân sự. Dùng cho phân quyền thì giữ nguyên"); continue; }
          const why = f.type === 1 ? "Đang là chữ" : "Đang là Chọn một/nhiều (có thể là Tùy chọn tham khảo, API không ghi được)";
          add("canh bao", t.name, f.name, why + " nhưng tên cột giống một đối tượng tham chiếu → cân nhắc đổi thành Liên kết bảng");
        }
      }
      tabs.push({ id: t.id, name: t.name, primary: prim ? prim.name : "", columns: cols });
    }
    // Đối chiếu với app
    const khR = pg === 1 ? await resolveEnt(env, "kh").catch(() => null) : null;
    const app = [];
    for (const key of (pg === 1 ? Object.keys(ENTITIES) : [])) {
      const R = await resolveEnt(env, key).catch(() => null);
      if (!R) { app.push({ entity: key, table: null }); add("loi", "(app) " + key, "", "App không tìm thấy bảng tương ứng"); continue; }
      const rows = R.def.fields.map((fd) => {
        const f = R.map[fd.k], kd = f ? kindOf(f) : "none";
        const tgt = f && f.linkTable ? (byId.get(f.linkTable) || {}).name : "";
        let st = "ok", note = "";
        if (!f) { st = "thieu"; note = "App không thấy cột này trong Base"; }
        else if (fd.ref && kd !== "link") { st = "canh bao"; note = "Cột tham chiếu nên là Liên kết bảng, hiện là " + (TN[f.type] || f.type); }
        else if (fd.ref === "kh" && khR && f.linkTable && f.linkTable !== khR.table.id) { st = "sai"; note = `Liên kết tới "${tgt}", cần "${khR.table.name}"`; }
        else if (fd.ref === "staff" && f.linkTable && !/ho so nhan su/.test(noAccent(tgt || ""))) { st = "sai"; note = `Liên kết tới "${tgt}", cần liên kết tới bảng "Hồ sơ nhân sự"`; }
        else if (kd === "link" && !fd.ref && khR && /khach hang/.test(noAccent(fd.label)) && f.linkTable && f.linkTable !== khR.table.id) { st = "canh bao"; note = `Liên kết tới "${tgt}", khác bảng khách hàng đại diện "${khR.table.name}"`; }
        if (st !== "ok") add(st === "thieu" ? "loi" : "canh bao", R.table.name, f ? f.name : fd.label, "(app) " + note);
        return { app: fd.label, base: f ? f.name : "", kind: f ? (TN[f.type] || f.type) : "", target: tgt, status: st, note };
      });
      app.push({ entity: key, table: R.table.name, rows });
    }
    // Các mục chỉ đọc chung: bảng có tìm thấy không
    const mods = [];
    for (const mod of (pg === 1 ? MODULES.filter((x) => x.type === "table") : [])) {
      const t = await resolveTable(env, { key: mod.key, match: mod.match }).catch(() => null);
      mods.push({ module: mod.title, table: t ? t.name : null });
      if (!t) add("loi", "(app) " + mod.title, "", "App không tìm thấy bảng tương ứng");
    }
    const res = { summary: { tables: tl.length, issues: issues.length }, issues, app, modules: mods, tables: tabs };
    if (url.searchParams.get("html") !== "1") return json(res);
    const e = (s) => String(s ?? "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
    const col = { loi: "#c0392b", sai: "#c0392b", thieu: "#c0392b", "canh bao": "#d68910", "thong tin": "#2471a3", ok: "#1e8449" };
    const html = `<!doctype html><meta charset="utf-8"><title>Kiểm kê liên kết</title><style>body{font:14px system-ui;margin:20px;color:#222}table{border-collapse:collapse;margin:8px 0 24px}td,th{border:1px solid #ccc;padding:4px 8px;text-align:left;vertical-align:top}th{background:#f3f4f6}h2{margin-top:28px}.t{font-weight:600}</style>
<h1>Kiểm kê liên kết Base ↔ App</h1><p>${tl.length} bảng; đang xem trang ${pg}/${pages} (bảng ${(pg - 1) * SZ + 1}–${Math.min(pg * SZ, tl.length)}); ${issues.length} điểm cần xem. Trang này chỉ đọc, không sửa Base. ${Array.from({ length: pages }, (_, i) => `<a href="?html=1&page=${i + 1}">${i + 1 === pg ? "<b>[" + (i + 1) + "]</b>" : i + 1}</a>`).join(" ")}</p>
<h2>1. Danh sách cần xử lý</h2><table><tr><th>Mức</th><th>Bảng</th><th>Cột</th><th>Nội dung</th></tr>${issues.map((i) => `<tr><td class="t" style="color:${col[i.sev] || "#222"}">${e(i.sev)}</td><td>${e(i.table)}</td><td>${e(i.col)}</td><td>${e(i.msg)}</td></tr>`).join("") || '<tr><td colspan="4">Không có</td></tr>'}</table>
<h2>2. App ↔ Base (cột app đang dùng)</h2>${app.map((a) => a.rows ? `<h3>${e(a.entity)} → ${e(a.table)}</h3><table><tr><th>Trường app</th><th>Cột Base</th><th>Kiểu</th><th>Liên kết tới</th><th>Trạng thái</th></tr>${a.rows.map((r) => `<tr><td>${e(r.app)}</td><td>${e(r.base)}</td><td>${e(r.kind)}</td><td>${e(r.target)}</td><td style="color:${col[r.status] || "#222"}">${e(r.status)} ${e(r.note)}</td></tr>`).join("")}</table>` : `<h3>${e(a.entity)}: không thấy bảng</h3>`).join("")}
<h2>3. Mục menu ↔ bảng</h2><table><tr><th>Mục</th><th>Bảng nhận được</th></tr>${mods.map((m) => `<tr><td>${e(m.module)}</td><td style="color:${m.table ? "#1e8449" : "#c0392b"}">${e(m.table || "KHÔNG THẤY")}</td></tr>`).join("")}</table>
<h2>4. Mọi bảng và cột</h2>${tabs.map((t) => `<details><summary class="t">${e(t.name)} (cột chính: ${e(t.primary)})</summary><table><tr><th>Cột</th><th>Kiểu</th><th>Liên kết tới</th></tr>${t.columns.map((c) => `<tr><td>${e(c.name)}${c.primary ? " ★" : ""}</td><td>${e(c.type)}</td><td>${e(c.target)}</td></tr>`).join("")}</table></details>`).join("")}`;
    return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
  }
  // Thiết lập một lần (chỉ Admin): thêm cột GPS vào/ra cho bảng thu thập (dùng cho Check-in / Check-out)
  if (path === "/api/setup-checkin") {
    if (!admin) throw err(403, "Không đủ quyền");
    const R = await resolveEnt(env, "ttin");
    if (!R) throw err(404, "Chưa thấy bảng thông tin thu thập");
    const have = new Set(R.fields.map((x) => noAccent(x.name)));
    const want = ["GPS vào", "GPS ra"], made = [];
    if (url.searchParams.get("run") === "1") {
      for (const n of want) if (!have.has(noAccent(n))) { await createField(env, R.table.id, { field_name: n, type: 1 }); made.push(n); }
      fieldsCache.delete(R.table.id);
      return json({ table: R.table.name, created: made, note: made.length ? "Đã tạo cột. Tải lại app (Ctrl+F5)." : "Các cột đã có sẵn." });
    }
    return json({ table: R.table.name, missing: want.filter((n) => !have.has(noAccent(n))), cach_tao: "Mở địa chỉ này thêm ?run=1 để tạo cột còn thiếu: /api/setup-checkin?run=1" });
  }
  // Kiểm tra nhật ký: bảng có thấy không, cột nào khớp, thử ghi 1 dòng và báo lỗi gốc nếu có
  if (path === "/api/log-check") {
    if (!admin) throw err(403, "Không đủ quyền");
    const t = await resolveTable(env, { key: "nhatky", match: "nhat[ _]ky[ _]app||nhat[ _]ky[ _]hoat[ _]dong" });
    if (!t) return json({ ok: false, loi: "Không thấy bảng Nhat_ky_app trong Base", cach_sua: "Mở /api/setup-audit?html=1 và chạy bước tạo bảng nhật ký" });
    const fl = await fieldsOf(env, t.id);
    const cols = fl.map((f) => f.name + " (kiểu " + f.type + ")");
    const need = [["thời gian", /^(thoi gian|ngay gio)/], ["người dùng", /^(nguoi dung|nguoi thuc hien)/], ["hành động", /^hanh dong/], ["mục", /^(muc|module|bang)/], ["chi tiết", /^(chi tiet|noi dung|ghi chu)/]];
    const thieu = need.filter(([, re]) => !fl.some((f) => re.test(noAccent(f.name)))).map(([n]) => n);
    let ghi = "OK";
    try {
      const set = {}, tf = fl.find((f) => /^(thoi gian|ngay gio)/.test(noAccent(f.name)) && f.type === 5);
      if (tf) set[tf.name] = Date.now();
      const nm = fl.find((f) => /^(nguoi dung|nguoi thuc hien)/.test(noAccent(f.name)) && f.type === 1); if (nm) set[nm.name] = user.name || "";
      const ac = fl.find((f) => /^hanh dong/.test(noAccent(f.name)) && f.type === 1); if (ac) set[ac.name] = "Kiểm tra nhật ký";
      await createRecord(env, t.id, set);
    } catch (e) { ghi = "LỖI: " + e.message; }
    return json({ ok: ghi === "OK" && !thieu.length, table: t.name, cot: cols, thieu_cot: thieu, thu_ghi: ghi });
  }  // Thiết lập một lần (chỉ Admin): tạo bảng Nhat_ky_app và thêm 4 cột dấu vết vào các bảng đã chọn. Chạy theo lô nhỏ để không vượt giới hạn gói Free
  if (path === "/api/setup-audit") {
    if (!admin) throw err(403, "Không đủ quyền");
    const AUD = [
      { name: "Người nhập (app)", re: /^nguoi nhap( \(app\))?$/, type: 11, property: { multiple: false } },
      { name: "Thời gian nhập (app)", re: /^thoi gian nhap( \(app\))?$/, type: 5, property: { date_formatter: "yyyy/MM/dd HH:mm" } },
      { name: "Người sửa (app)", re: /^nguoi sua( \(app\))?$/, type: 11, property: { multiple: false } },
      { name: "Thời gian sửa (app)", re: /^thoi gian sua( \(app\))?$/, type: 5, property: { date_formatter: "yyyy/MM/dd HH:mm" } },
    ];
    if (method === "GET") {
      const tl = await tables(env);
      const skip = (n) => /^(phan_quyen|nhat_ky_app)$/i.test(n);
      if (url.searchParams.get("html") !== "1") return json({ tables: tl.filter((t) => !skip(t.name)), hasLog: tl.some((t) => /^nhat_ky_app$/i.test(t.name)) });
      const e = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[c]));
      const html = `<!doctype html><meta charset="utf-8"><title>Thiết lập nhật ký và cột dấu vết</title><style>body{font:14px system-ui;margin:20px;max-width:900px}li{list-style:none}button{padding:8px 16px;margin:6px 6px 6px 0;cursor:pointer}pre{background:#f3f4f6;padding:10px;white-space:pre-wrap}</style>
<h1>Thiết lập nhật ký hoạt động và cột dấu vết</h1>
<p>Bước 1 tạo bảng <b>Nhat_ky_app</b> (nếu chưa có). Bước 2 thêm các cột <b>Người nhập (app), Thời gian nhập (app), Người sửa (app), Thời gian sửa (app)</b> vào các bảng bạn chọn (cột đã có thì bỏ qua). Bảng đồng bộ từ Base khác sẽ báo lỗi và được bỏ qua. Có thể chạy lại nhiều lần.</p>
<button id="all">Chọn tất cả</button><button id="none">Bỏ chọn</button><button id="run" style="background:#4588bf;color:#fff;border:0">Chạy thiết lập</button>
<ul id="ls">${tl.filter((t) => !skip(t.name)).map((t) => `<li><label><input type="checkbox" checked data-id="${e(t.id)}"> ${e(t.name)}</label></li>`).join("")}</ul><pre id="out">Chưa chạy.</pre>
<script>
const out=document.getElementById("out"),log=(s)=>{out.textContent+="\\n"+s;out.scrollTop=out.scrollHeight};
const post=(b)=>fetch("/api/setup-audit",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(b)}).then(r=>r.json());
document.getElementById("all").onclick=()=>document.querySelectorAll("#ls input").forEach(i=>i.checked=true);
document.getElementById("none").onclick=()=>document.querySelectorAll("#ls input").forEach(i=>i.checked=false);
document.getElementById("run").onclick=async()=>{const b=document.getElementById("run");b.disabled=true;out.textContent="Đang chạy…";
try{const r=await post({createLog:true});log("Bảng nhật ký: "+(r.log||r.error));
const ids=[...document.querySelectorAll("#ls input:checked")].map(i=>i.getAttribute("data-id"));
for(let i=0;i<ids.length;i+=6){const r2=await post({tables:ids.slice(i,i+6)});if(r2.error){log("Lỗi: "+r2.error);continue}for(const x of r2.results)log((x.error?"LỖI ":"OK  ")+x.table+": "+(x.error||(x.added.length?"đã thêm "+x.added.join(", "):"đã đủ cột")))}
log("XONG.")}catch(e){log("Lỗi: "+e.message)}b.disabled=false};
</script>`;
      return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
    }
    if (method === "POST") {
      if (env.DEMO === "1") return json({ log: "demo", results: [] });
      if (body.createLog) {
        const tl = await tables(env);
        if (tl.some((t) => /^nhat_ky_app$/i.test(t.name))) return json({ log: "đã có sẵn" });
        const id = await createTable(env, "Nhat_ky_app", [
          { field_name: "Người dùng", type: 1 }, { field_name: "Thời gian", type: 5, property: { date_formatter: "yyyy/MM/dd HH:mm" } },
          { field_name: "Email", type: 1 }, { field_name: "Hành động", type: 1 }, { field_name: "Mục", type: 1 }, { field_name: "Bản ghi", type: 1 }, { field_name: "Chi tiết", type: 1 },
        ]);
        tablesCache = null;
        return json({ log: "đã tạo bảng Nhat_ky_app (" + id + ")" });
      }
      const ids = Array.isArray(body.tables) ? body.tables.slice(0, 6) : [];
      const tl = await tables(env), results = [];
      for (const id of ids) {
        const t = tl.find((x) => x.id === id);
        if (!t) continue;
        try {
          fieldsCache.delete(id);
          const fl = await fieldsOf(env, id), added = [];
          for (const a of AUD) {
            if (fl.some((f) => a.re.test(noAccent(f.name)))) continue;
            await createField(env, id, { field_name: a.name, type: a.type, property: a.property });
            added.push(a.name);
          }
          if (added.length) fieldsCache.delete(id);
          results.push({ table: t.name, added });
        } catch (x) { results.push({ table: t.name, added: [], error: x.message }); }
      }
      return json({ results });
    }
  }

  // ---- Trang "Dọn cột" (Admin): xem cột từng bảng, chặn cột app đang dùng, xoá dần cột thừa ----
  if (path === "/api/admin/cols" && method === "GET") {
    if (!admin) throw err(403, "Không đủ quyền");
    const key = url.searchParams.get("e") || "";
    if (!key) return json({ bang: Object.entries(ENTITIES).map(([k, d]) => ({ k, title: d.title })) });
    if (!ENTITIES[key]) throw err(404, "Không có bảng này");
    const ctx = await colCtx(env);
    const me = ctx.find((x) => x.key === key);
    if (!me) return json({ table: null });
    return json({ table: me.R.table.name, cols: me.R.fields.map((f) => { const a = colCheck(ctx, me, f); return { id: f.id, name: f.name, kieu: TYPE_VN[f.type] || "kiểu " + f.type, used: a.used, lock: a.lock, warn: a.warn }; }) });
  }
  if (path === "/api/admin/cols/delete" && method === "POST") {
    if (!admin) throw err(403, "Không đủ quyền");
    const key = body.e, ids = Array.isArray(body.ids) ? body.ids.slice(0, 15) : [];
    if (!ENTITIES[key]) throw err(404, "Không có bảng này");
    if (!ids.length) throw err(400, "Chưa chọn cột nào");
    const ctx = await colCtx(env);
    const me = ctx.find((x) => x.key === key);
    if (!me) throw err(404, "Không thấy bảng trong Base");
    const before = new Set(ctx.flatMap((x) => Object.keys(x.R.map).map((k) => x.key + "|" + k)));
    const deleted = [], skipped = [], failed = [];
    for (const id of ids) {
      const f = me.R.fields.find((x) => x.id === id);
      if (!f) { skipped.push({ name: id, reason: "Cột không còn trong bảng" }); continue; }
      const a = colCheck(ctx, me, f);
      if (a.lock) { skipped.push({ name: f.name, reason: a.lock }); continue; }
      try {
        if (env.DEMO === "1") { const fl = demoFields(me.R.table.id); const i = fl.findIndex((x) => x.id === id); if (i >= 0) fl.splice(i, 1); }
        else await deleteField(env, me.R.table.id, id);
        deleted.push(f.name);
      } catch (e) { failed.push({ name: f.name, msg: e.message }); }
    }
    // đọc lại cấu trúc (bảng này + các bảng 2 chiều có thể bị Lark xoá theo) và kiểm tra app còn đủ cột
    for (const x of ctx) fieldsCache.delete(x.R.table.id);
    entCache.clear();
    const after = await colCtx(env);
    const lost = [...before].filter((s) => { const [k, fk] = s.split("|"); const x = after.find((y) => y.key === k); return !x || !x.R.map[fk]; })
      .map((s) => { const [k, fk] = s.split("|"); const d = ENTITIES[k]; return `${d.title}: ${(d.fields.find((fd) => fd.k === fk) || { label: fk }).label}`; });
    bg(logAct(env, user, "Xoá cột", me.R.table.name, deleted.join(", ") || "-", ""));
    return json({ deleted, skipped, failed, lost });
  }

  if (path === "/api/schema-check" && method === "GET") {
    if (!admin) throw err(403, "Không đủ quyền");
    // Đọc từng bảng một (?e=kh) để không vượt giới hạn CPU gói Cloudflare Free (đọc tất cả cùng lúc dễ lỗi 1102)
    const one = url.searchParams.get("e");
    if (!one && !url.searchParams.get("all")) {
      return json({ cach_dung: "Thêm ?e=<mã bảng> để xem từng bảng, vd /api/schema-check?e=kh", bang: Object.fromEntries(Object.entries(ENTITIES).map(([k, d]) => [k, d.title])) });
    }
    if (one) {
      if (!ENTITIES[one]) throw err(404, "Không có bảng này");
      const R = await resolveEnt(env, one);
      if (!R) return json({ table: null });
      const TN = { 1: "chữ", 2: "số", 3: "tùy chọn", 4: "chọn nhiều", 5: "ngày", 7: "ô tích", 11: "Người", 13: "điện thoại", 15: "link", 17: "tệp", 18: "liên kết 1 chiều", 19: "tra cứu", 20: "công thức", 21: "liên kết 2 chiều", 22: "vị trí", 23: "nhóm", 1001: "ngày tạo", 1002: "ngày sửa", 1003: "người tạo", 1004: "người sửa", 1005: "số tự tăng" };
      const used = new Map(Object.entries(R.map).map(([k, f]) => [f.id, k]));
      return json({
        table: R.table.name, so_cot: R.fields.length,
        cot: R.fields.map((f) => ({ ten: f.name, kieu: TN[f.type] || "kiểu " + f.type, app_dung: used.has(f.id) ? (R.def.fields.find((d) => d.k === used.get(f.id)) || { label: used.get(f.id) }).label : "" })),
        app_khong_thay: R.def.fields.filter((fd) => !R.map[fd.k]).map((fd) => fd.label),
      });
    }
    const out = {};
    for (const key of Object.keys(ENTITIES)) {
      const R = await resolveEnt(env, key);
      out[key] = R ? {
        table: R.table.name, years: R.years,
        columns: R.fields.map((f) => f.name),
        matched: Object.fromEntries(R.def.fields.map((fd) => [fd.label, R.map[fd.k] ? R.map[fd.k].name : "KHÔNG THẤY"])),
      } : { table: null };
    }
    return json(out);
  }

  throw err(404, "Không có API này");
}

// Mã phiên bản của app.js / app.css, tính một lần cho mỗi máy chủ (mỗi lần tải bản mới lên là máy chủ mới)
let ASSET_V = null;
async function assetVer(env, origin) {
  if (ASSET_V) return ASSET_V;
  const ver = async (p) => { try { const x = await (await env.ASSETS.fetch(new Request(origin + p))).text(); let h = x.length; for (let i = 0; i < x.length; i += 97) h = (h * 31 + x.charCodeAt(i)) | 0; return (h >>> 0).toString(36); } catch { return "0"; } };
  const [js, css] = await Promise.all([ver("/app.js"), ver("/app.css")]), o = { js, css };
  if (js !== "0" && css !== "0" && env.DEMO !== "1") ASSET_V = o;
  return o;
}
let PRES_AT = 0; // lần gần nhất tính lại "Ai vừa check-out" ở nền

export default {
  async fetch(request, env, ctx) {
    globalThis.__ctx = ctx;
    const url = new URL(request.url);
    const path = url.pathname;
    let m;
    try {
      if ((m = path.match(/^\/o\/([a-z0-9_-]{1,24})\/?$/i))) {
        const org = orgByKey(env, m[1].toLowerCase());
        const headers = [["Location", "/"]];
        if (org) {
          headers.push(["Set-Cookie", `crm_org=${org.key}; Secure; SameSite=Lax; Path=/; Max-Age=31536000`]);
          if ((getCookie(request, "crm_org") || MAIN_ORG) !== org.key) headers.push(["Set-Cookie", sessionCookie("", 0)]);
        }
        return new Response(null, { status: 302, headers });
      }

      if (path === "/auth/login") {
        if (env.DEMO === "1") {
          const as = url.searchParams.get("as") === "nv" ? "demo-nv" : "demo-admin";
          return new Response(null, { status: 302, headers: [["Location", "/"], ["Set-Cookie", sessionCookie(await makeSession(env, as, MAIN_ORG))]] });
        }
        const state = crypto.randomUUID();
        let org = String(url.searchParams.get("o") || getCookie(request, "crm_org") || MAIN_ORG).toLowerCase();
        if (!orgByKey(env, org)) org = MAIN_ORG;
        return new Response(null, { status: 302, headers: [
          ["Location", authorizeUrl(orgEnv(env, org), `${url.origin}/auth/callback`, state)],
          ["Set-Cookie", `crm_state=${state}.${org}; HttpOnly; Secure; SameSite=Lax; Path=/auth; Max-Age=600`],
        ] });
      }
      if (path === "/auth/callback") return await handleCallback(env, request, url);
      if (path === "/auth/logout") return new Response(null, { status: 302, headers: [["Location", "/?out=1"],["Set-Cookie", sessionCookie("", 0)]] });
      // Trang chẩn đoán đăng nhập: cho biết đúng địa chỉ cần dán vào Lark (không lộ bí mật)
      if (path === "/auth/info") return json({ redirect_url_can_them_vao_lark: `${url.origin}/auth/callback`, homepage_url: url.origin, app_id: env.LARK_APP_ID, has_secret: !!env.LARK_APP_SECRET, has_session_secret: !!env.SESSION_SECRET });

      if (path.startsWith("/api/")) {
        if (!staffRowsCache && env.DEMO !== "1" && await readSession(env, request)) await Promise.all([loadStaff(env).catch(() => null), currentUser(env, request).catch(() => null)]); // máy chủ vừa khởi động: đọc hồ sơ và phân quyền cùng lúc
        let user = await currentUser(env, request);
        if (!user) return json({ error: "Chưa đăng nhập" }, 401);
        user = await applyPreview(env, request, user);
        const o0 = OLDN, res = await api(env, request, url, user);
        if (OLDN !== o0) res.headers.set("X-Old", "1"); // có dùng bản lưu cũ: app hiện ngay rồi tự tải lại sau vài giây
        return res;
      }
      // Tệp giao diện: luôn kiểm tra bản mới (tránh điện thoại giữ app.js/app.css cũ lệch nhau)
      if (path === "/" || path === "/index.html") {
        const { js: vj, css: vc } = await assetVer(env, url.origin);
        const res = await env.ASSETS.fetch(request);
        const html = (await res.text()).replace("/app.css", "/app.css?v=" + vc).replace("/app.js", "/app.js?v=" + vj);
        return new Response(html, { status: res.status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" } });
      }
      const ar = await env.ASSETS.fetch(request);
      if (/\.(js|css)$/.test(path)) {
        // Địa chỉ có đúng mã phiên bản (?v=) thì máy người dùng giữ luôn, khỏi hỏi lại; khác mã (đang đổi phiên bản) thì luôn hỏi lại
        const h = new Headers(ar.headers), v = url.searchParams.get("v"), same = v && v !== "0" && ar.status === 200 && (await assetVer(env, url.origin))[path.endsWith(".js") ? "js" : "css"] === v;
        h.set("Cache-Control", same ? "public, max-age=31536000, immutable" : "no-cache"); return new Response(ar.body, { status: ar.status, headers: h });
      }
      return ar;
    } catch (e) {
      const status = e.status || (/99991400|frequency limit/i.test(e.message || "") ? 429 : /subrequests/i.test(e.message || "") ? 503 : 500);
      if (status === 503) e.message = "Máy chủ đang xử lý quá nhiều dữ liệu trong một lần (giới hạn gói Cloudflare Free). Vui lòng thử lại.";
      if (path.startsWith("/api/")) return json({ error: e.message || "Lỗi máy chủ" }, status);
      return htmlMessage("Có lỗi xảy ra", esc(e.message || "Lỗi máy chủ"), status);
    }
  },
};
