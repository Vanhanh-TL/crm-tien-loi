// Gọi Lark Open API. Mọi hàm nhận env; muốn gọi bằng app tổ chức phụ thì truyền orgEnv(env, key).
const API = "https://open.larksuite.com/open-apis";
export const MAIN_ORG = "main";

export function orgList(env) {
  let extra = [];
  try { extra = JSON.parse(env.LARK_ORGS || "[]"); } catch { extra = []; }
  const out = [{ key: MAIN_ORG, name: String(env.ORG_NAME || "Tổ chức chính"), appId: env.LARK_APP_ID, main: true }];
  const seen = new Set([MAIN_ORG]);
  for (const o of Array.isArray(extra) ? extra : []) {
    const key = String(o.key || "").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 24);
    if (!key || seen.has(key) || !o.appId) continue;
    seen.add(key);
    out.push({ key, name: String(o.name || key), appId: String(o.appId).trim(), main: false });
  }
  return out;
}
export const orgByKey = (env, key) => orgList(env).find((o) => o.key === key) || null;
export function orgEnv(env, key) {
  if (!key || key === MAIN_ORG) return env;
  const o = orgByKey(env, key);
  if (!o) return env;
  const e = Object.create(env);
  e.LARK_APP_ID = o.appId;
  e.LARK_APP_SECRET = env["LARK_APP_SECRET_" + key.toUpperCase().replace(/-/g, "_")] || "";
  return e;
}

const tokenCaches = new Map(); // appId → { value, expiresAt }
export async function getTenantToken(env) {
  const now = Date.now(), id = env.LARK_APP_ID;
  const hit = tokenCaches.get(id);
  if (hit && now < hit.expiresAt - 60_000) return hit.value;
  const res = await fetch(`${API}/auth/v3/tenant_access_token/internal`, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ app_id: env.LARK_APP_ID, app_secret: env.LARK_APP_SECRET }),
  });
  const body = await res.json();
  if (body.code !== 0) throw new Error("Không lấy được tenant token: " + body.msg);
  tokenCaches.set(id, { value: body.tenant_access_token, expiresAt: now + body.expire * 1000 });
  return body.tenant_access_token;
}

// Lark đôi khi báo "dữ liệu chưa sẵn sàng" (1254607) hoặc quá tải tạm thời: thử lại vài lần trước khi báo lỗi (chỉ với thao tác đọc)
const RETRY = new Set([1254607, 1254290, 1254291, 1254036, 1255040]);
// 99991400 / HTTP 429: Lark giới hạn số lệnh mỗi giây. Lệnh bị từ chối chưa được thực hiện nên thử lại an toàn (cả đọc và ghi).
const RATE = new Set([99991400, 99991401, 1254290, 1254291]);
// KHÔNG dùng hàng đợi chung giữa các yêu cầu: trên Cloudflare, yêu cầu bị hủy giữa chừng không trả chỗ → các yêu cầu khác treo → lỗi 500.
// Mỗi lệnh Lark có giới hạn 25 giây để không bao giờ treo vô hạn.
const LARK_TIMEOUT = 25000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function call(env, method, path, body) {
  const read = method === "GET" || /\/records\/(search|batch_get)/.test(path);
  const wait = [700, 1500, 3000, 5000];
  for (let i = 0; ; i++) {
    const token = await getTenantToken(env);
    let res, text;
    try {
      res = await fetch(API + path, {
        method,
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=utf-8" },
        body: body ? JSON.stringify(body) : undefined,
        signal: typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(LARK_TIMEOUT) : undefined,
      });
      text = await res.text();
    } catch (e) {
      if (read && i < 2) { await sleep(wait[i]); continue; } // mạng chập chờn / quá thời gian: thử lại tối đa 2 lần
      throw new Error(/abort|timeout/i.test(e.message || e.name || "") ? "Lark phản hồi quá chậm. Vui lòng thử lại." : "Không kết nối được Lark: " + e.message);
    }
    let d;
    try { d = JSON.parse(text); } catch { d = { code: res.status === 429 ? 99991400 : -res.status, msg: `Lark trả về trang lỗi (HTTP ${res.status})` }; }
    if (d.code === 0) return d.data;
    const limited = res.status === 429 || RATE.has(d.code);
    if (i < wait.length && (limited || (read && (RETRY.has(d.code) || res.status >= 500)))) {
      const reset = Number(res.headers.get("x-ogw-ratelimit-reset")) || 0; // số giây đến khi Lark cho gọi tiếp
      await sleep(Math.max(wait[i], Math.min(reset * 1000, 8000)) + Math.random() * 400);
      continue;
    }
    if (limited) { const e = new Error("Lark đang giới hạn số lệnh do nhiều người dùng cùng lúc (99991400). Vui lòng thử lại sau vài giây."); e.status = 429; throw e; }
    throw new Error(`Lark ${d.code}: ${d.msg}`);
  }
}

export async function exchangeCode(env, code, redirectUri) {
  const res = await fetch(`${API}/authen/v2/oauth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({
      grant_type: "authorization_code",
      client_id: env.LARK_APP_ID,
      client_secret: env.LARK_APP_SECRET,
      code,
      ...(redirectUri ? { redirect_uri: redirectUri } : {}),
    }),
  });
  const d = await res.json();
  if (d.code !== 0 || !d.access_token) throw new Error("Đổi mã đăng nhập lỗi: " + (d.msg || d.error_description));
  return d;
}
export async function getUserInfo(userAccessToken) {
  const res = await fetch(`${API}/authen/v1/user_info`, { headers: { Authorization: `Bearer ${userAccessToken}` } });
  const d = await res.json();
  if (d.code !== 0) throw new Error("Lấy thông tin người dùng lỗi: " + d.msg);
  return d.data;
}
export function authorizeUrl(env, redirectUri, state) {
  const q = new URLSearchParams({ client_id: env.LARK_APP_ID, redirect_uri: redirectUri, state });
  return `https://accounts.larksuite.com/open-apis/authen/v1/authorize?${q}`;
}

// ---- Base ----
let appTokenCache = null;
export async function baseToken(env) {
  if (env.BASE_APP_TOKEN) return env.BASE_APP_TOKEN;
  if (appTokenCache) return appTokenCache;
  if (!env.WIKI_NODE_TOKEN) throw new Error("Thiếu BASE_APP_TOKEN hoặc WIKI_NODE_TOKEN");
  const d = await call(env, "GET", `/wiki/v2/spaces/get_node?token=${encodeURIComponent(env.WIKI_NODE_TOKEN)}`);
  if (d.node.obj_type !== "bitable") throw new Error("Link Wiki không phải Base (obj_type=" + d.node.obj_type + ")");
  appTokenCache = d.node.obj_token;
  return appTokenCache;
}

let tblMemo = null; // danh sách bảng vừa đọc (10 giây): lúc máy chủ khởi động, phần phân quyền và phần dữ liệu cùng cần, khỏi hỏi Lark hai lần
export async function listTables(env) {
  const app = await baseToken(env);
  if (tblMemo && tblMemo.app === app && Date.now() - tblMemo.at < 10_000) return tblMemo.out.slice();
  const out = [];
  let pt = "";
  do {
    const d = await call(env, "GET", `/bitable/v1/apps/${app}/tables?page_size=100${pt ? "&page_token=" + pt : ""}`);
    out.push(...(d.items || []).map((t) => ({ id: t.table_id, name: t.name })));
    pt = d.has_more ? d.page_token : "";
  } while (pt);
  tblMemo = { app, at: Date.now(), out };
  return out.slice();
}

export async function listFields(env, tableId) {
  const app = await baseToken(env);
  const out = [];
  let pt = "";
  do {
    const d = await call(env, "GET", `/bitable/v1/apps/${app}/tables/${tableId}/fields?page_size=100${pt ? "&page_token=" + pt : ""}`);
    out.push(...(d.items || []));
    pt = d.has_more ? d.page_token : "";
  } while (pt);
  return out.map((f) => ({
    id: f.field_id, name: f.field_name, type: f.type, primary: !!f.is_primary,
    options: (f.property && f.property.options ? f.property.options.map((o) => o.name) : undefined),
    linkTable: f.property && f.property.table_id,
    fmt: f.property && f.property.date_formatter,
    prop: f.property,
  }));
}

// Ảnh đại diện thật của người dùng (cột Người trong Base chỉ trả ảnh mặc định). Cần quyền đọc danh bạ cho ứng dụng.
export async function batchUsers(env, openIds) {
  const out = {};
  for (let i = 0; i < openIds.length; i += 50) {
    const q = new URLSearchParams({ user_id_type: "open_id" });
    for (const id of openIds.slice(i, i + 50)) q.append("user_ids", id);
    const d = await call(env, "GET", `/contact/v3/users/batch?${q}`);
    for (const u of d.items || []) { const a = u.avatar || {}; const url = a.avatar_240 || a.avatar_72 || a.avatar_origin; if (url) out[u.open_id] = url; }
  }
  return out;
}

// Đọc theo lô, chỉ lấy cột cần (field_names) → nhanh và nhẹ hơn list thường
export async function searchRecords(env, tableId, { fieldNames, filter, sort, pageToken, pageSize = 500, auto }) {
  const app = await baseToken(env);
  const q = new URLSearchParams({ page_size: String(pageSize), user_id_type: "open_id" });
  if (pageToken) q.set("page_token", pageToken);
  const body = {};
  if (fieldNames && fieldNames.length) body.field_names = fieldNames;
  if (filter) body.filter = filter;
  if (sort) body.sort = sort;
  if (auto) body.automatic_fields = true; // kèm created_time / last_modified_time của bản ghi
  const d = await call(env, "POST", `/bitable/v1/apps/${app}/tables/${tableId}/records/search?${q}`, body);
  return { items: d.items || [], hasMore: !!d.has_more, pageToken: d.page_token || "", total: d.total };
}

export async function uploadMedia(env, { name, mime, bytes, parentType }) {
  const app = await baseToken(env);
  const token = await getTenantToken(env);
  const fd = new FormData();
  fd.append("file_name", name);
  fd.append("parent_type", parentType);
  fd.append("parent_node", app);
  fd.append("size", String(bytes.byteLength));
  fd.append("file", new Blob([bytes], { type: mime || "application/octet-stream" }), name);
  const res = await fetch(`${API}/drive/v1/medias/upload_all`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: fd });
  const d = await res.json();
  if (d.code !== 0) throw new Error(`Lark ${d.code}: ${d.msg}`);
  return d.data.file_token;
}

export async function tmpDownloadUrl(env, fileToken, extra) {
  const q = new URLSearchParams({ file_tokens: fileToken });
  if (extra) q.set("extra", JSON.stringify(extra));
  const d = await call(env, "GET", `/drive/v1/medias/batch_get_tmp_download_url?${q}`);
  const u = d.tmp_download_urls && d.tmp_download_urls[0];
  return u ? u.tmp_download_url : "";
}

export async function listRecords(env, tableId, pageToken, pageSize = 200) {
  const app = await baseToken(env);
  const q = new URLSearchParams({ page_size: String(pageSize), user_id_type: "open_id" });
  if (pageToken) q.set("page_token", pageToken);
  const d = await call(env, "GET", `/bitable/v1/apps/${app}/tables/${tableId}/records?${q}`);
  return { items: d.items || [], hasMore: !!d.has_more, pageToken: d.page_token || "", total: d.total };
}

export async function batchGetRecords(env, tableId, ids) {
  const app = await baseToken(env);
  const out = [], parts = [];
  for (let i = 0; i < ids.length; i += 100) parts.push(ids.slice(i, i + 100));
  for (let i = 0; i < parts.length; i += 4) // mỗi lượt 4 lệnh cùng lúc
    for (const d of await Promise.all(parts.slice(i, i + 4).map((p) => call(env, "POST", `/bitable/v1/apps/${app}/tables/${tableId}/records/batch_get`, { record_ids: p, user_id_type: "open_id" })))) out.push(...(d.records || []));
  return out;
}
// Tạo bảng / cột (dùng cho trang thiết lập nhật ký và cột dấu vết)
export async function createTable(env, name, fields) {
  const app = await baseToken(env);
  tblMemo = null;
  const d = await call(env, "POST", `/bitable/v1/apps/${app}/tables`, { table: { name, default_view_name: "Bảng", fields } });
  return d.table_id;
}
export async function createField(env, tableId, field) {
  const app = await baseToken(env);
  const d = await call(env, "POST", `/bitable/v1/apps/${app}/tables/${tableId}/fields`, field);
  return d.field;
}
// Xoá một cột (trang Dọn cột của Admin). Lark vẫn giữ lịch sử để khôi phục trong Base.
export async function deleteField(env, tableId, fieldId) {
  const app = await baseToken(env);
  return call(env, "DELETE", `/bitable/v1/apps/${app}/tables/${tableId}/fields/${fieldId}`);
}
// Bot gửi tin nhắn riêng (cần bật Bot + quyền im:message:send_as_bot cho ứng dụng). idType: open_id | email | user_id
export async function sendBotCard(env, idType, receiveId, card) {
  return call(env, "POST", `/im/v1/messages?receive_id_type=${idType}`, { receive_id: receiveId, msg_type: "interactive", content: JSON.stringify(card) });
}
export async function getRecord(env, tableId, recordId) {
  const app = await baseToken(env);
  const d = await call(env, "GET", `/bitable/v1/apps/${app}/tables/${tableId}/records/${recordId}?user_id_type=open_id`);
  return d.record;
}
export async function createRecord(env, tableId, fields) {
  const app = await baseToken(env);
  const d = await call(env, "POST", `/bitable/v1/apps/${app}/tables/${tableId}/records?user_id_type=open_id`, { fields });
  return d.record;
}
// Thêm / sửa nhiều bản ghi một lần (Lark cho tối đa 500 bản ghi mỗi lệnh)
export async function batchCreate(env, tableId, list) {
  const app = await baseToken(env), out = [];
  for (let i = 0; i < list.length; i += 500) {
    const d = await call(env, "POST", `/bitable/v1/apps/${app}/tables/${tableId}/records/batch_create?user_id_type=open_id`, { records: list.slice(i, i + 500).map((fields) => ({ fields })) });
    out.push(...(d.records || []));
  }
  return out;
}
export async function batchUpdate(env, tableId, list) {
  const app = await baseToken(env), out = [];
  for (let i = 0; i < list.length; i += 500) {
    const d = await call(env, "POST", `/bitable/v1/apps/${app}/tables/${tableId}/records/batch_update?user_id_type=open_id`, { records: list.slice(i, i + 500).map(({ id, fields }) => ({ record_id: id, fields })) });
    out.push(...(d.records || []));
  }
  return out;
}
export async function updateRecord(env, tableId, recordId, fields) {
  const app = await baseToken(env);
  const d = await call(env, "PUT", `/bitable/v1/apps/${app}/tables/${tableId}/records/${recordId}?user_id_type=open_id`, { fields });
  return d.record;
}
export async function deleteRecord(env, tableId, recordId) {
  const app = await baseToken(env);
  await call(env, "DELETE", `/bitable/v1/apps/${app}/tables/${tableId}/records/${recordId}`);
}

export async function batchDelete(env, tableId, ids) {
  const app = await baseToken(env);
  for (let i = 0; i < ids.length; i += 500) await call(env, "POST", `/bitable/v1/apps/${app}/tables/${tableId}/records/batch_delete`, { records: ids.slice(i, i + 500) });
}

// Giá trị ô Lark → chữ/số hiển thị
export function cell(v) {
  if (v == null) return "";
  if (Array.isArray(v)) return v.map(cell).filter((x) => x !== "").join(", ");
  if (typeof v === "object") {
    if ("text" in v) return String(v.text);
    if ("name" in v) return String(v.name);
    if ("link" in v) return String(v.link);
    if ("value" in v) return cell(v.value);
    if ("full_address" in v) return String(v.full_address);
    return "";
  }
  return v;
}
