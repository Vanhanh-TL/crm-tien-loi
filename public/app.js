(() => {
  const VER = "v145"; // số phiên bản, hiện ở cuối menu trái (sửa cùng lúc với VER trong src/schema.mjs)
  const $app = document.getElementById("app");
  const S = { boot: null, cur: "", open: {}, tab: {}, wired: false, av: {}, prev: sessionStorage.getItem("crm_prev") || "" };
  const PERSON = new Set(["nvkd", "thamgia", "thamgia_u", "allnv", "nv", "nguoiduyet", "nguoipheduyet", "nguoipheduyet_app", "nguoiphutrach", "nguoilh", "nvcu", "nvnhan"]);
  const person = (name) => {
    const url = S.av[String(name).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase().trim()];
    const ini = esc(String(name).trim().split(/\s+/).pop().charAt(0).toUpperCase());
    return `<span class="ppl">${url ? `<img class="av2" src="${esc(url)}" alt="" referrerpolicy="no-referrer" onerror="this.outerHTML='<span class=&quot;av2 ini&quot;>${ini}</span>'">` : `<span class="av2 ini">${ini}</span>`}${esc(String(name).trim())}</span>`;
  };
  const E = {}; // dữ liệu theo thực thể: { meta, rows, next, loading, F, page, size, sort, sel, compact, year }
  let GEN = null; // module bảng chung

  const ICONS = {
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
    id: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M5 17c.5-2 2-3 4-3s3.5 1 4 3M15 9h4M15 13h4"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
    userplus: '<circle cx="10" cy="8" r="4"/><path d="M2 21c1-4 4-6 8-6M18 8v6M15 11h6"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><circle cx="17" cy="9" r="2.5"/><path d="M2 20c.8-3.5 3.3-5.5 7-5.5s6.2 2 7 5.5M16 14.5c3 0 5 1.5 6 4.5"/>',
    pin: '<path d="M12 17v5M8 3h8l-1 7 3 3H6l3-3z"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    chart: '<path d="M3 20h18M6 16v-5M11 16V7M16 16v-8M21 16V5"/>',
    phone: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
    gauge: '<path d="M4 18a8 8 0 1 1 16 0M12 18l4-6"/>',
    doc: '<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5"/>',
    contract: '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
    chev: '<path d="M6 9l6 6 6-6"/>', menu: '<path d="M4 6h16M4 12h16M4 18h16"/>', plus: '<path d="M12 5v14M5 12h14"/>',
    tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.3"/>',
    spark: '<path d="M11 3l1.9 5.1L18 10l-5.1 1.9L11 17l-1.9-5.1L4 10l5.1-1.9z"/><path d="M19 15v6M16 18h6"/>', board: '<rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="10" rx="1"/><rect x="17" y="4" width="4" height="13" rx="1"/>',
    group: '<path d="M4 5h16M9 10h11M9 14h11M4 19h16"/>', sort: '<path d="M7 4v16M3.5 16.5L7 20l3.5-3.5M17 20V4M13.5 7.5L17 4l3.5 3.5"/>', cols: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M15 4v16"/>', paint: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>', tune: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7"/>', eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  };
  const ic = (n) => `<svg class="i" viewBox="0 0 24 24">${ICONS[n] || ICONS.doc}</svg>`;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // Máy tính: kích đúp để mở; điện thoại/máy tính bảng (cảm ứng): chạm một lần
  const COARSE = !!(window.matchMedia && matchMedia("(pointer:coarse)").matches);
  // Quyền thêm dữ liệu mới theo module (Phân quyền → cột Thêm); máy chủ cũ chưa trả addMods thì theo quyền sửa
  const canAddMod = (k) => { const b = S.boot; if (!b || b.preview) return false; return Array.isArray(b.addMods) ? b.addMods.includes(k) : !!b.canWrite; };
  const canAdd = (ent) => { const b = S.boot, m = b && b.modules.find((x) => (x.ents || []).includes(ent)); return !!m && canAddMod(m.key); };
  // Check-out phiếu thu thập: người có quyền Sửa, hoặc quyền Thêm (phiếu do mình check-in)
  const canCo = () => !!S.boot.canWrite || canAdd("ttin");
  const onOpen = (el, fn) => { if (COARSE) el.onclick = fn; else el.ondblclick = fn; };
  const nz = (s) => String(s == null ? "" : s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();
  const $ = (id) => document.getElementById(id);
  const $m = () => $("mn");
  // Tab trong phần chi tiết: bấm tab nào hiện nhóm thông tin đó
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest(".dtab"); if (!t) return;
    const root = t.closest(".dt"); if (!root) return;
    root.querySelectorAll(".dtab").forEach((x) => x.classList.toggle("on", x === t));
    root.querySelectorAll(".dsec").forEach((s) => { const on = s.getAttribute("data-i") === t.getAttribute("data-i"); s.style.display = on ? "" : "none"; if (on && s.hasAttribute("data-collect")) loadCollect(s); if (on && s.hasAttribute("data-legal")) loadLegal(s); if (on && s.hasAttribute("data-hist")) loadHist(s); if (on && s.hasAttribute("data-trf")) loadTrf(s); if (on && s.hasAttribute("data-opp")) loadOpp(s); if (on && (s.hasAttribute("data-k360") || s.hasAttribute("data-buy") || s.hasAttribute("data-ana"))) loadK360(root); });
  });

  function api(path, opt) {
    opt = opt || {};
    const h = {};
    if (!(opt.body instanceof FormData)) h["Content-Type"] = "application/json";
    if (S.prev) h["X-Preview"] = encodeURIComponent(S.prev); // tên vai trò có dấu tiếng Việt nên phải mã hóa trong header
    const method = opt.method || "GET", read = method === "GET";
    // Thử lại tự động khi quá tải / mạng chập chờn / máy chủ trả trang lỗi HTML (chỉ với thao tác đọc; ghi thì báo rõ để người dùng bấm lại)
    const go = (n) => fetch(path, { method, credentials: "same-origin", headers: h, body: opt.body instanceof FormData ? opt.body : (opt.body ? JSON.stringify(opt.body) : undefined) })
      .then((r) => {
        if (r.status === 401) { S.boot = null; renderLogin(); throw new Error("401"); }
        const sv = r.headers.get("X-Ver"); if (sv && sv !== VER) S.newVer = sv; // máy chủ đã lên bản khác: chuyển mục là tải lại (verReload)
        return r.text().then((t) => {
          let d = null;
          try { d = JSON.parse(t); } catch { /* không phải JSON: thường là trang lỗi của Cloudflare khi máy chủ quá tải */ }
          if (r.ok && d) { if (typeof d === "object" && r.headers.get("X-Old")) Object.defineProperty(d, "_old", { value: true }); if (!read) S.wrAt = Date.now(); return d; } // _old: máy chủ đang đọc bản mới ở nền, tải lại sau vài giây
          const busy = r.status === 429 || r.status >= 500 || !d;
          const e = new Error(d && d.error ? d.error : busy ? "Máy chủ đang bận (" + r.status + "). Vui lòng thử lại sau vài giây." : "Lỗi " + r.status);
          e.busy = busy; throw e;
        });
      }, () => { const e = new Error("Mất kết nối mạng. Kiểm tra mạng rồi thử lại."); e.busy = true; throw e; })
      .catch((e) => {
        if (read && e.busy && n < 3) return new Promise((ok) => setTimeout(ok, 1200 * (n + 1) + Math.random() * 600)).then(() => go(n + 1));
        throw e;
      });
    return go(0);
  }
  function toast(t) { const e = document.createElement("div"); e.className = "toast"; e.textContent = t; document.body.appendChild(e); setTimeout(() => e.remove(), 2600); }
  /* ---- Khung xương khi đang tải: dựng sẵn hình của nội dung sắp hiện. Chữ "Đang tải…" chỉ dành cho trình đọc màn hình ---- */
  const SKW = ["72%", "54%", "86%", "62%", "44%", "78%"];
  const skB = (w, h, cls) => `<i class="sk${cls ? " " + cls : ""}" style="width:${w}${h ? ";height:" + h + "px" : ""}"></i>`;
  const skN = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
  const skBox = (html) => `<div class="skw" role="status" aria-busy="true"><span class="sk-sr">Đang tải…</span>${html}</div>`;
  const skRows = (n, av) => skN(n, (i) => `<div class="sk-row">${av ? skB("28px", 28, "o") : ""}<div class="sk-col">${skB(SKW[i % 6], 11)}${skB(SKW[(i + 3) % 6], 8)}</div>${skB("52px", 18, "pill")}</div>`);
  const skStats = (n) => `<div class="stats sk-stats">${skN(n, (i) => `<div class="card stat">${skB(SKW[i % 6], 9)}${skB("42%", 20)}</div>`)}</div>`;
  const skTable = (n) => `<div class="sk-tb"><div class="sk-tr sk-th">${skN(6, (i) => skB(i ? "56%" : "20px", 8))}</div>${skN(n, (r) => `<div class="sk-tr">${skN(6, (i) => skB(i ? SKW[(r + i) % 6] : "14px", i === 2 ? 0 : 10, i === 2 ? "pill" : ""))}</div>`)}</div>`;
  const skBar = () => `<div class="sk-bar">${skN(5, () => `<div class="sk-col">${skB("44px", 8)}${skB("100%", 30, "in")}</div>`)}</div><div class="sk-bar sk-tool">${skB("86px", 9)}${skN(3, () => skB("84px", 28, "in"))}<span class="sp"></span>${skB("96px", 28, "in strong")}</div>`;
  const skKc = (i) => `<div class="sk-kc">${skB(SKW[i % 6], 11)}${skB(SKW[(i + 2) % 6], 9)}${skB("52%", 12)}</div>`;
  // Pipeline mở ở dạng cột theo giai đoạn thì khung chờ cũng chia cột
  const skBoard = () => skBox(`<div class="sk-busybar"></div>${skStats(4)}<div class="card">${skBar()}<div class="sk-board">${skN(5, (i) => `<div class="sk-bcol">${skB("58%", 11)}${skN(3 - (i % 2), (k) => skKc(i + k))}</div>`)}</div></div>`);
  const skList = () => S.curEnt === "ch" && chMode() === "board" ? skBoard() : skBox(`<div class="sk-busybar"></div>${skStats(5)}<div class="card">${skBar()}${skTable(8)}</div>`);
  const skCard = (title, n, av) => skBox(`<div class="card${title ? " pres" : ""}">${title ? `<div class="sec">${title}</div>` : ""}${skRows(n || 3, av)}</div>`);
  const skKan = () => skBox(skN(2, (i) => `<div class="sk-kc">${skB(SKW[i], 11)}${skB(SKW[i + 2], 9)}${skB("52%", 12)}</div>`));
  const skChart = () => skBox(`<div class="sk-chart">${[34, 52, 40, 66, 48, 72, 58, 84, 62, 76, 90, 68].map((h) => `<i class="sk" style="height:${h}%"></i>`).join("")}</div>`);
  const skMenu = () => skBox(`<div class="card">${skRows(3)}</div>`);
  // Đã có nội dung mà phải tải lại: giữ nguyên nội dung cũ, phủ lớp kính mờ xanh trắng (không xóa trắng màn hình)
  const skVeil = (host) => {
    if (!host || host.querySelector(":scope>.sk-veil")) return;
    if (!host.firstElementChild || host.querySelector(":scope>.skw")) { host.innerHTML = skList(); return; }
    host.classList.add("sk-host");
    host.insertAdjacentHTML("beforeend", '<div class="sk-veil" role="status"><div class="sk-busybar"></div><div class="sk-wait"><i class="sk-spin"></i>Đang tải dữ liệu mới…</div></div>');
  };
  const fmtDate = (v) => (typeof v === "number" ? new Date(v).toLocaleDateString("vi-VN") : esc(v));
  const fmtDT = (v) => (typeof v === "number" ? new Date(v).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" }) : esc(v));
  const fmtNum = (v) => (typeof v === "number" ? v.toLocaleString("vi-VN") : esc(v));
  const toLocalInput = (ms, time) => { const d = new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString(); return time ? d.slice(0, 16) : d.slice(0, 10); };

  // Menu lần mở trước (giữ trên máy, dưới 12 giờ, cùng phiên bản): mở app là hiện ngay, máy chủ trả lời thì đối chiếu lại. Đăng xuất / hết phiên thì xóa
  const BOOTK = "crm_boot";
  const bootSave = (s) => { try { if (s) localStorage.setItem(BOOTK, JSON.stringify({ v: VER, at: Date.now(), s })); else localStorage.removeItem(BOOTK); } catch { /* bỏ qua */ } };
  const bootOld = () => { try { const o = JSON.parse(localStorage.getItem(BOOTK) || "null"); return o && o.v === VER && Date.now() - o.at < 12 * 3600e3 ? o.s : ""; } catch { return ""; } };

  function renderLogin() {
    bootSave("");
    if (location.hash === "#duyet") try { sessionStorage.setItem("crm_goto", "duyet"); } catch { /* bỏ qua */ } // đăng nhập xong mở tab Phê duyệt
    else if (location.hash.length > 1) try { sessionStorage.setItem("crm_hash", location.hash.slice(1)); } catch { /* bỏ qua */ } // đăng nhập xong mở lại đúng trang
    // Tự đăng nhập bằng Lark: mở app là chuyển thẳng sang Lark (trong app Lark sẽ tự xác nhận, không cần bấm).
    // Không tự chuyển khi vừa bấm Đăng xuất (?out=1) hoặc vừa thử trong 60 giây (tránh vòng lặp khi đăng nhập lỗi).
    const out = /[?&]out=1/.test(location.search);
    let auto = !out && !S.loginShown;
    try { const t = +sessionStorage.getItem("crm_auto") || 0; if (Date.now() - t < 60000) auto = false; if (auto) sessionStorage.setItem("crm_auto", String(Date.now())); } catch { /* bỏ qua */ }
    S.loginShown = true;
    if (out) history.replaceState(null, "", location.pathname + location.hash);
    $app.innerHTML = `<div class="login"><div class="box"><div class="brand" style="justify-content:center;color:var(--navy);font-size:22px"><span class="logo">${ic("users")}</span>CRM <b>Tiến Lợi</b></div><h1>Đăng nhập</h1><p>${auto ? "Đang đăng nhập bằng Lark…" : out ? "Bạn đã đăng xuất." : "Dùng tài khoản Lark của bạn"}</p><a class="btn p" href="/auth/login" style="text-decoration:none">Đăng nhập bằng Lark</a></div></div>`;
    if (auto) location.replace("/auth/login");
  }

  // Giao diện đang mở là bản cũ so với máy chủ → tải lại trang để lấy bản mới. Mỗi phút tối đa 1 lần (lúc mới tải lên GitHub một nửa thì tải lại cũng chưa có bản mới)
  function verReload() {
    if (!S.newVer || document.querySelector(".ov")) return false;
    try { if (Date.now() - (+sessionStorage.getItem("crm_rl") || 0) < 60_000) return false; sessionStorage.setItem("crm_rl", String(Date.now())); } catch { return false; }
    location.reload(); return true;
  }
  const BOOT_SK = $app.innerHTML.trim() || '<div class="empty" style="padding-top:35vh">Đang tải…</div>';
  function init() {
    if (/[?&]out=1/.test(location.search)) bootSave("");
    const old = S.prev ? "" : bootOld();
    if (old) start(JSON.parse(old)); else $app.innerHTML = BOOT_SK;
    api("/api/boot").then((b) => {
      if (b.ver && b.ver !== VER) { S.newVer = b.ver; if (verReload()) return; }
      const s = JSON.stringify(b);
      if (!b.preview) bootSave(s);
      if (!old) return start(b);
      if (s === old || !S.boot) return;
      if (b.user.openId !== S.boot.user.openId) return location.reload(); // máy vừa đổi người dùng
      S.boot = b;
      if (!document.querySelector(".ov")) { shell(); if (S.cur && modOf(S.cur)) go(S.cur); else go("tongquan"); } // đang mở form thì không vẽ lại
    }).catch((e) => { if (old) return; if (e.message !== "401") { $app.innerHTML = `<div class="empty">${esc(e.message)}<div style="margin-top:12px"><button class="btn p" id="bootrt" type="button">Thử lại</button></div></div>`; $("bootrt").onclick = () => { $app.innerHTML = BOOT_SK; init(); }; } });
  }
  function start(b) {
      S.boot = b;
      try { sessionStorage.removeItem("crm_auto"); } catch { /* bỏ qua */ }
      if (!b.preview && S.prev) { S.prev = ""; sessionStorage.removeItem("crm_prev"); }
      let h = location.hash.slice(1);
      try { const sh = sessionStorage.getItem("crm_hash"); sessionStorage.removeItem("crm_hash"); if (!h && sh) { h = sh; history.replaceState(null, "", "#" + sh); } } catch { /* bỏ qua */ }
      if (sessionStorage.getItem("crm_goto") === "duyet") { h = "duyet"; sessionStorage.removeItem("crm_goto"); }
      shell(); if (!openHash(h)) go("tongquan");
      loadWk();
      // Tải sẵn dữ liệu 2 mục chính ở nền để mở tab là có ngay
      if (!b.preview) [["khdaidien", "kh"], ["telesale", "tele"], ["thitruong", "ttkh"]].forEach(([m, k], i) => { if (b.modules.some((x) => x.key === m)) setTimeout(() => { if (S.boot && !E[k]) entLoad(k, false); }, 1500 + i * 4000); });
  }

  // Ảnh đại diện góc trên: ảnh Lark lúc đăng nhập, chưa có thì theo ảnh trong Hồ sơ nhân sự (S.av), không có nữa thì chữ cái đầu
  const avKey = (n) => String(n || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase().trim();
  function topAv(u, ini) {
    const url = u.avatar || S.av[avKey(u.name)];
    return url ? `<span class="av img"><img src="${esc(url)}" alt="" referrerpolicy="no-referrer" onerror="this.parentNode.classList.remove('img');this.outerHTML='${esc(ini)}'"></span>` : `<span class="av">${esc(ini)}</span>`;
  }
  function topAvRefresh() { const b = S.boot, w = $("wb"); if (!b || !w || b.user.avatar) return; const old = w.querySelector(".av"); if (old && !old.classList.contains("img") && S.av[avKey(b.user.name)]) old.outerHTML = topAv(b.user, (b.user.name || "?").trim().split(/\s+/).pop().charAt(0).toUpperCase()); }
  // Cuối menu: số phiên bản. Giao diện (public/) và máy chủ (src/) khác số = tải lên thiếu file
  const verHtml = (b) => (b.ver === VER ? `<div class="ver" title="Phiên bản của app">${VER}</div>` : `<div class="ver bad" title="Giao diện ${VER}, máy chủ ${esc(b.ver || "bản cũ")}. Tải lại đủ cả hai thư mục src và public lên GitHub.">${VER} ≠ ${esc(b.ver || "cũ")}<span> · bấm Ctrl+F5 để tải lại</span></div>`);
  // Đổi giao diện cũ / mới trên máy này: bật / tắt theme.css (và font của nó) trong index.html
  const uiOld = () => [...document.querySelectorAll("link[data-theme]")].some((l) => l.disabled);
  const uiLab = () => (uiOld() ? "Dùng giao diện mới" : "Dùng giao diện cũ");
  const uiSet = (old) => { document.querySelectorAll("link[data-theme]").forEach((l) => (l.disabled = old)); try { if (old) localStorage.setItem("crm_ui", "cu"); else localStorage.removeItem("crm_ui"); } catch { /* máy chặn lưu: chỉ đổi cho lần mở này */ } };
  function shell() {
    const b = S.boot, u = b.user, ini = (u.name || "?").trim().split(/\s+/).pop().charAt(0).toUpperCase();
    const nav = b.groups.map((g) => {
      const items = b.modules.filter((m) => m.group === g.key && !m.parent); // module con nằm trong tab của module gộp
      if (!items.length) return "";
      return `<div class="grp${S.open[g.key] === false ? " shut" : ""}" data-g="${g.key}">${esc(g.title)}<span class="chev">${ic("chev")}</span></div><div class="items">` +
        items.map((m) => `<a class="nav" data-k="${m.key}">${ic(m.icon)}<span>${esc(m.title)}</span>${m.key === "phanquyen" && b.pendingUsers ? `<span class="badge">${b.pendingUsers}</span>` : ""}${m.key === "viectoi" ? `<span class="badge" id="wkb" title="Lịch hẹn hôm nay và quá hạn"${S.wk ? "" : " hidden"}>${S.wk || ""}</span>` : ""}</a>`).join("") + "</div>";
    }).join("");
    const canPrev = !b.preview && u.role === "Admin";
    $app.innerHTML =
      `<div class="top" id="tp"><button class="burger" id="bg">${ic("menu")}</button><div class="brand mob"><span class="logo">${ic("users")}</span><span class="bo">CRM <b>Tiến Lợi</b></span><span class="bn"><b>APP CRM</b><small>Tiến Lợi Group</small></span></div><div class="crumb">CRM <span>/</span> <b id="crb"></b></div>` +
      (b.demo ? '<span class="demo">DEMO</span>' : "") + `<div class="sp"></div><button class="tbi" id="tbb" type="button" title="Phiếu chờ duyệt">${ic("bell")}<span class="tdot" id="tbd"${S.apCount ? "" : " hidden"}></span></button><div class="who"><button id="wb">${topAv(u, ini)}${esc(u.name)}${b.pendingUsers ? ' <span class="dot"></span>' : ""}</button><div class="menu" id="wm"><div class="meta">${esc(u.role || "—")} · ${esc(u.dept || "—")}</div>` +
      (b.pendingUsers ? `<a data-k="phanquyen">Chờ duyệt <span class="badge">${b.pendingUsers}</span></a>` : "") +
      (canPrev ? '<a id="pv">Xem trước</a>' : "") + `<a id="uiw">${uiLab()}</a><a href="/auth/logout">Đăng xuất</a></div></div></div>` +
      (b.preview ? `<div class="pvbar">Đang xem trước: <b>${esc(b.preview.name)}</b> (${esc(b.preview.role || "—")}${b.preview.scope ? " · " + esc(b.preview.scope) : ""}${b.preview.dept ? " · " + esc(b.preview.dept) : ""})${b.preview.note ? ` <span class="mut">— ${esc(b.preview.note)}</span>` : ""} <button class="btn sm" id="pvx">Thoát xem trước</button></div>` : "") +
      `<div class="side${b.preview ? " pv" : ""}" id="sd"><div class="sbrand" title="CRM Tiến Lợi"><span class="logo">${ic("users")}</span><span class="bo">APP CRM</span><span class="bn"><b>APP CRM</b><small>Tiến Lợi Group</small></span></div>${nav}${verHtml(b)}</div><div class="main${b.preview ? " pv" : ""}" id="mn"></div>` +
      `<button class="fab" id="fab" type="button" aria-label="Menu">${ic("menu")}</button>`;
    $("wb").onclick = (e) => { e.stopPropagation(); $("wm").classList.toggle("on"); };
    document.body.classList.toggle("adm", u.role === "Admin"); // ghi chú hướng dẫn (.anote) chỉ Admin thấy
    if (!u.avatar) loadAvatars(); // phiên đăng nhập cũ chưa có ảnh Lark → lấy theo Hồ sơ nhân sự
    $("bg").onclick = () => $("sd").classList.toggle("on");
    // điện thoại: nút menu tròn ở góc dưới
    $("fab").onclick = (e) => { e.stopPropagation(); $("sd").classList.toggle("on"); };
    // chuông: mở tab Phê duyệt ở Công việc của tôi
    $("tbb").onclick = () => { S.tab.viectoi = "duyet"; go("viectoi"); };
    $("uiw").onclick = () => { uiSet(!uiOld()); $("uiw").textContent = uiLab(); };
    if ($("pv")) $("pv").onclick = openPreview;
    if ($("pvx")) $("pvx").onclick = () => setPreview("");
    if (S.wired) return;
    S.wired = true;
    document.addEventListener("click", (e) => {
      const m = $("wm"); if (m) m.classList.remove("on");
      // điện thoại: chạm ra ngoài thì tự thu gọn menu bên trái
      const sd = $("sd"); if (sd && sd.classList.contains("on") && !e.target.closest("#sd") && !e.target.closest("#bg") && !e.target.closest("#fab")) sd.classList.remove("on");
      // điện thoại: chạm ra ngoài khung lọc thì tự gập lại
      const fl = $("flt"); if (fl && fl.classList.contains("open") && !e.target.closest("#flt") && !e.target.closest("#fto")) { fl.classList.remove("open"); const b = $("fto"); if (b) b.textContent = "Bộ lọc ▾"; }
      const fb = e.target.closest("[data-fto]"), fo = S.fo || "";
      if (fb) S.fo = fo === fb.getAttribute("data-fto") ? "" : fb.getAttribute("data-fto"); else if (fo && !e.target.closest(".fbx")) S.fo = "";
      if ((S.fo || "") !== fo) {
        document.querySelectorAll("[data-fbx]").forEach((x) => x.classList.toggle("open", x.getAttribute("data-fbx") === S.fo));
        document.querySelectorAll("[data-fto]").forEach((x) => { const o = x.getAttribute("data-fto") === S.fo; x.textContent = fLab(o); x.setAttribute("aria-expanded", o); });
      }
    });
    $app.addEventListener("click", (e) => {
      const g = e.target.closest(".grp"); if (g) { const k = g.getAttribute("data-g"); S.open[k] = S.open[k] === false; g.classList.toggle("shut"); return; }
      const n = e.target.closest("[data-k]");
      if (n && (n.classList.contains("nav") || n.closest(".menu"))) go(n.getAttribute("data-k"));
    });
  }

  function setPreview(v) {
    S.prev = v; if (v) sessionStorage.setItem("crm_prev", v); else sessionStorage.removeItem("crm_prev");
    Object.keys(E).forEach((k) => delete E[k]);
    S.mycD = null; S.mycAt = 0; S.myPlans = null; S.wk = 0; S.apCount = 0; S.apAt = 0; S.mtnh = null; S.mtnP = null; // số liệu của người đang xem trước đó
    api("/api/boot").then((b) => { S.boot = b; shell(); go(b.modules.some((m) => m.key === S.cur) ? S.cur : "tongquan"); loadWk(); });
  }
  function openPreview() {
    api("/api/preview-options").then((o) => {
      const body = `<div class="fld w"><label>Theo vai trò</label><select id="pr">${'<option value=""></option>' + o.roles.map((r) => `<option value="r:${esc(r.name)}">${esc(r.name)} — ${r.n ? r.n + " người" : "chưa có ai"}</option>`).join("")}</select></div>` +
        `<div class="fld w"><label>Theo nhân viên</label><select id="pu"><option value=""></option>${o.users.map((x) => `<option value="u:${esc(x.id)}">${esc(x.name)} (${esc(x.role || "chưa có vai trò")}${x.scope ? " · " + esc(x.scope) : ""})</option>`).join("")}</select></div><div class="mut" style="font-size:12px">Xem theo vai trò = xem như một nhân viên đang giữ vai trò đó (đúng tên, phòng, phạm vi xem). Chọn nhân viên để xem đúng từng người.</div>`;
      modal("Xem trước", body, [{ t: "Xem", cls: "btn p", fn: (cl, er, root) => {
        const v = root.querySelector("#pu").value || root.querySelector("#pr").value;
        if (!v) return er("Chọn một vai trò hoặc một nhân viên");
        cl(); setPreview(v);
      } }]);
    });
  }

  // ---- Module gộp (hub): mỗi tab là một module con (mod), một màn riêng, hoặc chưa có nội dung (soon) ----
  const modOf = (k) => S.boot.modules.find((x) => x.key === k);
  const bareT = (m) => String((m && m.title) || "").replace(/^\d+\s*\.\s*/, ""); // tên không kèm số thứ tự
  const hubTabs = (h) => h.tabs.filter((t) => t.soon || modOf(t.mod || t.need)); // chỉ các tab được xem
  const hubTab = (h) => { const l = hubTabs(h); return l.find((t) => t.k === S.tab[h.key]) || l.find((t) => t.k === h.def) || l.find((t) => !t.soon) || l[0]; };
  const hubHead = (h, cur) => { const l = hubTabs(h).filter((t) => t.t); return `<div class="head"><h1>${esc(bareT(h))}</h1></div>${l.length ? `<div class="tabs" id="htabs">${l.map((t) => `<a class="tab${t.k === cur ? " on" : ""}" data-t="${t.k}">${esc(t.t)}</a>`).join("")}</div>` : ""}`; };
  const wireHub = (h) => {
    document.querySelectorAll("#htabs .tab").forEach((a) => { a.onclick = () => { S.tab[h.key] = a.getAttribute("data-t"); go(h.key); }; });
    const b = $("htabs"), on = b && b.querySelector(".tab.on"); // điện thoại: tab đang mở nằm khuất bên phải thì cuộn thanh tab tới đó
    if (on) { const x = on.getBoundingClientRect(), y = b.getBoundingClientRect(); if (x.right > y.right || x.left < y.left) b.scrollLeft += x.left - y.left - (y.width - x.width) / 2; }
  };
  // Các mục con nằm trong một tab là ô chọn (không phải hàng tab thứ hai)
  const subSel = (l, cur) => `<div class="subs"><select id="etabs" aria-label="Chọn nội dung xem">${l.map(([k, t]) => `<option value="${esc(k)}"${k === cur ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></div>`;
  // Địa chỉ trang (#mục hoặc #mục/tab): mở lại đúng tab khi tải lại trang, nút Quay lại của trình duyệt chạy đúng
  function setHash(h) {
    S.hash = h;
    const c = location.hash.slice(1); if (c === h) return;
    if (c === "duyet" || h.startsWith(c + "/")) history.replaceState(null, "", "#" + h); else location.hash = h;
  }
  function openHash(h) {
    if (h === "duyet") h = "viectoi/duyet"; // nút "Mở để duyệt" trong tin Lark
    const [k, t] = String(h || "").split("/");
    if (!k || !modOf(k)) return false;
    if (t) S.tab[k] = t;
    go(k); return true;
  }
  function go(k) {
    const m = modOf(k);
    if (!m) return;
    gvClose();
    const own = m.type === "hub" ? hubTab(m) : null;
    if (own && own.mod) return go(own.mod); // tab là một module con → mở module đó trong khung của module gộp
    const hub = m.parent ? modOf(m.parent) : null, ht = hub && hub.tabs.find((t) => t.mod === k);
    if (ht) S.tab[hub.key] = ht.k;
    if (own) S.tab[k] = own.k;
    S.cur = k;
    if (m.type !== "mywork") setHash(own ? k + "/" + own.k : k);
    if (S.newVer) { if (m.type === "mywork") setHash(k); if (verReload()) return; }
    document.querySelectorAll(".nav").forEach((a) => a.classList.toggle("on", a.getAttribute("data-k") === (hub ? hub.key : k)));
    $("sd").classList.remove("on");
    if ($("crb")) $("crb").textContent = hub ? bareT(hub) + " / " + ht.t : own && own.t ? bareT(m) + " / " + own.t : bareT(m); // đường dẫn trên thanh trên: CRM / <mục> / <tab>
    // Quyền sửa theo module đang mở (Phân quyền → Sửa module); Tổng quan, Công việc của tôi: sửa được nếu có ít nhất 1 module được sửa
    if (S.boot.canWriteAll == null) S.boot.canWriteAll = S.boot.canWrite;
    const em = S.boot.editMods;
    S.boot.canWrite = !!S.boot.canWriteAll && (!em || (m.type === "dashboard" || m.type === "mywork" || own ? em.length > 0 : em.includes(k) || m.type === "perm" || m.type === "display" || m.type === "cols"));
    if (own) return viewHub(m, own);
    if (m.type === "dashboard") return viewDash();
    if (m.type === "mywork") return viewMyWork();
    if (m.type === "perm") return viewPerm();
    if (m.type === "display") return viewDisplay();
    if (m.type === "cols") return viewCols();
    if (m.type === "entity") return viewEntityModule(m);
    viewTable(m);
  }
  // Tab riêng của module gộp: Xếp hạng, hoặc tab chưa có nội dung
  function viewHub(h, t) {
    $m().innerHTML = hubHead(h, t.k) + '<div id="ev"></div>';
    wireHub(h);
    if (t.k === "xephang") return viewRank();
    if (t.k === "kehoach") return viewMtNhom();
    S.curEnt = "hub";
    $("ev").innerHTML = `<div class="card soon mut">${esc(t.soon || "")}</div>`;
  }
  /* Bộ lọc thu gọn trên điện thoại (giống tab Thị trường, Telesale): máy tính hiện như cũ, điện thoại gập lại sau nút "Bộ lọc".
     fBox bọc các ô lọc, fBtn là nút mở / gập, fSum là dòng chữ cho biết đang lọc gì khi đã gập. S.fo: khung đang mở, vẽ lại trang vẫn giữ. */
  const fLab = (o) => (o ? "Bộ lọc ▴" : "Bộ lọc ▾");
  const fBox = (tag, html) => `<div class="fbx${S.fo === tag ? " open" : ""}" data-fbx="${tag}">${html}</div>`;
  const fBtn = (tag) => `<button class="btn sm fonly" type="button" data-fto="${tag}" aria-expanded="${S.fo === tag}">${fLab(S.fo === tag)}</button>`;
  const fSum = (l) => `<span class="fsum mut">${esc(l.filter(Boolean).join(" · "))}</span>`;
  const withCur = (l, c) => (c && !l.includes(c) ? [c, ...l] : l); // giá trị đang lọc không còn trong danh sách thì vẫn hiện, khỏi tưởng là chưa lọc
  /* ---- Mục tiêu kinh doanh → Kế hoạch và mục tiêu: Mục tiêu nhóm kinh doanh (chỉ xem, nhập trong Base) ----
     Máy chủ đã bỏ dòng trống nhóm sản phẩm, lấy năm theo Ngày áp dụng và chỉ gửi nhóm người này được xem */
  function viewMtNhom(fresh) {
    const host = $("ev"); S.curEnt = "mtnh";
    const chip = subSel([["mtnhom", "Mục tiêu nhóm kinh doanh"]], "mtnhom"); // sau này có thêm bảng thì thêm lựa chọn ở đây
    if (S.mtnh) drawMtNhom(chip); else host.innerHTML = chip + skBox(skStats(4) + `<div class="card">${skTable(5)}</div>`);
    if (S.mtnh && !fresh && Date.now() - S.mtnh.at < 60e3) return;
    const pv = S.prev, here = () => S.curEnt === "mtnh" && $("ev"); // pv: đổi người xem trước giữa chừng thì bỏ kết quả cũ
    api("/api/mtnhom" + (fresh ? "?fresh=1" : "")).then((d) => { if (pv !== S.prev) return; S.mtnh = { ...d, at: Date.now() }; if (here()) drawMtNhom(chip); })
      .catch((e) => {
        if (e.message === "401" || !here()) return;
        if (S.mtnh) { drawMtNhom(chip); return toast("Chưa tải được bản mới: " + e.message); }
        $("ev").innerHTML = `${chip}<div class="card"><div class="empty">${esc(e.message)}<div style="margin-top:12px"><button class="btn p" id="mnrt" type="button">Thử lại</button></div></div></div>`; $("mnrt").onclick = () => viewMtNhom(true);
      });
  }
  function drawMtNhom(chip) {
    const host = $("ev"), D = S.mtnh, P = S.mtnP = S.mtnP || { y: 0, g: "" };
    const bar = (sel) => `<div class="dxbar">${sel || ""}<span class="sp"></span><button class="btn sm" type="button" id="mnr">${ic("refresh")} Làm mới</button></div>`;
    const wire = () => { $("mnr").onclick = () => { $("mnr").disabled = true; $("mnr").textContent = "Đang tải…"; viewMtNhom(true); }; };
    const noteH = D.notes && D.notes.length ? `<div class="card mnn"><b>Admin cần xem lại:</b><ul>${D.notes.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : "";
    if (D.missing || !D.rows.length) {
      const t = D.lack ? `Bảng "${esc(D.lack.table)}" chưa có cột: <b>${esc(D.lack.need.join(", "))}</b>.<div class="tl">Các cột đang có:<ul>${D.lack.cols.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>`
        : D.missing ? 'Chưa thấy bảng "2.6 MUC_TIEU" trong Base (cần các cột: Nhóm KD, Nhóm sản phẩm, Ngày áp dụng, san_luong).' + (D.tables ? `<div class="tl">Các bảng app đang đọc được:<ul>${D.tables.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : "")
        : D.full ? "Bảng chưa có dòng mục tiêu nào đủ nhóm kinh doanh, nhóm sản phẩm và ngày áp dụng" : D.my ? `Chưa có mục tiêu cho ${esc(D.my)}` : "Bạn chưa có Nhóm KD trong Hồ sơ nhân sự nên chưa xem được mục tiêu nhóm. Báo Admin điền giúp.";
      host.innerHTML = chip + bar() + noteH + `<div class="card"><div class="empty">${t}</div></div>`; return wire();
    }
    // Năm: chưa chọn thì lấy năm nay, chưa có mục tiêu năm nay thì lấy năm gần nhất sắp tới
    const ys = [...new Set(D.rows.map((r) => r.y))].sort((a, b) => b - a), now = new Date().getFullYear();
    if (!ys.includes(P.y)) P.y = ys.includes(now) ? now : ys.filter((y) => y > now).pop() || ys[0];
    const inY = D.rows.filter((r) => r.y === P.y), gs = D.gs.filter((g) => inY.some((r) => r.g === g)), many = gs.length > 1, allT = D.full ? "Toàn công ty" : "Các nhóm của bạn";
    if (!gs.includes(P.g)) P.g = "";
    const g = many ? P.g : gs[0], l = g ? inY.filter((r) => r.g === g) : inY, sps = D.sps.filter((s) => inY.some((r) => r.s === s));
    const nf = (n) => n.toLocaleString("vi-VN", { maximumFractionDigits: 1 }), sum = (a, k) => a.reduce((n, r) => n + r[k], 0), ph = '<span class="mut">—</span>';
    const pct = (a) => { const n = sum(a, "n"); return n ? Math.round((sum(a, "d") / n) * 100) : 0; };
    const kpi = (t, v, w) => `<div><span>${t}</span><b>${v}</b>${w ? "<em>Chờ kết nối</em>" : ""}</div>`, w = !D.hasD, n = sum(l, "n"), d = sum(l, "d");
    const line = (t, a, c) => `<tr${c ? ` class="${c}"` : ""}><td>${esc(t)}</td><td>${nf(sum(a, "n"))}</td><td>${w ? ph : nf(sum(a, "d"))}</td><td>${w ? ph : nf(Math.max(0, sum(a, "n") - sum(a, "d")))}</td><td class="mnb"><div><i style="width:${w ? 0 : Math.min(100, pct(a))}%"></i></div></td><td>${w ? ph : pct(a) + "%"}</td></tr>`;
    host.innerHTML = chip + bar(`<select id="mny" aria-label="Năm">${ys.map((y) => `<option value="${y}"${y === P.y ? " selected" : ""}>Năm ${y}</option>`).join("")}</select>`) + noteH +
      `<div class="card mnp" id="mnp"><div class="mnh"><b>${esc(g || allT)}</b><span class="tag">Năm ${P.y}</span>${many && g ? `<span class="sp"></span><button class="btn sm" type="button" id="mna">Xem ${allT.toLowerCase()}</button>` : ""}</div>` +
      `<div class="mnk">${kpi(g ? "Mục tiêu nhóm" : "Tổng mục tiêu", nf(n))}${kpi("Đã giao", w ? "—" : nf(d), w)}${kpi("Còn lại", w ? "—" : nf(Math.max(0, n - d)), w)}${kpi("Hoàn thành", w ? "—" : pct(l) + "%", w)}</div>` +
      `<table class="mnt"><thead><tr><th>Nhóm sản phẩm</th><th>Mục tiêu</th><th>Đã giao</th><th>Còn lại</th><th class="mnb">Tiến độ</th><th>Đạt</th></tr></thead><tbody>${sps.filter((s) => l.some((r) => r.s === s)).map((s) => line(s, l.filter((r) => r.s === s))).join("")}${line("Tổng", l, "tt")}</tbody></table></div>` +
      (many ? `<div class="card mnp"><div class="mnh"><b>${D.full ? "Tất cả các nhóm" : allT}</b><span class="mut" style="font-size:12.5px">Bấm một nhóm để xem riêng nhóm đó</span></div><div class="mnw"><table class="mnt mx"><thead><tr><th>Nhóm kinh doanh</th>${sps.map((s) => `<th>${esc(s)}</th>`).join("")}<th>Tổng mục tiêu</th></tr></thead><tbody>` +
        [...gs, ""].map((x) => { const a = x ? inY.filter((r) => r.g === x) : inY; return `<tr data-mng="${esc(x)}" class="${x ? "" : "tt"}${x === P.g && x ? " on" : ""}"><td><button type="button">${esc(x || (D.full ? "Toàn công ty" : "Tổng"))}</button></td>${sps.map((s) => { const b = a.filter((r) => r.s === s); return `<td>${b.length ? nf(sum(b, "n")) : ph}</td>`; }).join("")}<td>${nf(sum(a, "n"))}</td></tr>`; }).join("") + "</tbody></table></div></div>" : "") +
      (w ? '<div class="mut" style="font-size:12.5px;padding:2px 4px">Đã giao, Còn lại, Tiến độ và Đạt sẽ có số khi nối bảng kết quả.</div>' : "") +
      (D.table ? `<div class="mut" style="font-size:12.5px;padding:2px 4px">Admin: lấy từ bảng "${esc(D.table)}"${D.col ? `, số mục tiêu ở cột "${esc(D.col)}"` : ""}.</div>` : "");
    wire();
    $("mny").onchange = (e) => { P.y = +e.target.value; drawMtNhom(chip); };
    const pick = (x) => { P.g = x; drawMtNhom(chip); const p = $("mnp"); if (p && p.getBoundingClientRect().top < 0) p.scrollIntoView({ block: "start", behavior: "smooth" }); };
    if ($("mna")) $("mna").onclick = () => pick("");
    host.querySelectorAll("[data-mng]").forEach((x) => { x.onclick = () => pick(x.getAttribute("data-mng") === P.g ? "" : x.getAttribute("data-mng")); });
  }
  /* ---- Công cụ chung của mọi lưới: Nhóm, Sắp xếp, Ẩn hiện cột, Tô màu ----
     Lưới khai báo qua gvReg(mã lưới, o):
       cols: [[khóa, tên cột, kiểu]], kiểu = text | num | date | person | bool
       get(dòng, khóa): giá trị dùng để nhóm, sắp xếp, tô màu      re(): vẽ lại lưới
       defG: cột nhóm mặc định (NVKD)      all: mọi dòng chưa lọc      so0: thứ tự sẵn có đang theo cột nào { k, d }
       extra: các trường ngoài danh sách, mặc định ẩn; bật lên rồi mới dùng được ở Nhóm, Sắp xếp, Tô màu
     Lựa chọn lưu trên máy, riêng từng người và từng lưới. Nhóm đang thu gọn thì chỉ nhớ đến khi tải lại trang. */
  const GV = {}, COLL = new Intl.Collator("vi", { numeric: true }), GNO = "\u0001"; // GNO: nhóm của các dòng chưa có giá trị
  const gvKey = (id) => `crm_gv|${S.boot.user.openId || S.boot.user.name || ""}|${id}`;
  function gvC(id) {
    const a = S.gv = S.gv || {}, k = gvKey(id);
    if (!a[k]) { let o = null; try { o = JSON.parse(localStorage.getItem(k) || "null"); } catch { /* bỏ qua */ } a[k] = { col: [], ...(o && typeof o === "object" ? o : {}), shut: {} }; }
    return a[k];
  }
  function gvSet(id, x) { const c = Object.assign(gvC(id), x), { shut, ...o } = c; try { localStorage.setItem(gvKey(id), JSON.stringify(o)); } catch { /* máy hết chỗ lưu: vẫn dùng được đến khi tải lại */ } }
  const gvReg = (id, o) => (GV[id] = { ...o, id });
  const gvCol = (o, k) => o.cols.find((c) => c[0] === k);
  const gvHide = (id) => gvC(id).hide || GV[id].extra || [];
  const gvCols = (id, by) => { const h = gvHide(id), l = GV[id].cols.map((c) => c[0]), v = l.filter((k) => !h.includes(k) && !by.includes(k)); return v.length ? v : l.slice(0, 1); }; // các cột đang hiện: bỏ cột ẩn và cột đang dùng để chia nhóm
  function gvKeyOf(o, r, k) {
    const t = gvCol(o, k)[2], v = o.gk && o.gk(r, k) !== undefined ? o.gk(r, k) : o.get(r, k);
    if (t === "bool") return v ? "Có" : "Không";
    if (v == null || v === "" || (Array.isArray(v) && !v.length)) return GNO;
    if (t === "date") { const m = toMs(v); return m ? toLocalInput(m) : String(v); }
    if (t === "person") return names(v)[0] || GNO; // nhiều người: tính cho người đứng đầu
    return String(v).replace(/\s+/g, " ").trim() || GNO;
  }
  // Đang nhóm theo cột nào (tối đa 2 lớp). Chưa chọn gì thì theo NVKD; cả lưới chỉ có một NVKD thì không chia
  function gvBy(id, rows) {
    const o = GV[id], c = gvC(id), ok = (k) => !!k && !!gvCol(o, k);
    if (c.g != null) return ok(c.g) ? [c.g, c.g2].filter((k, i) => ok(k) && (!i || k !== c.g)) : [];
    if (!ok(o.defG)) return [];
    const s = new Set(); for (const r of o.all || rows) { s.add(gvKeyOf(o, r, o.defG)); if (s.size > 1) return [o.defG]; }
    return [];
  }
  // Cây nhóm: { id: đường dẫn để nhớ thu gọn, k: cột, d: giá trị, l: các dòng, sub: nhóm con }. Nhóm chưa có giá trị nằm cuối
  function gvTree(o, rows, by, pre) {
    const k = by[0], c = gvC(o.id), t = gvCol(o, k)[2], m = new Map(), pos = o.pos && o.pos(k), dir = c.so && c.so.k === k ? c.so.d : t === "date" && !o.dateUp ? -1 : 1;
    for (const r of rows) { const d = gvKeyOf(o, r, k); if (!m.has(d)) m.set(d, []); m.get(d).push(r); }
    return [...m].sort(([x], [y]) => (x === GNO) - (y === GNO) || dir * ((pos ? pos(x) - pos(y) : 0) || COLL.compare(x, y)))
      .map(([d, l]) => { const id = pre + k + ":" + d; return { id, k, d, l, sub: by.length > 1 ? gvTree(o, l, by.slice(1), id + "|") : null }; });
  }
  // Danh sách để chia trang: mỗi dòng là một mục, nhóm đang thu gọn cũng là một mục. n: số thứ tự trong nhóm, hs: các nhóm chứa nó
  function gvUnits(id, rows) {
    const o = GV[id], c = gvC(id), by = o.by = gvBy(id, rows), out = [];
    if (!by.length) { o.tree = null; return rows.map((r, i) => ({ r, n: i + 1, hs: [] })); }
    const walk = (gs, hs) => { for (const g of gs) { const h = [...hs, g]; if (c.shut[g.id]) out.push({ hs: h }); else if (g.sub) walk(g.sub, h); else g.l.forEach((r, i) => out.push({ r, n: i + 1, hs: h })); } };
    walk(o.tree = gvTree(o, rows, by, ""), []); return out;
  }
  // Vẽ một trang: sang nhóm mới thì có dòng tên nhóm; nhóm nối từ trang trước sang thì nhắc lại tên ở đầu trang
  function gvHtml(units, from, size, hd, row) {
    let last = [];
    return units.slice(from, from + size).map((u, i) => {
      let h = ""; const pr = !i && from ? units[from - 1].hs : [];
      u.hs.forEach((g, lv) => { if (last[lv] !== g) { h += hd(g, lv, pr[lv] === g); last = [...last.slice(0, lv), g]; } });
      return h + (u.r ? row(u.r, u.n) : "");
    }).join("");
  }
  // Ô trống luôn nằm cuối, dù sắp tăng hay giảm
  const cmpBy = (f, d) => (a, b) => { const x = f(a), y = f(b), ex = x == null || x === "", ey = y == null || y === ""; return ex || ey ? ex - ey : d * (typeof x === "number" ? x - y : COLL.compare(String(x), String(y))); };
  const gvLow = (t) => (/^.[a-zà-ỹ]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t); // "Tỉnh" → "tỉnh", "NVKD" giữ nguyên
  function gvName(o, g) {
    const c = gvCol(o, g.k); if (g.d === GNO) return `<b>Chưa có ${esc(gvLow(c[1]))}</b>`;
    if (c[2] === "person") return `<b class="bqn">${person(g.d)}</b>`;
    if (c[2] === "date") { const t = new Date(g.d + "T00:00:00"); return isNaN(t) ? `<b>${esc(g.d)}</b>` : `<b>${g.d.split("-").reverse().join("/")}</b> <span class="mut">${["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"][t.getDay()]}</span>`; }
    return `<span class="mut">${esc(c[1])}:</span> ` + ((o.tag && o.tag(g.k, g.d)) || `<b>${esc(g.d)}</b>`);
  }
  const gvHead = (o, g, again) => `<button type="button" class="bqb" aria-expanded="${!gvC(o.id).shut[g.id]}"><i>▾</i> ${gvName(o, g)}</button><span class="mut">${o.note ? o.note(g.l) : g.l.length.toLocaleString("vi-VN") + " " + (o.unit || "dòng")}${again ? " (tiếp)" : ""}</span>`;
  const gvAt = (o, g, lv) => `class="bqg${lv ? " bqg2" : ""}" data-gvg="${esc(g.id)}" data-gvi="${esc(o.id)}"`;
  // Dòng tên nhóm trong bảng. ks: các cột đang hiện; sums: { cột: hàm(các dòng) → số cộng } để số nằm đúng cột của nó
  function gvTr(o, g, lv, again, ks, sums) {
    const at = sums ? ks.findIndex((k) => sums[k]) : -1, lead = at > 1 ? at : ks.length;
    return `<tr ${gvAt(o, g, lv)}><td colspan="${lead}">${gvHead(o, g, again)}</td>${ks.slice(lead).map((k) => `<td class="num">${sums[k] ? `<b>${sums[k](g.l)}</b>` : ""}</td>`).join("")}</tr>`;
  }
  // Sắp xếp theo cột đang chọn (ô trống luôn nằm cuối). Chưa chọn thì giữ thứ tự sẵn có
  function gvSort(id, rows) {
    const o = GV[id], so = gvC(id).so, c = so && gvCol(o, so.k); if (!c) return rows;
    const pos = o.pos && o.pos(so.k), f = pos ? (r) => { const v = o.get(r, so.k); return v == null || v === "" ? null : pos(String(v)); } : c[2] === "date" ? (r) => toMs(o.get(r, so.k)) : c[2] === "num" ? (r) => { const v = o.get(r, so.k); return v == null || v === "" ? null : numOf(v); } : (r) => { const v = o.get(r, so.k); return v == null ? "" : String(v); };
    return rows.slice().sort(cmpBy(f, so.d));
  }
  const gvSo = (id) => gvC(id).so || GV[id].so0 || {};
  const gvSortBy = (id, k) => { const so = gvSo(id); gvSet(id, { so: { k, d: so.k === k ? -so.d : 1 } }); if (GV[id].top) GV[id].top(); };
  const gvTh = (id, k, t, cls) => { const so = gvSo(id); return `<th data-gvs="${esc(k)}" data-gvi="${esc(id)}"${cls ? ` class="${cls}"` : ""} aria-sort="${so.k === k ? (so.d > 0 ? "ascending" : "descending") : "none"}"><button type="button" class="thb" title="Bấm để sắp xếp">${esc(t)}${so.k === k ? `<i>${so.d > 0 ? "↑" : "↓"}</i>` : ""}</button></th>`; };

  /* Tô màu dòng theo điều kiện: xét từ trên xuống, dòng khớp điều kiện nào trước thì lấy màu đó */
  const GVM = { do: ["Đỏ", "#fde2e2"], cam: ["Cam", "#ffe6cc"], vang: ["Vàng", "#fef0b8"], la: ["Xanh lá", "#d9f5e1"], ngoc: ["Xanh ngọc", "#cdf2ee"], lam: ["Xanh dương", "#dbe8ff"], tim: ["Tím", "#e9e1ff"], xam: ["Xám", "#e4e8ee"] };
  const GVE = [["yes", "có dữ liệu"], ["no", "để trống"]], GVO = {
    text: [["is", "là"], ["has", "có chứa"], ["not", "không chứa"], ...GVE], num: [["gt", "lớn hơn"], ["lt", "nhỏ hơn"], ["eq", "bằng"], ...GVE],
    date: [["past", "trước hôm nay"], ["today", "là hôm nay"], ["soon", "trong số ngày tới"], ["old", "đã qua hơn số ngày"], ...GVE], bool: [["yes", "có"], ["no", "không"]],
  };
  const gvOps = (t) => GVO[t] || GVO.text, gvNeed = (op) => !["yes", "no", "past", "today"].includes(op);
  const gvN = (s) => { const n = parseFloat(String(s).replace(/\s/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")); return Number.isFinite(n) ? n : NaN; };
  function gvRule(o, c) {
    const col = gvCol(o, c.k); if (!col || !GVM[c.c]) return null;
    const t = col[2], op = c.op, q = nz(c.v || "").replace(/\s+/g, " ").trim(), n = gvN(c.v), d0 = day0(Date.now()), D = 864e5; if (gvNeed(op) && (t === "num" || t === "date" ? Number.isNaN(n) : !q)) return null;
    const g = (r) => o.get(r, c.k), has = (v) => !(v == null || v === "" || v === false || (Array.isArray(v) && !v.length)), tx = (v) => nz(v).replace(/\s+/g, " ").trim();
    if (op === "yes") return (r) => has(g(r)); if (op === "no") return (r) => !has(g(r));
    if (t === "num") return (r) => { const v = g(r); if (!has(v)) return false; const x = numOf(v); return op === "gt" ? x > n : op === "lt" ? x < n : x === n; };
    if (t === "date") return (r) => { const x = toMs(g(r)); if (!x) return false; const y = day0(x); return op === "past" ? y < d0 : op === "today" ? y === d0 : op === "soon" ? y >= d0 && y <= d0 + n * D : y < d0 - n * D; };
    return (r) => { const v = g(r); if (op === "not") return !tx(has(v) ? v : "").includes(q); if (!has(v)) return false; return op === "has" ? tx(v).includes(q) : tx(v) === q || names(v).some((x) => tx(x) === q); };
  }
  function gvColor(id) { const o = GV[id], l = gvC(id).col.map((c) => [gvRule(o, c), c.c]).filter(([f]) => f); return l.length ? (r) => { const x = l.find(([f]) => f(r)); return x ? x[1] : ""; } : () => ""; }
  const gvRc = (c, cls) => (c ? ` class="rc${cls ? " " + cls : ""}" style="--rc:${GVM[c][1]}"` : cls ? ` class="${cls}"` : "");

  /* Nút trên thanh công cụ và khung chọn. Điện thoại gom vào một nút Tùy chỉnh */
  const gvBar = (id) => `<span class="gvb" data-gvbar="${esc(id)}">${gvBtns(id)}</span>`;
  const gvPaint = (id) => document.querySelectorAll(`[data-gvbar="${id}"]`).forEach((e) => { e.innerHTML = gvBtns(id); });
  function gvBtns(id) {
    const o = GV[id]; if (!o) return "";
    const c = gvC(id), by = o.by || [], lab = (k) => esc((gvCol(o, k) || [])[1] || ""), so = c.so && gvCol(o, c.so.k), ex = o.extra || [], hd = gvHide(id), nh = hd.filter((k) => gvCol(o, k) && !ex.includes(k)).length, nw = ex.filter((k) => !hd.includes(k)).length, nc = c.col.filter((x) => gvRule(o, x)).length;
    const B = { g: ["group", by.length ? "Nhóm: " + by.map(lab).join(", ") : "Nhóm", by.length], s: ["sort", so ? `Sắp xếp: ${lab(c.so.k)} ${c.so.d > 0 ? "↑" : "↓"}` : "Sắp xếp", so], c: ["cols", nh ? `Đang ẩn ${nh} cột` : "Ẩn hiện cột", nh || nw], p: ["paint", nc ? `Tô màu (${nc})` : "Tô màu", nc] };
    return ["g", "s", "c", "p"].map((s) => `<button type="button" class="btn sm gvx${B[s][2] ? " on" : ""}" data-gvo="${s}" data-gvi="${esc(id)}" aria-haspopup="dialog">${ic(B[s][0])}<span>${B[s][1]}</span></button>`).join("") + `<button type="button" class="btn sm gvm" data-gvo="all" data-gvi="${esc(id)}" aria-haspopup="dialog">${ic("tune")}<span>Tùy chỉnh</span></button>`;
  }
  function gvClose(back) { const p = S.gvp; if (!p) return; S.gvp = null; p.el.remove(); if (p.bk) p.bk.remove(); if (back) { const b = document.querySelector(`[data-gvo="${p.sec}"][data-gvi="${p.id}"]`); if (b) b.focus({ preventScroll: true }); } }
  function gvOpen(id, sec, btn) {
    const same = S.gvp && S.gvp.id === id && S.gvp.sec === sec; gvClose(); if (same) return;
    const el = document.createElement("div"), sheet = sec === "all", P = S.gvp = { id, sec, el };
    el.className = "gvp" + (sheet ? " sheet" : ""); el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Tùy chỉnh lưới");
    if (sheet) { P.bk = document.createElement("div"); P.bk.className = "gvbk"; P.bk.onclick = () => gvClose(true); document.body.appendChild(P.bk); }
    document.body.appendChild(el);
    if (!sheet) { const b = btn.getBoundingClientRect(), w = sec === "p" ? 620 : 300; el.style.width = Math.min(w, innerWidth - 16) + "px"; el.style.left = Math.max(8, Math.min(b.left, innerWidth - w - 8)) + scrollX + "px"; const low = innerHeight - b.bottom - 16; el.style.top = b.bottom + 6 + scrollY - (low < 240 ? 240 - low : 0) + "px"; el.style.maxHeight = Math.max(240, low) + "px"; }
    gvDraw(); const f = el.querySelector("select,input,button"); if (f && !COARSE) f.focus({ preventScroll: true });
    el.addEventListener("change", gvOn); el.addEventListener("input", (e) => { if (e.target.getAttribute("data-f") === "rv") { clearTimeout(S.gvT); S.gvT = setTimeout(() => gvOn(e), 300); } });
    el.addEventListener("click", gvClick);
  }
  function gvDraw() {
    const P = S.gvp, o = P && GV[P.id]; if (!o) return;
    const c = gvC(P.id), by = o.by || [], opt = (l, cur) => l.map(([k, t]) => `<option value="${esc(k)}"${k === cur ? " selected" : ""}>${esc(t)}</option>`).join(""), hide = gvHide(P.id), ex = o.extra || [], used = [...by, c.so && c.so.k, ...c.col.map((x) => x.k)], cs = o.cols.filter(([k]) => !ex.includes(k) || !hide.includes(k) || used.includes(k));
    const box = (l) => `<div class="gvl">${l.map(([k, t]) => `<label><input type="checkbox" data-f="hc" value="${esc(k)}"${hide.includes(k) ? "" : " checked"}> <span>${esc(t)}${by.includes(k) ? ' <span class="mut">(đang nhóm)</span>' : ""}</span></label>`).join("")}</div>`;
    const def = (a, on) => (on ? `<button type="button" class="gvd" data-a="${a}">Về mặc định</button>` : "");
    const H = {
      g: () => `<h4>Nhóm${def("dg", c.g != null)}</h4><label><span>Nhóm theo</span><select data-f="g">${opt([["", "Không chia nhóm"], ...cs], by[0] || "")}</select></label>` +
        (by.length ? `<label><span>Chia tiếp theo</span><select data-f="g2">${opt([["", "Không"], ...cs.filter(([k]) => k !== by[0])], by[1] || "")}</select></label><div class="gvf"><button type="button" class="btn sm" data-a="open">Mở tất cả</button><button type="button" class="btn sm" data-a="shut">Thu gọn tất cả</button></div>` : ""),
      s: () => { const k = c.so && gvCol(o, c.so.k), t = k ? k[2] : "", w = t === "num" ? ["Nhỏ đến lớn", "Lớn đến nhỏ"] : t === "date" ? ["Cũ đến mới", "Mới đến cũ"] : ["Tăng dần (A đến Z)", "Giảm dần (Z đến A)"]; return `<h4>Sắp xếp${def("ds", c.so)}</h4><label><span>Theo cột</span><select data-f="sk">${opt([["", "Mặc định"], ...cs], k ? k[0] : "")}</select></label>` + (k ? `<div class="gvf"><button type="button" class="btn sm${c.so.d > 0 ? " on" : ""}" data-a="up">${w[0]}</button><button type="button" class="btn sm${c.so.d < 0 ? " on" : ""}" data-a="dn">${w[1]}</button></div>` : ""); },
      c: () => `<h4>Ẩn hiện cột${def("dc", c.hide)}</h4>${box(o.cols.filter(([k]) => !ex.includes(k)))}${hide.some((k) => gvCol(o, k) && !ex.includes(k)) ? '<div class="gvf"><button type="button" class="btn sm" data-a="all">Hiện đủ các cột chính</button></div>' : ""}${ex.length ? `<h5>Trường khác của bảng</h5>${box(o.cols.filter(([k]) => ex.includes(k)))}` : ""}`,
      p: () => `<h4>Tô màu dòng</h4>${c.col.map((x, i) => { const col = gvCol(o, x.k) || cs[0], t = col[2]; const vs = !["num", "date", "bool"].includes(t) && x.op === "is" ? [...new Set((o.all || []).map((r) => gvKeyOf(o, r, col[0])))].filter((v) => v !== GNO).sort(COLL.compare).slice(0, 200) : []; return `<div class="gvr" data-i="${i}"><select data-f="rk" aria-label="Cột">${opt(cs, col[0])}</select><select data-f="ro" aria-label="Điều kiện">${opt(gvOps(t), x.op)}</select>${gvNeed(x.op) ? `<input data-f="rv" aria-label="Giá trị" value="${esc(x.v || "")}" placeholder="${t === "num" ? "Nhập số" : t === "date" ? "Số ngày" : "Nhập giá trị"}"${t === "num" || t === "date" ? ' inputmode="decimal"' : ""}${vs.length ? ` list="gvl${i}"` : ""} autocomplete="off">${vs.length ? `<datalist id="gvl${i}">${vs.map((v) => `<option value="${esc(v)}">`).join("")}</datalist>` : ""}` : "<i></i>"}<span class="gvc" role="group" aria-label="Màu">${Object.entries(GVM).map(([m, [n, h]]) => `<button type="button" data-c="${m}" style="background:${h}" title="${n}" aria-label="${n}" aria-pressed="${x.c === m}"></button>`).join("")}</span><button type="button" class="chx" data-a="rx" title="Bỏ điều kiện" aria-label="Bỏ điều kiện">×</button></div>`; }).join("") || '<p class="mut">Chọn cột, điều kiện và màu. Dòng nào khớp thì cả dòng được tô màu đó.</p>'}<div class="gvf"><button type="button" class="btn sm" data-a="add">${ic("plus")} Thêm điều kiện</button></div>${c.col.length > 1 ? '<p class="mut">Dòng khớp nhiều điều kiện thì lấy màu của điều kiện nằm trên.</p>' : ""}`,
    };
    const l = P.sec === "all" ? ["g", "s", ...(o.card ? [] : ["c"]), "p"] : [P.sec], y = P.el.scrollTop; // điện thoại hiện dạng thẻ (o.card) thì ẩn hiện cột không có tác dụng
    P.el.innerHTML = (P.sec === "all" ? '<div class="gvh"><b>Tùy chỉnh lưới</b><button type="button" class="btn sm p" data-a="x">Xong</button></div>' : "") + l.map((s) => `<section class="gvs">${H[s]()}</section>`).join(""); P.el.scrollTop = y;
  }
  const gvRe = (id, top) => { const o = GV[id]; if (top && o.top) o.top(); o.re(); };
  function gvOn(e) {
    const P = S.gvp, f = e.target.getAttribute && e.target.getAttribute("data-f"), v = e.target.value; if (!P || !f) return;
    const id = P.id, o = GV[id], c = gvC(id), by = o.by || [];
    if (f === "g") gvSet(id, { g: v, g2: v && by[1] !== v ? by[1] || "" : by[1] && by[1] === v ? by[0] : "" }); // chọn lớp 1 trùng lớp 2 thì đổi chỗ hai lớp
    else if (f === "g2") gvSet(id, { g: by[0], g2: v });
    else if (f === "sk") gvSet(id, { so: v ? { k: v, d: c.so ? c.so.d : 1 } : null });
    else if (f === "hc") {
      const h = new Set(gvHide(id).filter((k) => gvCol(o, k))); if (e.target.checked) h.delete(v); else h.add(v);
      if (o.cols.every(([k]) => h.has(k) || by.includes(k))) { e.target.checked = true; return toast("Lưới cần còn ít nhất một cột"); }
      gvSet(id, { hide: [...h] });
    } else {
      const i = +e.target.closest("[data-i]").getAttribute("data-i"), l = c.col.map((x) => ({ ...x })), x = l[i]; if (!x) return;
      if (f === "rv") { if (x.v === v) return; x.v = v; gvSet(id, { col: l }); return gvRe(id); } // đang gõ: không vẽ lại khung chọn
      if (f === "rk") { const a = (gvCol(o, x.k) || [])[2], b = gvCol(o, v)[2]; x.k = v; if (a !== b || !gvOps(b).some(([y]) => y === x.op)) x.op = gvOps(b)[0][0]; x.v = ""; } else { x.op = v; if (!gvNeed(v)) x.v = ""; }
      gvSet(id, { col: l });
    }
    gvRe(id, f !== "hc" && f !== "ro" && f !== "rk"); gvDraw();
  }
  function gvClick(e) {
    const P = S.gvp, b = e.target.closest("[data-a],[data-c]"); if (!P || !b) return;
    const id = P.id, o = GV[id], c = gvC(id), a = b.getAttribute("data-a"), ri = b.closest("[data-i]"), i = ri ? +ri.getAttribute("data-i") : -1, m = b.getAttribute("data-c");
    if (a === "x") return gvClose(true);
    if (m) gvSet(id, { col: c.col.map((x, j) => (j === i ? { ...x, c: m } : x)) });
    else if (a === "dg") { delete c.g; delete c.g2; gvSet(id, {}); } else if (a === "ds") gvSet(id, { so: null }); else if (a === "dc") { delete c.hide; gvSet(id, {}); } else if (a === "all") gvSet(id, { hide: gvHide(id).filter((k) => (o.extra || []).includes(k)) });
    else if (a === "up" || a === "dn") gvSet(id, { so: { ...c.so, d: a === "up" ? 1 : -1 } });
    else if (a === "open") c.shut = {};
    else if (a === "shut") { const f = (gs) => gs.forEach((g) => { if (g.sub) f(g.sub); else c.shut[g.id] = 1; }); f(o.tree || []); } // hai lớp: thu gọn lớp trong, vẫn thấy tên từng nhóm
    else if (a === "add") { const k = o.cols[0]; gvSet(id, { col: [...c.col, { k: k[0], op: gvOps(k[2])[0][0], v: "", c: Object.keys(GVM)[(c.col.length * 2 + 2) % 8] }] }); }
    else if (a === "rx") gvSet(id, { col: c.col.filter((_, j) => j !== i) });
    gvRe(id, a === "open" || a === "shut" || a === "up" || a === "dn" || a === "dg" || a === "ds"); gvDraw();
    if (a === "add") { const r = [...P.el.querySelectorAll(".gvr select")]; if (r.length) r[r.length - 2].focus(); }
  }
  document.addEventListener("click", (e) => {
    const t = e.target.closest ? e.target : null; if (!t) return;
    const b = t.closest("[data-gvo]"); if (b) { e.stopPropagation(); return gvOpen(b.getAttribute("data-gvi"), b.getAttribute("data-gvo"), b); }
    const h = t.closest("th[data-gvs]"); if (h && GV[h.getAttribute("data-gvi")]) { const id = h.getAttribute("data-gvi"), k = h.getAttribute("data-gvs"); gvSortBy(id, k); GV[id].re(); const n = [...document.querySelectorAll("th[data-gvs]")].find((x) => x.getAttribute("data-gvs") === k); if (n) n.firstChild.focus({ preventScroll: true }); return; }
    const g = t.closest("[data-gvg]"); if (g && GV[g.getAttribute("data-gvi")]) { const id = g.getAttribute("data-gvi"), d = g.getAttribute("data-gvg"), s = gvC(id).shut, y = scrollY; if (s[d]) delete s[d]; else s[d] = 1; GV[id].re(); scrollTo(0, y); const n = [...document.querySelectorAll("[data-gvg]")].find((x) => x.getAttribute("data-gvg") === d && x.offsetParent); if (n) n.querySelector(".bqb").focus({ preventScroll: true }); }
  }, true);
  document.addEventListener("mousedown", (e) => { if (S.gvp && !S.gvp.bk && e.target.closest && !e.target.closest(".gvp,[data-gvo]")) gvClose(); });
  document.addEventListener("keydown", (e) => { if (S.gvp && e.key === "Escape") { e.stopImmediatePropagation(); gvClose(true); } }, true);

  // Quản trị khách hàng → Xếp hạng: tên khách hàng, phân hạng, NVKD quản lý, nhóm KD (chỉ xem, lấy từ danh sách khách hàng; bấm một dòng mở Khách hàng 360)
  function viewRank() {
    if (!waitEnts(["kh"], "xephang", viewRank)) return;
    const host = $("ev"), st = E.kh;
    if (st.missing) { host.innerHTML = '<div class="card"><div class="empty">Chưa thấy bảng Khách hàng đại diện trong Base</div></div>'; return; }
    if (!st.meta) { if (!host.querySelector(":scope>.sk-veil")) host.innerHTML = skList(); return; }
    const P = S.xh = S.xh || { q: "", hang: "", nv: "", page: 1 };
    const RK = (st.meta.rank && st.meta.rank.hang) || ["kim cuong", "bach kim", "vang", "bac"], LAB = { "kim cuong": "Kim cương", "bach kim": "Bạch kim", vang: "Vàng", bac: "Bạc" };
    const rkN = (h) => { const s = nz(h || ""), i = s ? RK.findIndex((x) => s.includes(x)) : -1; return i < 0 ? RK.length : i; }, rk = (r) => rkN(r.v.hang);
    const live = st.rows.filter((r) => !r.v.thuhoi);
    const nvs = [...new Set(live.flatMap((r) => names(r.v.nvkd)))].sort((a, b) => a.localeCompare(b, "vi"));
    if (P.nv && !nvs.includes(P.nv)) P.nv = "";
    const q = nz(P.q).replace(/\s+/g, " ").trim();
    const base = live.filter((r) => (!P.nv || names(r.v.nvkd).includes(P.nv)) && (!q || nz(r.v.ten || "").replace(/\s+/g, " ").includes(q)));
    const cnt = [...RK, ""].map((_, i) => base.filter((r) => rk(r) === i).length);
    const cHang = (r) => cellHtml(st, "kh", r, "hang") || '<span class="mut">Chưa xếp hạng</span>';
    const G = gvReg("xephang", { cols: [["ten", "Tên khách hàng", "text"], ["tinh", "Tỉnh", "text"], ["hang", "Phân hạng", "text"], ["nvkd", "NVKD quản lý", "person"], ["nhom", "Nhóm KD", "text"]], defG: "nvkd", all: live, unit: "khách hàng", so0: { k: "hang", d: 1 },
      get: (r, k) => r.v[k], pos: (k) => (k === "hang" ? rkN : null), tag: (k, d) => (k === "hang" ? cHang({ id: "", v: { hang: d } }) : ""), top: () => { P.page = 1; }, re: () => { if (S.curEnt === "xephang" && $("ev")) viewRank(); } });
    const rows = gvSort("xephang", base.filter((r) => P.hang === "" || rk(r) === +P.hang).sort((a, b) => rk(a) - rk(b) || COLL.compare(String(a.v.ten || ""), String(b.v.ten || ""))));
    const units = gvUnits("xephang", rows), cols = gvCols("xephang", G.by), ks = ["", ...cols], color = gvColor("xephang");
    const size = autoSize(), pages = Math.max(1, Math.ceil(units.length / size)); if (P.page > pages) P.page = pages;
    const noCol = !(fmeta(st, "hang") || {}).found, noNhom = !cols.includes("nhom") || G.by.includes("nhom");
    const C = { ten: (r) => `<td class="rkt1"><b>${esc(r.v.ten || "")}</b>${cols.includes("tinh") && r.v.tinh ? `<small class="rkn">${esc(r.v.tinh)}</small>` : ""}</td>`, tinh: (r) => `<td class="rkt4">${esc(r.v.tinh || "")}</td>`, hang: (r) => `<td>${cHang(r)}</td>`, nvkd: (r) => `<td class="rkt3">${names(r.v.nvkd).map(person).join("")}${noNhom ? "" : `<small class="rkn">${esc(names(r.v.nhom).join(", "))}</small>`}</td>`, nhom: (r) => `<td class="${cols.includes("nvkd") ? "rkt4" : ""}">${esc(names(r.v.nhom).join(", "))}</td>` };
    host.innerHTML = `<div class="stats dxst">${[...RK, ""].map((x, i) => `<div class="card stat sm${P.hang === String(i) ? " on" : ""}" data-hg="${i}"><div class="l">${esc(x ? LAB[x] || x : "Chưa xếp hạng")}</div><div class="n">${cnt[i].toLocaleString("vi-VN")}</div></div>`).join("")}</div>` +
      (noCol ? '<div class="card" style="padding:10px 14px;margin-bottom:12px">Bảng Khách hàng đại diện chưa có cột "Phân hạng khách hàng" nên chưa có hạng để hiện.</div>' : "") +
      `<div class="card"><div class="dxbar fbar" style="padding:12px 12px 0">${fBox("xh", `<input id="xhq" type="search" placeholder="Tìm tên khách hàng…" value="${esc(P.q)}"><select id="xhn"><option value="">NVKD quản lý: Tất cả</option>${nvs.map((n) => `<option value="${esc(n)}"${n === P.nv ? " selected" : ""}>${esc(n)}</option>`).join("")}</select>`)}${gvBar("xephang")}<span class="sp"></span><span class="cnt0 fhide">${rows.length.toLocaleString("vi-VN")} khách hàng${st.loading ? " · đang tải thêm…" : ""}</span>${fSum([rows.length.toLocaleString("vi-VN") + " khách hàng", P.nv, P.q && `"${P.q}"`, st.loading && "đang tải thêm…"])}${fBtn("xh")}<button class="btn sm" type="button" id="xhr">${ic("refresh")} Làm mới</button></div>` +
      `<div class="tw rkt"><table><thead><tr><th class="num rkt0">STT</th>${cols.map((k) => gvTh("xephang", k, gvCol(G, k)[1], k === "tinh" || (k === "nhom" && cols.includes("nvkd")) ? "rkt4" : "")).join("")}</tr></thead><tbody>${gvHtml(units, (P.page - 1) * size, size, (g, lv, again) => gvTr(G, g, lv, again, ks), (r, n) => `<tr data-id="${esc(r.id)}"${gvRc(color(r))}><td class="num rkt0">${n}</td>${cols.map((k) => C[k](r)).join("")}</tr>`)}</tbody></table></div>` +
      (rows.length ? "" : '<div class="empty">Không có khách hàng nào</div>') +
      `<div class="pager"><button class="btn sm" type="button" data-pg="-1"${P.page <= 1 ? " disabled" : ""}>‹</button><span>Trang ${P.page} / ${pages}</span><button class="btn sm" type="button" data-pg="1"${P.page >= pages ? " disabled" : ""}>›</button></div></div>`;
    host.querySelectorAll("[data-hg]").forEach((e) => { e.onclick = () => { const k = e.getAttribute("data-hg"); P.hang = P.hang === k ? "" : k; P.page = 1; viewRank(); }; });
    host.querySelectorAll("[data-pg]").forEach((e) => { e.onclick = () => { P.page += +e.getAttribute("data-pg"); viewRank(); }; });
    $("xhn").onchange = (e) => { P.nv = e.target.value; P.page = 1; viewRank(); };
    $("xhr").onclick = () => { skVeil(host); entLoad("kh", true); };
    const xq = $("xhq"); xq.oninput = () => { P.q = xq.value; P.page = 1; const p = xq.selectionStart; viewRank(); const n = $("xhq"); if (n) { n.focus(); try { n.setSelectionRange(p, p); } catch { /* ô tìm */ } } };
    host.querySelectorAll("tr[data-id]").forEach((tr) => { tr.onclick = () => { const s = window.getSelection && String(window.getSelection()); if (s) return; E.kh.sel = E.kh.hl = tr.getAttribute("data-id"); S.tab.khdaidien = "kh"; go("khdaidien"); }; });
  }

  // Số dòng mỗi trang theo kích thước màn hình: điện thoại ít dòng, máy tính nhiều dòng
  function autoSize() { const w = window.innerWidth, h = window.innerHeight; return w <= 640 ? 10 : w <= 1024 ? 20 : h >= 900 ? 50 : 25; }
  /* ---- Ai đang ở khách / vừa check-out ---- */
  const hm = (t) => { const d = new Date(t), td = new Date(); return d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }) + (d.toDateString() === td.toDateString() ? "" : " " + d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" })); };
  const mapA = (g) => { const m = g && String(g).match(/^(-?[\d.]+),(-?[\d.]+)/); return m ? ` <a href="https://www.google.com/maps?q=${m[1]},${m[2]}" target="_blank" rel="noopener">Bản đồ</a>` : ""; };
  function presHtml(d, onlyMine) {
    if (!d || d.ready === false) return "";
    const open = onlyMine ? d.open.filter((x) => x.mine) : [], rec = onlyMine ? [] : d.recent; // Tổng quan: chỉ danh sách đã check-out; Việc của tôi: phiếu chưa check-out
    if (!open.length && !rec.length) return '<div class="card pres"><div class="sec">Check-in / Check-out</div><div class="empty">' + (onlyMine ? "Không có phiếu nào chờ check-out" : "Chưa có lượt check-out nào trong 24 giờ") + '</div></div>';
    const line = (x, o) => `<div class="pit${o ? " on" : ""}"><b>${esc(x.nv || "—")}</b> ${o ? "đang ở khách hàng" : "vừa check-out khách hàng"} <b>${esc(x.khach || "(chưa chọn)")}</b><div class="mut">${esc([x.diachi || x.tinh, o ? "từ " + hm(x.vao) : "ra lúc " + hm(x.ra) + (x.vao ? " (ở " + Math.max(1, Math.round((x.ra - x.vao) / 6e4)) + " phút)" : "")].filter(Boolean).join(" · "))}${mapA(o ? x.gpsin : x.gpsout || x.gpsin)}</div>${o && x.mine && canCo() ? `<button class="btn ok sm" type="button" data-pres="${esc(x.id)}">Check-out</button>` : ""}</div>`;
    return (open.length ? `<div class="card pres"><div class="sec">${onlyMine ? "Phiếu của bạn chưa check-out" : "Đang ở khách hàng"} <span class="tag warn">${open.length}</span></div>${open.map((x) => line(x, true)).join("")}</div>` : "") +
      (rec.length ? `<div class="card pres"><div class="sec">${onlyMine ? "Bạn vừa check-out" : "Vừa check-out"} (24 giờ) <span class="tag ok">${rec.length}</span></div>${rec.map((x) => line(x, false)).join("")}</div>` : "");
  }
  // Check-in / Check-out: hiện ngay bản lần trước (lưu trên máy, đã lọc theo quyền của chính người này) rồi cập nhật ngầm.
  // Tự làm mới 2 phút/lần CHỈ khi trang đang hiển thị và người dùng có thao tác trong 10 phút gần đây; quay lại trang thì cập nhật ngay
  if (!S.actW) { S.actW = true; S.lastAct = Date.now(); ["pointerdown", "keydown", "scroll", "touchstart"].forEach((ev) => addEventListener(ev, () => { S.lastAct = Date.now(); }, { passive: true, capture: true })); }
  function loadPresence(hostId, onlyMine) {
    const lk = "crm_pres|" + (S.boot.user.openId || S.boot.user.name || "") + "|" + (S.prev || "");
    const paint = (d) => {
      const h = $(hostId); if (!h) return;
      h.innerHTML = presHtml(d, onlyMine);
      if (onlyMine) { S.presN = d && d.open ? d.open.filter((x) => x.mine).length : 0; mwKpi(); }
      h.querySelectorAll("[data-pres]").forEach((b) => { b.onclick = () => { const x = d.open.find((y) => y.id === b.getAttribute("data-pres")); if (x) ensureTtin().then((ok) => ok && openForm("ttin", x.row, { mode: "draft" })); }; });
    };
    const draw = (again) => {
      if (!$(hostId)) { clearInterval(S.presT); document.removeEventListener("visibilitychange", S.presV); return; }
      S.presAt = Date.now();
      return api("/api/presence").then((d) => { paint(d); if (d._old && again !== true) setTimeout(() => { if ($(hostId)) draw(true); }, 12000); try { localStorage.setItem(lk, JSON.stringify(d)); } catch { /* bỏ qua */ } }).catch(() => {});
    };
    try { const old = JSON.parse(localStorage.getItem(lk) || "null"); if (old && $(hostId) && !$(hostId).innerHTML) paint(old); } catch { /* bỏ qua */ }
    const first = draw();
    clearInterval(S.presT);
    S.presT = setInterval(() => { if (document.visibilityState === "visible" && Date.now() - S.lastAct < 600_000) draw(); }, 120_000);
    document.removeEventListener("visibilitychange", S.presV);
    S.presV = () => { if (document.visibilityState === "visible" && Date.now() - (S.presAt || 0) > 60_000) draw(); };
    document.addEventListener("visibilitychange", S.presV);
    return first;
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-co]"); if (!b) return;
    e.stopPropagation(); e.preventDefault();
    const row = E.ttin && E.ttin.rows && E.ttin.rows.find((x) => x.id === b.getAttribute("data-co"));
    if (row) openForm("ttin", row, { mode: "draft" });
  }, true);

  // Việc của tôi: kế hoạch thị trường đang diễn ra + nút Check-in
  function loadMyPlans() {
    const h = $("vcp"); if (!h) return;
    // Vẽ ngay theo danh sách lần trước (nếu có) → tải kế hoạch → vẽ lại; trạng thái check-in của mình tải song song, xong thì vẽ lại nút
    // (trước đây chờ cả 2 lệnh, lệnh trạng thái mất ~5 giây). GPS + cấu hình phiếu thu thập được chuẩn bị sẵn để bấm Check-in nhanh.
    if (S.myPlans) drawPlans(S.myPlans); else h.innerHTML = skCard("Kế hoạch thị trường đang diễn ra", 3);
    const opn = loadOpen(true).catch(() => { const o = OPN(); if (!o.at) o.at = Date.now(); }); // lỗi thì vẫn hiện nút (máy chủ vẫn chặn check-in trùng)
    if (canAdd("ttin")) { gpsWarm(); ensureTtin().catch(() => null); }
    return api("/api/plans/active").then((l) => { S.myPlans = l; drawPlans(l); opn.then(() => { if (S.myPlans === l) drawPlans(l); }); })
      .catch((e) => { if ($("vcp") && !S.myPlans) $("vcp").innerHTML = `<div class="empty">${esc(e.message)}</div>`; });
  }
  function drawPlans(l) {
    {
      if (!$("vcp")) return;
      const PK = S.pkOpen = S.pkOpen || new Set(); // kế hoạch đang mở danh sách khách
      const head = (x) => !OPN().at ? '<span class="mut" style="margin-left:auto;font-size:12px">Đang kiểm tra check-in…</span>' : OPN().map[x.id] ? (canCo() ? `<button class="btn ok sm" type="button" data-pc="${esc(x.id)}">Check-out</button>` : "")
        : canAdd("ttin") ? `<button class="btn ${x.nkh ? "" : "ok "}sm" type="button" data-ci="${esc(x.id)}">${x.nkh ? "+ Check-in khách ngoài danh sách" : "Check-in"}</button>` : "";
      $("vcp").innerHTML = `<div class="card pres"><div class="sec">Kế hoạch thị trường đang diễn ra <span class="tag ok">${l.length}</span></div>` + (l.length ? l.map((x) => `<div class="pit pkp" data-pl="${esc(x.id)}"><b>${esc(x.label)}</b><div class="mut">${esc([x.tinh, x.nv].filter(Boolean).join(" · "))}</div>${head(x)}` +
        (x.nkh ? `<a href="#" class="pkt${PK.has(x.id) ? " on" : ""}" data-pkt="${esc(x.id)}"><span class="pka">▸</span> Khách hàng dự kiến (${x.nkh})<span class="pkc" data-pkc></span></a><div class="pkl" data-pkl${PK.has(x.id) ? "" : " hidden"}></div>` : "") + "</div>").join("") : '<div class="empty">Không có kế hoạch nào đang diễn ra</div>') + "</div>";
      $("vcp").querySelectorAll("[data-pc]").forEach((b) => { b.onclick = () => coPlan(b.getAttribute("data-pc"), () => loadMyPlans()); });
      $("vcp").querySelectorAll("[data-ci]").forEach((b) => { b.onclick = () => { const x = l.find((y) => y.id === b.getAttribute("data-ci")); if (x) checkIn({ id: x.id, v: { noidung: x.label, tinhtrang: "Đang diễn ra" } }, null, () => loadMyPlans()); }; });
      $("vcp").querySelectorAll("[data-pkt]").forEach((a) => {
        const id = a.getAttribute("data-pkt"), box = a.nextElementSibling, x = l.find((y) => y.id === id);
        a.onclick = (e) => { e.preventDefault(); const on = box.hidden; box.hidden = !on; a.classList.toggle("on", on); if (on) { PK.add(id); loadPlanKh(x, box, a); } else PK.delete(id); };
        if (PK.has(id)) loadPlanKh(x, box, a);
      });
    }
  }
  // Danh sách khách trong kế hoạch: trạng thái đã ghé (theo phiếu thu thập gắn kế hoạch) + Check-in điền sẵn khách hàng
  function loadPlanKh(x, box, a) {
    const PC = S.pkCache = S.pkCache || {};
    const draw = (d) => {
      if (!box.isConnected) return;
      const it = d.items || [];
      if (!it.length) { box.innerHTML = `<div class="empty">${esc(d.note || "Kế hoạch chưa có khách hàng dự kiến")}</div>`; return; }
      const done = it.filter((k) => k.visit).length, myOpen = OPN().map[x.id];
      const c = a.querySelector("[data-pkc]"); if (c) c.innerHTML = ` · <b class="${done === it.length ? "pkok" : ""}">Đã ghé ${done}/${it.length}</b>`;
      const st = (v) => !v ? '<span class="pks">Chưa ghé</span>'
        : v.status === "open" ? `<span class="pks open">⏳ Đang ở khách${v.who ? " · " + esc(v.who) : ""}</span>`
        : `<span class="pks done">✓ Đã ghé ${esc(fmtDate(v.at))}${v.who ? " · " + esc(v.who) : ""}${v.n > 1 ? ` (${v.n} lần)` : ""}</span>`;
      const btn = (k) => {
        const v = k.visit;
        if (!OPN().at) return ""; // chưa biết trạng thái check-in của mình → chưa hiện nút
        if (v && v.status === "open") return v.mine && canCo() ? `<button class="btn ok sm" type="button" data-pkco>Check-out</button>` : "";
        if (!canAdd("ttin")) return "";
        if (myOpen) return `<button class="btn sm" type="button" disabled title="Bạn đang check-in một khách khác trong kế hoạch này, hãy check-out trước">Check-in</button>`;
        return `<button class="btn ${v ? "" : "ok "}sm" type="button" data-pkci="${esc(k.id)}">${v ? "Check-in lại" : "Check-in"}</button>`;
      };
      const order = (k) => (k.visit ? (k.visit.status === "open" ? 0 : 2) : 1); // đang ở khách → chưa ghé → đã ghé
      const rows = it.slice().sort((p, q) => order(p) - order(q));
      box.innerHTML = (it.length > 8 ? '<input class="pkq" placeholder="Tìm khách trong kế hoạch…">' : "") +
        rows.map((k) => `<div class="pkr${k.visit ? (k.visit.status === "open" ? " open" : " done") : ""}" data-q="${esc(nz(k.name + " " + (k.tinh || "")))}"><div class="pkn"><b>${esc(k.name)}</b><span class="mut">${esc([k.tinh, k.diachi].filter(Boolean).join(" · "))}</span>${st(k.visit)}</div>${btn(k)}</div>`).join("");
      const q = box.querySelector(".pkq");
      if (q) q.oninput = () => { const s = nz(q.value).trim(); box.querySelectorAll(".pkr").forEach((r) => { r.hidden = !!s && !r.getAttribute("data-q").includes(s); }); };
      box.querySelectorAll("[data-pkco]").forEach((b) => { b.onclick = () => coPlan(x.id, () => loadMyPlans()); });
      box.querySelectorAll("[data-pkci]").forEach((b) => { b.onclick = () => {
        const k = it.find((y) => y.id === b.getAttribute("data-pkci")); if (!k) return;
        checkIn({ id: x.id, v: { noidung: x.label, tinhtrang: "Đang diễn ra" } }, { id: k.id, name: k.name, tinh: k.tinh }, () => loadMyPlans());
      }; });
    };
    // hiện ngay danh sách đã tải lần trước (nếu có), rồi cập nhật trạng thái mới
    if (PC[x.id]) draw(PC[x.id]); else if (!box.innerHTML) box.innerHTML = skBox(skRows(2));
    api(`/api/plans/${encodeURIComponent(x.id)}/customers`).then((d) => { PC[x.id] = d; draw(d); })
      .catch((e) => { if (box.isConnected && !PC[x.id]) box.innerHTML = `<div class="empty">${esc(e.message)}</div>`; });
  }

  /* ---- Công việc của tôi: Hôm nay / Lịch hẹn / Đã gửi duyệt / Phê duyệt ---- */
  function viewMyWork() {
    const T = [["homnay", "Hôm nay"], ["hen", "Lịch hẹn"], ["gui", "Đã gửi duyệt"], ["duyet", "Phê duyệt"]];
    const cur = T.some((t) => t[0] === S.tab.viectoi) ? S.tab.viectoi : "homnay";
    S.tab.viectoi = cur; S.curEnt = "mywork";
    setHash("viectoi/" + cur);
    const n = { homnay: ["wk1", "bad", S.wk], hen: ["wk2", "", S.mycD && S.mycD.upcomingTotal], duyet: ["apn", "warn", S.apCount] }, d = new Date();
    $m().innerHTML = `<div class="mw"><div class="head"><h1>Công việc của tôi</h1><span class="mwd">${["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"][d.getDay()]}, ${d.toLocaleDateString("vi-VN")}</span><div class="sp"></div><button class="btn" type="button" id="mwr">${ic("refresh")} Làm mới</button></div>` +
      `<div class="tabs">${T.map(([k, t]) => `<a class="tab${k === cur ? " on" : ""}" data-t="${k}">${t}${n[k] ? ` <span class="tag ${n[k][1]}" id="${n[k][0]}"${n[k][2] ? "" : ' style="display:none"'}>${n[k][2] || ""}</span>` : ""}</a>`).join("")}</div>` +
      { homnay: '<div class="mwk" id="mwk"></div><div class="mwg"><div id="vkh"></div><div class="mwr"><div id="vch"></div><div id="vcp"></div></div><div id="vks"></div></div>', hen: '<div id="vhen"></div>', gui: '<div id="vgui"></div>', duyet: '<div id="dv3"></div>' }[cur] + "</div>";
    document.querySelectorAll("#mn .tabs .tab").forEach((a) => { a.onclick = () => { S.tab.viectoi = a.getAttribute("data-t"); viewMyWork(); }; });
    const load = { homnay: (f) => Promise.all([loadMyCus(f), loadPresence("vch", true), loadMyPlans()]), hen: (f) => loadMyCus(f), gui: (f) => loadSubmitted(f), duyet: () => loadApprovals(true) }[cur];
    $("mwr").onclick = (e) => { const b = e.currentTarget; b.disabled = true; b.classList.add("busy"); Promise.resolve(load(true)).finally(() => { b.disabled = false; b.classList.remove("busy"); }); };
    const tb = document.querySelector(".mw .tabs"), on = tb.querySelector(".on"); if (on.offsetLeft + on.offsetWidth > tb.clientWidth) tb.scrollLeft = on.offsetLeft - 60; // điện thoại: tab đang mở luôn nằm trong màn hình
    mwKpi(); load(false);
    if (cur !== "duyet" && Date.now() - (S.apAt || 0) > 120_000) loadApprovals(false); // chỉ đếm số phiếu chờ duyệt để hiện trên tab
  }
  // Hàng số ở đầu tab Hôm nay: bấm số nào thì chạy tới phần đó. Chưa có dữ liệu thì hiện dấu …
  function mwKpi() {
    const h = $("mwk"); if (!h) return;
    const d = S.mycD, late = d ? d.today.filter((x) => x.late).length : null, boss = S.boot.user.role !== "Nhân viên" || S.apCount;
    const T = [["late", "Quá hạn", late, late ? "bad" : ""], ["due", "Hẹn hôm nay", d ? d.today.length - late : null, ""], ["co", "Chưa check-out", S.presN == null ? null : S.presN, S.presN ? "warn" : ""], ["stale", "Khách quá 30 ngày", d ? d.staleTotal : null, ""], ...(boss ? [["duyet", "Chờ bạn duyệt", S.apCount || 0, S.apCount ? "warn" : ""]] : [])];
    h.innerHTML = T.map(([k, t, n, c]) => `<button type="button" class="card mwn ${c}" data-mwk="${k}"><span>${t}</span><b>${n == null ? '<i class="sk sk-num"></i>' : n.toLocaleString("vi-VN")}</b></button>`).join("");
    h.querySelectorAll("[data-mwk]").forEach((b) => { b.onclick = () => { const k = b.getAttribute("data-mwk"); if (k === "duyet") { S.tab.viectoi = "duyet"; return viewMyWork(); } const e = $({ late: "mwlate", due: "mwdue", co: "vch", stale: "vks" }[k]) || $("vkh"); if (e) e.scrollIntoView({ behavior: "smooth", block: "start" }); }; });
  }
  // Số lịch hẹn hôm nay + quá hạn: hiện ở menu trái và trên tab. Hiện ngay số lần trước (lưu trên máy), cập nhật ngầm khi số cũ quá 10 phút
  const wkKey0 = () => "crm_wk|" + (S.boot.user.openId || S.boot.user.name || "");
  function setWk(d) {
    S.wk = d.today.length;
    if (!S.boot.preview) try { localStorage.setItem(wkKey0(), JSON.stringify({ n: S.wk, at: Date.now() })); } catch { /* bỏ qua */ }
    paintWk();
  }
  function paintWk() {
    const b = $("wkb"); if (b) { b.textContent = S.wk || ""; b.hidden = !S.wk; }
    const t1 = $("wk1"); if (t1) { t1.textContent = S.wk || ""; t1.style.display = S.wk ? "" : "none"; }
    const u = S.mycD && S.mycD.upcomingTotal, t2 = $("wk2"); if (t2) { t2.textContent = u || ""; t2.style.display = u ? "" : "none"; }
  }
  function loadWk() {
    if (S.boot.preview) return;
    let o = null; try { o = JSON.parse(localStorage.getItem(wkKey0()) || "null"); } catch { /* bỏ qua */ }
    if (o && new Date(o.at).toDateString() === new Date().toDateString()) { S.wk = o.n; paintWk(); if (Date.now() - o.at < 600_000) return; }
    setTimeout(() => { if (S.boot && !S.boot.preview && !S.mycD) api("/api/my/customers").then((d) => { mycSet(d); if (d._old) mycAgain(1); }).catch(() => {}); }, 9000); // sau khi trang đầu đã tải xong
  }
  // Tab Hôm nay: lịch hẹn quá hạn, lịch hẹn hôm nay (Công việc + Telesale + Thị trường), khách quá 30 ngày chưa có hành động. Tab Lịch hẹn: từ ngày mai trở đi
  // Giữ bản hôm nay trên máy: mở Công việc của tôi là hiện ngay, rồi cập nhật
  const mycKey = () => "crm_myc|" + (S.boot.user.openId || S.boot.user.name || "") + "|" + (S.prev || "");
  function mycSet(d) { S.mycD = d; S.mycAt = d._old ? 0 : Date.now(); setWk(d); try { localStorage.setItem(mycKey(), JSON.stringify({ at: Date.now(), d })); } catch { /* máy hết chỗ lưu: bỏ qua */ } }
  // Máy chủ vừa trả bản cũ và đang đọc bản mới: hỏi lại sau 10 giây, tối đa 3 lần
  function mycAgain(n) {
    clearTimeout(S.mycT);
    S.mycT = setTimeout(() => { if (!S.boot) return; const p = S.prev || ""; api("/api/my/customers").then((d) => { if ((S.prev || "") !== p) return; mycSet(d); if ($("vkh") || $("vhen")) paintMyCus(d); if (d._old && n < 3) mycAgain(n + 1); }).catch(() => {}); }, 10000 * n);
  }
  function loadMyCus(fresh) {
    const h = $("vkh") || $("vhen"); if (!h) return null;
    if (!S.mycD) try { const o = JSON.parse(localStorage.getItem(mycKey()) || "null"); if (o && o.d && new Date(o.at).toDateString() === new Date().toDateString()) { S.mycD = o.d; S.mycAt = 0; } } catch { /* bỏ qua */ }
    if (S.mycD) paintMyCus(S.mycD);
    else if (!h.innerHTML) h.innerHTML = skCard($("vkh") ? "Việc cần làm" : "Lịch hẹn sắp tới", 5);
    if (!fresh && S.mycD && Date.now() - (S.mycAt || 0) < 60_000) return null;
    return api("/api/my/customers" + (fresh ? "?fresh=1" : "")).then((d) => { mycSet(d); paintMyCus(d); if (d._old) mycAgain(1); })
      .catch((e) => { const host = $("vkh") || $("vhen"); if (host && !S.mycD) host.innerHTML = `<div class="card pres"><div class="empty">${esc(e.message)}</div></div>`; else if (host && fresh) toast(e.message); });
  }
  // Số điện thoại gọn trong một dòng: số đầu tiên hiện sẵn, các số còn lại mở bằng nút "+1 số". chId: cơ hội đang theo (gọi xong ghi vào lịch sử cơ hội)
  function mwCall(ph, name, chId) {
    const at = (p, how) => (chId ? `data-chcall="${how === "Gọi" ? "Gọi điện" : "Zalo"}" data-id="${esc(chId)}"` : `data-ch="${how}" data-kh="${esc(name || "")}" data-buyer="${esc(p.buyer)}"`);
    const one = (p) => `<span class="mwt"><span class="mwp">${esc(p.tel)}<small>${esc(p.who)}</small></span><a class="btn sm" href="tel:${p.tel}" ${at(p, "Gọi")}>${ic("phone")} Gọi</a><a class="btn sm" href="https://zalo.me/${p.tel}" target="_blank" rel="noopener" ${at(p, "Zalo")}>Zalo</a></span>`;
    if (!ph.length) return ['<span class="mut mwno">Chưa có số điện thoại</span>', ""];
    return [one(ph[0]) + (ph.length > 1 ? `<button type="button" class="btn sm mwm" data-mwm aria-expanded="false">+${ph.length - 1} số</button>` : ""), ph.length > 1 ? `<div class="mwx" hidden>${ph.slice(1).map(one).join("")}</div>` : ""];
  }
  function paintMyCus(d) {
    const now = Date.now(), t0 = day0(now), M = S.myc = S.myc || { n: 8 };
    const kh = (x) => (x.dtmua || x.sdtdn ? { v: { ten: x.kh, tinh: x.tinh, phutrachmua: x.phutrachmua, dtmua: x.dtmua, sdtdn: x.sdtdn } } : khByName(x.kh));
    // Một dòng: tên khách + việc bên trái; số điện thoại + một nút chính bên phải
    const row = (x, when, cls) => {
      const [call, more] = x.kh ? mwCall(phonesOf(kh(x)), x.kh, x.chId) : ["", ""];
      const act = x.chId ? `<button class="btn p sm" type="button" data-chlog="${esc(x.chId)}">Ghi trao đổi</button>` : canAdd("tele") && x.kh ? `<button class="btn p sm" type="button" data-qlog="${esc(x.kh)}" data-buyer="${esc(x.buyer || x.phutrachmua || "")}">Ghi kết quả</button>` : "";
      const src = x.at ? `<span class="tag">${esc(x.src)}</span>` : "";
      return `<div class="mwi"><div class="mwl"><div class="mwh"><b>${esc(x.kh || "(chưa gắn khách hàng)")}</b>${src}</div><div class="mws"><span class="mww ${cls}">${when}</span>${[x.what && esc(x.what), x.status && esc(x.status), x.tinh && esc(x.tinh)].filter(Boolean).map((t) => ` · ${t}`).join("")}${x.chId ? ` · <button type="button" class="mwa" data-chopen="${esc(x.chId)}">Xem cơ hội</button>` : ""}</div></div><div class="mwb">${call}${act}</div>${more}</div>`;
    };
    const sec = (t, n, c, sub) => `<div class="sec">${t} <span class="tag ${c}">${n.toLocaleString("vi-VN")}</span>${sub ? `<span class="mwo">${sub}</span>` : ""}</div>`;
    const h1 = $("vkh"), h2 = $("vks"), h3 = $("vhen");
    if (h1) {
      const late = d.today.filter((x) => x.late), due = d.today.filter((x) => !x.late), days = (x) => Math.round((t0 - day0(x.at)) / DAY);
      h1.innerHTML = `<div class="card">${sec("Việc cần làm", d.today.length, "")}` +
        (late.length ? `<h4 class="mwq bad" id="mwlate">Quá hạn</h4>${late.map((x) => row(x, `Quá ${days(x)} ngày (${fmtDate(x.at)})`, "bad")).join("")}` : "") +
        (due.length ? `<h4 class="mwq" id="mwdue">Hôm nay</h4>${due.map((x) => row(x, "Hẹn hôm nay", "warn")).join("")}` : "") +
        (d.today.length ? "" : `<div class="empty">${esc(d.taskNote || "Hôm nay không có việc nào đến hẹn")}</div>`) + "</div>";
    }
    if (h2) {
      const l = d.stale.slice(0, M.n), left = Math.min(300, d.stale.length) - l.length;
      h2.innerHTML = `<div class="card">${sec("Khách quá 30 ngày chưa có hành động", d.staleTotal, "", `trong ${d.mine.toLocaleString("vi-VN")} khách bạn phụ trách`)}` +
        (l.map((x) => row(x, x.last ? `${Math.floor((now - x.last) / DAY)} ngày chưa liên hệ, lần cuối ${fmtDate(x.last)} (${esc(x.src)})` : "Chưa có hành động nào", "")).join("") || '<div class="empty">Không có khách hàng nào quá 30 ngày</div>') +
        (left > 0 ? `<button class="btn sm qmore" type="button" id="vkm">Xem thêm ${Math.min(20, left)} khách</button>` : "") + "</div>";
      const mb = $("vkm"); if (mb) mb.onclick = () => { M.n += 20; paintMyCus(d); };
    }
    if (h3) {
      const up = d.upcoming || [], days = new Map(), WD = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
      for (const x of up) { const k = day0(x.at); if (!days.has(k)) days.set(k, []); days.get(k).push(x); }
      const nd = (k) => Math.round((k - t0) / DAY);
      h3.innerHTML = [...days].map(([k, l]) => `<div class="card">${sec((nd(k) === 1 ? "Ngày mai" : WD[new Date(k).getDay()]) + ", " + fmtDate(k), l.length, "", nd(k) > 1 ? `còn ${nd(k)} ngày` : "")}${l.map((x) => row(x, "Hẹn " + fmtDate(x.at), "")).join("")}</div>`).join("") ||
        `<div class="card">${sec("Lịch hẹn sắp tới", 0, "")}<div class="empty">${esc(d.taskNote || "Chưa có lịch hẹn nào từ ngày mai trở đi")}</div></div>`;
      if ((d.upcomingTotal || 0) > up.length) h3.insertAdjacentHTML("beforeend", `<div class="mut" style="padding:6px 2px">Đang hiện ${up.length} / ${d.upcomingTotal} lịch hẹn gần nhất</div>`);
    }
    document.querySelectorAll("[data-mwm]").forEach((b) => { b.onclick = () => { const x = b.closest(".mwi").querySelector(".mwx"), on = x.hidden; x.hidden = !on; b.setAttribute("aria-expanded", on); b.textContent = on ? "Ẩn bớt" : `+${x.children.length} số`; }; });
    mwKpi();
    // Danh sách khách hàng (nơi có số điện thoại) tải sau: có rồi thì vẽ lại nếu còn dòng thiếu số
    if (!E.kh) { const re = () => { if (S.mycD !== d || !document.querySelector(".mw .mwno")) return; if (E.kh && E.kh.loading) setTimeout(re, 900); paintMyCus(d); }; ensureKh().then((ok) => { if (ok) re(); }); }
  }
  // Tab Đã gửi duyệt: phiếu do mình tạo (kế hoạch thị trường, chuyển giao) kèm kết quả duyệt; phiếu đang chờ lên trước
  function loadSubmitted(fresh, again) {
    const h = $("vgui"); if (!h) return;
    if (!h.innerHTML) h.innerHTML = skCard("", 4);
    return api("/api/approvals/mine" + (fresh ? "?fresh=1" : "")).then((d) => {
      const host = $("vgui"); if (!host) return;
      if (d._old && !again) setTimeout(() => { if ($("vgui") && !document.querySelector(".ov")) loadSubmitted(false, true); }, 10000);
      d.groups.forEach((g) => { if (g.meta && (!E[g.key] || !E[g.key].meta)) E[g.key] = { rows: [], meta: g.meta, next: "", loading: false, F: {}, page: 1, size: 50, sort: g.meta.sort || null, sel: null, metaOnly: true }; });
      const TAG = { wait: ["warn", "Chờ duyệt"], ok: ["ok", "Đã duyệt"], no: ["bad", "Không duyệt"], other: ["", "Chưa có kết quả"] };
      const item = (g, it) => `<div class="pit"><b>${esc(it.title)}</b> <span class="tag ${TAG[it.st][0]}">${esc(it.status || TAG[it.st][1])}</span><div class="mut">${esc(it.info)}${it.at ? " · gửi " + fmtDate(it.at) : ""}</div>` +
        (it.noti ? `<div class="mut" style="font-size:12px">${it.noti.ok ? `Đã nhắn Lark cho ${esc(it.noti.to)} lúc ${hm(it.noti.at)}` : ""}${it.noti.err ? `<span style="color:var(--bad)">${it.noti.ok ? " · " : ""}Chưa gửi được tin: ${esc(it.noti.err)}</span>` : ""}</div>` : "") +
        `<div class="qb"><button class="btn sm" type="button" data-gv="${esc(g.key)}|${esc(it.id)}">Xem chi tiết</button>${it.st === "wait" && S.boot.canWrite ? `<button class="btn sm" type="button" data-gs="${esc(g.key)}|${esc(it.id)}">Nhắc người duyệt</button>` : ""}</div></div>`;
      host.innerHTML = (d.groups.length ? d.groups.map((g) => { const l = [...g.items.filter((x) => x.st === "wait"), ...g.items.filter((x) => x.st !== "wait")]; return `<div class="card pres"><div class="sec">${esc(g.title)} <span class="tag">${g.total}</span>${g.wait ? `<span class="tag warn">${g.wait} chờ duyệt</span>` : ""}</div>${l.map((it) => item(g, it)).join("") || '<div class="empty">Bạn chưa gửi phiếu nào</div>'}${g.total > g.items.length ? `<div class="mut" style="padding:8px 14px">Đang hiện ${g.items.length} phiếu mới nhất</div>` : ""}</div>`; }).join("") : '<div class="card"><div class="empty">Chưa kết nối bảng cần phê duyệt</div></div>') +
        `<div class="mut" style="font-size:12px;padding:6px 2px">Phiếu do bạn tạo từ ${fmtDate(d.since)} trở đi.${d.noCode ? " Tài khoản của bạn chưa nối với Hồ sơ nhân sự (chưa có Mã NV) nên có thể thiếu phiếu, hãy báo Admin." : ""}</div>`;

      host.querySelectorAll("[data-gv]").forEach((e) => { e.onclick = () => { const [k, id] = e.getAttribute("data-gv").split("|"), g = d.groups.find((x) => x.key === k), it = g && g.items.find((x) => x.id === id); if (it) modal(it.title, withEnt(k, g.meta, [it.row], () => detailHtml(k, it.row, false)), [], true); }; });
      host.querySelectorAll("[data-gs]").forEach((e) => { e.onclick = () => { const [k, id] = e.getAttribute("data-gs").split("|"); e.disabled = true; api(`/api/approvals/${k}/${id}/notify`, { method: "POST", body: {} }).then((r) => { toast("Đã nhắn Lark cho " + r.to); loadSubmitted(false); }).catch((x) => { e.disabled = false; toast(x.message); }); }; });
    }).catch((e) => { if ($("vgui")) $("vgui").innerHTML = `<div class="card"><div class="empty">${esc(e.message)}</div></div>`; });
  }

  /* ---- Tổng quan: số liệu tuần / tháng (theo phạm vi xem của người dùng) ---- */
  // Cuộc gọi hoàn thành = phiếu Telesale có kết quả, trừ không nghe máy / không liên lạc được / sai số
  const callDone = (r) => !!r.v.ketqua && !/khong nghe|khong bat|khong lien lac|thue bao|sai so|nham so/.test(nz(r.v.ketqua));
  function dashWeek() {
    const host = $("dw"); if (!host) return;
    const has = (mk) => S.boot.modules.some((m) => m.key === mk);
    const need = [has("khdaidien") && "kh", has("thitruong") && "ttkh", has("thitruong") && "ttin", has("telesale") && "tele"].filter(Boolean);
    const ready = (k) => { const t = E[k]; return t && !t.metaOnly && !t.err && (t.rows.length || !t.loading || t.missing); };
    need.forEach((k) => { const t = E[k]; if (!t || t.metaOnly || t.err) entLoad(k, false); });
    S.dashFn = dashWeek;
    if (!S.staff && !S.stfP) S.stfP = ensureStaff().then(() => { if (S.curEnt === "dash") dashWeek(); });
    const rows = (k) => (ready(k) && E[k].rows) || null;
    const kh = rows("kh"), ttkh = rows("ttkh"), ttin = rows("ttin"), tele = rows("tele");
    // ---- tháng đang xem (chỉ trong năm đang tải) ----
    const now = Date.now(), t0 = day0(now), Y = new Date(now).getFullYear(), curM = new Date(now).getMonth();
    const D = S.dsh = S.dsh || { m: curM, chart: "tele" };
    if (D.m > curM) D.m = curM;
    const mStart = (m) => new Date(Y, m, 1).getTime(), mEnd = (m) => new Date(Y, m + 1, 1).getTime() - 1;
    const m0 = mStart(D.m), m1 = mEnd(D.m), isCur = D.m === curM, upTo = isCur ? now : m1;
    const p0 = D.m ? mStart(D.m - 1) : new Date(Y - 1, 11, 1).getTime(), p1 = m0 - 1;
    const pUpTo = isCur ? Math.min(p1, new Date(Y, D.m - 1, new Date(now).getDate(), 23, 59, 59).getTime()) : p1; // so cùng số ngày của tháng trước
    // ---- phạm vi xem: Admin/SA hết; Trưởng phòng cùng Nhóm KD; nhân viên của mình ----
    const role = S.boot.user.role, me = nz(S.boot.user.name || "").trim(), full = role === "Admin" || role === "SA";
    const team = (n) => (S.staff && S.staff.get(nz(n).trim())) || "", myTeam = nz(team(me)).trim();
    const scOpts = full ? [["all", "Toàn công ty"], ...(myTeam ? [["team", "Nhóm của tôi"]] : []), ["me", "Của tôi"]] : role === "Trưởng phòng" && myTeam ? [["team", "Nhóm của tôi"], ["me", "Của tôi"]] : [["me", "Của tôi"]];
    if (!scOpts.some((o) => o[0] === D.sc)) D.sc = scOpts[0][0];
    const inScope = (n) => { if (D.sc === "all") return true; const k = nz(n).trim(); if (!k) return false; if (k === me) return true; return D.sc === "team" && !!myTeam && nz(team(n)).trim() === myTeam; };
    const scopeTxt = D.sc === "all" ? "toàn công ty" : D.sc === "team" ? "nhóm " + team(me) : "của bạn";
    // ---- các phép đếm ----
    const when = (r) => (typeof r.v.batdau === "number" ? r.v.batdau : toMs(r.v.ngay)) || 0;
    const caller = (r) => names(r.v.nguoilh)[0] || "";
    const vAt = (r) => toMs(r.v.vao) || toMs(r.v.ngay) || 0, visitor = (r) => names(r.v.nvapp || r.v.nv || r.v.nguoitao)[0] || ""; // NV tạo (APP) trước
    const teleS = tele && tele.filter((r) => inScope(caller(r))), ttinS = ttin && ttin.filter((r) => inScope(visitor(r)));
    const inR = (t, a, b) => t && t >= a && t <= b;
    const calls = (a, b) => teleS && teleS.filter((r) => inR(when(r), a, b));
    const visits = (a, b) => ttinS && ttinS.filter((r) => inR(vAt(r), a, b));
    const khCt = (r) => r.ct || toMs(r.v.tgnhap) || 0;
    const khLive = kh && kh.filter((r) => !r.v.thuhoi);
    const khNew = (a, b) => khLive && khLive.filter((r) => inR(khCt(r), a, b));
    const st = (r) => nz((r.v.duyet || "") + " " + (r.v.tinhtrang || ""));
    const se = (r) => { const s = toMs(r.v.start); return [s, (toMs(r.v.end) || s) + DAY - 1]; };
    const people = (r) => { const t = names(r.v.allnv || ""); return t.length ? t : names([r.v.nvkd, r.v.thamgia, r.v.thamgia_u].filter(Boolean).join(",")); };
    const plansOf = (a, b) => ttkh && ttkh.filter((r) => { const [s, e] = se(r); return s && s <= b && e >= a && !/huy|tu choi|khong phe duyet/.test(st(r)) && (D.sc === "all" || people(r).some(inScope)); });
    const pct = (a, b) => (b ? Math.round(((a - b) / b) * 100) : null);
    const wait = '<i class="sk sk-num"></i><span class="sk-sr">Đang tải…</span>';
    const nn = (x) => (x == null ? wait : x.toLocaleString("vi-VN"));
    const trend = (a, b) => { const p = pct(a, b); return p == null ? '<span class="mut">chưa có số tháng trước</span>' : `<span class="${p >= 0 ? "k3up" : "k3dn"}">${p >= 0 ? "↑" : "↓"} ${Math.abs(p)}%</span> <span class="mut">so với ${isCur ? "cùng kỳ " : ""}tháng trước</span>`; };
    const months = Array.from({ length: D.m + 1 }, (_, i) => i), allM = Array.from({ length: curM + 1 }, (_, i) => i); // allM: mọi tháng tới tháng hiện tại (chọn lùi rồi vẫn chọn lại được tháng sau)
    const series = { tele: (i) => (calls(mStart(i), mEnd(i)) || []).length, tt: (i) => (visits(mStart(i), mEnd(i)) || []).length, kh: (i) => (khNew(mStart(i), mEnd(i)) || []).length };
    // ---- giao diện Tổng quan (v106, theo trang mẫu docs/mau-tongquan-2.html) ----
    const SV = (p) => `<svg class="i" viewBox="0 0 24 24">${p}</svg>`;
    const IC = {
      kh: SV('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7"/><path d="M18 14.8c2 .7 3.2 2.5 3.5 5.2"/>'),
      tele: SV('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>'),
      tt: SV('<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
      plan: SV('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'),
      late: SV('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2"/><path d="M5 3 2 6M19 3l3 3"/>'),
      warn: SV('<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17.5v.5"/>'),
      ok: SV('<path d="M9 12l2 2 4-4"/><rect x="4" y="4" width="16" height="16" rx="3"/>'),
      user: SV('<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>'),
      ref: SV('<path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 4v5h-5"/>'),
    };
    const spark = (vals, c) => {
      if (vals.length < 2) return "";
      const mx = Math.max(...vals), mn = Math.min(...vals), pts = vals.map((x, i) => [(i * 200) / (vals.length - 1), 42 - ((x - mn) / (mx - mn || 1)) * 34]);
      const d = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
      return `<svg class="spark" viewBox="0 0 200 44" preserveAspectRatio="none"><defs><linearGradient id="dg${c.slice(1)}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity=".18"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient></defs><path d="${d} L200 44 L0 44Z" fill="url(#dg${c.slice(1)})"/><path d="${d}" fill="none" stroke="${c}" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>`;
    };
    const chipP = (a, b) => { const p = pct(a, b); return p == null ? "" : `<span class="q2c ${p >= 0 ? "up" : "dn"}">${p >= 0 ? "▲" : "▼"} ${Math.abs(p)}%</span>`; };
    // ---- Hàng 1: 4 ô số ----
    const dd = S.dashD, dc = (k) => dd && dd.cards && dd.cards.find((c) => c.key === k);
    const kpi = (icon, tint, col, lab, n, chip, sub, extra, go2) => `<div class="card q2k"${go2 ? ` data-go="${go2}"` : ""}><div class="q2t"><span class="ico" style="background:${tint};color:${col}">${icon}</span><span>${lab}</span></div><div class="v"><b>${n}</b>${chip || ""}</div><div class="s">${n === wait ? skB("66%", 8) : sub || "&nbsp;"}</div>${n === wait ? '<i class="sk sk-spark"></i>' : extra || ""}</div>`;
    const cM = calls(m0, upTo), cP = calls(p0, pUpTo), vM = visits(m0, upTo), vP = visits(p0, pUpTo), nM = khNew(m0, m1);
    const pl = plansOf(m0, m1), plDone = pl && pl.filter((r) => se(r)[0] <= now), plRate = pl && pl.length ? Math.round((plDone.length / pl.length) * 100) : null;
    const khCard = dc("khdaidien"), lhCard = dc("lienhe"), chCard = dc("cohoi");
    const extraKh = [lhCard && lhCard.count != null ? `${lhCard.count.toLocaleString("vi-VN")} người liên hệ` : "", chCard && chCard.count != null ? `${chCard.count.toLocaleString("vi-VN")} cơ hội` : ""].filter(Boolean).join(" · ");
    const vKh = vM && new Set(vM.map((r) => nz(khOf(r)).trim()).filter(Boolean)).size;
    const prevTxt = isCur ? "cùng kỳ tháng trước" : "tháng trước";
    const cards = [
      need.includes("kh") && kpi(IC.kh, "#eff4ff", "#2563eb", "Khách hàng", nn(khCard && khCard.count != null ? khCard.count : khLive && khLive.length), nM && nM.length ? `<span class="q2c up">▲ ${nM.length.toLocaleString("vi-VN")} mới</span>` : "", esc(extraKh || "khách hàng đang theo dõi"), spark(months.map(series.kh), "#2563eb"), "khdaidien"),
      need.includes("tele") && kpi(IC.tele, "#ecfdf5", "#059669", `Cuộc gọi Telesale${isCur ? "" : " T" + (D.m + 1)}`, nn(cM && cM.length), cM ? chipP(cM.length, cP.length) : "", cM ? `so với ${prevTxt} (${cP.length.toLocaleString("vi-VN")})${cM.length ? ` · ${Math.round((cM.filter(callDone).length / cM.length) * 100)}% hoàn thành` : ""}` : "", spark(months.map(series.tele), "#059669"), "telesale|bctl"),
      need.includes("ttin") && kpi(IC.tt, "#f5f3ff", "#7c3aed", "Lượt thăm khách", nn(vM && vM.length), vM ? chipP(vM.length, vP.length) : "", vM ? `${vKh} khách · ${prevTxt} (${vP.length.toLocaleString("vi-VN")})` : "", spark(months.map(series.tt), "#7c3aed"), "thitruong|bctt"),
      need.includes("ttkh") && kpi(IC.plan, "#fff7ed", "#ea580c", "Hoàn thành kế hoạch TT", pl ? (plRate == null ? "—" : plRate + "%") : wait, pl ? `<span class="q2c nt">${plDone.length} / ${pl.length}</span>` : "", pl ? "kế hoạch trong tháng đã đi" : "", `<div class="q2bar"><i style="width:${plRate || 0}%"></i></div>`, "thitruong|lich"),
    ].filter(Boolean);
    if (!cards.length) { host.innerHTML = ""; return; }
    // ---- Hàng 2: biểu đồ theo tháng + xếp hạng nhân viên ----
    const chs = [need.includes("tele") && ["tele", "Telesale"], need.includes("ttin") && ["tt", "Thị trường"], need.includes("kh") && ["kh", "KH mới"]].filter(Boolean);
    if (!chs.some((c) => c[0] === D.chart) && chs.length) D.chart = chs[0][0];
    const srcReady = { tele: !!teleS, tt: !!ttinS, kh: !!khLive }[D.chart];
    const UNIT = { tele: "cuộc gọi", tt: "lượt thăm", kh: "khách mới" }[D.chart];
    const cv = months.map(series[D.chart]);
    // đường so sánh: cùng kỳ năm trước nếu dữ liệu đã tải có số năm trước; không có thì tháng liền trước
    const yS = (i) => new Date(Y - 1, i, 1).getTime(), yE = (i) => new Date(Y - 1, i + 1, 1).getTime() - 1;
    const pyF = { tele: (i) => (calls(yS(i), yE(i)) || []).length, tt: (i) => (visits(yS(i), yE(i)) || []).length, kh: (i) => (khNew(yS(i), yE(i)) || []).length }[D.chart];
    const py = srcReady ? Array.from({ length: 12 }, (_, i) => pyF(i)) : [];
    const usePY = py.some((x) => x > 0);
    const cmpV = usePY ? py : cv.map((_, i) => (i ? cv[i - 1] : null));
    const cmpLab = usePY ? `Cùng kỳ ${Y - 1}` : "Tháng liền trước";
    const chartSvg = () => {
      const W = 760, H = 250, Lx = 44, B = 26, T = 12, cw = (W - Lx - 6) / 12;
      const mx0 = Math.max(...cv, ...cmpV.filter((x) => x != null), 1), pw = Math.pow(10, Math.floor(Math.log10(mx0))), stp = mx0 / pw > 5 ? 2 * pw : mx0 / pw > 2 ? pw : pw / 2 >= 1 ? pw / 2 : 1, mx = Math.ceil(mx0 / stp) * stp || 1;
      const y = (x) => T + (H - T - B) * (1 - x / mx), xc = (i) => Lx + i * cw + cw / 2, bw = Math.min(26, cw * 0.46);
      let s = "";
      for (let t = 0; t <= mx + 1e-9; t += stp) s += `<line x1="${Lx}" x2="${W}" y1="${y(t)}" y2="${y(t)}" stroke="#eef1f6"/><text x="${Lx - 8}" y="${y(t) + 4}" font-size="11" fill="#94a3b8" text-anchor="end">${Math.round(t).toLocaleString("vi-VN")}</text>`;
      for (let i = 0; i < 12; i++) {
        const v = cv[i];
        if (v != null) { const h = Math.max(v ? 2 : 0, y(0) - y(v)); s += `<rect x="${xc(i) - bw / 2}" y="${y(0) - h}" width="${bw}" height="${h}" rx="4" fill="${i === D.m ? "#2563eb" : "#93b4f5"}"/>`; }
        s += `<rect class="hit" x="${Lx + i * cw}" y="${T}" width="${cw}" height="${H - T - B}" fill="transparent" data-ci="${i}"/>`;
        s += `<text x="${xc(i)}" y="${H - 7}" font-size="11.5" fill="${i === D.m ? "#0f172a" : "#94a3b8"}" font-weight="${i === D.m ? 700 : 400}" text-anchor="middle">T${i + 1}</text>`;
      }
      const lp = cmpV.map((v, i) => (v == null || (!usePY && i > D.m) ? null : [xc(i), y(v)])).filter(Boolean);
      if (lp.length > 1) s += `<polyline fill="none" stroke="#cbd5e1" stroke-width="2" stroke-dasharray="4 4" points="${lp.map((p) => p.join(",")).join(" ")}"/>`;
      return `<div class="q2chart"><svg viewBox="0 0 ${W} ${H}">${s}</svg><div class="q2tip" id="q2tip"></div></div>`;
    };
    const tot = cv.reduce((a, b) => a + (b || 0), 0), act = cv.filter(Boolean).length || 1, best = cv.length ? cv.indexOf(Math.max(...cv)) : 0;
    const sumRow = srcReady ? `<div class="q2sum"><div><span>Tổng năm ${Y}</span><b>${tot.toLocaleString("vi-VN")}</b></div><div><span>TB / tháng có hoạt động</span><b>${Math.round(tot / act).toLocaleString("vi-VN")}</b></div><div><span>Tháng cao nhất</span><b>${cv[best] ? `T${best + 1} · ${cv[best].toLocaleString("vi-VN")}` : "—"}</b></div><div><span>${isCur ? "Tháng này" : "Tháng " + (D.m + 1)}</span><b>${(cv[D.m] || 0).toLocaleString("vi-VN")}</b></div></div>` : "";
    // Xếp hạng nhân viên: theo NV tạo phiếu (cột "Mã NV tạo"); phiếu cũ chưa có thì theo người gọi / người tạo phiếu
    const top = new Map(), addT = (n, k) => { if (!n) return; const o = top.get(n) || { c: 0, v: 0 }; o[k]++; top.set(n, o); };
    const mk0 = (r, f) => names(r.v.manv)[0] || f(r);
    (calls(m0, upTo) && tele.filter((r) => inR(when(r), m0, upTo) && inScope(mk0(r, caller))) || []).forEach((r) => addT(mk0(r, caller), "c"));
    (visits(m0, upTo) && ttin.filter((r) => inR(vAt(r), m0, upTo) && inScope(mk0(r, visitor))) || []).forEach((r) => addT(mk0(r, visitor), "v"));
    const topL = [...top].map(([n, o]) => [n, o, o.c + o.v]).sort((a, b) => b[2] - a[2]).slice(0, 6), topMx = topL.length ? topL[0][2] : 1;
    const AVC = ["#2563eb", "#0d9488", "#d97706", "#7c3aed", "#db2777", "#0891b2"];
    const avOf = (n, i) => { const url = S.av[avKey(n)], ini = esc(String(n).trim().split(/\s+/).pop().charAt(0).toUpperCase()); return url ? `<span class="av" style="background:${AVC[i % 6]}"><img src="${esc(url)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">${ini}</span>` : `<span class="av" style="background:${AVC[i % 6]}">${ini}</span>`; };
    const r2 = (chs.length ? `<div class="card q2card"><div class="q2h"><h3>Hoạt động theo tháng</h3><span class="q2seg">${chs.map(([k, t]) => `<button type="button" class="${k === D.chart ? "on" : ""}" data-dch="${k}">${t}</button>`).join("")}</span><span class="sp"></span><span class="q2lg"><span><i style="background:#2563eb"></i>Năm ${Y}</span><span><i class="ln"></i>${cmpLab}</span></span></div><div class="q2b" style="padding-bottom:4px">${srcReady ? chartSvg() : skChart()}</div>${sumRow}</div>` : "") +
      ((need.includes("tele") || need.includes("ttin")) ? `<div class="card q2card"><div class="q2h"><h3>Xếp hạng nhân viên</h3><span class="hint">${isCur ? "tháng này" : "tháng " + (D.m + 1)}</span><span class="sp"></span>${need.includes("ttin") ? '<a data-go="thitruong|bctt">Báo cáo →</a>' : ""}</div><div class="q2b">${!cM && !vM ? skBox(skRows(5, true)) : topL.length ? `<div class="q2lg" style="margin-bottom:4px"><span><i style="background:#2563eb"></i>Cuộc gọi</span><span><i style="background:#0d9488"></i>Lượt thăm</span></div><table class="q2rk">${topL.map(([n, o, t], i) => `<tr><td class="n">${i + 1}</td><td><div class="who">${avOf(n, i)}<div style="flex:1;min-width:0"><div class="nm">${esc(n)}</div><div class="sb" style="width:${Math.max(6, Math.round((t / topMx) * 100))}%"><i style="width:${(o.c / (t || 1)) * 100}%;background:#2563eb"></i><i style="width:${(o.v / (t || 1)) * 100}%;background:#0d9488"></i></div></div></div></td><td class="tot"><b>${t}</b><span>${o.c} gọi · ${o.v} thăm</span></td></tr>`).join("")}</table>` : '<div class="empty">Chưa có cuộc gọi hay lượt thăm nào trong tháng</div>'}</div></div>` : "");
    // ---- Hàng 3: thị trường, cảnh báo, việc cần làm ----
    const lastByKh = new Map(); for (const r of teleS || []) { const k = nz(r.v.khach || "").trim(); if (!k) continue; const o = lastByKh.get(k); if (!o || when(r) > when(o)) lastByKh.set(k, r); }
    const henOf = (r) => toMs(r.v.hengoilai);
    const henList = [...lastByKh.values()].filter((r) => henOf(r) && henOf(r) < t0 + DAY).sort((a, b) => henOf(a) - henOf(b));
    const henLate = henList.filter((r) => henOf(r) < t0);
    const openV = (ttinS || []).filter(isOpen);
    const careSet = new Set(); for (const r of teleS || []) if (when(r) >= now - 30 * DAY) careSet.add(nz(r.v.khach || "").trim()); for (const r of ttinS || []) if (vAt(r) >= now - 30 * DAY) careSet.add(nz(khOf(r)).trim());
    const stale = khLive && (teleS || ttinS) ? khLive.filter((r) => !careSet.has(nz(r.v.ten || "").trim())).length : null;
    const upPlans = (ttkh && plansOf(now, now + 7 * DAY) || []).filter((r) => se(r)[0] > now).sort((a, b) => se(a)[0] - se(b)[0]);
    const ring = (p) => `<div class="q2ring"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.5" fill="none" stroke="#eef1f6" stroke-width="4"/><circle cx="18" cy="18" r="15.5" fill="none" stroke="#2563eb" stroke-width="4" stroke-linecap="round" stroke-dasharray="${((p || 0) / 100) * 97.4} 97.4"/></svg><div><div><b>${p == null ? "—" : p + "%"}</b><span>hoàn thành</span></div></div></div>`;
    const mk = need.includes("ttkh") ? `<div class="card q2card"><div class="q2h"><h3>Thị trường ${isCur ? "tháng này" : "tháng " + (D.m + 1)}</h3><span class="sp"></span><a data-go="thitruong|lich">Xem tất cả →</a></div><div class="q2b">${pl ? `<div class="q2mk">${ring(plRate)}<div class="q2mkl"><div><span><i style="background:#2563eb"></i>Kế hoạch</span><b>${pl.length}</b></div><div><span><i style="background:#059669"></i>Đã thực hiện</span><b>${plDone.length}</b></div><div><span><i style="background:#d97706"></i>Còn lại</span><b>${pl.length - plDone.length}</b></div>${vM ? `<div><span><i style="background:#7c3aed"></i>Khách đã thăm</span><b>${vKh}</b></div>` : ""}</div></div><div class="mut anote" style="font-size:11.5px;margin-top:10px">Đã thực hiện = kế hoạch đã đến ngày bắt đầu (đang đi hoặc đã xong), không tính kế hoạch hủy / từ chối.</div>` : skBox(skRows(3))}</div></div>` : "";
    const al = [];
    if (teleS && henLate.length) al.push(["bad", IC.late, henLate.length, "hẹn gọi lại đã quá hạn", "Telesale", "telesale|goi"]);
    if (ttinS && openV.length) al.push(["warn", IC.tt, openV.length, "phiếu thị trường chưa check-out", "Thị trường", "thitruong"]);
    if (stale) al.push(["warn", IC.warn, stale, "khách quá 30 ngày chưa gọi / thăm", "TT + Tele", "viectoi|homnay"]);
    if (S.apCount) al.push(["info", IC.ok, S.apCount, "phiếu đang chờ duyệt", "Phê duyệt", "viectoi|duyet"]);
    if (dd && dd.pendingUsers) al.push(["info", IC.user, dd.pendingUsers, "người chờ cấp quyền vào app", "Phân quyền", "phanquyen"]);
    const alH = `<div class="card q2card"><div class="q2h"><h3>Cảnh báo</h3><span class="hint">cần xử lý</span></div><div class="q2b" style="padding-top:6px">${al.length ? al.map(([k, i, n, t, s, g]) => `<div class="q2al" data-go="${g}"><span class="bx ${k}">${i}</span><div class="t"><b>${Number(n).toLocaleString("vi-VN")}</b>${esc(t)}</div><span class="tag">${esc(s)}</span></div>`).join("") : !teleS && !ttinS ? skBox(skRows(3, true)) : '<div class="empty">Không có cảnh báo nào</div>'}</div></div>`;
    const fd = (ms) => (ms ? new Date(ms).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" }) : "?");
    const todo = [...henList.slice(0, 4).map((r) => ({ t: "Gọi lại " + (r.v.khach || "khách hàng"), k: "Hẹn gọi lại · " + (caller(r) || "Telesale"), d: henOf(r) < t0 ? `Trễ ${Math.ceil((t0 - henOf(r)) / DAY)} ngày` : "Hôm nay", late: henOf(r) < t0, at: `data-call="${esc(r.id)}"` })),
      ...upPlans.slice(0, 3).map((r) => ({ t: r.v.tieude || r.v.noidung || "Kế hoạch thị trường", k: "Kế hoạch thị trường · " + people(r).slice(0, 2).join(", "), d: fd(se(r)[0]), at: `data-plan="${esc(r.id)}"` }))];
    const todoH = `<div class="card q2card"><div class="q2h"><h3>Việc cần làm</h3><span class="hint">quá hạn trước</span><span class="sp"></span><a data-go="viectoi|homnay">Xem tất cả →</a></div><div class="q2b" style="padding-top:6px">${todo.length ? todo.map((x) => `<div class="q2td" ${x.at}><span class="ck"></span><div class="t"><b>${esc(x.t)}</b><span>${esc(x.k)}</span></div><span class="dl${x.late ? " late" : ""}">${esc(x.d)}</span></div>`).join("") : !teleS && !ttkh ? skBox(skRows(3)) : '<div class="empty">Không có việc gấp</div>'}</div></div>`;
    // ---- Hàng 4: hoạt động gần đây (từ dữ liệu đã tải: cuộc gọi, check-in / check-out, khách mới) + lịch thị trường đang diễn ra ----
    const lim = 8, wk = now - 7 * DAY;
    const ev = [];
    for (const r of teleS || []) { const t = when(r); if (t >= wk && t <= now) ev.push({ t, c: "#2563eb", ty: "Telesale", h: `<b>${esc(caller(r) || "—")}</b> gọi ${esc(r.v.khach || "khách hàng")}${r.v.ketqua ? ` — ${esc(r.v.ketqua)}` : ""}`, at: `data-call="${esc(r.id)}"` }); }
    for (const r of ttinS || []) { const ra = toMs(r.v.ra), t = ra || vAt(r); if (t >= wk && t <= now + DAY) ev.push({ t, c: ra ? "#059669" : "#d97706", ty: "Thị trường", h: `<b>${esc(visitor(r) || "—")}</b> ${ra ? "check-out" : "check-in"} tại ${esc(khOf(r) || "khách hàng")}`, at: `data-tt="${esc(r.id)}"` }); }
    // khách hàng mới: ngày nào thêm nhiều (nhập danh sách) thì gộp thành 1 dòng
    const khD = new Map(); for (const r of khLive || []) { const t = khCt(r); if (t >= wk && t <= now) { const k = day0(t), a = khD.get(k) || []; a.push(r); khD.set(k, a); } }
    for (const a of khD.values()) {
      if (a.length > 2) { const t = Math.max(...a.map(khCt)); ev.push({ t, c: "#7c3aed", ty: "Khách hàng", h: `<b>${a.length.toLocaleString("vi-VN")}</b> khách hàng mới được thêm`, at: `data-go="khdaidien"` }); }
      else for (const r of a) ev.push({ t: khCt(r), c: "#7c3aed", ty: "Khách hàng", h: `Khách hàng mới <b>${esc(r.v.ten || "")}</b>${r.v.nvkd ? ` · ${esc(names(r.v.nvkd).join(", "))}` : ""}`, at: "" });
    }
    ev.sort((a, b) => b.t - a.t);
    const tlab = (t) => (t >= t0 ? hm(t) : fd(t));
    const tlH = `<div class="card q2card"><div class="q2h"><h3>Hoạt động gần đây</h3><span class="hint">7 ngày qua</span></div><div class="q2b">${!teleS && !ttinS ? skBox(skRows(4)) : ev.length ? `<div class="q2tl">${ev.slice(0, lim).map((e) => `<div class="it" ${e.at}><span class="tm">${tlab(e.t)}</span><span class="ln" style="color:${e.c}"><i></i></span><span class="tx">${e.h}</span><span class="ty">${e.ty}</span></div>`).join("")}</div>` : '<div class="empty">Chưa có hoạt động nào trong 7 ngày qua</div>'}</div></div>`;
    const running = ttkh && ttkh.filter((r) => { const x = st(r); if (/huy|tu choi|khong phe duyet|hoan thanh/.test(x)) return false; if (/dang dien ra/.test(x)) return true; const [s, e] = se(r); return s && s <= now && e >= now && /da duyet|(?<!(khong|cho|dang|chua) )phe duyet/.test(x); }).filter((r) => D.sc === "all" || people(r).some(inScope)).sort((a, b) => (toMs(a.v.end) || 0) - (toMs(b.v.end) || 0));
    const runH = !need.includes("ttkh") ? "" : `<div class="card q2card"><div class="q2h"><h3>Lịch thị trường đang diễn ra</h3>${running ? `<span class="q2c nt">${running.length}</span>` : ""}<span class="sp"></span><a data-go="thitruong|lich">Lịch →</a></div><div class="q2b" style="padding-top:6px">` +
      (!running ? skBox(skRows(2)) : running.length ? running.slice(0, 6).map((r) => `<div class="q2td" data-plan="${esc(r.id)}"><span class="pin">${IC.tt}</span><div class="t"><b>${esc(r.v.tieude || r.v.noidung || "(kế hoạch)")}</b><span>${esc([r.v.tinh, names([r.v.nvkd, r.v.thamgia].filter(Boolean).join(",")).join(", ")].filter(Boolean).join(" · "))}</span></div><span class="dl">${fd(toMs(r.v.start))} – ${fd(toMs(r.v.end) || toMs(r.v.start))}</span></div>`).join("") + (running.length > 6 ? `<div class="mut" style="padding:6px 0 0;font-size:12px">+ ${running.length - 6} kế hoạch khác</div>` : "") : '<div class="empty">Không có kế hoạch nào đang diễn ra</div>') + "</div></div>";
    // ---- đầu trang: phạm vi + tháng + làm mới ----
    const mOpts = allM.slice().reverse().map((i) => `<option value="${i}"${i === D.m ? " selected" : ""}>Tháng ${i + 1}/${Y}</option>`).join("");
    const upd = S.dashAt || (S.dashAt = Date.now());
    host.innerHTML = `<div class="q2ph fbar"><div class="q2sub">${esc(scopeTxt.charAt(0).toUpperCase() + scopeTxt.slice(1))} · Tháng ${D.m + 1}/${Y} · cập nhật lúc ${hm(upd)}</div><span class="sp"></span>` +
      fBox("dash", (scOpts.length > 1 ? `<span class="q2seg">${scOpts.map(([k, t]) => `<button type="button" class="${k === D.sc ? "on" : ""}" data-dsc="${k}">${esc(t)}</button>`).join("")}</span>` : "") +
      `<select id="dmon" class="q2sel">${mOpts}</select>`) + `${fBtn("dash")}<button class="q2btn" type="button" id="dref">${IC.ref}Làm mới</button></div>` +
      `<div class="q2kpis">${cards.join("")}</div>` + (r2 ? `<div class="q2r2">${r2}</div>` : "") + `<div class="q2r3">${mk}${alH}${todoH}</div>` +
      `<div class="q2r4">${tlH}${runH}</div>`;
    $("dref").onclick = (e) => { S.dashAt = Date.now(); const b = e.currentTarget; b.classList.add("busy"); setTimeout(() => b.classList.remove("busy"), 20000); need.forEach((k) => entLoad(k, true)); }; // vẽ lại trang thì nút mới thay nút đang quay
    host.querySelectorAll("[data-dsc]").forEach((b) => { b.onclick = () => { D.sc = b.getAttribute("data-dsc"); dashWeek(); }; });
    host.querySelectorAll("[data-tt]").forEach((e) => { e.onclick = () => { const r = E.ttin && E.ttin.rows.find((x) => x.id === e.getAttribute("data-tt")); if (r) modal("Thông tin thu thập", detailHtml("ttin", r, false), [], true); }; });
    // rê chuột lên cột biểu đồ: hiện số tháng + so sánh
    const tip = $("q2tip");
    if (tip) host.querySelectorAll("[data-ci]").forEach((r) => {
      r.onmouseenter = () => {
        const i = +r.getAttribute("data-ci"), v = cv[i], c = cmpV[i]; if (v == null) return;
        const p = c ? Math.round(((v - c) / c) * 100) : null, box = r.closest("svg").getBoundingClientRect(), rb = r.getBoundingClientRect();
        tip.innerHTML = `<b>Tháng ${i + 1}/${Y}</b><br>${v.toLocaleString("vi-VN")} ${UNIT}` + (p == null ? "" : ` · <span style="color:${p >= 0 ? "#6ee7b7" : "#fca5a5"}">${p >= 0 ? "▲" : "▼"} ${Math.abs(p)}%</span> ${usePY ? "cùng kỳ" : "tháng trước"}`);
        tip.style.left = rb.left - box.left + rb.width / 2 + "px"; tip.style.top = "8px"; tip.style.opacity = 1;
      };
      r.onmouseleave = () => { tip.style.opacity = 0; };
    });
    $("dmon").onchange = (e) => { D.m = +e.target.value; dashWeek(); };
    host.querySelectorAll("[data-dch]").forEach((b) => { b.onclick = () => { D.chart = b.getAttribute("data-dch"); dashWeek(); }; });
    host.querySelectorAll("[data-go]").forEach((e) => { e.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); const [mk2, tab] = e.getAttribute("data-go").split("|"); if (tab) S.tab[mk2] = tab; go(mk2); }; });
    host.querySelectorAll("[data-plan]").forEach((e) => { e.onclick = () => { const r = E.ttkh.rows.find((x) => x.id === e.getAttribute("data-plan")); if (r) modal("Kế hoạch thị trường", detailHtml("ttkh", r, false), [], true); }; });
    host.querySelectorAll("[data-call]").forEach((e) => { e.onclick = () => { const r = E.tele.rows.find((x) => x.id === e.getAttribute("data-call")); if (r) modal("Telesale", detailHtml("tele", r, false), [], true); }; });
  }

  /* ---- Công việc của tôi: tab Phê duyệt (Kế hoạch thị trường, Chuyển giao khách hàng) ---- */
  // Quy trình duyệt trong Base vẫn là gốc: app chỉ gom phiếu chờ duyệt và ghi Duyệt / Từ chối vào đúng cột trạng thái
  function loadApprovals(draw, again) {
    const host = $("dv3"); S.apAt = Date.now();
    if (draw && host) host.innerHTML = skCard("", 4);
    return api("/api/approvals" + (draw ? "?fresh=1" : "")).then((d) => {
      const b = $("apn"); if (b) { b.textContent = d.count; b.style.display = d.count ? "" : "none"; } const tbd = $("tbd"); if (tbd) tbd.hidden = !d.count; if (S.apCount !== d.count) { S.apCount = d.count; mwKpi(); if ($("dw") && S.curEnt === "dash") dashWeek(); }
      if (d._old && !draw && !again) setTimeout(() => { if (S.boot) loadApprovals(false, true); }, 10000);
      if (!draw || !$("dv3")) return;
      d.groups.forEach((g) => { if (g.meta && (!E[g.key] || !E[g.key].meta)) E[g.key] = { rows: [], meta: g.meta, next: "", loading: false, F: {}, page: 1, size: 50, sort: g.meta.sort || null, sel: null, metaOnly: true }; });
      const item = (g, it) => `<div class="pit"><b>${esc(it.title)}</b> ${it.mine ? '<span class="tag warn">Chờ bạn duyệt</span>' : ""}<span class="tag">${esc(it.status || "Chờ duyệt")}</span><div class="mut">${esc(it.info)}</div>` +
        (it.noti ? `<div class="mut" style="font-size:12px">${it.noti.ok ? `Đã nhắn Lark cho ${esc(it.noti.to)} lúc ${hm(it.noti.at)}` : ""}${it.noti.err ? `<span style="color:var(--bad)">${it.noti.ok ? " · " : ""}Chưa gửi được tin: ${esc(it.noti.err)}</span>` : ""}</div>` : "") +
        `<div class="qb"><button class="btn sm" type="button" data-apv="${esc(g.key)}|${esc(it.id)}">Xem chi tiết</button>` +
        (g.canWrite ? `<button class="btn sm" type="button" data-apsend="${esc(g.key)}|${esc(it.id)}">Gửi lại tin</button>` : "") +
        (it.can && g.canWrite ? `<button class="btn ok sm" type="button" data-apok="${esc(g.key)}|${esc(it.id)}">Duyệt</button><button class="btn d sm" type="button" data-apno="${esc(g.key)}|${esc(it.id)}">Từ chối</button>` : "") + "</div></div>";
      $("dv3").innerHTML = (d.groups.length ? d.groups.map((g) => `<div class="card pres"><div class="sec">${esc(g.title)} <span class="tag ${g.items.length ? "warn" : "ok"}">${g.items.length}</span></div>` +
        (g.note ? `<div class="note">${esc(g.note)}</div>` : "") + (g.items.length ? g.items.map((it) => item(g, it)).join("") : `<div class="empty">Không có phiếu nào chờ duyệt${g.hidden ? ` cho bạn (có ${g.hidden} phiếu chờ người khác duyệt)` : ""}</div>` +
          (g.seen && g.seen.length ? `<div class="mut anote" style="font-size:12px;padding:0 4px 8px">Cột "${esc(g.col)}" đang có: ${g.seen.map(([s, n]) => `<b>${esc(s)}</b> (${n})`).join(", ")}</div>` : "")) + "</div>").join("") : '<div class="card"><div class="empty">Chưa kết nối bảng cần phê duyệt</div></div>') +
        '<div class="mut anote" style="font-size:12px;padding:6px 2px">Hiện phiếu có trạng thái "Chờ duyệt / Đang duyệt / Chưa duyệt / Đề xuất" (kế hoạch thị trường: trạng thái duyệt trống thì xem Tình trạng kế hoạch; chỉ kế hoạch bắt đầu từ ' + (d.since ? new Date(d.since).toLocaleDateString("vi-VN") : "01/12/2026") + ' trở đi). Admin / SA thấy tất cả; người khác thấy phiếu mình là người phê duyệt. Duyệt / Từ chối ghi vào cột trạng thái của bảng trong Base.</div>';

      $("dv3").querySelectorAll("[data-apsend]").forEach((e) => { e.onclick = () => { const [k, id] = e.getAttribute("data-apsend").split("|"); e.disabled = true;
        api(`/api/approvals/${k}/${id}/notify`, { method: "POST", body: {} }).then((r) => { toast("Đã nhắn Lark cho " + r.to); loadApprovals(true); }).catch((x) => { e.disabled = false; toast(x.message); }); }; });
      const find = (s) => { const [k, id] = s.split("|"); const g = d.groups.find((x) => x.key === k); return [k, id, g && g.items.find((x) => x.id === id)]; };
      $("dv3").querySelectorAll("[data-apv]").forEach((e) => { e.onclick = () => { const [k, , it] = find(e.getAttribute("data-apv")); if (it) modal(it.title, detailHtml(k, it.row, false), [], true); }; });
      const act = (k, id, action, note) => api(`/api/approvals/${k}/${id}`, { method: "POST", body: { action, note } }).then(() => { toast(action === "ok" ? "Đã duyệt" : "Đã từ chối"); delete E[k]; loadApprovals(true); });
      $("dv3").querySelectorAll("[data-apok]").forEach((e) => { e.onclick = () => { const [k, id, it] = find(e.getAttribute("data-apok")); if (it && confirm("Duyệt: " + it.title + "?")) act(k, id, "ok").catch((x) => toast(x.message)); }; });
      $("dv3").querySelectorAll("[data-apno]").forEach((e) => { e.onclick = () => { const [k, id, it] = find(e.getAttribute("data-apno")); if (!it) return;
        modal("Từ chối: " + it.title, '<div class="fld w"><label>Lý do từ chối</label><textarea data-n="note" rows="3"></textarea></div>', [{ t: "Từ chối", cls: "btn d", fn: (cl, er, root) => { act(k, id, "no", root.querySelector("[data-n=note]").value).then(cl).catch((x) => er(x.message)); } }]); }; });
    }).catch((e) => { if (draw && $("dv3")) $("dv3").innerHTML = `<div class="card"><div class="empty">${esc(e.message)}</div></div>`; });
  }

  /* ---- Tổng quan ---- */
  function viewDash() {
    $m().innerHTML = '<div class="head"><h1>Tổng quan</h1></div><div id="dv1"><div id="st" hidden></div><div id="dw"></div><div id="presh"></div></div>';
    S.curEnt = "dash";
    dashWeek();
    loadPresence("presh", false);
    // Admin: bảng chưa tự tạo được 4 cột Mã NV tạo / Thời gian tạo / Mã NV sửa / Thời gian sửa
    const cw = S.boot.colWarn || [];
    if (cw.length && $("dv1")) $("dv1").insertAdjacentHTML("afterbegin", `<div class="card" style="border-left:4px solid var(--bad);padding:10px 14px;margin-bottom:12px"><b>Chưa tạo được cột quản lý tạo / sửa ở ${cw.length} bảng</b><div class="mut" style="font-size:12px;margin-top:4px">${cw.map((x) => `${esc(x.table)}: ${esc(x.err)}`).join("<br>")}</div><div class="mut" style="font-size:12px;margin-top:4px">Cấp cho ứng dụng quyền <b>Có thể chỉnh sửa</b> Base, rồi vào Phân quyền bấm "Tạo cột Mã NV ở các bảng".</div></div>`);
    loadApprovals(false); // chỉ đếm số phiếu chờ duyệt để hiện ở chuông và ô Cảnh báo
    // Thẻ tổng: Admin thấy tổng cả bảng; người khác thấy số phiếu mình phụ trách (NVKD) / mình tạo (Trưởng phòng: cả nhóm), app đếm dần từng trang
    const dk = "crm_dash2|" + (S.boot.user.openId || S.boot.user.name || "") + "|" + (S.prev || "");
    const paintDash = (d) => {
      S.dashD = d; if ($("dw") && S.curEnt === "dash") dashWeek();
      if (!$("st")) return;
      $("st").innerHTML = d.cards.map((c) => `<div class="card stat" data-k="${c.key}"${c.lazy ? ' title="Số phiếu bạn phụ trách (NVKD) hoặc bạn tạo"' : ""}><div class="l">${esc(c.title)}</div><div class="n">${c.count == null ? (c.lazy ? '<span class="mut">…</span>' : "—") : c.count.toLocaleString("vi-VN")}</div></div>`).join("") +
        (d.pendingUsers ? `<div class="card stat" data-k="phanquyen"><div class="l">Người chờ duyệt</div><div class="n" style="color:var(--bad)">${d.pendingUsers}</div></div>` : "");
      document.querySelectorAll("#st .stat").forEach((e) => { e.onclick = () => go(e.getAttribute("data-k")); });
    };
    const save = (d) => { try { localStorage.setItem(dk, JSON.stringify(d)); } catch { /* bỏ qua */ } };
    let old = null;
    try { old = JSON.parse(localStorage.getItem(dk) || "null"); if (old) paintDash(old); } catch { /* bỏ qua */ }
    api("/api/dashboard").then(async (d) => {
      // thẻ cần đếm: tạm hiện số lần trước (nếu có) trong lúc đếm lại
      for (const c of d.cards) if (c.lazy && c.count == null && old) { const o = old.cards.find((x) => x.key === c.key); if (o && o.count != null) c.count = o.count; }
      paintDash(d); save(d);
      for (const c of d.cards.filter((x) => x.lazy)) for (let go = 0; go < 2; go++) {
        let n = 0, pt = "", ok = true, was = false;
        for (let i = 0; i < 40; i++) {
          try { const r = await api(`/api/dashcount?k=${encodeURIComponent(c.key)}${pt ? "&pt=" + encodeURIComponent(pt) : ""}`); n += r.n; pt = r.next; if (r._old) was = true; if (!pt) break; } catch { ok = false; break; }
        }
        if (!$("st")) return; // đã rời Tổng quan
        if (ok) { c.count = n; paintDash(d); save(d); }
        if (!was) break;
        if (!go) await new Promise((r) => setTimeout(r, 12000)); // vừa đếm trên bản cũ: chờ máy chủ đọc xong rồi đếm lại
        if (!$("st")) return;
      }
    });
  }

  /* ================= THỰC THỂ (Khách hàng, Thị trường) ================= */
  const ENT_TITLES = { kh: "Khách hàng đại diện", pn: "Khách hàng pháp nhân", ttkh: "Kế hoạch thị trường", ttin: "Thông tin thu thập", lich: "Lịch thị trường", tele: "Telesale", goi: "Danh sách khách hàng cần trao đổi", tg: "Thời gian Telesale", bctl: "Báo cáo Telesale", tgtt: "Thời gian thị trường", bctt: "Báo cáo thị trường", lapmt: "Lập mục tiêu tuần", dxph: "Đề xuất phân hạng khách hàng", qua: "Lịch tặng quà tết", dbqua: "Tổng quan quà tết", mt: "Danh sách mục tiêu tuần", mtn: "Mục tiêu năm", lh: "Người liên hệ", cg: "Chuyển giao khách hàng", ch: "Pipeline bán hàng" };
  function viewEntityModule(m) {
    const tabs = m.key === "thitruong" ? [...m.ents, "lich", "tgtt", "bctt"] : m.key === "telesale" ? [...m.ents, "goi", "tg", "bctl"] : m.key === "muctieu" ? ["mtn", "lapmt", "mt"] : m.key === "chamsoc" ? [...m.ents, "dbqua"] : m.ents;
    const cur = tabs.includes(S.tab[m.key]) ? S.tab[m.key] : tabs[0];
    S.tab[m.key] = cur;
    const hub = m.parent ? modOf(m.parent) : null; // vd Telesale nằm trong tab "Gọi điện" của Quản trị hoạt động khách hàng
    $m().innerHTML = (hub ? hubHead(hub, S.tab[hub.key]) : `<div class="head"><h1>${esc(bareT(m))}</h1></div>`) +
      (tabs.length < 2 && m.key !== "dexuat" ? "" : hub ? subSel(tabs.map((t) => [t, ENT_TITLES[t]]), cur) : `<div class="tabs" id="etabs">${tabs.map((t) => `<a class="tab${t === cur ? " on" : ""}" data-t="${t}">${esc(ENT_TITLES[t])}</a>`).join("")}</div>`) + '<div id="ev"></div>';
    if (hub) wireHub(hub);
    document.querySelectorAll("#etabs .tab").forEach((a) => { a.onclick = () => { S.tab[m.key] = a.getAttribute("data-t"); viewEntityModule(m); }; });
    if (hub && $("etabs")) $("etabs").onchange = (e) => { S.tab[m.key] = e.target.value; viewEntityModule(m); const n = $("etabs"); if (n) n.focus({ preventScroll: true }); };
    if (cur === "lich") return viewGantt();
    if (cur === "goi") return viewQueue();
    if (cur === "tg") return viewTeleTime();
    if (cur === "tgtt") return viewMktTime();
    if (cur === "bctt") return viewMktReport();
    if (cur === "bctl") return viewTeleReport();
    if (cur === "lapmt") return viewLapMT();
    if (cur === "dxph") return viewDxph();
    if (cur === "qua") return viewQua();
    if (cur === "dbqua") return viewQuaDash();
    entView(cur);
  }

  const IDB = { db: null, open() { return this.db || (this.db = new Promise((ok) => { try { const r = indexedDB.open("crmc", 1); r.onupgradeneeded = () => r.result.createObjectStore("c"); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch { ok(null); } })); },
    get(k) { return this.open().then((d) => d && new Promise((ok) => { const q = d.transaction("c").objectStore("c").get(k); q.onsuccess = () => ok(q.result); q.onerror = () => ok(null); })); },
    set(k, v) { return this.open().then((d) => { if (d) try { d.transaction("c", "readwrite").objectStore("c").put(v, k); } catch {} }); },
    clear() { return this.open().then((d) => { if (d) try { d.transaction("c", "readwrite").objectStore("c").clear(); } catch {} }); } };
  let avLoaded = false;
  function loadAvatars() { if (avLoaded) return; avLoaded = true; api("/api/avatars").then((d) => { Object.assign(S.av, d.avatars || {}); topAvRefresh(); if (S.curEnt && E[S.curEnt]) entDraw(S.curEnt, false, true); }).catch(() => { avLoaded = false; }); }
  function entLoad(key, fresh, year) {
    const st = E[key] = { rows: [], meta: null, next: "", loading: true, F: {}, page: 1, size: autoSize(), sort: null, sel: null, compact: false, year: year, gen: Date.now() };
    const gen = st.gen;
    const ckey = [S.boot.user.openId || S.boot.user.name, S.prev || "", key, year || ""].join("|");
    const q = (pt) => `/api/e/${key}?${[pt ? "pt=" + encodeURIComponent(pt) : "", fresh ? "fresh=1" : "", year ? "y=" + year : ""].filter(Boolean).join("&")}`;
    let buf = [], cached = false, was = false, tries = 0, t0 = 0;
    // was: máy chủ vừa trả bản lưu cũ (đang đọc bản mới ở nền) → tải lại ngầm sau 8, 15, 30 giây, tối đa 3 lần
    const again = () => {
      if (tries >= 3) { was = false; return; }
      setTimeout(() => { if (E[key] !== st || st.gen !== gen) return; buf = []; cached = true; was = false; t0 = Date.now(); step(""); }, [8000, 15000, 30000][tries++]);
    };
    st.ckey = ckey;
    const onView = () => S.redraw && S.curEnt === S.redraw.tag && S.redraw.keys.includes(key) && $("ev"); // đang mở trang chờ bảng này (waitEnts)
    const saved = () => { if (st.patch) for (const r of buf) { const p = st.patch.get(r.id); if (p) Object.assign(r.v, p); } }; // ô vừa lưu trong lúc đang tải: không để dữ liệu đọc trước khi lưu ghi đè
    const step = (pt) => api(q(pt)).then((d) => {
      if (E[key] !== st || st.gen !== gen) return;
      if (d.missing) { st.missing = d.hint + (d.tables ? `<div class="tl">Các bảng đang có trong Base:<ul>${d.tables.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>Báo tên bảng đúng cho kỹ thuật, hoặc đặt <code>TABLE_MAP = '{"${d.entity}":"tên bảng"}'</code> trong wrangler.toml.</div>` : ""); st.missingHtml = true; st.loading = false; return entDraw(key, true); }
      if (d._old) { was = true; if (tries && !pt) { cached = false; return again(); } } // vẫn chưa có bản mới: chờ tiếp
      if (d.meta) { st.meta = d.meta; st.year = d.meta.year; if (!st.sort && d.meta.sort) st.sort = { ...d.meta.sort }; }
      buf = buf.concat(d.rows);
      Object.assign(S.av, d.avatars || {});
      st.next = d.next;
      saved();
      if (!cached) { st.rows = buf; entDraw(key, !!d.meta); if (d.next && onView() && S.redraw.early) S.redraw.fn(); } // early: có trang đầu là hiện, không chờ hết bảng
      if (d.next) return step(d.next);
      if (tries && t0 && (S.wrAt || 0) > t0 - 8000) { cached = false; return again(); } // vừa lưu phiếu trong lúc tải lại: bản này có thể chưa có phiếu đó
      if (tries && t0 && !was && JSON.stringify(st.rows) === JSON.stringify(buf)) { cached = false; return; } // không có gì mới
      const same = cached && S.redraw && S.redraw.early && JSON.stringify(st.rows) === JSON.stringify(buf); // bản lưu trong máy đã đúng: khỏi vẽ lại
      st.rows = buf; st.loading = false; cached = false; st.note = ""; entDraw(key, false, true);
      if (S.curEnt === "goi" && (key === "tele" || key === "kh")) viewQueue();
      if (S.curEnt === "tg" && key === "tele") viewTeleTime();
      if (onView()) { if (same && $("dxnote")) $("dxnote").textContent = ""; else S.redraw.fn(); }
      if (S.curEnt === "dash" && S.dashFn && $("dw")) S.dashFn();
      IDB.set(ckey, { meta: st.meta, rows: buf, at: Date.now() });
      loadAvatars();
      if (was) again();
    }).catch((e) => {
      if (e.message === "401") return;
      if (tries && t0) { cached = false; return; } // lần tải lại ngầm bị lỗi: giữ nguyên bản đang xem
      // Lark báo tạm thời chưa sẵn sàng: thử lại ngầm vài lần rồi mới báo lỗi
      if (/1254607|not ready|1254290|1254291|99991400|frequency|đang bận|giới hạn/i.test(e.message) && (st.retry = (st.retry || 0) + 1) <= 3 && E[key] === st && st.gen === gen) return new Promise((r) => setTimeout(r, 2000 * st.retry)).then(() => step(st.next || ""));
      // Lỗi vẽ giao diện (vd. người dùng chuyển tab giữa chừng) không phải lỗi dữ liệu: không hiện ra màn hình
      if (e instanceof TypeError && !e.busy) { console.warn(e); if (E[key] === st) { st.loading = false; if (!st.rows.length) st.rows = buf; entDraw(key, true); } return; }
      st.loading = false;
      if (cached && onView() && S.redraw.early) { st.note = "Chưa tải được bản mới, đang hiện dữ liệu lần trước. Bấm Làm mới để thử lại."; return S.redraw.fn(); }
      st.err = e.message; entDraw(key, true);
      if (onView()) { // trang chờ dữ liệu: báo lỗi và cho thử lại, không đứng mãi ở "Đang tải…"
        $("ev").innerHTML = `<div class="card"><div class="empty">${esc(e.message)}<div style="margin-top:10px"><button class="btn sm p" id="wrtry" type="button">${ic("refresh")} Thử lại</button></div></div></div>`;
        const f = S.redraw.fn; $("wrtry").onclick = () => f();
      }
    });
    if (fresh) return step("");
    // Có bản lưu trong máy → hiện ngay, tải bản mới ngầm rồi thay thế
    return IDB.get(ckey).then((c) => {
      if (E[key] !== st || st.gen !== gen) return;
      if (c && c.meta && c.rows && c.rows.length) { cached = true; st.meta = c.meta; st.year = c.meta.year; if (!st.sort && c.meta.sort) st.sort = { ...c.meta.sort }; st.rows = c.rows; st.loading = false; st.note = "Đang cập nhật…"; entDraw(key, true, true); if (onView() && S.redraw.early) S.redraw.fn(); }
      return step("");
    });
  }
  // Phím tắt: N = thêm thông tin thu thập (ở danh sách Thu thập); T = thêm thu thập cho kế hoạch đang chọn (ở danh sách Kế hoạch)
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector(".ov") || /INPUT|SELECT|TEXTAREA/.test((e.target || {}).tagName || "")) return;
    if (!S.boot || !canAdd("ttin") || !S.curEnt) return;
    const k = e.key.toLowerCase();
    if (k === "n" && S.curEnt === "ttin" && E.ttin && E.ttin.meta && !E.ttin.metaOnly) { e.preventDefault(); openForm("ttin", null); }
    else if (k === "t" && S.curEnt === "ttkh" && E.ttkh) { const r = E.ttkh.rows.find((x) => x.id === (E.ttkh.sel || E.ttkh.hl)); if (r && planActive(r)) { e.preventDefault(); addCollect(r); } }
  });
  function entView(key) {
    S.curEnt = key;
    const st = E[key];
    if (!st || st.err || st.metaOnly || (key === "ch" && st.missing)) { $("ev").innerHTML = skList(); return entLoad(key, false); }
    entDraw(key, true);
  }

  // Bộ lọc
  const keysOf = (k) => k.split("+");
  const textOf = (r, k) => keysOf(k).map((x) => r.v[x]).filter((x) => x != null && x !== "").join(", ");
  function fvalue(st, i) { return st.F[i]; }
  // Tìm gần đúng (giống máy chủ): bỏ dấu, gõ liền, sai 1–2 ký tự vẫn ra
  function lev(a, b) { if (Math.abs(a.length - b.length) > 2) return 9; let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[b.length]; }
  function fuzzy(q, s) {
    const clean = (x) => nz(x).replace(/[^a-z0-9]+/g, " ").trim();
    const qs = clean(q).split(" ").filter(Boolean); if (!qs.length) return 1;
    const t = clean(s); if (!t) return 0;
    const words = t.split(" "), compact = words.join(""), qc = qs.join("");
    if (compact.includes(qc)) return 100;
    let sc = 0;
    for (const w of qs) {
      if (t.includes(w)) { sc += 10; continue; }
      const tol = w.length >= 7 ? 2 : w.length >= 3 ? 1 : 0;
      if (tol && words.some((x) => lev(x, w) <= tol || lev(x.slice(0, w.length), w) <= tol)) { sc += 4; continue; }
      return 0;
    }
    return sc;
  }
  function applyFilters(st) {
    const defs = st.meta.filters;
    let rows = st.rows;
    defs.forEach((f, i) => {
      const v = fvalue(st, i);
      if (!v || (typeof v === "object" && !v.from && !v.to)) return;
      // tìm đúng theo thứ tự ký tự gõ (không phân biệt dấu, hoa thường, khoảng trắng thừa)
      if (f.type === "text" || f.type === "combo") { const q = nz(v).replace(/\s+/g, " ").trim(); rows = rows.filter((r) => nz(textOf(r, f.k)).replace(/\s+/g, " ").includes(q)); }
      else if (f.type === "select") rows = rows.filter((r) => textOf(r, f.k).split(/,\s*|;/).map((x) => x.trim()).includes(v));
      else if (f.type === "month") rows = rows.filter((r) => { const t = r.v[f.k]; if (typeof t !== "number") return false; const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}` === v; });
      else if (f.type === "range") {
        const a = v.from ? new Date(v.from + "T00:00:00").getTime() : -Infinity, b = v.to ? new Date(v.to + "T23:59:59").getTime() : Infinity;
        rows = rows.filter((r) => { const t = r.v[f.k]; return typeof t === "number" && t >= a && t <= b; });
      }
    });
    if (st.sort) {
      const { k, d } = st.sort;
      // cột có thứ tự riêng (vd Phân hạng: Kim cương → Bạch kim → Vàng → Bạc): sắp theo thứ tự đó, giá trị khác / trống luôn ở cuối, cùng hạng thì theo tên
      const rk = st.meta.rank && st.meta.rank[k];
      if (rk) {
        const pos = (v) => { const s = nz(Array.isArray(v) ? v.join(" ") : String(v == null ? "" : v)).replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim(); if (!s) return 1e9; const i = rk.findIndex((r) => (" " + s + " ").includes(" " + r + " ")); return i < 0 ? rk.length : i; };
        const nm = (r) => String(r.v.ten || "");
        return rows.slice().sort((a, b) => { const pa = pos(a.v[k]), pb = pos(b.v[k]); if (pa !== pb) return pa >= 1e9 ? 1 : pb >= 1e9 ? -1 : d * (pa - pb); return nm(a).localeCompare(nm(b), "vi"); });
      }
      rows = rows.slice().sort((a, b) => {
        let x = a.v[k], y = b.v[k]; x = x == null ? "" : x; y = y == null ? "" : y;
        const c = typeof x === "number" && typeof y === "number" ? x - y : String(Array.isArray(x) ? "" : x).localeCompare(String(Array.isArray(y) ? "" : y), "vi");
        return d * c;
      });
    }
    return rows;
  }
  function distinct(st, f) {
    const set = new Set();
    for (const r of st.rows) textOf(r, f.k).split(/,\s*|;/).forEach((x) => { x = x.trim(); if (x) set.add(x); });
    return [...set].sort((a, b) => a.localeCompare(b, "vi"));
  }
  function months(st, f) {
    const set = new Set();
    for (const r of st.rows) { const t = r.v[f.k]; if (typeof t === "number") { const d = new Date(t); set.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`); } }
    return [...set].sort().reverse();
  }

  const KH_CTY = /cong ty|^cty\b/;
  const inMonth = (ms) => { if (typeof ms !== "number") return false; const d = new Date(ms), n = new Date(); return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth(); };
  const cgOk = (r) => /^duyet$|da (phe )?duyet|(?<!(khong|cho|dang|chua) )phe duyet|^dong y/.test(nz(r.v.trangthai || "").trim());
  const numOf = (v) => { if (typeof v === "number") return v; const x = Number(String(v == null ? "" : v).replace(/\./g, "").replace(",", ".")); return Number.isFinite(x) ? x : 0; };
  // ô có số → cộng số; ô ghi chữ (vd mục tiêu thị trường dạng mô tả) → tính 1 khách có mục tiêu
  const tally = (v) => { if (v == null || v === "") return 0; if (typeof v === "number") return v; const s = String(v).trim(); return /^-?[\d.,\s]+$/.test(s) ? numOf(s) : (s ? 1 : 0); };
  const sumK = (fr, k, get) => Math.round(fr.reduce((s, r) => s + tally(get ? get(r, k) : r.v[k]), 0) * 100) / 100;
  const TOT = {
    kh_all: ["Tổng số KH", (fr) => fr.length],
    // Cty quản lý = khách thuộc nhóm "Công ty"; NVKD quản lý = tổng trừ nhóm Công ty
    kh_cty: ["KH Cty quản lý", (fr) => fr.filter((r) => KH_CTY.test(nz(r.v.nhom || ""))).length],
    kh_nvkd: ["KH NVKD quản lý", (fr) => fr.filter((r) => !KH_CTY.test(nz(r.v.nhom || ""))).length],
    kh_ps: ["KH phát sinh doanh số", (fr) => fr.filter((r) => Number(r.v.ds) > 0).length],
    kh_nops: ["KH chưa P/S doanh số", (fr) => fr.filter((r) => !(Number(r.v.ds) > 0)).length],
    mt_all: ["Số mục tiêu", (fr) => fr.length],
    mt_kh: ["Số khách hàng", (fr) => new Set(fr.map((r) => nz(r.v.khach || "")).filter(Boolean)).size],
    mt_done: ["Đã nhập chỉ tiêu", (fr) => fr.filter((r) => ["mttt", "thtt", "mttele", "thtele", "slgiao", "slton", "slkymoi"].some((k) => r.v[k] !== undefined && r.v[k] !== null && r.v[k] !== "")).length],
    plan_all: ["Số kế hoạch", (fr) => fr.length],
    plan_run: ["Đang diễn ra", (fr) => fr.filter((r) => /dang dien ra/.test(nz(r.v.tinhtrang))).length],
    plan_prop: ["Đang đề xuất", (fr) => fr.filter((r) => /de xuat|cho duyet/.test(nz((r.v.tinhtrang || "") + " " + (r.v.duyet || "")))).length],
    plan_done: ["Đã hoàn thành", (fr) => fr.filter((r) => /hoan thanh/.test(nz(r.v.tinhtrang))).length],
    tt_all: ["Số thông tin thu thập", (fr) => fr.length],
    tt_kh: ["Tổng khách hàng được thu thập", (fr) => new Set(fr.map((r) => nz(String(r.v.khach || r.v.khach_old || r.v.khach_old2 || "").split(/,\s*/)[0]).trim()).filter(Boolean)).size], // số khách khác nhau
    pn_all: ["Tổng KH pháp nhân", (fr) => fr.length],
    pn_ps: ["KH phát sinh doanh số", (fr) => fr.filter((r) => Number(r.v.ds) > 0).length],
    pn_nops: ["KH chưa P/S doanh số", (fr) => fr.filter((r) => !(Number(r.v.ds) > 0)).length],
    lh_all: ["Tổng người liên hệ", (fr) => fr.length],
    lh_kh: ["Số khách hàng", (fr) => new Set(fr.map((r) => nz(r.v.khach || "").trim()).filter(Boolean)).size],
    lh_on: ["Đang làm việc", (fr) => fr.filter((r) => r.v.tinhtrang && !/nghi|thoi viec|khong con/.test(nz(r.v.tinhtrang))).length],
    cg_all: ["Số phiếu chuyển giao", (fr) => fr.length],
    // tháng này: theo ngày chuyển giao; đã duyệt: trạng thái Duyệt / Phê duyệt / Đã duyệt, theo ngày duyệt (chưa có thì ngày chuyển giao)
    cg_month: ["KH chuyển giao tháng này", (fr) => new Set(fr.filter((r) => inMonth(r.v.ngay)).map((r) => nz(r.v.khach || "").trim() || r.id)).size],
    cg_ok_month: ["Chuyển giao đã duyệt tháng này", (fr) => fr.filter((r) => cgOk(r) && inMonth(typeof r.v.ngayduyet === "number" ? r.v.ngayduyet : r.v.ngay)).length],
    mt_s_tt: ["Tổng thị trường", (fr) => sumK(fr, "mttt")],
    mt_s_tele: ["Tổng Telesale", (fr) => sumK(fr, "mttele")],
    mt_s_ton: ["Tổng SL bán tồn", (fr) => sumK(fr, "slton")],
    mt_s_dat: ["Tổng SL bán đặt", (fr) => sumK(fr, "slgiao")],
    mtn_mamau: ["Tổng mục tiêu mạ màu", (fr) => sumK(fr, "mamau")],
    mtn_kemlanh: ["Tổng mục tiêu kẽm + lạnh", (fr) => sumK(fr, "kemlanh")],
    mtn_cannong: ["Tổng mục tiêu cán nóng", (fr) => sumK(fr, "cannong")],
    tele_all: ["Số telesale đã thực hiện", (fr) => fr.length],
    tele_kh: ["Số khách hàng đã trao đổi", (fr) => new Set(fr.map((r) => nz(r.v.khach || "").trim()).filter(Boolean)).size],
  };

  Object.assign(TOT, {
    ch_open: ["Cơ hội đang theo", (fr) => fr.filter((r) => chLive(r.v)).length],
    ch_sl: ["Số lượng đang theo (tấn)", (fr) => Math.round(fr.reduce((s, r) => s + (chLive(r.v) ? Number(r.v.tongsl) || 0 : 0), 0) / 100) / 10],
    ch_tien: ["Giá trị đang theo (triệu đồng)", (fr) => Math.round(fr.reduce((s, r) => s + (chLive(r.v) ? Number(r.v.tongtien) || 0 : 0), 0) / 1e6)],
    ch_win: ["Đã chốt", (fr) => fr.filter((r) => r.v.giaidoan === "Chốt").length],
  });
  const fmeta = (st, k) => st.meta.fields.find((f) => f.k === k);
  // Ô tổng: khách hàng đã thu hồi không tính vào các tổng (thêm một ô đếm riêng nếu có)
  function totHtml(key, rows, meta) {
    const live = key === "kh" ? rows.filter((r) => !r.v.thuhoi) : rows, th = rows.length - live.length;
    const box = (l, n) => `<div class="card stat sm"><div class="l">${esc(l)}</div><div class="n">${n.toLocaleString("vi-VN")}</div></div>`;
    return meta.totals.filter((t) => TOT[t]).map((t) => box(TOT[t][0], TOT[t][1](live, meta))).join("") + (th ? box("KH đã thu hồi", th) : "");
  }
  const isAtts = (v) => Array.isArray(v) && v.length > 0 && v.every((a) => a && typeof a === "object" && a.t != null); // tệp (kể cả lấy qua cột tra cứu)
  function cellHtml(st, key, r, k, big) {
    const f = fmeta(st, k), v = r.v[k];
    if (key === "tele" && k === "ma" && f && (v == null || v === "")) return '<i class="mut">(chưa có mã)</i>';
    if (!f || v == null || v === "") return "";
    // Phân hạng khách hàng: nhãn màu theo hạng (Kim cương / Bạch kim / Vàng / Bạc)
    if (key === "kh" && k === "hang") { const s = nz(String(v)); const c = /kim cuong/.test(s) ? "kc" : /bach kim/.test(s) ? "bk" : /vang/.test(s) ? "vg" : /bac/.test(s) ? "bc" : ""; return `<span class="hrk ${c}">${c ? '<svg viewBox="0 0 16 16"><path d="M4 2h8l3 4-7 8-7-8z"/></svg>' : ""}${esc(v)}</span>`; }
    if (key === "ttin" && k === "ma" && isOpen(r)) return esc(v) + ' <button type="button" class="btn ok sm" data-co="' + esc(r.id) + '">Check-out</button>';
    if ((k === "gpsin" || k === "gpsout") && typeof v === "string") { const g = v.match(/^(-?[\d.]+),(-?[\d.]+)/); if (g) return `<a href="https://www.google.com/maps?q=${g[1]},${g[2]}" target="_blank" rel="noopener">${esc(v)}</a>`; }
    if (key === "ch" && k === "giaidoan") return chTag(v);
    if (key === "ch" && k === "hentiep" && typeof v === "number") return v < day0(Date.now()) && chLive(r.v) ? `<b class="chlate" title="Quá hạn">${fmtDate(v)}</b>` : fmtDate(v);
    if (PERSON.has(k) && typeof v === "string") return v.split(/,\s*|;/).filter(Boolean).map(person).join("");
    if (f.kind === "date") return fmtDate(v);
    if (f.kind === "datetime") return fmtDT(v);
    if (f.kind === "num" || (f.kind === "ro" && typeof v === "number")) return fmtNum(v);
    if (f.kind === "sel" && !((key === "tele" || key === "ch") && f.ref)) return `<span class="tag">${esc(v)}</span>`;
    if (f.kind === "bool") return v ? "Có" : "Không";
    if (f.kind === "url") return `<a href="${esc(v)}" target="_blank" rel="noopener">${esc(v)}</a>`;
    if (k === "ten" && key === "kh" && r.v.thuhoi) return esc(v) + ' <span class="tag th">Đã thu hồi</span>';
    if (f.kind === "att" || isAtts(v)) {
      const list = Array.isArray(v) ? v : [];
      return list.slice(0, big ? 50 : 1).map((a) => !/\.(png|jpe?g|gif|webp|bmp|heic|svg)$/i.test(a.n || "") ? `<a class="fchip" href="/api/file?e=${key}&k=${k}&r=${encodeURIComponent(r.id)}&t=${encodeURIComponent(a.t)}" target="_blank" rel="noopener" title="${esc(a.n)}">${/\.pdf$/i.test(a.n || "") ? "PDF" : /\.(xlsx?|csv)$/i.test(a.n || "") ? "XLS" : /\.(docx?)$/i.test(a.n || "") ? "DOC" : /\.(pptx?)$/i.test(a.n || "") ? "PPT" : "FILE"} · ${esc(a.n || "Tệp")}</a>` : `<a href="/api/file?e=${key}&k=${k}&r=${encodeURIComponent(r.id)}&t=${encodeURIComponent(a.t)}" target="_blank" rel="noopener"><img class="${big ? "img" : "thumb"}" loading="lazy" src="/api/file?e=${key}&k=${k}&r=${encodeURIComponent(r.id)}&t=${encodeURIComponent(a.t)}" alt="${esc(a.n)}" onerror="this.outerHTML='${esc(a.n).replace(/'/g, "")}'"></a>`).join(" ") + (!big && list.length > 1 ? ` +${list.length - 1}` : "");
    }
    return esc(v);
  }

  const teleNhom = (r) => String(r.v.nhom || "").trim() || [...new Set(names(r.v.nguoilh).map((n) => (S.staff && S.staff.get(nz(n).trim())) || "").filter(Boolean))].join(", ");
  function teleFillNhom(st) {
    if (!S.staff) { ensureStaff().then(() => { if (S.curEnt === "tele") entDraw("tele", false, true); }); return; }
    const f = fmeta(st, "nhom"); if (!f) return;
    for (const r of st.rows) if (!r.v.nhom) { const g = teleNhom(r); if (g) { r.v.nhom = g; if (!f.found) { f.found = true; f.kind = "text"; } } }
  }
  function entDraw(key, full, done) {
    const st = E[key];
    const host = $("ev");
    if (!host || S.curEnt !== key || E[key] !== st) return;
    if (key === "tele" && st.meta) teleFillNhom(st);
    if (key === "ch" && st.missing) return chConnect(host, () => { host.innerHTML = skList(); entLoad(key, true); });
    if (st.missing || st.err) { host.innerHTML = `<div class="card"><div class="empty">${st.missingHtml ? st.missing.replace(/^([^<]*)/, (x) => esc(x)) : esc(st.err)}${st.err ? `<div style="margin-top:10px"><button class="btn sm p" id="rtry" type="button">${ic("refresh")} Thử lại</button></div>` : ""}</div></div>`; const rt = $("rtry"); if (rt) rt.onclick = () => { host.innerHTML = skList(); entLoad(key, false, st.year); }; return; }
    if (!st.meta) { if (!host.querySelector(":scope>.sk-veil")) host.innerHTML = skList(); return; }
    const meta = st.meta;
    if (!full && !$("lv")) full = true; // khung danh sách chưa có (đang hiện "Đang tải…"/lỗi, hoặc vừa chuyển tab) → vẽ lại cả khung
    if (full) {
      host.innerHTML = `<div id="lv"><div class="ebar"><div id="tot" class="stats"></div></div><div class="card"><div class="bar" id="flt"></div><div class="bar sub">${key === "ch" ? chSeg() : ""}<span id="cnt" class="cnt0"></span>${gvBar("e." + key)}<span class="sp"></span><button class="btn sm fonly" id="fto" type="button">Bộ lọc ▾</button>${meta.years.length ? `<select id="yr">${meta.years.map((y) => `<option${y === meta.year ? " selected" : ""}>${y}</option>`).join("")}</select>` : ""}<button class="btn sm" id="rf">${ic("refresh")} Làm mới</button>${key === "ch" && S.boot.user.role === "Admin" && !S.boot.preview ? '<button class="btn sm" id="chcn" type="button">Kết nối dữ liệu</button>' : ""}${canAdd("ttin") && key === "ttin" ? `<button class="btn ok sm" id="ckt">Check-in</button>` : ""}${canAdd(key) && meta.form.length ? `<button class="btn p sm" id="add">${ic("plus")} Thêm mới</button>` : ""}</div><div id="lst"></div><div id="pg" class="pager"></div></div></div><div id="det"></div>`;
      buildFilters(key);
      $("rf").onclick = () => { skVeil(host); entLoad(key, true, st.year); };
      const yr = $("yr"); if (yr) yr.onchange = () => { skVeil(host); entLoad(key, false, yr.value); };
      const fto = $("fto"); if (fto) fto.onclick = () => { const o = $("flt").classList.toggle("open"); fto.textContent = o ? "Bộ lọc ▴" : "Bộ lọc ▾"; };
      const ckt = $("ckt"); if (ckt) ckt.onclick = () => checkIn(null);
      const add = $("add"); if (add) add.onclick = () => (key === "ch" ? chForm(null) : openForm(key, null));
      const cn = $("chcn"); if (cn) cn.onclick = () => chConnect(modal("Pipeline bán hàng", '<div class="chcm"></div>', [], true).querySelector(".chcm"));
      if (key === "ch") chSegOn();
    }
    if ($("lv")) $("lv").classList.toggle("sk-busy", !!st.loading || st.note === "Đang cập nhật…");
    // lỗi dữ liệu lạ không làm trắng cả danh sách: hiện lỗi ra màn hình để dễ báo lại
    try { if (done || full) refreshOptions(key); } catch (e) { console.error(e); }
    let rows;
    try { rows = applyFilters(st); } catch (e) { console.error(e); rows = st.rows; }
    try { $("tot").innerHTML = totHtml(key, rows, meta); } catch (e) { console.error(e); $("tot").innerHTML = ""; }
    $("cnt").textContent = `${rows.length.toLocaleString("vi-VN")} / ${st.rows.length.toLocaleString("vi-VN")} dòng` + (st.loading ? " · đang tải thêm…" : "");
    try { drawList(key, rows); } catch (e) { console.error(e); $("lst").innerHTML = `<div class="empty">Lỗi hiển thị danh sách: ${esc(e.message)}. Chụp màn hình này gửi kỹ thuật.</div>`; }
    drawDetail(key);
  }

  function buildFilters(key) {
    const st = E[key], meta = st.meta;
    $("flt").innerHTML = meta.filters.map((f, i) => {
      if (f.type === "text") return `<div class="fl"><label>${esc(f.label)}</label><input data-i="${i}" value="${esc(st.F[i] || "")}" placeholder="Tìm…"></div>`;
      if (f.type === "combo") return `<div class="fl"><label>${esc(f.label)}</label><input data-i="${i}" list="dl${i}" value="${esc(st.F[i] || "")}" placeholder="Gõ để tìm…"><datalist id="dl${i}"></datalist></div>`;
      if (f.type === "range") return `<div class="fl"><label>${esc(f.label)}</label><span class="rg"><input type="date" data-i="${i}" data-s="from"><input type="date" data-i="${i}" data-s="to"></span></div>`;
      return `<div class="fl"><label>${esc(f.label)}</label><select data-i="${i}"></select></div>`;
    }).join("") + '<button class="btn sm" id="fclr">Xóa lọc</button>';
    $("flt").querySelectorAll("[data-i]").forEach((e) => {
      const ev = e.tagName === "INPUT" && e.type !== "date" ? "input" : "change";
      e.addEventListener(ev, () => {
        const i = e.getAttribute("data-i"), s = e.getAttribute("data-s");
        if (s) { st.F[i] = st.F[i] || {}; st.F[i][s] = e.value; } else st.F[i] = e.value;
        st.page = 1; st.sel = null;
        const rows = applyFilters(st);
        $("tot").innerHTML = totHtml(key, rows, st.meta);
        $("cnt").textContent = `${rows.length.toLocaleString("vi-VN")} / ${st.rows.length.toLocaleString("vi-VN")} dòng` + (st.loading ? " · đang tải thêm…" : "");
        drawList(key, rows); drawDetail(key);
      });
    });
    $("fclr").onclick = () => { st.F = {}; st.page = 1; st.sel = null; buildFilters(key); refreshOptions(key); entDraw(key, false); };
    refreshOptions(key);
  }
  function refreshOptions(key) {
    const st = E[key], meta = st.meta;
    meta.filters.forEach((f, i) => {
      if (f.type === "combo") { const dl = $("dl" + i); if (dl) { const op = distinct(st, f), sg = op.length + "|c"; if (dl.getAttribute("data-sig") !== sg) { dl.setAttribute("data-sig", sg); dl.innerHTML = op.map((o) => `<option value="${esc(o)}">`).join(""); } } return; }
      const el = $("flt") && $("flt").querySelector(`select[data-i="${i}"]`);
      if (!el) return;
      const cur = st.F[i] || "";
      const opts = f.type === "month" ? months(st, f) : distinct(st, f);
      const sig = opts.length + "|" + cur;
      if (el.getAttribute("data-sig") === sig) return;
      el.setAttribute("data-sig", sig);
      el.innerHTML = '<option value="">Tất cả</option>' + opts.map((o) => `<option${o === cur ? " selected" : ""} value="${esc(o)}">${esc(o)}</option>`).join("");
    });
  }

  // Khai báo lưới của một thực thể cho bộ công cụ Nhóm / Sắp xếp / Ẩn hiện cột / Tô màu
  const GV_NV = { ttkh: ["nvkd", "allnv", "allnv_ten"], ttin: "nv", mt: "nv", mtn: "nv", tele: "nguoilh", cg: "nvcu" }; // cột NVKD của từng bảng (nhóm mặc định); bảng khác là nvkd
  const GV_UNIT = { kh: "khách hàng", pn: "khách hàng", lh: "người", ch: "cơ hội", ttkh: "kế hoạch", ttin: "phiếu", tele: "phiếu", cg: "phiếu", mt: "mục tiêu", mtn: "mục tiêu" };
  function gvEnt(key, base, label) {
    const st = E[key], m = st.meta, id = "e." + key, seen = new Set(base.map((k) => nz(label(k)))), hang = key === "kh", gd = key === "ch";
    const extra = m.fields.filter((f) => { const n = nz(f.label); if (!f.found || f.k === "stt" || base.includes(f.k) || seen.has(n)) return false; seen.add(n); return true; }).map((f) => f.k); // các trường khác của bảng: mặc định ẩn
    const typ = (k) => { const f = fmeta(st, k); if (PERSON.has(k)) return "person"; if (/^date/.test(f.kind)) return "date"; if (f.kind === "num") return "num"; if (f.kind === "bool" || f.kind === "att") return "bool"; if (f.kind === "ro") { const r = st.rows.find((x) => x.v[k] != null && x.v[k] !== ""); if (r && typeof r.v[k] === "number") return "num"; } return "text"; };
    const cols = [...base, ...extra].map((k) => [k, label(k), typ(k)]), ks = cols.map((c) => c[0]), T = Object.fromEntries(cols.map((c) => [c[0], c[2]]));
    const nv = [].concat(GV_NV[key] || "nvkd").find((k) => ks.includes(k)), sk = { ch: ["tongsl", "tongtien"], mtn: ["mamau", "kemlanh", "cannong"], mt: MT_T }[key] || [];
    return gvReg(id, {
      card: true, cols, extra, all: st.rows, unit: GV_UNIT[key], so0: st.sort, defG: nv || base.find((k) => PERSON.has(k) && k !== "nguoiduyet"),
      get: (r, k) => { const v = r.v[k]; return T[k] === "bool" && Array.isArray(v) ? v.length > 0 : Array.isArray(v) ? v.map((x) => (x && x.n) || x).join(", ") : v; },
      pos: (k) => { const rk = m.rank && m.rank[k]; return rk ? (v) => { const s = " " + nz(v).replace(/[^a-z0-9]+/g, " ").trim() + " ", i = rk.findIndex((x) => s.includes(" " + x + " ")); return i < 0 ? rk.length : i; } : gd && k === "giaidoan" ? (v) => CH_ST.indexOf(v) : null; },
      tag: (k, d) => ((hang && k === "hang") || (gd && k === "giaidoan") ? cellHtml(st, key, { id: "", v: { [k]: d } }, k) : ""),
      sums: sk.length ? Object.fromEntries(sk.map((k) => [k, (l) => sumK(l, k).toLocaleString("vi-VN")])) : null,
      top: () => { st.page = 1; }, re: () => { if (E[key] === st && S.curEnt === key && $("lst")) drawList(key, applyFilters(st)); },
    });
  }
  function drawList(key, rows) {
    if (key === "ch" && chMode() === "board") return drawBoard(rows);
    const st = E[key], meta = st.meta, id = "e." + key;
    const lst = $("lst");
    const alt = meta.listAlt || {}; // vd chưa có cột "NVKD bàn giao" → hiện "NVKD nhận bàn giao"
    const base = [...new Set(meta.list.map((k) => (fmeta(st, k) && fmeta(st, k).found) ? k : (alt[k] && fmeta(st, alt[k]) && fmeta(st, alt[k]).found ? alt[k] : null)).filter(Boolean))];
    const altOf = Object.fromEntries(Object.entries(alt).map(([x, y]) => [y, x]));
    const label = (k) => meta.listLabels[k] || (altOf[k] && !(fmeta(st, altOf[k]) || {}).found && meta.listLabels[altOf[k]]) || fmeta(st, k).label;
    const G = gvEnt(key, base, label);
    rows = gvSort(id, rows);
    const units = gvUnits(id, rows), cols = gvCols(id, G.by), color = gvColor(id), num = (k) => fmeta(st, k).kind === "num";
    const pages = Math.max(1, Math.ceil(units.length / st.size));
    if (st.page > pages) st.page = pages;
    const from = (st.page - 1) * st.size;
    const addc = key === "ttkh" && canAdd("ttin") && !!fmeta(st, "tinhtrang") && fmeta(st, "tinhtrang").found; // nút thêm thông tin thu thập ở cuối dòng
    const ks = ["", ...cols, ...(addc ? [""] : [])];
    lst.innerHTML = `<div class="tw" data-e="${key}"><table><thead><tr><th class='num'>STT</th>${cols.map((k) => gvTh(id, k, label(k), num(k) ? "num" : "")).join("")}${addc ? "<th class='actr'></th>" : ""}</tr></thead><tbody>` +
      gvHtml(units, from, st.size, (g, lv, again) => gvTr(G, g, lv, again, ks, G.sums), (r, n) => `<tr data-id="${esc(r.id)}"${gvRc(color(r), st.hl === r.id ? "sel" : "")}><td class="num stt">${n}</td>${cols.map((k, ci) => `<td data-k="${k}" data-l="${esc(label(k))}" class="${num(k) ? "num" : ""}${ci === 0 ? " c1" : ""}" title="${esc(typeof r.v[k] === "string" ? r.v[k] : "")}">${cellHtml(st, key, r, k)}</td>`).join("")}${addc ? `<td class="act actr">${planActive(r) ? `${OPN().map[r.id] ? `<button class="btn ok sm" type="button" data-pco="${esc(r.id)}">Check-out</button>` : `<button class="btn ok sm" type="button" data-cki="${esc(r.id)}">Check-in</button>`} <button class="btn p sm" type="button" data-addtt="${esc(r.id)}">+ Thu thập</button>` : ""}</td>` : ""}</tr>`) +
      "</tbody></table></div>" + (rows.length ? "" : st.loading ? skBox(skTable(6)) : '<div class="empty">Không có dữ liệu</div>');
    gvPaint(id);
    lst.querySelectorAll("[data-pco]").forEach((b) => { b.onclick = (e) => { e.stopPropagation(); coPlan(b.getAttribute("data-pco")); }; b.ondblclick = (e) => e.stopPropagation(); });
    if (addc) loadOpen(false).then((ch) => { if (ch) refreshPlanBtns(); });
    lst.querySelectorAll("[data-cki]").forEach((b) => { b.onclick = (e) => { e.stopPropagation(); checkIn(st.rows.find((x) => x.id === b.getAttribute("data-cki"))); }; b.ondblclick = (e) => e.stopPropagation(); });
    lst.querySelectorAll("[data-addtt]").forEach((b) => { b.onclick = (e) => { e.stopPropagation(); addCollect(st.rows.find((x) => x.id === b.getAttribute("data-addtt"))); }; b.ondblclick = (e) => e.stopPropagation(); });
    // Kích một lần chỉ tô dòng; kích đúp mới mở chi tiết (bản to, thay cho danh sách)
    lst.querySelectorAll("tbody tr[data-id]").forEach((t) => {
      const openIt = (e) => { if (e && e.target.closest && e.target.closest("button,a,input,select")) return; const sl = window.getSelection && window.getSelection(); if (sl) sl.removeAllRanges(); st.sel = st.hl = t.getAttribute("data-id"); lst.querySelectorAll("tbody tr.sel").forEach((x) => x.classList.remove("sel")); t.classList.add("sel"); drawDetail(key); };
      // máy tính: kích một lần tô dòng, kích đúp mở chi tiết (trang bên phải); điện thoại/máy cảm ứng: chạm là mở
      // khách hàng đại diện: kích một lần là mở chi tiết
      if (COARSE || key === "kh") t.onclick = openIt;
      else { t.onclick = () => { st.hl = t.getAttribute("data-id"); lst.querySelectorAll("tbody tr.sel").forEach((x) => x.classList.remove("sel")); t.classList.add("sel"); }; t.ondblclick = openIt; }
    });
    // phân trang (nhóm đang thu gọn tính là một dòng nên số trang ít đi)
    const pg = $("pg"), shut = units.filter((u) => !u.r).length;
    const nums = [];
    for (let p = Math.max(1, st.page - 2); p <= Math.min(pages, st.page + 2); p++) nums.push(p);
    pg.innerHTML = `<span class="rng">${shut ? `${rows.length.toLocaleString("vi-VN")} dòng, ${shut} nhóm đang thu gọn` : `${rows.length ? from + 1 : 0}–${Math.min(from + st.size, rows.length)} / ${rows.length.toLocaleString("vi-VN")}`}</span><span class="sp"></span>` +
      `<button class="btn sm" data-p="1"${st.page === 1 ? " disabled" : ""}>«</button><button class="btn sm" data-p="${st.page - 1}"${st.page === 1 ? " disabled" : ""}>‹</button>` +
      nums.map((p) => `<button class="btn sm${p === st.page ? " p" : ""}" data-p="${p}">${p}</button>`).join("") +
      `<button class="btn sm" data-p="${st.page + 1}"${st.page === pages ? " disabled" : ""}>›</button><button class="btn sm" data-p="${pages}"${st.page === pages ? " disabled" : ""}>»</button>` +
      `<select id="ps">${[...new Set([10, 15, 20, 25, 50, 100, 200, st.size])].sort((a, b) => a - b).map((n) => `<option${n === st.size ? " selected" : ""}>${n}</option>`).join("")}</select>`;
    pg.querySelectorAll("[data-p]").forEach((b) => { b.onclick = () => { st.page = +b.getAttribute("data-p"); drawList(key, rows); }; });
    $("ps").onchange = (e) => { st.size = +e.target.value; st.page = 1; drawList(key, rows); };
  }

  // Chỉ kế hoạch "Đang diễn ra" mới được thêm thông tin thu thập
  const planActive = (r) => /dang dien ra/.test(nz((r.v && r.v.tinhtrang) || ""));
  // Kế hoạch nào mình đã check-in mà chưa check-out thì không hiện nút Check-in nữa mà hiện nút Check-out
  const OPN = () => S.opn || (S.opn = { at: 0, map: {} });
  function loadOpen(force) {
    const o = OPN();
    if (!force && Date.now() - o.at < 20000) return Promise.resolve(false);
    return api("/api/presence?mine=1").then((d) => { const m = {}; (d.open || []).filter((x) => x.mine && x.plan).forEach((x) => { m[x.plan] = x; }); for (const k of Object.keys(o.map)) if (o.map[k].t && Date.now() - o.map[k].t < 60000 && !m[k]) m[k] = o.map[k]; const ch = JSON.stringify(Object.keys(m).sort()) !== JSON.stringify(Object.keys(o.map).sort()); S.opn = { at: Date.now(), map: m }; return ch; }).catch(() => false);
  }
  function refreshPlanBtns() {
    const st = E.ttkh; if (!st || !st.meta || S.curEnt !== "ttkh" || !$("lst")) return;
    drawList("ttkh", applyFilters(st));
    const det = $("det"); if (det && det.firstChild && S.detKey === "ttkh") { det.removeAttribute("data-sig"); drawDetail("ttkh"); }
  }
  const coPlan = (pid, after) => { const x = OPN().map[pid]; if (x) ensureTtin().then((ok) => ok && openForm("ttin", x.row, { mode: "draft", onSaved: after })); };
  // ---- Check-in / Check-out (phiếu nháp + GPS) ----
  // Chuẩn bị GPS trước (ở Việc của tôi, khi đã được phép dùng vị trí): theo dõi vị trí 3 phút ở nền → bấm Check-in dùng ngay vị trí vừa có
  function gpsWarm() {
    if (!navigator.geolocation || S.gpsW) return;
    const start = () => {
      if (S.gpsW) return;
      S.gpsW = navigator.geolocation.watchPosition((p) => { S.gpsLast = { lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy), at: Date.now() }; }, () => {}, { enableHighAccuracy: false, maximumAge: 60000, timeout: 20000 }); // vị trí tương đối (Wi-Fi / mạng / GPS nếu có)
      setTimeout(() => { if (S.gpsW != null) navigator.geolocation.clearWatch(S.gpsW); S.gpsW = null; }, 180000);
    };
    try { if (navigator.permissions && navigator.permissions.query) navigator.permissions.query({ name: "geolocation" }).then((s) => { if (s.state === "granted") start(); }).catch(() => {}); } catch { /* trình duyệt không hỗ trợ: bỏ qua */ }
  }
  function getGps() {
    return new Promise((ok) => {
      S.gpsErr = "";
      if (!navigator.geolocation) { S.gpsErr = "Thiết bị/trình duyệt không hỗ trợ định vị."; return ok(null); }
      const g0 = S.gpsLast; // vị trí vừa lấy ở nền (≤ 2 phút) → dùng ngay, không chờ
      if (g0 && Date.now() - g0.at < 120000) return ok({ lat: g0.lat, lng: g0.lng, acc: g0.acc });
      const got = (p) => { S.gpsLast = { lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy), at: Date.now() }; ok({ lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy) }); };
      const fail = (e) => {
        S.gpsErr = e && e.code === 1 ? "Chưa được phép dùng vị trí: hãy bật GPS (Vị trí) trên điện thoại và cho phép trình duyệt/Lark truy cập vị trí. Nếu mở trong Lark không được, hãy mở bằng Chrome/Safari."
          : e && e.code === 3 ? "Chờ quá lâu chưa lấy được vị trí: hãy bật GPS (Vị trí), ra nơi thoáng rồi thử lại. Máy tính: bật Vị trí trong Cài đặt Windows (Quyền riêng tư → Vị trí) và có Wi-Fi." : "Không xác định được vị trí: hãy bật GPS (Vị trí) rồi thử lại.";
        ok(null);
      };
      // Vị trí TƯƠNG ĐỐI: không đòi GPS chính xác cao → máy dùng Wi-Fi / mạng di động / GPS sẵn có, nhanh, chạy được cả trên máy tính và trong nhà.
      // Nhận vị trí trong 2 phút gần nhất; lần 1 không được (trừ khi bị chặn quyền) thì thử lại 1 lần, chờ lâu hơn.
      navigator.geolocation.getCurrentPosition(got, (e) => {
        if (e && e.code === 1) return fail(e);
        navigator.geolocation.getCurrentPosition(got, fail, { enableHighAccuracy: false, timeout: 20000, maximumAge: 600000 });
      }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 120000 });
    });
  }
  const isOpen = (r) => !!r.v.vao && !r.v.ra && (!!r.v.gpsin || Date.now() - r.v.vao < 2 * 864e5); // phiếu đang ở khách: có giờ vào, chưa có giờ ra
  const gpsText = (g) => `${g.lat.toFixed(6)},${g.lng.toFixed(6)} (±${g.acc}m)`;
  function ensureTtin() {
    if (E.ttin && E.ttin.meta) return Promise.resolve(true);
    return api("/api/e/ttin?only=meta").then((d) => { if (d.missing || !d.meta) { toast("Chưa thấy bảng thông tin thu thập"); return false; } E.ttin = { rows: [], meta: d.meta, next: "", loading: false, F: {}, page: 1, size: 50, sort: d.meta.sort || null, sel: null, year: d.meta.year, metaOnly: true }; return true; });
  }
  function checkIn(plan, kh, after) {
    if (plan && !planActive(plan)) return toast("Kế hoạch này không còn diễn ra, không check-in được");
    toast("Đang lấy vị trí…");
    Promise.all([getGps(), ensureTtin()]).then(([g, ok]) => {
      if (!ok) return;
      const gf = fmeta(E.ttin, "gpsin");
      if (!gf || !gf.found) return alert("Chưa có cột GPS trong Base. Admin mở /api/setup-checkin?run=1 để tạo.");
      if (!g) return alert("Không check-in được vì chưa lấy được GPS.\n\n" + S.gpsErr);
      openForm("ttin", null, { mode: "checkin", gps: g, plan: plan ? { id: plan.id, label: plan.v.noidung || plan.v.tieude || plan.id } : null, kh: kh || null,
        onSaved: (row) => { if (E.ttin && !E.ttin.metaOnly) entLoad("ttin", true, E.ttin.year); if (after) after(); if (row) setTimeout(() => openForm("ttin", row, { mode: "draft", onSaved: after }), 100); } });
    });
  }
  function addCollect(r) {
    if (!r || !planActive(r)) return toast("Kế hoạch này không còn diễn ra, không thêm được thông tin thu thập");
    const go = () => openForm("ttin", null, { plan: { id: r.id, label: r.v.noidung || r.v.tieude || r.id }, onSaved: () => { dropCollect(); document.querySelectorAll("[data-collect]").forEach((s) => s.removeAttribute("data-loaded")); if (E.ttin && !E.ttin.metaOnly) entLoad("ttin", true, E.ttin.year); toast("Đã thêm thông tin thu thập"); } });
    if (E.ttin && E.ttin.meta) return go();
    api("/api/e/ttin?only=meta").then((d) => {
      if (d.missing || !d.meta) return toast("Chưa thấy bảng thông tin thu thập");
      E.ttin = { rows: [], meta: d.meta, next: "", loading: false, F: {}, page: 1, size: 50, sort: d.meta.sort || null, sel: null, year: d.meta.year, metaOnly: true };
      go();
    }).catch((e) => toast(e.message));
  }
  function drawDetail(key) {
    const st = E[key], det = $("det");
    const r = st.sel && st.rows.find((x) => x.id === st.sel);
    const lv = $("lv");
    if (!r) { det.innerHTML = ""; det.removeAttribute("data-sig"); return; }
    S.detKey = key; // chi tiết hiện ở trang bên phải, danh sách vẫn giữ nguyên bên dưới
    if (key === "ch") { if (det.getAttribute("data-sig") === "ch|" + r.id && det.firstChild) return; det.setAttribute("data-sig", "ch|" + r.id); chView(det, r.id, r, { close: closeDrawer }); return; }
    // đang xem chi tiết: giữ nguyên nếu đã dựng cho đúng bản ghi (tải ngầm không làm mất tab đang mở)
    const sig = r.id + JSON.stringify(r.v);
    if (det.getAttribute("data-sig") === sig && det.firstChild) return;
    det.setAttribute("data-sig", sig);
    det.innerHTML = detailHtml(key, r, true);
    if (key === "kh") loadK360(det.querySelector(".dt"));
    if (key === "kh" || key === "ttkh") prefetchTabs(det, key, r.id);
    if (key === "tele" && !(E.kh && E.kh.rows && E.kh.rows.length)) ensureKh().then(() => { if (st.sel === r.id) { det.removeAttribute("data-sig"); drawDetail(key); } });
    const eb = det.querySelector("[data-edit]"); if (eb) eb.onclick = () => openForm(key, r);
    const ab = det.querySelector("[data-addtt]"); if (ab) ab.onclick = () => addCollect(r);
    const mk = det.querySelector("[data-mkcg]"); if (mk) mk.onclick = () => newCg(r);
    const mo = det.querySelector("[data-mkch]"); if (mo) mo.onclick = () => chFrom(key, r);
    fillTgx(det, r);
    const kb = det.querySelector("[data-cki]"); if (kb) kb.onclick = () => checkIn(r);
    const pbn = det.querySelector("[data-pco]"); if (pbn) pbn.onclick = () => coPlan(r.id);
    const dbn = det.querySelector("[data-draft]"); if (dbn) dbn.onclick = () => openForm("ttin", r, { mode: "draft" });
    const db = det.querySelector("[data-del]"); if (db) db.onclick = () => { if (!confirm("Xóa bản ghi này? Không khôi phục được.")) return; api(`/api/e/${key}/${r.id}`, { method: "DELETE" }).then(() => { st.rows = st.rows.filter((x) => x.id !== r.id); st.sel = null; det.removeAttribute("data-sig"); det.innerHTML = ""; toast("Đã xóa"); if ($("lst")) entDraw(key, false, true); else viewGantt(); }).catch((e) => toast(e.message)); };
    const cb = det.querySelector("[data-close]"); if (cb) cb.onclick = () => closeDrawer();
    // Thu hồi khách hàng: người có quyền Sửa, phải nhập nguyên nhân (ghi vào cột "Nguyên nhân thu hồi"). Bỏ thu hồi: chỉ Admin
    const rb = det.querySelector("[data-recall]"); if (rb) rb.onclick = () => (rb.getAttribute("data-recall") === "1" ? recallKh(r) : unrecallKh(r, rb));
  }
  const keepKh = () => { const st = E.kh; IDB.set([S.boot.user.openId || S.boot.user.name, S.prev || "", "kh", st.year || ""].join("|"), { meta: st.meta, rows: st.rows, at: Date.now() }); };
  function recallKh(r) {
    const st = E.kh, f = fmeta(st, "lydothuhoi"), opts = (f && ["sel", "multi"].includes(f.kind) && f.options) || [];
    const ov = modal("Thu hồi khách hàng: " + (r.v.ten || ""), `<div class="fld w"><label>Nguyên nhân thu hồi *</label>${opts.length ? `<select id="thly"><option value=""></option>${opts.map((o) => `<option value="${esc(o)}">${esc(o)}</option>`).join("")}</select>` : '<textarea id="thly" rows="4" placeholder="Nhập nguyên nhân thu hồi khách hàng này"></textarea>'}</div>` +
      '<div class="fld w"><div class="mut" style="font-size:12px">Sau khi lưu, khách hàng này không tính vào tổng số khách hàng, không hiện để chọn ở các phiếu và chỉ Admin còn thấy. Chỉ Admin bỏ thu hồi được.</div></div>', [{ t: "Lưu", cls: "btn p", fn: (cl, er, root) => {
      const reason = root.querySelector("#thly").value.trim();
      if (!reason) return er("Cần nhập nguyên nhân thu hồi");
      api(`/api/e/kh/${encodeURIComponent(r.id)}/recall`, { method: "POST", body: { on: true, reason } }).then(() => {
        cl(); toast("Đã thu hồi khách hàng");
        const det = $("det"); if (det) det.removeAttribute("data-sig");
        if (S.boot.user.role === "Admin") { r.v.thuhoi = true; r.v.lydothuhoi = reason; }
        else { st.rows = st.rows.filter((x) => x.id !== r.id); st.sel = st.hl = null; } // chỉ Admin còn thấy khách đã thu hồi
        keepKh(); S.mycAt = 0;
        if ($("lst")) entDraw("kh", false, true); else if (det) drawDetail("kh");
      }).catch((e) => er(e.message));
    } }]);
    const el = ov.querySelector("#thly"); if (el) setTimeout(() => el.focus(), 50);
  }
  function unrecallKh(r, rb) {
    if (!confirm(`Bỏ thu hồi khách hàng "${r.v.ten || ""}"?`)) return;
    rb.disabled = true;
    api(`/api/e/kh/${encodeURIComponent(r.id)}/recall`, { method: "POST", body: { on: false } }).then(() => {
      delete r.v.thuhoi; const det = $("det"); if (det) det.removeAttribute("data-sig"); toast("Đã bỏ thu hồi"); keepKh();
      if ($("lst")) entDraw("kh", false, true); else drawDetail("kh");
    }).catch((e) => { rb.disabled = false; toast(e.message); });
  }
  // Tổng thời gian tiếp xúc khách hàng của một kế hoạch = tổng (giờ ra − giờ vào) của các phiếu thu thập thuộc kế hoạch
  const TGX = {};
  // Thông tin thu thập của một kế hoạch: dùng chung 1 lượt tải cho ô "tổng thời gian" và tab Thông tin thu thập (giữ 2 phút)
  let COL = {};
  const getCollect = (id) => {
    const c = COL[id]; if (c && Date.now() - c.at < 120_000) return c.p;
    const p = api(`/api/e/ttkh/${encodeURIComponent(id)}/collect`); p.catch(() => { if (COL[id] && COL[id].p === p) delete COL[id]; });
    COL[id] = { at: Date.now(), p }; return p;
  };
  const dropCollect = () => { COL = {}; for (const k of Object.keys(TGX)) delete TGX[k]; };
  const fmtDur = (ms) => { const m = Math.round(ms / 6e4); return m >= 60 ? Math.floor(m / 60) + " giờ" + (m % 60 ? " " + (m % 60) + " phút" : "") : m + " phút"; };
  function fillTgx(root, r) {
    const el = root.querySelector("[data-tgx]"); if (!el) return;
    const show = (t) => { const e2 = root.querySelector("[data-tgx]"); if (e2) e2.textContent = t; };
    if (TGX[r.id] != null) return show(TGX[r.id]);
    getCollect(r.id).then((d) => {
      const rows = d.rows || [], timed = rows.filter((x) => typeof x.v.vao === "number" && typeof x.v.ra === "number" && x.v.ra > x.v.vao);
      const tot = timed.reduce((s, x) => s + (x.v.ra - x.v.vao), 0);
      TGX[r.id] = timed.length ? `${fmtDur(tot)} (${timed.length} lượt` + (timed.length < rows.length ? `, ${rows.length - timed.length} phiếu chưa đủ giờ vào–ra` : "") + ")" : (rows.length ? "Chưa có phiếu đủ giờ vào–ra" : "Chưa có thông tin thu thập");
      show(TGX[r.id]);
    }).catch(() => show("—"));
  }
  function closeDrawer() {
    const key = S.detKey, st = key && E[key], det = $("det");
    if (!st || !det) return;
    st.sel = null; st.hl = null; det.removeAttribute("data-sig"); det.innerHTML = "";
    if ($("lst") && st.meta) { try { drawList(key, applyFilters(st)); } catch { /* bỏ qua */ } }
  }
  // kích ra ngoài trang chi tiết (bên phải) hoặc nhấn Esc thì đóng
  document.addEventListener("mousedown", (e) => {
    const det = $("det"); if (!det || !det.firstChild) return;
    if (e.target.closest && e.target.closest("#det, #detgrip, .ov, #lst tbody tr[data-id], .kbc, .grow, .toast, .dtab")) return;
    closeDrawer();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !document.querySelector(".ov")) closeDrawer(); });
  // Ô chọn trong form (khách hàng, người tham gia, người phê duyệt, lái xe, người mua…): gõ tên → danh sách hiện bên dưới,
  // ↓ / ↑ để đi qua các dòng, Enter để chọn (chưa đi dòng nào thì chọn dòng đầu), gõ tiếp để chọn người / khách tiếp theo.
  // Esc khi đang ở ô chọn: chỉ đóng danh sách / thôi chọn, không thoát cả form.
  document.addEventListener("keydown", (e) => {
    const t = e.target, p = t && t.closest && t.tagName === "INPUT" && t.closest(".pick");
    if (!p) return;
    const sug = p.querySelector(".sug"), bar = p.querySelector(".sugbar");
    const items = () => (sug ? [...sug.querySelectorAll("a[data-o],a[data-id]")] : []);
    const open = () => !!sug && sug.classList.contains("on");
    // ô chỉ bấm để mở thanh tìm (khách hàng, nhân viên…): gõ phím là mở thanh tìm và đưa chữ vừa gõ vào đó
    if (t.readOnly && bar && !t.classList.contains("sq") && (e.key.length === 1 || e.key === "ArrowDown") && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault(); t.click();
      const sq = bar.querySelector(".sq"); if (sq && e.key.length === 1) { sq.value = e.key; sq.dispatchEvent(new Event("input")); }
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const l = items(); if (!l.length || !open()) { if (!open()) t.dispatchEvent(new Event("focus")); return; }
      e.preventDefault();
      let i = l.findIndex((a) => a.classList.contains("hi"));
      l.forEach((a) => a.classList.remove("hi"));
      i = e.key === "ArrowDown" ? (i + 1) % l.length : (i <= 0 ? l.length - 1 : i - 1);
      l[i].classList.add("hi"); l[i].scrollIntoView({ block: "nearest" });
      return;
    }
    if (e.key === "Enter" && !e.ctrlKey && !e.metaKey) {
      const l = items(); if (!open() || !l.length) return;
      e.preventDefault(); e.stopPropagation();
      const a = l.find((x) => x.classList.contains("hi")) || l[0];
      a.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
      // chọn nhiều → giữ con trỏ ở ô tìm để gõ tiếp; chọn 1 (danh sách tự đóng) → sang ô kế tiếp của form
      setTimeout(() => {
        if (open() || (bar && bar.classList.contains("on"))) { t.focus(); return; }
        const fld = p.closest(".fld"), all = fld && [...fld.parentElement.querySelectorAll(".fld")], nx = all && all.slice(all.indexOf(fld) + 1).map((x) => x.querySelector("input:not([type=hidden]):not([type=file]):not(.sq),select,textarea")).find(Boolean);
        t.blur(); if (nx) nx.focus();
      }, 0);
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      if (sug) sug.classList.remove("on"); if (bar) bar.classList.remove("on");
      t.blur();
    }
  }, true);
  function detailHtml(key, r, withBtns) {
    const st = E[key], meta = st.meta;
    const title = key === "tele" ? ([r.v.ma, r.v.khach].filter(Boolean).join(" · ") || "Telesale") : (r.v.ten || r.v.tieude || r.v.ma || "Chi tiết");
    const yearTag = (k) => (fmeta(st, k) && fmeta(st, k).yearly ? ` ${meta.year}` : "");
    const ss = meta.detail.filter((s) => s.keys.some((k) => fmeta(st, k) && fmeta(st, k).found));
    const coll = key === "ttkh"; // kế hoạch: thêm tab Thông tin thu thập (liên kết bảng thực tế đi thị trường)
    const legal = key === "kh" && meta.legal !== false; // đại diện: thêm tab Khách hàng pháp nhân
    const merge = ss.length > 1, nb = merge ? 1 : ss.length; // khách hàng: mọi nhóm thông tin nằm trong 1 tab "Thông tin chung", mỗi nhóm là một ô
    const secs = merge ? [{ title: "Thông tin chung", groups: ss }] : ss.map((s) => ({ title: s.title, groups: [s] }));
    const hist = key === "kh" && withBtns; // đại diện: thêm tab Lịch sử liên hệ (Thị trường + Telesale)
    const trf = key === "kh" && withBtns && hasCg(); // đại diện: thêm tab Lịch sử chuyển giao
    const k360 = key === "kh" && withBtns; // khách hàng 360: phần đầu + tab Tổng quan / Hoạt động mua bán / Phân tích
    const secHtml = (sc, i) => `<div class="dsec${merge ? " merged" : ""}" data-i="${i}"${i ? ' style="display:none"' : ""}>${sc.groups.map((g) => { const fl = g.keys.filter((k) => fmeta(st, k) && fmeta(st, k).found && !(k === "lydothuhoi" && !r.v.thuhoi)); return `${merge ? '<div class="gbox">' : ""}<h4>${esc(g.title)}</h4>${fl.map((k) => { const fk = g.fallback && g.fallback[k] && (r.v[k] == null || r.v[k] === "") && fmeta(st, g.fallback[k]) && fmeta(st, g.fallback[k]).found ? g.fallback[k] : k; return `<div class="drow${fmeta(st, k).kind === "att" || isAtts(r.v[k]) ? " att" : ""}"><span class="dl">${esc(((g.labels && g.labels[k]) || fmeta(st, k).label) + yearTag(k))}</span><span class="dv">${cellHtml(st, key, r, fk, true) || '<i class="mut">—</i>'}</span></div>`; }).join("")}${key === "ttkh" && withBtns && g === ss[0] ? `<div class="drow"><span class="dl">Tổng thời gian tiếp xúc khách hàng</span><span class="dv" data-tgx="${esc(r.id)}"><i class="mut">Đang tính…</i></span></div>` : ""}${merge ? "</div>" : ""}`; }).join("")}</div>`;
    const lazy = (attr, extra) => (i) => `<div class="dsec coll${attr === "data-k360" || attr === "data-buy" || attr === "data-ana" ? " k3" : ""}" data-i="${i}" ${attr}="${esc(r.id)}"${extra || ""}${i ? ' style="display:none"' : ""}></div>`;
    const parts = [];
    if (k360) parts.push({ t: "Tổng quan", h: lazy("data-k360") });
    secs.forEach((sc) => parts.push({ t: sc.title, h: (i) => secHtml(sc, i) }));
    if (k360) parts.push({ t: "Hoạt động mua bán", h: lazy("data-buy") });
    if (coll) parts.push({ t: "Thông tin thu thập", h: lazy("data-collect") });
    if (k360 && hasCh()) parts.push({ t: "Cơ hội", h: lazy("data-opp") });
    if (hist) parts.push({ t: k360 ? "Lịch sử chăm sóc" : "Lịch sử liên hệ", h: lazy("data-hist") });
    if (legal) parts.push({ t: "Khách hàng pháp nhân", h: lazy("data-legal", ` data-name="${esc(r.v.ten || "")}"`) });
    if (trf) parts.push({ t: "Lịch sử chuyển giao", h: lazy("data-trf") });
    if (k360) parts.push({ t: "Phân tích", h: lazy("data-ana") });
    const tabs = parts.map((p) => p.t);
    // khách hàng: Gọi / Zalo ngay trong chi tiết → mở phiếu Telesale điền sẵn khách hàng, kênh, người mua (tính giờ từ lúc bấm)
    const khBar = key === "kh" && withBtns && S.boot.modules.some((m) => m.key === "telesale") ? `${contactBtns(r, r.v.ten)}${canAdd("tele") ? `<button class="btn p sm" type="button" data-qlog="${esc(r.v.ten || "")}" data-buyer="${esc(r.v.phutrachmua || "")}">✍ Ghi Telesale</button>` : ""}` : "";
    return `<div class="card dt"><div class="sec"><span>${esc(title)}</span><span class="sp"></span>` +
      (withBtns ? `${S.boot.canWrite && meta.form.length ? '<button class="btn sm" data-edit>Sửa</button>' : ""}${key === "ttkh" && planActive(r) ? (OPN().map[r.id] ? (canCo() ? '<button class="btn ok sm" data-pco>Check-out</button>' : "") : canAdd("ttin") ? '<button class="btn ok sm" data-cki>Check-in</button>' : "") + (canAdd("ttin") ? '<button class="btn p sm" data-addtt>+ Thêm thông tin thu thập</button>' : "") : ""}${key === "ttin" && canCo() && isOpen(r) ? '<button class="btn ok sm" data-draft>Check-out</button>' : ""}${key === "ttin" && r.v.khach && !isOpen(r) && canAdd("ch") ? '<button class="btn p sm" type="button" data-mkch>+ Tạo cơ hội</button>' : ""}${key === "kh" && canAdd("cg") && hasCg() && !r.v.thuhoi ? '<button class="btn sm" data-mkcg>⇄ Làm phiếu chuyển giao</button>' : ""}${key === "kh" && S.boot.canWrite && fmeta(st, "thuhoi") ? (!r.v.thuhoi ? '<button class="btn d sm" data-recall="1">⛔ Thu hồi</button>' : S.boot.user.role === "Admin" ? '<button class="btn sm" data-recall="0">↩ Bỏ thu hồi</button>' : "") : ""}${S.boot.canDelete && meta.form.length ? '<button class="btn d sm" data-del>Xóa</button>' : ""}<button class="btn sm" data-close>Đóng</button>` : "") + "</div>" +
      // khách hàng 360: thanh Mua hàng / Gọi / Zalo nằm trong phần đầu (thay chỗ Tỉnh, Hợp đồng đầu tiên)
      (khBar && !k360 ? `<div class="cbar">${khBar}</div>` : "") +
      (key === "tele" && withBtns ? `<div class="cbar">${E.kh && E.kh.rows && E.kh.rows.length ? contactBtns(khByName(r.v.khach), r.v.khach) : '<span class="mut">Đang tải số điện thoại khách hàng…</span>'}${canAdd("tele") ? `<button class="btn p sm" type="button" data-qlog="${esc(r.v.khach || "")}" data-buyer="${esc(r.v.nguoimua || "")}">✍ Ghi lần trao đổi mới</button>` : ""}${canAdd("ch") && r.v.khach ? '<button class="btn sm" type="button" data-mkch>+ Tạo cơ hội</button>' : ""}</div>` : "") +
      (k360 ? k3Head(r, khBar) : "") +
      `<div class="dtabs">${tabs.map((t, i) => `<button type="button" class="dtab${i ? "" : " on"}" data-i="${i}">${esc(t)}</button>`).join("")}</div>` +
      '<div class="dgrid tabbed">' + parts.map((p, i) => p.h(i)).join("") + "</div></div>";
  }
  // Mượn tạm bộ dữ liệu của một thực thể khác để dựng bảng/chi tiết (không làm hỏng dữ liệu đang xem của thực thể đó)
  function withEnt(key, meta, rows, fn) { const old = E[key]; E[key] = { meta, rows }; try { return fn(E[key]); } finally { E[key] = old; } }
  // Tab Khách hàng pháp nhân trong chi tiết khách hàng đại diện, có nút Thêm
  // Mở chi tiết khách quá 1 giây → tải ngầm lần lượt tab Pháp nhân, Lịch sử liên hệ, Lịch sử chuyển giao (bấm tab là có ngay).
  // Lướt nhanh qua khách khác thì không tải; tải từng tab một để không dồn nhiều lượt gọi cùng lúc
  function prefetchTabs(det, key, id) {
    clearTimeout(S.pfT);
    S.pfT = setTimeout(async () => {
      for (const [attr, fn] of [["data-legal", loadLegal], ["data-hist", loadHist], ["data-trf", loadTrf], ["data-opp", loadOpp], ["data-collect", loadCollect]]) {
        if (!det.isConnected || E[key] && E[key].sel !== id) return; // đã chuyển sang bản ghi khác
        const sec = det.querySelector(`.dsec[${attr}]`);
        if (sec && !sec.getAttribute("data-loaded")) { try { await fn(sec); } catch { /* lỗi thì bấm tab sẽ tải lại */ } }
      }
    }, 1000);
  }
  /* ---- Khách hàng 360 (trong khung chi tiết khách hàng) ---- */
  // Dữ liệu dùng chung (giữ 2 phút): hợp đồng của khách + lịch sử chăm sóc (Thị trường, Telesale)
  const K3C = {};
  const k3get = (kind, id) => {
    const k = kind + "|" + id, c = K3C[k]; if (c && Date.now() - c.at < 120_000) return c.p;
    const p = api(`/api/e/kh/${encodeURIComponent(id)}/${kind}`); p.catch(() => { if (K3C[k] && K3C[k].p === p) delete K3C[k]; });
    K3C[k] = { at: Date.now(), p }; return p;
  };
  const k3drop = (id) => { for (const k of Object.keys(K3C)) if (!id || k.endsWith("|" + id)) delete K3C[k]; };
  const K3NA = '<span class="k3na" title="Base chưa có dữ liệu này — sẽ kết nối sau">Kết nối sau</span>';
  const fmMoney = (n) => n == null ? "—" : Math.abs(n) >= 1e9 ? (n / 1e9).toLocaleString("vi-VN", { maximumFractionDigits: 2 }) + " tỷ" : Math.abs(n) >= 1e6 ? Math.round(n / 1e6).toLocaleString("vi-VN") + " tr" : Math.round(n).toLocaleString("vi-VN");
  const fmNum = (n, d = 1) => n == null ? "—" : n.toLocaleString("vi-VN", { maximumFractionDigits: d });
  const pct = (a, b) => (b ? Math.round(((a - b) / Math.abs(b)) * 100) : null);
  const trend = (p, unit) => p == null ? '<span class="mut">chưa có số cùng kỳ</span>' : `<span class="${p >= 0 ? "k3up" : "k3dn"}">${p >= 0 ? "↑" : "↓"} ${Math.abs(p)}%</span> <span class="mut">${unit || "so với cùng kỳ"}</span>`;
  function k3Head(r, bar) {
    const v = r.v, st = r.v.thuhoi ? '<span class="tag bad">Đã thu hồi</span>' : v.trangthai ? `<span class="tag ok">${esc(v.trangthai)}</span>` : "";
    const ini = String(v.ten || "?").replace(/^(cong ty|công ty)\s+(tnhh|cổ phần|cp|co phan)?\s*/i, "").trim().split(/\s+/).slice(0, 3).map((x) => x[0] || "").join("").toUpperCase() || "KH";
    const kp = (k, ic, col, lab) => `<div class="k3kpi" data-kp="${k}"><div class="l"><span class="ic" style="${col}">${ic}</span>${lab}</div><div class="n"><i class="sk sk-num"></i></div><div class="s"></div></div>`;
    return `<div class="k3head"><div class="k3prof"><div class="k3logo">${esc(ini)}</div><div class="k3pi"><b>${esc(v.ten || "")}</b><div class="mut">${esc([v.malark, v.loaihinh, v.nganh].filter(Boolean).join(" · "))}</div><div>${st}</div></div>` +
      `<div class="k3meta"><div><span>NVKD phụ trách</span><b>${esc(v.nvkd_ten || v.nvkd || "—")}</b></div><div><span>Nhóm KD</span><b>${esc(v.nhom || "—")}</b></div>${bar ? `<div class="k3buy">${bar}</div>` : ""}</div></div>` +
      `<div class="k3kpis">${kp("dt", "₫", "background:#e7f0fa;color:#356f9f", `Doanh thu ${new Date().getFullYear()}`)}${kp("sl", "⬢", "background:#efeafd;color:#6d4fd6", "Sản lượng mua")}${kp("hd", "▤", "background:#e3f7ef;color:#0f8a5f", "Hợp đồng")}${kp("cs", "◷", "background:#fff1e0;color:#c26a00", "Lần chăm sóc gần nhất")}</div></div>`;
  }
  // Tính các chỉ số từ dữ liệu hợp đồng + lịch sử chăm sóc
  function k3calc(ct, hs, r) {
    const now = Date.now(), Y = new Date().getFullYear(), y0 = new Date(Y, 0, 1).getTime(), p0 = new Date(Y - 1, 0, 1).getTime();
    const sameP = new Date(Y - 1, new Date().getMonth(), new Date().getDate(), 23, 59).getTime(); // cùng kỳ năm trước
    const ok = !!(ct && ct.rows), rows = ok ? ct.rows : [];
    const inY = rows.filter((x) => x.ngay >= y0), inP = rows.filter((x) => x.ngay >= p0 && x.ngay <= sameP);
    const sum = (a, k) => a.reduce((s, x) => s + (x[k] || 0), 0);
    const mas = (a) => new Set(a.map((x) => x.ma || x.id)).size;
    const dang = (x) => (x.chuagiao || 0) > 0 || (x.slcon || 0) > 0 || /dang|chua/.test(nz(x.tinhtrang));
    const y12 = rows.filter((x) => x.ngay >= now - 365 * DAY), y24 = rows.filter((x) => x.ngay < now - 365 * DAY && x.ngay >= now - 730 * DAY);
    const dates = rows.map((x) => x.ngay).filter(Boolean);
    const care = [];
    if (hs) {
      for (const x of (hs.ttin && hs.ttin.rows) || []) care.push({ t: toMs(x.v.vao) || toMs(x.v.ngay), k: "tt", who: x.v.manv || x.v.nguoitao || x.v.nv || "", what: x.v.thongtin || x.v.giatt || x.v.tinhhinh || x.v.ghichu || "", min: visitMin(x) });
      for (const x of (hs.tele && hs.tele.rows) || []) care.push({ t: toMs(x.v.ngay), k: "tele", kenh: x.v.kenh || "", who: x.v.manv || x.v.nguoilh || "", what: x.v.noidung || "", res: x.v.ketqua || "", hen: toMs(x.v.hengoilai) });
    }
    care.sort((a, b) => (b.t || 0) - (a.t || 0));
    const c30 = care.filter((x) => x.t && x.t >= now - 30 * DAY).length;
    const hen = care.find((x) => x.k === "tele" && x.hen);
    const o = {
      ok, note: ct && ct.note, Y, rows, inY,
      dt: sum(inY, "giatri"), dtP: sum(inP, "giatri"), sl: sum(inY, "sl"), slP: sum(inP, "sl"), dagiao: sum(inY, "dagiao"),
      hd: mas(inY), hdP: mas(inP), dangGiao: mas(rows.filter(dang)), chuagiao: sum(rows, "chuagiao"), slcon: sum(rows, "slcon"),
      first: dates.length ? Math.min(...dates) : null, last: dates.length ? Math.max(...dates) : null,
      freq: mas(y12) / 12, f12: mas(y12), f24: mas(y24), care, c30, lastCare: care.find((x) => x.t) || null,
      careY: care.filter((x) => x.t >= y0).length, careP: care.filter((x) => x.t >= p0 && x.t <= sameP).length,
      hen: hen && hen.hen >= now - DAY ? hen.hen : null,
    };
    o.grow = pct(o.dt, o.dtP);
    o.daysNo = o.last ? Math.floor((now - o.last) / DAY) : null;
    // theo tháng (năm nay) và theo nhóm hàng
    o.mDt = Array(12).fill(0); o.mSl = Array(12).fill(0);
    for (const x of inY) { const mm = new Date(x.ngay).getMonth(); o.mDt[mm] += x.giatri || 0; o.mSl[mm] += x.sl || 0; }
    const g = new Map(); for (const x of inY) { const k = x.nhom || x.sp || "(khác)"; g.set(k, (g.get(k) || 0) + (x.giatri || 0)); }
    o.groups = [...g].sort((a, b) => b[1] - a[1]);
    // Điểm chăm sóc: 4 phần × 25 điểm (mua gần đây, tần suất so với 12 tháng trước, tăng trưởng doanh thu, số lần chăm sóc 30 ngày)
    const s1 = o.daysNo == null ? 0 : o.daysNo <= 30 ? 25 : o.daysNo <= 60 ? 18 : o.daysNo <= 90 ? 10 : 3;
    const rq = o.f24 ? o.f12 / o.f24 : o.f12 ? 1 : 0, s2 = rq >= 1 ? 25 : rq >= 0.8 ? 18 : rq >= 0.5 ? 10 : 4;
    const s3 = o.grow == null ? (o.dt ? 18 : 4) : o.grow >= 10 ? 25 : o.grow >= 0 ? 18 : o.grow >= -20 ? 10 : 4;
    const s4 = c30 >= 4 ? 25 : c30 >= 2 ? 18 : c30 >= 1 ? 10 : 0;
    o.parts = [["Mua gần đây" + (o.daysNo != null ? ` (${o.daysNo} ngày trước)` : ""), s1], ["Tần suất mua so với 12 tháng trước", s2], ["Tăng trưởng doanh thu cùng kỳ", s3], [`Chăm sóc trong 30 ngày (${c30} lần)`, s4]];
    o.score = ok ? s1 + s2 + s3 + s4 : null;
    // Gợi ý chăm sóc (theo quy tắc)
    const ins = [];
    if (ok && o.grow != null && o.grow >= 10) ins.push(["g", "📈", "Cơ hội tăng trưởng", `Doanh thu tăng ${o.grow}% so với cùng kỳ năm trước.`]);
    if (ok && o.grow != null && o.grow <= -10) ins.push(["r", "⚠️", "Cảnh báo doanh thu", `Doanh thu giảm ${-o.grow}% so với cùng kỳ năm trước.`]);
    if (ok && o.f24 && o.f12 < o.f24 * 0.8) ins.push(["r", "⚠️", "Tần suất mua giảm", `${o.f12} hợp đồng trong 12 tháng qua, trước đó ${o.f24}.`]);
    if (ok && o.daysNo != null && o.daysNo > 60) ins.push(["y", "⏳", "Lâu chưa có hợp đồng mới", `${o.daysNo} ngày chưa có hợp đồng mới.`]);
    if (!o.lastCare || now - o.lastCare.t > 30 * DAY) ins.push(["r", "📵", "Lâu chưa chăm sóc", o.lastCare ? `Lần gần nhất ${fmtDate(o.lastCare.t)} (${Math.floor((now - o.lastCare.t) / DAY)} ngày trước).` : "Chưa có lần chăm sóc nào được ghi."]);
    if (o.hen) ins.push(["y", "⏰", o.hen < now ? "Quá hẹn gọi lại" : "Sắp đến hẹn", `Hẹn gọi lại ${fmtDate(o.hen)}.`]);
    if (ok && o.chuagiao > 0) ins.push(["b", "🚚", "Hợp đồng chưa giao xong", `Còn ${fmMoney(o.chuagiao)} đ${o.slcon ? ` (${fmNum(o.slcon)} tấn)` : ""} chưa giao — theo dõi tiến độ giao hàng.`]);
    if (!ins.length) ins.push(["g", "✅", "Khách ổn định", "Chưa có điểm bất thường. Duy trì lịch chăm sóc định kỳ."]);
    o.ins = ins;
    return o;
  }
  const k3bar = (dt, sl) => {
    const W = 520, H = 180, L = 40, B = 20, T = 8, cw = (W - L - 6) / 12, mx = Math.max(...dt, 1), ms = Math.max(...sl, 1);
    const y = (v, m) => T + (H - T - B) * (1 - v / m);
    let s = "";
    for (let i = 0; i <= 4; i++) { const v = (mx * i) / 4; s += `<line x1="${L}" x2="${W}" y1="${y(v, mx)}" y2="${y(v, mx)}" stroke="#eef1f5"/><text x="${L - 5}" y="${y(v, mx) + 4}" font-size="11" fill="#64748b" text-anchor="end">${fmMoney(v).replace(" tr", "tr").replace(" tỷ", "tỷ")}</text>`; }
    dt.forEach((v, i) => { const x = L + i * cw + cw * 0.2; s += `<rect x="${x}" y="${y(v, mx)}" width="${cw * 0.6}" height="${Math.max(0, y(0, mx) - y(v, mx))}" rx="3" fill="#4588bf"><title>T${i + 1}: ${fmMoney(v)} đ · ${fmNum(sl[i])} tấn</title></rect><text x="${x + cw * 0.3}" y="${H - 5}" font-size="11" fill="#64748b" text-anchor="middle">T${i + 1}</text>`; });
    if (sl.some((v) => v)) s += `<polyline fill="none" stroke="#8fc1ea" stroke-width="2.5" points="${sl.map((v, i) => `${L + i * cw + cw / 2},${y(v, ms)}`).join(" ")}"/>` + sl.map((v, i) => `<circle cx="${L + i * cw + cw / 2}" cy="${y(v, ms)}" r="3" fill="#fff" stroke="#8fc1ea" stroke-width="2"/>`).join("");
    return `<svg viewBox="0 0 ${W} ${H}" width="100%">${s}</svg>`;
  };
  const K3COL = ["#4588bf", "#8fc1ea", "#f2b84b", "#1baf7a", "#8b6fe6", "#e5484d", "#94a3b8"];
  const k3donut = (groups, total) => {
    const C = 2 * Math.PI * 44; let off = 0;
    const top = groups.slice(0, 6), rest = groups.slice(6).reduce((s, x) => s + x[1], 0), list = rest ? [...top, ["Khác", rest]] : top;
    const arcs = list.map(([, v], i) => { const d = total ? (v / total) * C : 0; const a = `<circle cx="60" cy="60" r="44" fill="none" stroke="${K3COL[i % 7]}" stroke-width="20" stroke-dasharray="${d} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 60 60)"/>`; off += d; return a; }).join("");
    return `<div class="k3donut"><svg viewBox="0 0 120 120" width="124"><circle cx="60" cy="60" r="44" fill="none" stroke="#eef1f5" stroke-width="20"/>${arcs}<text x="60" y="58" text-anchor="middle" font-size="13" font-weight="800" fill="#0f2a4a">${esc(fmMoney(total))}</text><text x="60" y="73" text-anchor="middle" font-size="9" fill="#64748b">Doanh thu</text></svg><ul>${list.map(([n, v], i) => `<li><span><i style="background:${K3COL[i % 7]}"></i>${esc(n)}</span><b>${total ? Math.round((v / total) * 100) : 0}%</b></li>`).join("")}</ul></div>`;
  };
  const k3ctTable = (rows, lim) => `<div class="tw k3tw"><table><thead><tr><th>Ngày HĐ</th><th>Mã HĐ</th><th>Pháp nhân</th><th>Nhóm hàng</th><th>Sản phẩm</th><th class="num">SL (tấn)</th><th class="num">Đã giao</th><th class="num">Đơn giá</th><th class="num">Giá trị</th><th>Tình trạng</th></tr></thead><tbody>${rows.slice(0, lim).map((x) => `<tr><td>${x.ngay ? fmtDate(x.ngay) : "—"}</td><td>${esc(x.ma)}</td><td>${esc(x.pn)}</td><td>${esc(x.nhom)}</td><td>${esc(x.sp)}</td><td class="num">${fmNum(x.sl)}</td><td class="num">${fmNum(x.dagiao)}</td><td class="num">${x.dongia == null ? "—" : Math.round(x.dongia).toLocaleString("vi-VN")}</td><td class="num">${x.giatri == null ? "—" : Math.round(x.giatri).toLocaleString("vi-VN")}</td><td>${x.tinhtrang ? `<span class="tag ${/da giao|hoan thanh|dong/.test(nz(x.tinhtrang)) ? "ok" : /huy/.test(nz(x.tinhtrang)) ? "bad" : "warn"}">${esc(x.tinhtrang)}</span>` : ""}</td></tr>`).join("")}</tbody></table></div>` + (rows.length > lim ? `<div class="mut" style="font-size:12px;padding:4px 2px">Hiện ${lim} / ${rows.length} dòng mới nhất</div>` : "");
  const k3care = (care, lim) => {
    const ic = (x) => x.k === "tt" ? ["#4588bf", "👥", "Gặp trực tiếp"] : /zalo/.test(nz(x.kenh)) ? ["#8b6fe6", "💬", "Zalo"] : ["#1baf7a", "📞", x.kenh || "Telesale"];
    return care.length ? `<div class="k3tl">${care.slice(0, lim).map((x) => { const [c, i, lab] = ic(x); return `<div class="it"><span class="dot" style="background:${c}">${i}</span><div><div class="t"><b>${x.t ? fmtDate(x.t) : "—"} · ${esc(lab)}</b>${x.res ? `<span class="tag">${esc(x.res)}</span>` : ""}${x.hen ? `<span class="tag warn">Hẹn ${fmtDate(x.hen)}</span>` : ""}</div>${x.what ? `<p>${esc(String(x.what).slice(0, 180))}</p>` : ""}<small>${esc(x.who || "")}${x.min ? ` · ${Math.round(x.min)} phút tại khách` : ""}</small></div></div>`; }).join("")}</div>` : '<div class="empty">Chưa có lần chăm sóc nào (Thị trường / Telesale)</div>';
  };
  function k3render(root, o, r) {
    const set = (sel, h) => { const e = root.querySelector(sel); if (e) e.innerHTML = h; };
    const deny = !o.ok, why = o.note || "Kết nối sau";
    // phần đầu
    set('[data-kp="first"]', o.first ? fmtDate(o.first) : deny ? K3NA : "—");
    set('[data-kp="dt"] .n', deny ? K3NA : esc(fmMoney(o.dt)) + (o.dt ? " đ" : "")); set('[data-kp="dt"] .s', deny ? `<span class="mut">${esc(why)}</span>` : trend(o.grow));
    set('[data-kp="sl"] .n', deny ? K3NA : esc(fmNum(o.sl)) + " tấn"); set('[data-kp="sl"] .s', deny ? "" : `<span class="mut">Đã giao ${esc(fmNum(o.dagiao))} tấn · năm ${o.Y}</span>`);
    set('[data-kp="hd"] .n', deny ? K3NA : String(o.hd)); set('[data-kp="hd"] .s', deny ? "" : `<span class="mut">Năm ${o.Y}${o.dangGiao ? ` · ${o.dangGiao} đang giao` : ""}</span>`);
    set('[data-kp="cs"] .n', o.lastCare ? fmtDate(o.lastCare.t) : '<span class="mut">Chưa có</span>');
    set('[data-kp="cs"] .s', o.lastCare ? `<span class="mut">cách đây ${Math.floor((Date.now() - o.lastCare.t) / DAY)} ngày · ${o.lastCare.k === "tt" ? "Gặp trực tiếp" : esc(o.lastCare.kenh || "Telesale")}</span>` : "");
    // Tổng quan
    const sc = o.score, lv = sc == null ? null : sc >= 70 ? ["ok", "Tốt"] : sc >= 40 ? ["warn", "Cần chú ý"] : ["bad", "Nguy cơ mất khách"];
    const arc = sc == null ? 0 : (sc / 100) * Math.PI * 66;
    const cong = r.v.congno != null && r.v.congno !== "" ? `<div class="big">${esc(typeof r.v.congno === "number" ? Math.round(r.v.congno).toLocaleString("vi-VN") + " đ" : String(r.v.congno))}</div><div class="mut">Theo cột Công nợ hiện tại của khách hàng</div>` : `<div class="big">${K3NA}</div><div class="mut">Base chưa có số công nợ cho khách này</div>`;
    set("[data-k360]", `<div class="k3grid"><div class="k3col">
      <div class="k3card"><h3>Tổng quan khách hàng</h3><div class="k3ov">
        <div class="k3g"><svg viewBox="0 0 160 92" width="150"><path d="M14 84 A66 66 0 0 1 146 84" fill="none" stroke="#e5eaf1" stroke-width="14" stroke-linecap="round"/>${sc ? `<path d="M14 84 A66 66 0 0 1 146 84" fill="none" stroke="${lv[0] === "ok" ? "#1baf7a" : lv[0] === "warn" ? "#eda100" : "#e5484d"}" stroke-width="14" stroke-linecap="round" stroke-dasharray="${arc} 999"/>` : ""}</svg><div class="v">${sc == null ? "—" : `<b>${sc}</b><small>/100</small>`}</div><div class="mut">Điểm chăm sóc</div>${lv ? `<span class="tag ${lv[0]}">${lv[1]}</span>` : `<span class="mut" style="font-size:11px">${esc(why)}</span>`}</div>
        <div class="k3kv"><div><span>Hạng giá trị</span>${K3NA}</div><div><span>Tăng trưởng doanh thu (cùng kỳ)</span>${deny ? K3NA : o.grow == null ? "—" : `<b class="${o.grow >= 0 ? "k3up" : "k3dn"}">${o.grow >= 0 ? "↑" : "↓"} ${Math.abs(o.grow)}%</b>`}</div><div><span>Tần suất mua (12 tháng)</span>${deny ? K3NA : `<b>${fmNum(o.freq)} hợp đồng / tháng</b>`}</div><div><span>Số ngày chưa có hợp đồng mới</span>${deny ? K3NA : `<b>${o.daysNo == null ? "—" : o.daysNo + " ngày"}</b>`}</div><div><span>Số lần chăm sóc 30 ngày qua</span><b>${o.c30} lần</b></div></div>
      </div></div>
      <div class="k3row"><div class="k3card"><h3>Doanh thu &amp; sản lượng theo tháng <span class="mut" style="font-weight:400">· ${o.Y}</span></h3>${deny ? `<div class="empty">${K3NA} <span class="mut">${esc(why)}</span></div>` : `<div class="k3lg"><span><i style="background:#4588bf"></i>Doanh thu</span><span><i style="background:#8fc1ea"></i>Sản lượng</span></div>${k3bar(o.mDt, o.mSl)}`}</div>
      <div class="k3card"><h3>Cơ cấu nhóm hàng <span class="mut" style="font-weight:400">· ${o.Y}</span></h3>${deny ? `<div class="empty">${K3NA}</div>` : o.groups.length ? k3donut(o.groups, o.dt) : '<div class="empty">Chưa có hợp đồng trong năm</div>'}</div></div>
      <div class="k3row"><div class="k3card"><h3>Hợp đồng gần đây <span class="sp"></span>${deny ? "" : '<a href="#" data-k3go="buy">Xem tất cả →</a>'}</h3>${deny ? `<div class="empty">${K3NA} <span class="mut">${esc(why)}</span></div>` : o.rows.length ? k3ctTable(o.rows, 5) : '<div class="empty">Chưa có hợp đồng nào của khách này</div>'}</div>
      <div class="k3card"><h3>Giá trị hợp đồng chưa giao</h3>${deny ? `<div class="big">${K3NA}</div>` : `<div class="big">${esc(fmMoney(o.chuagiao))}${o.chuagiao ? " đ" : ""}</div><div class="mut">${o.slcon ? esc(fmNum(o.slcon)) + " tấn còn lại · " : ""}${o.dangGiao} hợp đồng đang giao</div>`}<h3 style="margin-top:14px">Công nợ hiện tại</h3>${cong}</div></div>
    </div><div class="k3col">
      <div class="k3card"><h3>Lịch sử chăm sóc gần đây <span class="sp"></span><a href="#" data-k3go="hist">Xem tất cả →</a></h3>${k3care(o.care, 4)}</div>
      <div class="k3card"><h3>Gợi ý chăm sóc <span class="sp"></span><span class="tag">Tự động</span></h3>${o.ins.map(([c, i, t, d]) => `<div class="k3ins ${c}"><span>${i}</span><div><b>${esc(t)}</b>${esc(d)}</div></div>`).join("")}</div>
    </div></div>`);
    // Hoạt động mua bán
    const yrs = [...new Set(o.rows.map((x) => x.ngay && new Date(x.ngay).getFullYear()).filter(Boolean))].sort((a, b) => b - a);
    const buy = (yy) => {
      const rs = yy === "all" ? o.rows : o.rows.filter((x) => x.ngay && new Date(x.ngay).getFullYear() === +yy);
      const gt = rs.reduce((s, x) => s + (x.giatri || 0), 0), cg = rs.reduce((s, x) => s + (x.chuagiao || 0), 0), n = new Set(rs.map((x) => x.ma || x.id)).size;
      return `<div class="k3sum"><div class="k3card"><div class="mut">Tổng giá trị hợp đồng</div><div class="big">${esc(fmMoney(gt))}</div></div><div class="k3card"><div class="mut">Đã giao</div><div class="big">${esc(fmMoney(gt - cg))}</div><div class="mut">${esc(fmNum(rs.reduce((s, x) => s + (x.dagiao || 0), 0)))} tấn</div></div><div class="k3card"><div class="mut">Chưa giao</div><div class="big" style="color:var(--warn)">${esc(fmMoney(cg))}</div></div><div class="k3card"><div class="mut">Giá trị TB / hợp đồng</div><div class="big">${n ? esc(fmMoney(gt / n)) : "—"}</div><div class="mut">${n} hợp đồng</div></div></div>` +
        `<div class="k3card"><h3>Danh sách hợp đồng <span class="sp"></span><select class="k3yr">${["all", ...yrs].map((x) => `<option value="${x}"${String(x) === String(yy) ? " selected" : ""}>${x === "all" ? "Tất cả các năm" : "Năm " + x}</option>`).join("")}</select></h3>${rs.length ? k3ctTable(rs, 200) : '<div class="empty">Không có hợp đồng</div>'}</div>`;
    };
    const bsec = root.querySelector("[data-buy]");
    if (bsec) {
      if (deny) bsec.innerHTML = `<div class="empty">${K3NA} <span class="mut">${esc(why)}</span></div>`;
      else { const draw = (yy) => { bsec.innerHTML = buy(yy); const s = bsec.querySelector(".k3yr"); if (s) s.onchange = () => draw(s.value); }; draw(yrs.includes(o.Y) ? o.Y : "all"); }
    }
    // Phân tích
    const cmp = [["Doanh thu", fmMoney(o.dtP), fmMoney(o.dt), pct(o.dt, o.dtP)], ["Sản lượng (tấn)", fmNum(o.slP), fmNum(o.sl), pct(o.sl, o.slP)], ["Số hợp đồng", o.hdP, o.hd, pct(o.hd, o.hdP)]];
    set("[data-ana]", `<div class="k3row"><div class="k3card"><h3>So sánh cùng kỳ năm trước <span class="mut" style="font-weight:400">(01/01 → hôm nay)</span></h3><div class="tw"><table><thead><tr><th>Chỉ số</th><th class="num">${o.Y - 1}</th><th class="num">${o.Y}</th><th class="num">Thay đổi</th></tr></thead><tbody>` +
      (deny ? `<tr><td colspan="4">${K3NA} <span class="mut">${esc(why)}</span></td></tr>` : cmp.map(([a, b, c, p]) => `<tr><td>${a}</td><td class="num">${esc(String(b))}</td><td class="num">${esc(String(c))}</td><td class="num">${p == null ? "—" : `<span class="${p >= 0 ? "k3up" : "k3dn"}">${p >= 0 ? "↑" : "↓"} ${Math.abs(p)}%</span>`}</td></tr>`).join("")) +
      `<tr><td>Lần chăm sóc</td><td class="num">${o.careP}</td><td class="num">${o.careY}</td><td class="num">${pct(o.careY, o.careP) == null ? "—" : `<span class="${o.careY >= o.careP ? "k3up" : "k3dn"}">${o.careY >= o.careP ? "↑" : "↓"} ${Math.abs(pct(o.careY, o.careP))}%</span>`}</td></tr></tbody></table></div></div>` +
      `<div class="k3card"><h3>Cách tính Điểm chăm sóc ${sc == null ? "" : `(${sc}/100)`}</h3>${deny ? `<div class="empty">${K3NA} <span class="mut">Cần số liệu hợp đồng</span></div>` : `<div class="k3kv">${o.parts.map(([a, b]) => `<div><span>${esc(a)}</span><b>${b} / 25</b></div>`).join("")}</div>`}<div class="mut" style="font-size:12px;margin-top:8px">Trên 70: Tốt · 40–70: Cần chú ý · Dưới 40: Nguy cơ mất khách.</div>` +
      `<h3 style="margin-top:14px">Hạng giá trị A/B/C</h3><div>${K3NA} <span class="mut" style="font-size:12px">cần quy định mức doanh thu cho từng hạng</span></div></div></div>`);
    root.querySelectorAll("[data-k3go]").forEach((a) => { a.onclick = (e) => { e.preventDefault(); const sel = a.getAttribute("data-k3go") === "buy" ? "[data-buy]" : "[data-hist]"; const s = root.querySelector(`.dsec${sel}`); const t = s && root.querySelector(`.dtab[data-i="${s.getAttribute("data-i")}"]`); if (t) t.click(); }; });
  }
  // Tải dữ liệu 360 cho khung chi tiết đang mở (gọi khi mở khách và khi bấm các tab 360)
  function loadK360(root) {
    if (!root || root.getAttribute("data-k3")) return;
    const sec = root.querySelector("[data-k360]"); if (!sec) return;
    const id = sec.getAttribute("data-k360"), r = (E.kh && E.kh.rows.find((x) => x.id === id)) || { id, v: {} };
    root.setAttribute("data-k3", "1");
    const wait = skMenu();
    for (const s of root.querySelectorAll("[data-k360],[data-buy],[data-ana]")) s.innerHTML = wait;
    Promise.all([k3get("contracts", id).catch((e) => ({ note: e.message })), k3get("history", id).catch(() => null)]).then(([ct, hs]) => {
      if (!root.isConnected) return;
      k3render(root, k3calc(ct, hs, r), r);
    });
  }
  function loadLegal(sec) {
    if (sec.getAttribute("data-loaded")) return;
    sec.setAttribute("data-loaded", "1");
    sec.innerHTML = skMenu();
    const id = sec.getAttribute("data-legal"), name = sec.getAttribute("data-name");
    const addBtn = canAdd("pn") ? '<button class="btn p sm" type="button" data-addpn>+ Thêm khách hàng pháp nhân</button>' : "";
    const wireAdd = () => { const b = sec.querySelector("[data-addpn]"); if (b) b.onclick = () => openAddPn(id, name, sec); };
    return api(`/api/e/kh/${encodeURIComponent(id)}/legal`).then((d) => {
      if (!d.meta) { sec.innerHTML = `<div class="empty">${esc(d.note || "Không có dữ liệu")}</div>`; return; }
      const head = `<div class="bar sub"><span class="cnt0">${d.rows.length} khách hàng pháp nhân${d.note ? ` · ${esc(d.note)}` : ""}</span><span class="sp"></span>${addBtn}</div>`;
      if (!d.rows.length) { sec.innerHTML = head + `<div class="empty">${esc(d.note || "Chưa có khách hàng pháp nhân")}</div>`; wireAdd(); return; }
      sec.innerHTML = head + `<div class="mut" style="padding:2px 12px">Kích đúp một dòng để xem chi tiết</div>` + withEnt("pn", d.meta, d.rows, (st) => {
        // tab trong chi tiết khách hàng: không hiện điện thoại; cột người tạo = NV tạo phiếu (Mã NV tạo, hiện Họ và tên)
        const cols = d.meta.list.filter((k) => !["sdt", "sdt_n"].includes(k) && fmeta(st, k) && fmeta(st, k).found);
        const lab = (k) => (k === "manv" ? "NV tạo phiếu" : (d.meta.listLabels && d.meta.listLabels[k]) || fmeta(st, k).label);
        return `<div class="tw"><table><thead><tr><th class="num">STT</th>${cols.map((k) => `<th>${esc(lab(k))}</th>`).join("")}</tr></thead><tbody>` +
          d.rows.map((r, i) => `<tr data-id="${esc(r.id)}"><td class="num">${i + 1}</td>${cols.map((k) => `<td>${cellHtml(st, "pn", r, k)}</td>`).join("")}</tr>`).join("") + "</tbody></table></div>";
      });
      sec.querySelectorAll("tr[data-id]").forEach((tr) => { onOpen(tr, () => { const r = d.rows.find((x) => x.id === tr.getAttribute("data-id")); if (r) modal("Khách hàng pháp nhân", withEnt("pn", d.meta, d.rows, () => detailHtml("pn", r, false)), [], true); }); });
      wireAdd();
    }).catch((e) => { sec.removeAttribute("data-loaded"); sec.innerHTML = `<div class="empty">${esc(e.message)}</div>`; });
  }
  /* ---- Chuyển giao từ khách hàng đại diện ---- */
  const hasCg = () => S.boot.modules.some((m) => m.ents && m.ents.includes("cg"));
  // Mở form "Thêm mới chuyển giao" điền sẵn khách hàng đang xem (Tỉnh, NVKD phụ trách app tự lấy theo khách)
  function newCg(r, onSaved) {
    const open = () => {
      openForm("cg", null, { onSaved });
      const f = fmeta(E.cg, "khach"), el = document.querySelector(".ov:last-of-type #ff_khach") || $("ff_khach");
      if (!f || !el) return;
      const id = f.viaLink ? (f.localKh ? r.id : String(r.v.ten || "")) : String(r.v.ten || "");
      el._val = [id]; el._lab = { ...(el._lab || {}), [id]: [r.v.ten, r.v.tinh].filter(Boolean).join(" · ") };
      if (el._paint) el._paint();
    };
    if (E.cg && E.cg.meta) return open();
    api("/api/e/cg?only=meta").then((d) => {
      if (d.missing || !d.meta) return toast("Chưa thấy bảng Chuyển giao khách hàng");
      E.cg = { rows: [], meta: d.meta, next: "", loading: false, F: {}, page: 1, size: autoSize(), sort: d.meta.sort || null, sel: null, compact: false, metaOnly: true };
      open();
    }).catch((e) => toast(e.message));
  }
  // Tab Lịch sử chuyển giao của khách hàng đại diện
  function loadTrf(sec) {
    if (sec.getAttribute("data-loaded")) return;
    sec.setAttribute("data-loaded", "1");
    sec.innerHTML = skMenu();
    const id = sec.getAttribute("data-trf"), kr = (E.kh && E.kh.rows.find((x) => x.id === id)) || { id, v: {} };
    return api(`/api/e/kh/${encodeURIComponent(id)}/transfers`).then((d) => {
      const addBtn = canAdd("cg") && !kr.v.thuhoi ? '<button class="btn p sm" type="button" data-mkcg2>⇄ Làm phiếu chuyển giao</button>' : "";
      const wire = () => { const b = sec.querySelector("[data-mkcg2]"); if (b) b.onclick = () => newCg(kr, () => { sec.removeAttribute("data-loaded"); loadTrf(sec); }); };
      if (!d.meta) { sec.innerHTML = `<div class="empty">${esc(d.note || "Không có dữ liệu")}</div>`; return; }
      const head = `<div class="bar sub"><span class="cnt0">${d.rows.length} lần chuyển giao</span><span class="sp"></span>${addBtn}</div>`;
      if (!d.rows.length) { sec.innerHTML = head + '<div class="empty">Khách hàng này chưa có phiếu chuyển giao nào</div>'; wire(); return; }
      sec.innerHTML = head + '<div class="mut" style="padding:2px 12px">Kích đúp một dòng để xem chi tiết</div>' + withEnt("cg", d.meta, d.rows, (st) => {
        const alt = d.meta.listAlt || {}, fd = (k) => fmeta(st, k) && fmeta(st, k).found;
        const cols = [...new Set(["ngayduyet", "loai", "nvcu", "nvbg", "lydo", "trangthai", "manv"].map((k) => fd(k) ? k : (alt[k] && fd(alt[k]) ? alt[k] : null)).filter(Boolean))];
        const lab = (k) => (d.meta.listLabels && d.meta.listLabels[k]) || fmeta(st, k).label;
        return `<div class="tw"><table><thead><tr><th class="num">STT</th>${cols.map((k) => `<th>${esc(lab(k))}</th>`).join("")}</tr></thead><tbody>` +
          d.rows.map((r, i) => `<tr data-id="${esc(r.id)}"><td class="num">${i + 1}</td>${cols.map((k) => `<td>${cellHtml(st, "cg", r, k)}</td>`).join("")}</tr>`).join("") + "</tbody></table></div>";
      });
      sec.querySelectorAll("tr[data-id]").forEach((tr) => { onOpen(tr, () => { const r = d.rows.find((x) => x.id === tr.getAttribute("data-id")); if (r) modal("Chuyển giao khách hàng", withEnt("cg", d.meta, d.rows, () => detailHtml("cg", r, false)), [], true); }); });
      wire();
    }).catch((e) => { sec.removeAttribute("data-loaded"); sec.innerHTML = `<div class="empty">${esc(e.message)}</div>`; });
  }
  // Tab Lịch sử liên hệ của khách hàng đại diện: gộp phiếu Thị trường (thu thập) và Telesale, mới nhất lên trên
  function loadHist(sec) {
    if (sec.getAttribute("data-loaded")) return;
    sec.setAttribute("data-loaded", "1");
    sec.innerHTML = skMenu();
    return k3get("history", sec.getAttribute("data-hist")).then((d) => {
      // Nhân viên = NV tạo phiếu (cột "Mã NV tạo"; phiếu cũ chưa có thì theo người nhập / người gọi).
      // Nội dung: Thị trường = cột "Thông tin thu thập", Telesale = "Nội dung trao đổi". Cột Kế hoạch: Thị trường = kế hoạch thị trường, Telesale = lịch hẹn công việc tiếp theo
      const SRC = { ttin: { lab: "Thị trường", cls: "ok", who: (v) => v.manv || v.nguoitao || v.nv || v.nguoinhap, what: (v) => v.thongtin || v.giatt || v.tinhhinh || v.ghichu, plan: (v) => String(v.kehoach || "").split(/,\s*/).filter(Boolean).join(", ") },
        tele: { lab: "Telesale", cls: "", who: (v) => v.manv || v.nguoilh, what: (v) => v.noidung, plan: (v) => [typeof v.hengoilai === "number" ? "Hẹn " + fmtDate(v.hengoilai) : "", v.congviec].filter(Boolean).join(" · ") } };
      const all = [];
      for (const k of Object.keys(SRC)) if (d[k]) for (const r of d[k].rows) all.push({ k, r });
      const tOf = (x) => (x.k === "ttin" ? toMs(x.r.v.vao) : 0) || toMs(x.r.v.ngay) || 0;
      all.sort((a, b) => tOf(b) - tOf(a));
      const n = (k) => all.filter((x) => x.k === k).length;
      const lastT = all.find((x) => tOf(x));
      const head = `<div class="bar sub"><span class="cnt0">${n("ttin")} lần thị trường · ${n("tele")} lần telesale${lastT ? " · lần cuối " + fmtDate(tOf(lastT)) + " (" + Math.max(0, Math.floor((Date.now() - tOf(lastT)) / 864e5)) + " ngày trước)" : ""}</span><span class="sp"></span>${canAdd("tele") && d.tele ? `<button class="btn p sm" type="button" data-qlog="${esc((E.kh && E.kh.rows.find((x) => x.id === sec.getAttribute("data-hist")) || { v: {} }).v.ten || "")}">✍ Ghi trao đổi Telesale</button>` : ""}</div>`;
      if (!all.length) { sec.innerHTML = head + '<div class="empty">Chưa có lần liên hệ nào (Thị trường / Telesale) với khách hàng này</div>'; return; }
      // Báo cáo số lần chăm sóc: tổng, theo loại, 30 ngày qua, năm nay / năm trước, theo nhân viên tạo phiếu
      const now = Date.now(), Y = new Date().getFullYear(), y0 = new Date(Y, 0, 1).getTime(), py0 = new Date(Y - 1, 0, 1).getTime();
      const cnt = (f) => all.filter(f).length;
      const dash = statCards([["Tổng số lần chăm sóc", all.length], ["Thị trường", n("ttin")], ["Telesale", n("tele")], ["30 ngày qua", cnt((x) => tOf(x) >= now - 30 * DAY)], [`Năm ${Y}`, cnt((x) => tOf(x) >= y0)], [`Năm ${Y - 1}`, cnt((x) => tOf(x) >= py0 && tOf(x) < y0)]]);
      const cut = (s) => { s = String(s || ""); return s.length > 160 ? s.slice(0, 160) + "…" : s; };
      sec.innerHTML = head + dash + '<div class="mut" style="padding:2px 12px">Kích đúp (điện thoại: chạm) một dòng để xem chi tiết</div><div class="tw hist"><table><thead><tr><th>Ngày</th><th>Loại</th><th>NV tạo phiếu</th><th>Thông tin thu thập / Nội dung trao đổi</th><th>Kế hoạch</th></tr></thead><tbody>' +
        all.map((x, i) => { const s = SRC[x.k], v = x.r.v, w = s.who(v), t = tOf(x); return `<tr data-h="${i}"><td data-l="Ngày">${t ? fmtDate(t) : "—"}</td><td data-l="Loại"><span class="tag ${s.cls}">${s.lab}</span></td><td data-l="NV tạo phiếu">${w ? names(w).map(person).join("") : ""}</td><td data-l="${x.k === "ttin" ? "Thông tin thu thập" : "Nội dung trao đổi"}">${esc(cut(s.what(v)))}</td><td data-l="Kế hoạch">${esc(s.plan(v))}</td></tr>`; }).join("") + "</tbody></table></div>";
      sec.querySelectorAll("tr[data-h]").forEach((tr) => { onOpen(tr, () => { const x = all[+tr.getAttribute("data-h")]; modal(SRC[x.k].lab, withEnt(x.k, d[x.k].meta, d[x.k].rows, () => detailHtml(x.k, x.r, false)), [], true); }); });
    }).catch((e) => { sec.removeAttribute("data-loaded"); sec.innerHTML = `<div class="empty">${esc(e.message)}</div>`; });
  }
  function openAddPn(khId, khName, sec) {
    const go = () => openForm("pn", null, { prefill: { dd: [{ id: khId, label: khName }] }, onSaved: () => { sec.removeAttribute("data-loaded"); loadLegal(sec); } });
    if (E.pn && E.pn.meta) return go();
    api("/api/e/pn?only=meta").then((d) => {
      if (d.missing || !d.meta) return toast("Chưa thấy bảng khách hàng pháp nhân");
      E.pn = { rows: [], meta: d.meta, next: "", loading: false, F: {}, page: 1, size: 50, sort: d.meta.sort || null, sel: null, compact: false, year: d.meta.year, metaOnly: true };
      go();
    }).catch((e) => toast(e.message));
  }  // Tab Thông tin thu thập của kế hoạch: tải khi bấm tab, bấm một dòng để xem chi tiết
  function loadCollect(sec) {
    if (sec.getAttribute("data-loaded")) return;
    sec.setAttribute("data-loaded", "1");
    sec.innerHTML = skMenu();
    return getCollect(sec.getAttribute("data-collect")).then((d) => {
      if (!d.meta || !d.rows.length) { sec.innerHTML = `<div class="empty">${esc(d.note || "Chưa có thông tin thu thập cho kế hoạch này")}</div>`; return; }
      const withTtin = (fn) => { const old = E.ttin; E.ttin = { meta: d.meta, rows: d.rows }; try { return fn(E.ttin); } finally { E.ttin = old; } };
      const sorted = d.rows.slice().sort((a, b) => (b.v.ngay || 0) - (a.v.ngay || 0));
      sec.innerHTML = withTtin((st) => {
        const cols = d.meta.list.filter((k) => k !== "kehoach" && fmeta(st, k) && fmeta(st, k).found);
        const dur = (r) => (typeof r.v.vao === "number" && typeof r.v.ra === "number" && r.v.ra > r.v.vao ? r.v.ra - r.v.vao : 0);
        const ft = (ms) => { const m = Math.round(ms / 6e4); return m >= 60 ? Math.floor(m / 60) + " giờ " + (m % 60 ? (m % 60) + " phút" : "") : m + " phút"; };
        const timed = sorted.filter((r) => dur(r) > 0), total = timed.reduce((s, r) => s + dur(r), 0);
        const by = new Map(); for (const r of timed) { const n = r.v.khach || "(chưa rõ khách)"; const o = by.get(n) || { n: 0, t: 0 }; o.n++; o.t += dur(r); by.set(n, o); }
        const sum = `<div class="dursum"><div><span>Tổng thời gian làm việc với khách</span><b>${timed.length ? esc(ft(total)) : "—"}</b></div><div><span>Số lượt có giờ vào–ra</span><b>${timed.length} / ${sorted.length}</b></div><div><span>Trung bình mỗi lượt</span><b>${timed.length ? esc(ft(total / timed.length)) : "—"}</b></div></div>` +
          (by.size ? `<details class="durby"><summary>Theo từng khách hàng</summary>${[...by].sort((a, b) => b[1].t - a[1].t).map(([n, o]) => `<div class="pit"><b>${esc(n)}</b><span class="mut">${o.n} lượt</span><span class="sp"></span><b>${esc(ft(o.t))}</b></div>`).join("")}</details>` : "");
        return sum + `<div class="tw"><table><thead><tr>${cols.map((k) => `<th>${esc(d.meta.listLabels[k] || fmeta(st, k).label)}</th>`).join("")}<th>Thời gian ở khách</th></tr></thead><tbody>` +
          sorted.map((r) => `<tr data-id="${esc(r.id)}">${cols.map((k) => `<td>${cellHtml(st, "ttin", r, k)}</td>`).join("")}<td>${dur(r) ? esc(ft(dur(r))) : "—"}</td></tr>`).join("") + "</tbody></table></div>";
      });
      sec.querySelectorAll("tr[data-id]").forEach((tr) => { onOpen(tr, () => { const r = d.rows.find((x) => x.id === tr.getAttribute("data-id")); if (r) modal("Thông tin thu thập", withTtin(() => detailHtml("ttin", r, false)), [], true); }); });
    }).catch((e) => { sec.removeAttribute("data-loaded"); sec.innerHTML = `<div class="empty">${esc(e.message)}</div>`; });
  }
  // Kéo cạnh trái trang chi tiết (bên phải) để đổi độ rộng, nhớ cho lần sau; kích đúp cạnh = rộng hết màn hình / về mặc định
  (() => {
    const g = document.createElement("div"); g.id = "detgrip"; g.title = "Kéo để đổi độ rộng · Kích đúp: rộng hết màn hình / thu về mặc định";
    document.body.appendChild(g);
    const root = document.documentElement;
    let cur = +localStorage.getItem("crm_detw") || 0;
    const set = (w, keep) => { cur = w; if (w) root.style.setProperty("--detw", `min(${w}px,100%)`); else root.style.removeProperty("--detw"); if (keep) { if (w) localStorage.setItem("crm_detw", w); else localStorage.removeItem("crm_detw"); } };
    if (cur) set(cur);
    g.addEventListener("pointerdown", (e) => {
      e.preventDefault(); e.stopPropagation(); g.setPointerCapture(e.pointerId); g.classList.add("on"); document.body.classList.add("detdrag");
      const vw = () => root.clientWidth || innerWidth;
      const mv = (ev) => set(Math.round(Math.max(420, Math.min(vw(), vw() - ev.clientX))));
      const up = () => { g.classList.remove("on"); document.body.classList.remove("detdrag"); g.removeEventListener("pointermove", mv); g.removeEventListener("pointerup", up); g.removeEventListener("pointercancel", up); set(cur, true); };
      g.addEventListener("pointermove", mv); g.addEventListener("pointerup", up); g.addEventListener("pointercancel", up);
    });
    g.addEventListener("dblclick", (e) => { e.stopPropagation(); const W = root.clientWidth || innerWidth; set(cur && cur >= W - 4 ? 0 : W, true); });
  })();
  /* ---- Telesale: gọi điện / Zalo / hàng đợi gọi ---- */
  // Chuẩn hóa số: bỏ ký tự lạ, +84/84 → 0 (zalo.me và tel: đều nhận dạng 0xxxxxxxxx)
  const telNorm = (s) => { let d = String(s || "").replace(/[^\d+]/g, ""); if (d.startsWith("+84")) d = "0" + d.slice(3); else if (/^84\d{9,10}$/.test(d)) d = "0" + d.slice(2); return d.replace(/\D/g, ""); };
  function khByName(name) { const st = E.kh, n = nz(name || "").trim(); if (!st || !st.rows || !n) return null; return st.rows.find((r) => nz(r.v.ten || "").trim() === n) || null; }
  // Số điện thoại lấy từ khách hàng đại diện: Điện thoại mua hàng (người phụ trách mua) trước, SĐT chủ DN sau
  function phonesOf(kh) {
    if (!kh) return [];
    const out = [], seen = new Set();
    const add = (who, buyer, raw) => String(raw || "").split(/[,;/\n]|\s-\s/).forEach((p) => { const t = telNorm(p); if (t.length >= 8 && !seen.has(t)) { seen.add(t); out.push({ who, buyer, tel: t }); } });
    add(kh.v.phutrachmua ? "Mua hàng: " + kh.v.phutrachmua : "Mua hàng", kh.v.phutrachmua || "", kh.v.dtmua);
    add("Chủ DN", "", kh.v.sdtdn);
    return out;
  }
  function contactBtns(kh, khName) {
    const ph = phonesOf(kh);
    if (!ph.length) return `<span class="mut">${kh ? "Khách hàng chưa có số điện thoại" : "Không thấy khách hàng này trong danh sách khách hàng của bạn"}</span>`;
    const da = (p, ch) => `data-ch="${ch}" data-kh="${esc(khName || "")}" data-buyer="${esc(p.buyer)}"`;
    return ph.map((p) => `<span class="cbx"><span class="cwho">${esc(p.who)}<b>${esc(p.tel)}</b></span><a class="btn ok sm" href="tel:${p.tel}" ${da(p, "Gọi")}>📞 Gọi</a><a class="btn sm zl" href="https://zalo.me/${p.tel}" target="_blank" rel="noopener" ${da(p, "Zalo")}>Zalo</a></span>`).join("");
  }
  // Tải danh sách khách hàng ở nền (để lấy số điện thoại)
  function ensureKh() {
    if (E.kh && E.kh.rows && E.kh.rows.length && !E.kh.metaOnly) return Promise.resolve(true);
    if (!S.boot.modules.some((m) => m.key === "khdaidien")) return Promise.resolve(false);
    if (!E.kh || E.kh.err || E.kh.metaOnly) entLoad("kh", false);
    return new Promise((ok) => { let n = 0; const t = setInterval(() => { const st = E.kh; if ((st && (st.rows.length || st.err || st.missing || !st.loading)) || ++n > 150) { clearInterval(t); ok(!!(st && st.rows.length)); } }, 200); });
  }
  function ensureTeleMeta() {
    if (E.tele && E.tele.meta) return Promise.resolve(true);
    return api("/api/e/tele?only=meta").then((d) => {
      if (d.missing || !d.meta) { toast("Chưa thấy bảng Telesale"); return false; }
      if (!E.tele || !E.tele.meta) E.tele = { rows: [], meta: d.meta, next: "", loading: false, F: {}, page: 1, size: autoSize(), sort: d.meta.sort || null, sel: null, compact: false, metaOnly: true };
      return true;
    }).catch((e) => { toast(e.message); return false; });
  }
  // Mở form ghi kết quả, điền sẵn khách hàng, người mua, kênh
  function openQuick(khName, buyer, kenh, t0) {
    if (!canAdd("tele")) return;
    ensureTeleMeta().then((ok) => ok && openForm("tele", null, { tele: { khName, buyer, kenh, t0 } }));
  }
  function teleFill(ov, st, t) {
    const set = (k, name, rowId) => {
      const el = ov.querySelector("#ff_" + k), fm = fmeta(st, k);
      if (!el || !fm || !name) return;
      if (el.classList.contains("remote")) { const id = fm.viaLink ? rowId : name; if (!id) return; el._val = [id]; el._lab[id] = name; el._paint(); }
      else if (el.tagName === "SELECT") { const o = [...el.options].find((x) => nz(x.value) === nz(name)); if (o) el.value = o.value; }
      else if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") el.value = name;
    };
    const kh = khByName(t.khName);
    set("khach", t.khName, kh && kh.id);
    set("nguoimua", t.buyer, null);
    set("kenh", t.kenh, null);
    const kq = ov.querySelector("#ff_ketqua"); if (kq && kq.focus) setTimeout(() => kq.focus(), 50);
  }
  // Bấm Gọi / Zalo: vẫn mở cuộc gọi / Zalo như bình thường, đồng thời mở form ghi kết quả
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest("[data-ch]");
    if (a) {
      const kh = a.getAttribute("data-kh"), b = a.getAttribute("data-buyer"), ch = a.getAttribute("data-ch"), t0 = Date.now();
      // nút nằm trong form Telesale đang mở: không mở form mới, chỉ bắt đầu tính giờ lại + điền kênh, người mua
      const ov = a.closest(".ov");
      if (ov && ov.querySelector("#ff_khach")) {
        S.teleT0 = t0;
        const st = E.tele; if (st && st.meta) teleFill(ov, st, { khName: "", buyer: b, kenh: ch });
        const s = ov.querySelector("[data-t0]"); if (s) s.textContent = "Bắt đầu tính giờ: " + hm(t0);
        return;
      }
      setTimeout(() => openQuick(kh, b, ch, t0), 400); return;
    }
    const q = e.target.closest && e.target.closest("[data-qlog]");
    if (q) { e.preventDefault(); const n = q.getAttribute("data-qlog"); const kh = khByName(n); openQuick(n, q.getAttribute("data-buyer") || (kh && kh.v.phutrachmua) || "", ""); }
  });

  // Hàng đợi gọi hôm nay: hẹn gọi lại đến hạn, khách tiềm năng lâu chưa trao đổi, khách mình phụ trách chưa gọi lần nào
  function viewQueue() {
    const host = $("ev"); if (!host) return;
    S.curEnt = "goi";
    const t = E.tele;
    if (!t || t.metaOnly || t.err || (!t.rows.length && t.loading)) {
      host.innerHTML = skList();
      if (!t || t.metaOnly || t.err) entLoad("tele", false);
      ensureKh();
      clearInterval(S.qT);
      S.qT = setInterval(() => { if (S.curEnt !== "goi" || !$("ev")) return clearInterval(S.qT); const x = E.tele; if (x && (x.missing || x.err || x.rows.length || !x.loading)) { clearInterval(S.qT); viewQueue(); } }, 400);
      return;
    }
    if (t.missing) { host.innerHTML = `<div class="card"><div class="empty">${esc(String(t.missing).replace(/<[^>]+>/g, " "))}</div></div>`; return; }
    if (!E.kh || (!E.kh.rows.length && E.kh.loading)) ensureKh().then(() => { if (S.curEnt === "goi") viewQueue(); });
    const now = Date.now(), end = new Date(); end.setHours(23, 59, 59, 999);
    const me = nz(S.boot.user.name || "").trim(), DAY = 864e5;
    const last = new Map();
    for (const r of t.rows) { const n = nz(r.v.khach || "").trim(); if (!n) continue; const o = last.get(n); if (!o || (r.v.ngay || 0) > (o.v.ngay || 0)) last.set(n, r); }
    const g1 = [], g2 = [], g3 = [];
    for (const r of last.values()) {
      const h = r.v.hengoilai, tn = nz(r.v.tiemnang || "");
      if (typeof h === "number" && h <= end.getTime()) g1.push(r);
      else if (/tiem nang/.test(tn) && !/khong/.test(tn) && (r.v.ngay || 0) < now - 30 * DAY) g2.push(r);
    }
    g1.sort((a, b) => a.v.hengoilai - b.v.hengoilai); g2.sort((a, b) => (a.v.ngay || 0) - (b.v.ngay || 0));
    for (const k of (E.kh && E.kh.rows) || []) { const n = nz(k.v.ten || "").trim(); if (n && !last.has(n) && me && nz(k.v.nvkd || "").includes(me)) g3.push(k); }
    const Q = S.q = S.q || { s: "", more: {} };
    const days = (ms) => Math.floor((end.getTime() - ms) / DAY);
    const card = (name, info, cls) => { const kh = khByName(name); return `<div class="qc ${cls || ""}"><div class="qh"><b>${esc(name)}</b>${kh && kh.v.tinh ? `<span class="tag">${esc(kh.v.tinh)}</span>` : ""}</div>${info ? `<div class="qi">${info}</div>` : ""}<div class="qb">${contactBtns(kh, name)}${canAdd("tele") ? `<button class="btn p sm" type="button" data-qlog="${esc(name)}">✍ Ghi kết quả</button>` : ""}</div></div>`; };
    const lastInfo = (r) => [r.v.ngay ? "Lần cuối " + fmtDate(r.v.ngay) : "", r.v.ketqua ? esc(r.v.ketqua) : "", r.v.tiemnang ? esc(r.v.tiemnang) : "", r.v.nguoimua ? "Người mua: " + esc(r.v.nguoimua) : ""].filter(Boolean).join(" · ") + (r.v.congviec ? `<div><b>Việc tiếp theo:</b> ${esc(r.v.congviec)}</div>` : "") + (r.v.noidung ? `<div class="mut">${esc(String(r.v.noidung).slice(0, 140))}</div>` : "");
    const match = (n) => !Q.s || nz(n).includes(nz(Q.s));
    const sec = (id, title, list, cls, html) => {
      const f = list.filter((x) => match(x.v.khach || x.v.ten || "")), lim = Q.more[id] ? 500 : 20;
      return `<div class="card qsec"><div class="sec">${esc(title)} <span class="tag ${cls}">${f.length}</span></div>` + (f.length ? f.slice(0, lim).map(html).join("") + (f.length > lim ? `<button class="btn sm qmore" type="button" data-more="${id}">Xem thêm ${f.length - lim}</button>` : "") : '<div class="empty">Không có</div>') + "</div>";
    };
    host.innerHTML = `<div class="ebar"><div class="stats"><div class="card stat sm"><div class="l">Hẹn trao đổi đến hạn</div><div class="n">${g1.length}</div></div><div class="card stat sm"><div class="l">Tiềm năng &gt; 30 ngày chưa gọi</div><div class="n">${g2.length}</div></div><div class="card stat sm"><div class="l">KH của bạn chưa gọi lần nào</div><div class="n">${g3.length}</div></div></div></div>` +
      `<div class="card"><div class="bar sub"><input id="qs" type="search" placeholder="Tìm khách hàng…" value="${esc(Q.s)}" style="flex:1;min-width:0;border:1px solid var(--line);border-radius:8px;padding:6px 10px"><button class="btn sm" id="qrf" type="button">${ic("refresh")} Làm mới</button></div></div><div id="qls">` +
      sec("g1", "Hẹn trao đổi hôm nay / quá hạn", g1, "warn", (r) => { const d = days(r.v.hengoilai); return card(r.v.khach, `<b class="${d > 0 ? "late" : ""}">Hẹn ${fmtDate(r.v.hengoilai)}${d > 0 ? ` · trễ ${d} ngày` : " · hôm nay"}</b> · ` + lastInfo(r), d > 0 ? "late" : "due"); }) +
      sec("g2", "Khách tiềm năng lâu chưa trao đổi (trên 30 ngày)", g2, "", (r) => card(r.v.khach, lastInfo(r))) +
      sec("g3", "Khách bạn phụ trách chưa trao đổi lần nào", g3, "ok", (k) => card(k.v.ten, k.v.phutrachmua ? "Người mua: " + esc(k.v.phutrachmua) : "")) + "</div>";
    const qs = $("qs"); qs.oninput = () => { Q.s = qs.value; const p = qs.selectionStart; viewQueue(); const n = $("qs"); if (n) { n.focus(); n.setSelectionRange(p, p); } };
    $("qrf").onclick = () => { entLoad("tele", true); viewQueue(); };
    host.querySelectorAll("[data-more]").forEach((b) => { b.onclick = () => { Q.more[b.getAttribute("data-more")] = true; viewQueue(); }; });
  }

  // Thời gian Telesale theo nhân viên: đo từ lúc bấm Gọi/Zalo (hoặc mở form) đến lúc Lưu; lần ghi chưa đo được tính ước 5 phút
  const TG_EST = 5;
  const fmtMin = (m) => { m = Math.round(m); return m >= 60 ? Math.floor(m / 60) + " giờ" + (m % 60 ? " " + (m % 60) + " phút" : "") : m + " phút"; };
  function viewTeleTime() {
    const host = $("ev"); if (!host) return;
    S.curEnt = "tg";
    const t = E.tele;
    if (!t || t.metaOnly || t.err || (!t.rows.length && t.loading)) {
      host.innerHTML = skList();
      if (!t || t.metaOnly || t.err) entLoad("tele", false);
      clearInterval(S.qT);
      S.qT = setInterval(() => { if (S.curEnt !== "tg" || !$("ev")) return clearInterval(S.qT); const x = E.tele; if (x && (x.missing || x.err || x.rows.length || !x.loading)) { clearInterval(S.qT); viewTeleTime(); } }, 400);
      return;
    }
    if (!S.staff) ensureStaff().then(() => { if (S.curEnt === "tg") viewTeleTime(); }); // có hồ sơ nhân sự thì hiện thêm nhóm KD cạnh tên
    const P = S.tg = S.tg || { per: "week", from: "", to: "", open: "" };
    const DAY = 864e5, day0 = (ms) => { const x = new Date(ms); x.setHours(0, 0, 0, 0); return x.getTime(); }, now = Date.now();
    let a = day0(now), b = day0(now) + DAY - 1;
    if (P.per === "week") { const d = new Date(a); a -= ((d.getDay() + 6) % 7) * DAY; }
    else if (P.per === "month") { const d = new Date(a); a = new Date(d.getFullYear(), d.getMonth(), 1).getTime(); }
    else if (P.per === "custom") { if (P.from) a = new Date(P.from + "T00:00:00").getTime(); if (P.to) b = new Date(P.to + "T23:59:59").getTime(); }
    const when = (r) => (typeof r.v.batdau === "number" ? r.v.batdau : r.v.ngay);
    const mins = (r) => typeof r.v.thoiluong === "number" ? r.v.thoiluong : (typeof r.v.batdau === "number" && typeof r.v.ketthuc === "number" && r.v.ketthuc > r.v.batdau ? Math.min(60, (r.v.ketthuc - r.v.batdau) / 6e4) : null);
    const rows = t.rows.filter((r) => { const w = when(r); return typeof w === "number" && w >= a && w <= b; });
    const G = new Map();
    for (const r of rows) {
      const nv = String(r.v.nguoilh || "(chưa rõ)").split(/,\s*|;/)[0].trim() || "(chưa rõ)";
      const g = G.get(nv) || { nv, nhom: teleNhom(r), n: 0, kh: new Set(), meas: 0, nMeas: 0, est: 0, ok: 0, bg: 0, hen: 0, days: new Map(), list: [] };
      const m = mins(r), use = m == null ? TG_EST : m, dk = day0(when(r));
      g.n++; if (r.v.khach) g.kh.add(nz(r.v.khach)); if (m == null) g.est++; else { g.meas += m; g.nMeas++; }
      const kq = nz(r.v.ketqua || ""); if (/nghe may/.test(kq) && !/khong/.test(kq)) g.ok++; if (/bao gia/.test(kq)) g.bg++; if (/hen/.test(kq)) g.hen++;
      g.days.set(dk, (g.days.get(dk) || 0) + use); g.list.push({ r, m });
      G.set(nv, g);
    }
    const emps = [...G.values()].map((g) => ({ ...g, tot: g.meas + g.est * TG_EST })).sort((x, y) => y.tot - x.tot);
    const all = emps.reduce((s, g) => s + g.tot, 0), calls = rows.length, maxT = Math.max(1, ...emps.map((g) => g.tot));
    const nDays = Math.max(1, Math.round((Math.min(b, day0(now) + DAY - 1) - a) / DAY));
    const workDays = (() => { let n = 0; for (let x = a; x <= Math.min(b, now); x += DAY) { const wd = new Date(x).getDay(); if (wd !== 0) n++; } return Math.max(1, n); })();
    const PER = [["today", "Hôm nay"], ["week", "Tuần này"], ["month", "Tháng này"], ["custom", "Tùy chọn"]];
    const detail = (g) => `<div class="tw hist"><table><thead><tr><th>Lúc</th><th>Khách hàng</th><th>Kênh</th><th>Kết quả</th><th>Thời gian</th></tr></thead><tbody>${g.list.sort((x, y) => when(y.r) - when(x.r)).slice(0, 100).map(({ r, m }) => `<tr><td>${fmtDT(when(r))}</td><td>${esc(r.v.khach || "")}</td><td>${esc(r.v.kenh || "")}</td><td>${esc(r.v.ketqua || "")}</td><td>${m == null ? `<i class="mut">~${TG_EST} phút (ước)</i>` : esc(fmtMin(Math.max(1, m)))}</td></tr>`).join("")}</tbody></table></div>`;
    const pl = (PER.find(([k]) => k === P.per) || [])[1], dt = `${new Date(a).toLocaleDateString("vi-VN")} – ${new Date(Math.min(b, now)).toLocaleDateString("vi-VN")}`;
    host.innerHTML = `<div class="card"><div class="bar sub tgper fbar">${fBox("per", `${PER.map(([k, l]) => `<button class="btn sm${P.per === k ? " p" : ""}" type="button" data-per="${k}">${l}</button>`).join("")}${P.per === "custom" ? `<span class="rg"><input type="date" id="tgf" value="${esc(P.from)}"><input type="date" id="tgt" value="${esc(P.to)}"></span>` : ""}`)}<span class="sp"></span><span class="mut fhide" style="font-size:12px">${dt}</span>${fSum([pl, dt])}${fBtn("per")}</div></div>` +
      `<div class="ebar"><div class="stats"><div class="card stat sm"><div class="l">Tổng thời gian Telesale</div><div class="n">${fmtMin(all)}</div></div><div class="card stat sm"><div class="l">Số lần trao đổi</div><div class="n">${calls}</div></div><div class="card stat sm"><div class="l">Trung bình mỗi lần</div><div class="n">${calls ? fmtMin(all / calls) : "—"}</div></div><div class="card stat sm"><div class="l">Trung bình mỗi người / ngày làm việc</div><div class="n">${emps.length ? fmtMin(all / emps.length / workDays) : "—"}</div></div></div></div>` +
      `<div class="card qsec"><div class="sec">Theo nhân viên <span class="tag">${emps.length}</span><span class="sp"></span><span class="mut" style="font-weight:400;font-size:12px">Bấm một người để xem theo ngày</span></div>` +
      (emps.length ? emps.map((g) => `<div class="qc tgrow${P.open === g.nv ? " on" : ""}" data-nv="${esc(g.nv)}"><div class="qh">${person(g.nv)}${g.nhom ? `<span class="tag">${esc(g.nhom)}</span>` : ""}<span class="sp"></span><b class="tgtot">${fmtMin(g.tot)}</b></div><div class="tgbar"><i style="width:${Math.round((g.tot / maxT) * 100)}%"></i></div><div class="qi">${g.n} lần · ${g.kh.size} khách hàng · TB ${fmtMin(g.tot / g.n)}/lần · ${fmtMin(g.tot / workDays)}/ngày làm việc${g.est ? ` · <span title="Lần ghi không có giờ bắt đầu/kết thúc, tính ước ${TG_EST} phút">${g.est} lần ước tính</span>` : ""} · nghe máy ${g.ok} · báo giá ${g.bg} · hẹn ${g.hen}</div>${P.open === g.nv ? `<div class="tgdet">${detail(g)}</div>` : ""}</div>`).join("") : '<div class="empty">Không có lần trao đổi nào trong khoảng thời gian này</div>') + "</div>" +
      `<div class="mut anote" style="font-size:12px;padding:8px 2px">Thời gian mỗi lần = từ lúc bấm Gọi/Zalo (hoặc mở form ghi) đến lúc bấm Lưu, tối đa 60 phút. Lần ghi cũ chưa có giờ được tính ước ${TG_EST} phút.</div>`;
    host.querySelectorAll("[data-per]").forEach((x) => { x.onclick = () => { P.per = x.getAttribute("data-per"); viewTeleTime(); }; });
    const f = $("tgf"), to = $("tgt"); if (f) f.onchange = () => { P.from = f.value; viewTeleTime(); }; if (to) to.onchange = () => { P.to = to.value; viewTeleTime(); };
    host.querySelectorAll(".tgrow").forEach((x) => { x.onclick = (e) => { if (e.target.closest(".tgdet")) return; const n = x.getAttribute("data-nv"); P.open = P.open === n ? "" : n; viewTeleTime(); }; });
  }

  /* ---- Báo cáo: tiện ích dùng chung ---- */
  // Chờ các bảng cần cho báo cáo tải xong; tải xong bảng nào thì entLoad tự gọi lại S.redraw.fn
  // early: hiện ngay bản lưu trong máy / trang dữ liệu đầu tiên rồi cập nhật tiếp (trang nào hiểu được dữ liệu chưa đủ mới dùng)
  function waitEnts(keys, tag, fn, early) {
    const host = $("ev"); if (!host) return false;
    S.curEnt = tag; S.redraw = { tag, keys, fn, early };
    const ready = (k) => { const t = E[k]; return t && !t.metaOnly && !t.err && (t.rows.length || !t.loading || t.missing); };
    if (keys.every(ready)) return true;
    host.innerHTML = skList();
    keys.forEach((k) => { const t = E[k]; if (!t || t.metaOnly || t.err) entLoad(k, false); });
    return false;
  }
  const DAY = 864e5, day0 = (ms) => { const x = new Date(ms); x.setHours(0, 0, 0, 0); return x.getTime(); };
  const toMs = (v) => (typeof v === "number" ? v : v ? (Date.parse(String(v).replace(/\//g, "-")) || null) : null);
  const names = (s) => [...new Set(String(s || "").split(/,\s*|;\s*|\n/).map((x) => x.trim()).filter(Boolean))];
  // Khoảng thời gian: Hôm nay / Tuần / Tháng / Năm / Tùy chọn
  function perRange(P) {
    const now = Date.now();
    let a = day0(now), b = day0(now) + DAY - 1;
    if (P.per === "week") { const d = new Date(a); a -= ((d.getDay() + 6) % 7) * DAY; }
    else if (P.per === "month") { const d = new Date(a); a = new Date(d.getFullYear(), d.getMonth(), 1).getTime(); }
    else if (P.per === "year") a = new Date(new Date(a).getFullYear(), 0, 1).getTime();
    else if (P.per === "custom") { if (P.from) a = new Date(P.from + "T00:00:00").getTime(); if (P.to) b = new Date(P.to + "T23:59:59").getTime(); }
    let wd = 0; for (let x = a; x <= Math.min(b, now); x += DAY) if (new Date(x).getDay() !== 0) wd++;
    return { a, b, wd: Math.max(1, wd) };
  }
  function perBar(P, redraw, extra) {
    const PER = [["today", "Hôm nay"], ["week", "Tuần này"], ["month", "Tháng này"], ["year", "Năm nay"], ["custom", "Tùy chọn"]], R = perRange(P);
    const pl = (PER.find(([k]) => k === P.per) || [])[1], dt = `${new Date(R.a).toLocaleDateString("vi-VN")} – ${new Date(Math.min(R.b, Date.now())).toLocaleDateString("vi-VN")}`;
    const html = `<div class="card"><div class="bar sub tgper fbar">${fBox("per", `${PER.map(([k, l]) => `<button class="btn sm${P.per === k ? " p" : ""}" type="button" data-per="${k}">${l}</button>`).join("")}${P.per === "custom" ? `<span class="rg"><input type="date" id="pf" value="${esc(P.from)}"><input type="date" id="pt" value="${esc(P.to)}"></span>` : ""}${extra || ""}`)}<span class="sp"></span><span class="mut fhide" style="font-size:12px">${dt}</span>${fSum([pl, dt])}${fBtn("per")}</div></div>`;
    const wire = (host) => {
      host.querySelectorAll("[data-per]").forEach((x) => { x.onclick = () => { P.per = x.getAttribute("data-per"); redraw(); }; });
      const f = $("pf"), t = $("pt"); if (f) f.onchange = () => { P.from = f.value; redraw(); }; if (t) t.onchange = () => { P.to = t.value; redraw(); };
    };
    return { html, wire, R };
  }
  const statCards = (arr) => `<div class="ebar"><div class="stats">${arr.map(([l, n]) => `<div class="card stat sm"><div class="l">${esc(l)}</div><div class="n">${n}</div></div>`).join("")}</div></div>`;
  // Biểu đồ thanh ngang. items: [{label, v, v2?}] — có v2 thì vẽ 2 thanh (v = màu chính, v2 = màu phụ)
  function hbar(title, items, o) {
    o = o || {};
    const fmt = o.fmt || ((v) => (Math.round(v * 10) / 10).toLocaleString("vi-VN"));
    const list = items.filter((x) => x.v || x.v2).sort((x, y) => (y.v || 0) - (x.v || 0) || (y.v2 || 0) - (x.v2 || 0));
    const max = Math.max(1, ...list.map((x) => Math.max(x.v || 0, x.v2 || 0)));
    const lim = o.limit || 15, shown = list.slice(0, lim);
    const leg = o.l2 ? `<span class="hbleg"><i></i>${esc(o.l1 || "")}<i class="b2"></i>${esc(o.l2)}</span>` : "";
    return `<div class="card hbc"><div class="sec">${esc(title)}<span class="sp"></span>${leg}</div>` +
      (shown.length ? shown.map((x) => `<div class="hb" title="${esc(x.label)}"><span class="hbl">${esc(x.label)}</span><span class="hbt"><i style="width:${Math.max(1, Math.round(((x.v || 0) / max) * 100))}%"></i>${o.l2 ? `<i class="b2" style="width:${Math.max(x.v2 ? 1 : 0, Math.round(((x.v2 || 0) / max) * 100))}%"></i>` : ""}</span><b class="hbv">${fmt(x.v || 0)}${o.l2 ? ` <span class="mut">/ ${fmt(x.v2 || 0)}</span>` : ""}</b></div>`).join("") +
        (list.length > lim ? `<div class="mut" style="font-size:12px;padding:4px 0">+ ${list.length - lim} mục khác</div>` : "")
        : '<div class="empty" style="padding:14px">Không có dữ liệu trong khoảng này</div>') + "</div>";
  }
  function ensureStaff() {
    if (S.staff) return Promise.resolve(S.staff);
    return api("/api/staff").then((d) => (S.staff = new Map(d.staff.map((x) => [nz(x.name).trim(), x.dept || ""])))).catch(() => (S.staff = new Map()));
  }

  /* ---- Thời gian thị trường: check-in → check-out ---- */
  const visitMin = (r) => { const a = toMs(r.v.vao), b = toMs(r.v.ra); return a && b && b > a ? Math.min(600, (b - a) / 6e4) : null; }; // tối đa 10 giờ/lần
  const gpsLink = (g) => { const m = String(g || "").match(/(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/); return m ? `<a href="https://www.google.com/maps?q=${m[1]},${m[2]}" target="_blank" rel="noopener" title="${esc(g)}">${m[1].slice(0, 8)}, ${m[2].slice(0, 9)}</a>` : g ? `<span class="mut">${esc(String(g).slice(0, 30))}</span>` : '<span class="mut">—</span>'; };
  const khOf = (r) => r.v.khach || r.v.khach_old || r.v.khach_old2 || "";
  function viewMktTime() {
    if (!waitEnts(["ttin"], "tgtt", viewMktTime)) return;
    const host = $("ev"), P = S.tgtt = S.tgtt || { per: "month", from: "", to: "", open: "" };
    const pb = perBar(P, viewMktTime), { a, b, wd } = pb.R;
    const rows = E.ttin.rows.filter((r) => { const w = toMs(r.v.vao) || toMs(r.v.ngay); return w && w >= a && w <= b; });
    const G = new Map();
    for (const r of rows) for (const nv of names(r.v.nv || r.v.nguoitao || "(chưa rõ)").slice(0, 1)) {
      const g = G.get(nv) || { nv, n: 0, kh: new Set(), tot: 0, nMeas: 0, open: 0, days: new Set(), list: [] };
      const m = visitMin(r); g.n++; if (khOf(r)) g.kh.add(nz(khOf(r))); if (m == null) g.open++; else { g.tot += m; g.nMeas++; }
      g.days.add(day0(toMs(r.v.vao) || toMs(r.v.ngay))); g.list.push({ r, m }); G.set(nv, g);
    }
    const emps = [...G.values()].sort((x, y) => y.tot - x.tot), all = emps.reduce((s, g) => s + g.tot, 0), meas = emps.reduce((s, g) => s + g.nMeas, 0), maxT = Math.max(1, ...emps.map((g) => g.tot));
    const detail = (g) => `<div class="tw hist"><table><thead><tr><th>Vào</th><th>Ra</th><th>Thời gian</th><th>Khách hàng</th><th>Tỉnh</th><th>Kế hoạch</th><th>Tọa độ check-in</th><th>Tọa độ check-out</th></tr></thead><tbody>${g.list.sort((x, y) => (toMs(y.r.v.vao) || 0) - (toMs(x.r.v.vao) || 0)).slice(0, 150).map(({ r, m }) => `<tr><td>${r.v.vao ? fmtDT(toMs(r.v.vao)) : "—"}</td><td>${r.v.ra ? fmtDT(toMs(r.v.ra)) : '<span class="tag">Chưa check-out</span>'}</td><td>${m == null ? "—" : esc(fmtMin(Math.max(1, m)))}</td><td>${esc(khOf(r))}</td><td>${esc(r.v.tinh || "")}</td><td>${esc(r.v.kehoach || "")}</td><td>${gpsLink(r.v.gpsin)}</td><td>${gpsLink(r.v.gpsout)}</td></tr>`).join("")}</tbody></table></div>`;
    host.innerHTML = pb.html + statCards([["Tổng thời gian ở khách", fmtMin(all)], ["Số lần ghé thăm", rows.length], ["Trung bình mỗi lần", meas ? fmtMin(all / meas) : "—"], ["Chưa check-out", rows.filter((r) => r.v.vao && !r.v.ra).length]]) +
      `<div class="card qsec"><div class="sec">Theo nhân viên <span class="tag">${emps.length}</span><span class="sp"></span><span class="mut" style="font-weight:400;font-size:12px">Bấm một người để xem từng lần ghé thăm, giờ và tọa độ</span></div>` +
      (emps.length ? emps.map((g) => `<div class="qc tgrow${P.open === g.nv ? " on" : ""}" data-nv="${esc(g.nv)}"><div class="qh">${person(g.nv)}<span class="sp"></span><b class="tgtot">${fmtMin(g.tot)}</b></div><div class="tgbar"><i style="width:${Math.round((g.tot / maxT) * 100)}%"></i></div><div class="qi">${g.n} lần ghé · ${g.kh.size} khách hàng · ${g.days.size} ngày thị trường · TB ${g.nMeas ? fmtMin(g.tot / g.nMeas) : "—"}/lần · ${fmtMin(g.tot / wd)}/ngày làm việc${g.open ? ` · <span class="tag">${g.open} lần chưa check-out</span>` : ""}</div>${P.open === g.nv ? `<div class="tgdet">${detail(g)}</div>` : ""}</div>`).join("") : '<div class="empty">Không có lần ghé thăm nào trong khoảng thời gian này</div>') + "</div>" +
      `<div class="mut anote" style="font-size:12px;padding:8px 2px">Thời gian mỗi lần = từ Check-in (Thời gian vào) đến Check-out (Thời gian ra), tối đa 10 giờ. Lần chưa check-out không tính giờ. Bấm tọa độ để mở Google Maps.</div>`;
    pb.wire(host);
    host.querySelectorAll(".tgrow").forEach((x) => { x.onclick = (e) => { if (e.target.closest(".tgdet")) return; const n = x.getAttribute("data-nv"); P.open = P.open === n ? "" : n; viewMktTime(); }; });
  }

  /* ---- Báo cáo thị trường ---- */
  function viewMktReport() {
    if (!waitEnts(["ttkh", "ttin"], "bctt", viewMktReport)) return;
    if (!S.staff) { ensureStaff().then(() => { if (S.curEnt === "bctt") viewMktReport(); }); return; }
    const host = $("ev"), P = S.bctt = S.bctt || { per: "month", from: "", to: "" };
    const pb = perBar(P, viewMktReport), { a, b } = pb.R;
    // Nhóm của nhân viên = Nhóm KD trong Hồ sơ nhân sự
    const team = (n) => S.staff.get(nz(n).trim()) || "";
    // Phạm vi xem: Admin/SA xem hết; Trưởng phòng xem nhân viên cùng Nhóm KD; nhân viên chỉ xem của mình
    const role = S.boot.user.role, me = nz(S.boot.user.name || "").trim(), myTeam = nz(team(me)).trim();
    const full = role === "Admin" || role === "SA";
    const inScope = (n) => { if (full) return true; const k = nz(n).trim(); if (!k) return false; if (k === me) return true; return role === "Trưởng phòng" && !!myTeam && nz(team(n)).trim() === myTeam; };
    // Kế hoạch: tính theo ngày bắt đầu nằm trong khoảng, hoặc kế hoạch kéo dài qua khoảng
    const plans = E.ttkh.rows.filter((r) => { const s = toMs(r.v.start), e = toMs(r.v.end) || s; return s && s <= b && e >= a; });
    const st = (r) => nz((r.v.duyet || "") + " " + (r.v.tinhtrang || ""));
    const approved = (r) => /da duyet|(?<!(khong|cho|dang|chua) )phe duyet|dang dien ra|hoan thanh/.test(st(r)) && !/huy|tu choi|khong phe duyet/.test(st(r));
    const done = (r) => /hoan thanh/.test(nz(r.v.tinhtrang));
    // Người của kế hoạch = cột "NV tham gia" của kế hoạch thị trường (trống thì theo NVKD đề xuất + người tham gia cùng)
    const people = (r) => { const t = names(r.v.allnv || ""); return t.length ? t : names([r.v.nvkd, r.v.thamgia, r.v.thamgia_u].filter(Boolean).join(",")); };
    const byNv = new Map(), byNhom = new Map(), add = (m, k, f) => { if (!k) return; const o = m.get(k) || { ap: 0, dn: 0, n: 0 }; f(o); m.set(k, o); };
    const inc = (r) => (o) => { o.n++; if (approved(r)) o.ap++; if (done(r)) o.dn++; };
    for (const r of plans) {
      const ps = people(r).filter(inScope);
      for (const n of ps) add(byNv, n, inc(r));
      // nhóm của kế hoạch = các Nhóm KD (hồ sơ) của người tham gia, mỗi nhóm tính 1 lần
      const gs = [...new Set(ps.map(team).filter(Boolean))];
      if (!gs.length && (full || ps.length)) gs.push(r.v.nhom || "(chưa có nhóm)");
      for (const g of gs) add(byNhom, g, inc(r));
    }
    // Phiếu thu thập (lần ghé thăm) trong khoảng, tính theo NV TẠO PHIẾU (cột "Mã NV tạo"; phiếu cũ chưa có thì theo người tạo phiếu / nhân viên thu thập)
    const creator = (r) => names(r.v.manv || r.v.nguoitao || r.v.nv || "")[0] || "";
    const inRange = E.ttin.rows.filter((r) => { const w = toMs(r.v.vao) || toMs(r.v.ngay); return w && w >= a && w <= b; });
    const visits = inRange.filter((r) => inScope(creator(r)));
    const vTime = new Map(), days = new Map(), khNv = new Map(), khPlan = new Map(), khNhom = new Map();
    const addSet = (m, k, v) => { if (!k || !v) return; const s = m.get(k) || new Set(); s.add(v); m.set(k, s); };
    for (const r of visits) {
      const nv = creator(r), m = visitMin(r), kh = nz(khOf(r)).trim();
      if (nv) { if (m != null) vTime.set(nv, (vTime.get(nv) || 0) + m); addSet(khNv, nv, kh); }
      addSet(khPlan, String(r.v.kehoach || "(không gắn kế hoạch)").split(/,\s*/)[0], kh);
      addSet(khNhom, team(nv) || r.v.nhom || "(chưa có nhóm)", kh);
    }
    // Số ngày thị trường: ngày có phiếu thu thập tính cho TẤT CẢ nhân viên cùng chuyến (NV tạo phiếu, người cùng chuyến,
    // và mọi người trong cột "NV tham gia" của kế hoạch gắn với phiếu) — kể cả phiếu do người khác tạo
    const planById = new Map(E.ttkh.rows.map((r) => [r.id, r])), planByName = new Map(E.ttkh.rows.map((r) => [nz(r.v.tieude || r.v.noidung || "").trim(), r]));
    for (const r of inRange) {
      const w = day0(toMs(r.v.vao) || toMs(r.v.ngay));
      const pl = String(r.v.kehoach || "").split(/,\s*/).map((x) => planById.get(x) || planByName.get(nz(x).trim())).filter(Boolean);
      const crew = new Set([creator(r), ...names(r.v.cungchuyen), ...pl.flatMap(people)]);
      for (const c of crew) if (c && inScope(c)) addSet(days, c, w);
    }
    // Cộng thêm các ngày dự kiến của kế hoạch đã duyệt mà nhân viên tham gia (cột "NV tham gia"), chỉ tính đến hôm nay; ngày trùng chỉ đếm 1 lần
    const now = Date.now();
    for (const r of plans) {
      if (!approved(r)) continue;
      const s = Math.max(day0(toMs(r.v.start)), day0(a)), e = Math.min(day0(toMs(r.v.end) || toMs(r.v.start)), day0(Math.min(b, now)));
      for (const n of people(r).filter(inScope)) for (let x = s; x <= e && x - s < 120 * DAY; x += DAY) addSet(days, n, x);
    }
    const toItems = (m, f) => [...m].map(([label, o]) => ({ label, ...f(o) }));
    const scopeTxt = full ? "toàn bộ nhân viên" : role === "Trưởng phòng" && myTeam ? `nhân viên nhóm ${team(me)}` : "của bạn";
    host.innerHTML = pb.html + statCards([["Kế hoạch trong kỳ", plans.length], ["Đã duyệt", plans.filter(approved).length], ["Đã hoàn thành", plans.filter(done).length], ["Lần ghé thăm", visits.length], ["Khách hàng được thăm", new Set(visits.map((r) => nz(khOf(r)).trim()).filter(Boolean)).size]]) +
      '<div class="rpg">' +
      hbar("Kế hoạch theo nhân viên", toItems(byNv, (o) => ({ v: o.ap, v2: o.dn })), { l1: "Được duyệt", l2: "Hoàn thành" }) +
      hbar("Kế hoạch theo nhóm", toItems(byNhom, (o) => ({ v: o.ap, v2: o.dn })), { l1: "Được duyệt", l2: "Hoàn thành" }) +
      hbar("Tổng thời gian ghé thăm khách hàng", [...vTime].map(([label, v]) => ({ label, v })), { fmt: fmtMin }) +
      hbar("Số ngày thị trường thực tế", [...days].map(([label, s]) => ({ label, v: s.size })), { fmt: (v) => v + " ngày" }) +
      hbar("Khách hàng thu thập theo kế hoạch", [...khPlan].map(([label, s]) => ({ label, v: s.size }))) +
      hbar("Khách hàng thu thập theo nhân viên", [...khNv].map(([label, s]) => ({ label, v: s.size }))) +
      hbar("Khách hàng được viếng thăm theo nhóm", [...khNhom].map(([label, s]) => ({ label, v: s.size }))) +
      "</div>" +
      `<div class="mut anote" style="font-size:12px;padding:8px 2px">Đang xem: ${esc(scopeTxt)}. Kế hoạch theo nhân viên = cột "NV tham gia" của kế hoạch; được duyệt = Đã duyệt / Đang diễn ra / Đã hoàn thành. Nhóm = Nhóm KD trong Hồ sơ nhân sự. Phiếu thu thập, thời gian, khách hàng thu thập / viếng thăm tính theo NV tạo phiếu. Số ngày thị trường thực tế tính cho tất cả nhân viên cùng chuyến = ngày có phiếu thu thập (NV tạo phiếu, người cùng chuyến, NV tham gia của kế hoạch gắn với phiếu) + các ngày dự kiến của kế hoạch đã duyệt mà nhân viên tham gia (tính đến hôm nay, ngày trùng đếm 1 lần). Khách hàng đếm không trùng.</div>`;
    pb.wire(host);
  }

  /* ---- Báo cáo Telesale ---- */
  function viewTeleReport() {
    if (!waitEnts(["tele"], "bctl", viewTeleReport)) return;
    if (!S.staff) { ensureStaff().then(() => { if (S.curEnt === "bctl") viewTeleReport(); }); return; }
    const host = $("ev"), P = S.bctl = S.bctl || { per: "month", from: "", to: "" };
    const pb = perBar(P, viewTeleReport), { a, b } = pb.R;
    const when = (r) => (typeof r.v.batdau === "number" ? r.v.batdau : toMs(r.v.ngay));
    const mins = (r) => typeof r.v.thoiluong === "number" ? r.v.thoiluong : (typeof r.v.batdau === "number" && typeof r.v.ketthuc === "number" && r.v.ketthuc > r.v.batdau ? Math.min(60, (r.v.ketthuc - r.v.batdau) / 6e4) : TG_EST);
    const rows = E.tele.rows.filter((r) => { const w = when(r); return w && w >= a && w <= b; });
    const nvOf = (r) => names(r.v.nguoilh)[0] || "(chưa rõ)", dept = (n) => S.staff.get(nz(n).trim()) || "(chưa rõ phòng)";
    const nN = new Map(), nT = new Map(), nK = new Map(), dN = new Map(), dK = new Map();
    const inc = (m, k, v) => m.set(k, (m.get(k) || 0) + v), addSet = (m, k, v) => { if (!v) return; const s = m.get(k) || new Set(); s.add(v); m.set(k, s); };
    for (const r of rows) {
      const nv = nvOf(r), d = dept(nv), kh = nz(r.v.khach || "").trim();
      inc(nN, nv, 1); inc(nT, nv, mins(r)); addSet(nK, nv, kh); inc(dN, d, 1); addSet(dK, d, kh);
    }
    const tot = [...nT.values()].reduce((s, x) => s + x, 0);
    host.innerHTML = pb.html + statCards([["Số lần Telesale", rows.length], ["Tổng thời gian", fmtMin(tot)], ["Khách hàng được chăm sóc", new Set(rows.map((r) => nz(r.v.khach || "").trim()).filter(Boolean)).size], ["Nhân viên thực hiện", nN.size]]) +
      '<div class="rpg">' +
      hbar("Số lần Telesale theo nhân viên", [...nN].map(([label, v]) => ({ label, v }))) +
      hbar("Số lần Telesale theo phòng ban", [...dN].map(([label, v]) => ({ label, v }))) +
      hbar("Tổng thời gian Telesale theo nhân viên", [...nT].map(([label, v]) => ({ label, v })), { fmt: fmtMin }) +
      hbar("Khách hàng chăm sóc theo nhân viên", [...nK].map(([label, s]) => ({ label, v: s.size }))) +
      hbar("Khách hàng chăm sóc theo nhóm kinh doanh", [...dK].map(([label, s]) => ({ label, v: s.size }))) +
      "</div>" +
      `<div class="mut anote" style="font-size:12px;padding:8px 2px">Nhóm kinh doanh lấy theo cột Nhóm KD của nhân viên trong Hồ sơ nhân sự. Thời gian lấy từ bấm giờ; lần ghi chưa có giờ tính ước ${TG_EST} phút. Khách hàng đếm không trùng.</div>`;
    pb.wire(host);
  }

  /* ---- Lập mục tiêu tuần: chọn khách hàng → app thêm hàng loạt → sửa ô mục tiêu trên lưới → Lưu ---- */
  function isoWeekC(ms) {
    const d = new Date(ms); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
    const y = d.getFullYear(), j4 = new Date(y, 0, 4); return { y, w: 1 + Math.round(((d - j4) / 864e5 - 3 + ((j4.getDay() + 6) % 7)) / 7) };
  }
  const wkKeyC = (y, w) => `${y}-W${String(w).padStart(2, "0")}`;
  function weekKeyC(v, yDef) {
    if (typeof v === "number") { if (v > 1e11) { const x = isoWeekC(v); return wkKeyC(x.y, x.w); } return v >= 1 && v <= 53 ? wkKeyC(yDef, v) : ""; }
    const s = nz(v || "").trim(); if (!s) return "";
    const y = (s.match(/\b(19|20)\d\d\b/) || [])[0], rest = s.replace(/\b(19|20)\d\d\b/g, " ");
    const w = (rest.match(/(?:tuan|w|week)\s*0?(\d{1,2})/) || rest.match(/\b0?(\d{1,2})\b/) || [])[1];
    if (w) return wkKeyC(y ? +y : yDef, +w);
    const t = Date.parse(s.replace(/\//g, "-")); return Number.isFinite(t) ? weekKeyC(t, yDef) : "";
  }
  const MT_T = ["mttt", "thtt", "mttele", "thtele", "slgiao", "slton", "slkymoi"];
  /* ---- Đề xuất phân hạng khách hàng (Quản trị khách hàng → Hạn mức) ---- */
  // Danh sách do công ty chép sẵn trong bảng "CRM2.6 Đề xuất phân hạng khách hàng"; NVKD phụ trách khách điền hạng đề xuất + lý do
  const HANG_DF = ["Kim cương", "Bạch kim", "Vàng", "Bạc"];
  function viewDxph() {
    if (!waitEnts(["dxph"], "dxpv", viewDxph, true)) return; // tên khác "dxph" để danh sách chung của thực thể không vẽ đè
    const host = $("ev"), st = E.dxph;
    if (st.missing) { host.innerHTML = `<div class="card"><div class="empty">Chưa thấy bảng "CRM2.6 Đề xuất phân hạng khách hàng" trong Base (cần các cột: Tên khách hàng, Tỉnh, NVKD phụ trách, Nhóm kinh doanh, Quý phân hạng, Phân hạng công ty đề xuất, Phân hạng NVKD đề xuất, Lý do).</div></div>`; return; }
    const P = S.dxp = S.dxp || { q: "", s: "", nv: "", nhom: "", hang: "", ap: "", f: "" };
    const role = S.boot.user.role, admin = role === "Admin", me = nz(S.boot.user.name || "").trim();
    const hangOf = (x) => String(x || "").trim();
    const memo = (fn) => { const m = new Map(); return (x) => { let y = m.get(x); if (y === undefined) { y = fn(x); m.set(x, y); } return y; }; }; // nhớ kết quả: bảng cả nghìn dòng nhưng chỉ vài hạng
    const coll = S.coll = S.coll || new Intl.Collator("vi");
    // Lựa chọn hạng: theo tùy chọn của cột trong Base + các hạng công ty đang dùng; có dạng đánh số ("1. KIM CƯƠNG") thì bỏ dạng không số, sắp theo số
    const opts = (() => {
      const m = fmeta(st, "nvdx"), o = [];
      for (const x of [...((m && m.options) || []), ...st.rows.map((r) => hangOf(r.v.ctdx))]) if (x && !o.includes(x)) o.push(x);
      const num = o.filter((x) => /^\s*\d/.test(x)), list = num.length ? num : o.length ? o : HANG_DF.slice();
      return list.sort((a, b) => (parseInt(a, 10) || 99) - (parseInt(b, 10) || 99) || a.localeCompare(b, "vi"));
    })();
    // Hạng trong Base có thể dạng "4. BẠC" / "Bạc": bỏ số thứ tự, không phân biệt hoa thường
    const RK = ["kim cuong", "bach kim", "vang", "bac"], hk = memo((h) => nz(h).replace(/^\s*\d+\s*[.)\-:]?\s*/, "").trim());
    const rkOf = memo((h) => { const i = RK.indexOf(hk(h)), n = parseInt(h, 10); return i >= 0 ? i : n > 0 && n < 90 ? 3 + n : 99; }); // hạng khác 4 hạng chuẩn: theo số thứ tự
    // Bản nháp chưa lưu (bấm "Lưu" mới ghi vào Base): id → { nvdx, lydo }
    const D = P.dirty = P.dirty || new Map();
    const val = (r, k) => { const d = D.get(r.id); return d && k in d ? d[k] : r.v[k]; };
    const kind = (r, saved) => { const a = hangOf(r.v.ctdx), b = hangOf(saved ? r.v.nvdx : val(r, "nvdx")); if (!b) return "none"; if (!a) return "new"; const x = rkOf(a), y = rkOf(b); return y < x ? "up" : y > x ? "dn" : "eq"; };
    const mine = (r) => S.boot.canWrite && (admin || names(r.v.nvkd).some((n) => nz(n).trim() === me));
    // Phần duyệt: máy chủ chỉ gửi cột Duyệt, Người duyệt cho Admin và Trưởng phòng (r.ap: dòng Trưởng phòng được duyệt)
    const mD = fmeta(st, "duyet"), apv = !!(mD && mD.found), apOpts = apv && mD.kind === "bool" ? ["Duyệt"] : apv && (mD.options || []).length ? mD.options : ["Duyệt", "Không duyệt"], apRank = apOpts.some((o) => RK.includes(hk(o)));
    const apOf = memo((a) => { const x = nz(a).trim(); return !x ? "" : /da (phe )?duyet|dong y/.test(x) ? "ok" : /khong|tu choi|huy/.test(x) ? "no" : /cho|dang (phe |xet )?duyet|chua (phe )?duyet|de xuat|^moi$|xu ly/.test(x) ? "" : "ok"; });
    const apSt = (r) => apOf(val(r, "duyet") || "") || (kind(r) !== "none" ? "wait" : "none"); // ok: đã duyệt, no: không duyệt, wait: chờ duyệt, none: NVKD chưa đề xuất
    const apCan = (r) => S.boot.canWrite && (admin || r.ap) && ["sel", "multi", "text", "bool"].includes(mD.kind) && (apRank || apSt(r) !== "none");
    if (!apv && P.f === "wait") P.f = "";
    // Quý: "Q1/2027", "2027-Q1", "Quý 1/2027"… → sắp xếp mới nhất lên đầu
    const qKey = (q) => { const s = nz(q), y = (s.match(/(20\d\d)/) || [])[1] || "0", n = (s.match(/(?:q|quy)\s*([1-4])/) || s.match(/\b([1-4])\b/) || [])[1] || "0"; return +y * 10 + +n; };
    const quys = [...new Set(st.rows.map((r) => hangOf(r.v.quy)).filter(Boolean))].sort((a, b) => qKey(b) - qKey(a));
    if (!P.qSet || !quys.includes(P.q)) P.q = quys.find((q) => /2027/.test(q) && qKey(q) % 10 === 1) || quys[0] || ""; // chưa tự chọn quý: tính lại khi tải thêm dữ liệu
    const blank = st.rows.filter((r) => !String(r.v.khach || "").trim()).length; // dòng trống tên khách trong Base: không hiện
    const inQ = st.rows.filter((r) => String(r.v.khach || "").trim() && (!quys.length || hangOf(r.v.quy) === P.q));
    const uniq = (k) => [...new Set(inQ.flatMap((r) => names(r.v[k])).filter(Boolean))].sort((a, b) => a.localeCompare(b, "vi"));
    // Theo các bộ lọc phía trên (5 ô số liệu đếm trên danh sách này); P.f là ô số liệu đang bấm, chỉ lọc danh sách bên dưới
    const fil = !!(P.s || P.nv || P.nhom || P.hang || (apv && P.ap)), inF = inQ.filter((r) => (!P.s || nz(r.v.khach).includes(nz(P.s))) && (!P.nv || names(r.v.nvkd).includes(P.nv)) && (!P.nhom || names(r.v.nhom).includes(P.nhom)) && (!P.hang || hangOf(r.v.ctdx) === P.hang) && (!apv || !P.ap || apSt(r) === P.ap));
    const isF = (r, k) => (k === "done" ? kind(r) !== "none" : k === "wait" ? apSt(r) === "wait" : kind(r) === k), list0 = inF.filter((r) => !P.f || isF(r, P.f))
      .sort((a, b) => rkOf(a.v.ctdx) - rkOf(b.v.ctdx) || coll.compare(String(a.v.khach || ""), String(b.v.khach || "")));
    // Cột của lưới: [khóa, tên cột, kiểu, bề rộng, lớp]. Chia nhóm theo dữ liệu đã lưu (gk): đang chọn hạng thì dòng không nhảy sang nhóm khác
    const DT = { none: "Chưa đề xuất", up: "Tăng hạng", dn: "Giảm hạng", eq: "Giữ nguyên", new: "Đề xuất mới" }, w2 = (a, b) => (apv ? a : b);
    const COL = [["khach", "Tên khách hàng", "text", w2(188, 250)], ["tinh", "Tỉnh", "text", 84], ["nvkd", "NVKD phụ trách", "person", w2(116, 140)], ["nhom", "Nhóm kinh doanh", "text", w2(80, 110), "wr"], ["quy", "Quý phân hạng", "text", w2(72, 76), "wr"], ["ctdx", "Phân hạng CTY đề xuất", "text", w2(106, 96), "wr"], ["nvdx", "Phân hạng NVKD đề xuất", "text", w2(134, 150), "wr"], ["diff", "Thay đổi", "text", w2(98, 104)], ["lydo", "Lý do", "text", w2(170, 260)], ...(apv ? [["duyet", "Duyệt", "text", 128], ["nguoiduyet", "Người duyệt", "text", 100]] : [])];
    const gvV = (r, k, s) => { if (k === "diff") return DT[kind(r, s)]; const v = s || !["nvdx", "lydo", "duyet"].includes(k) ? r.v[k] : val(r, k); return k === "duyet" ? String(v || "") || (kind(r, s) !== "none" ? "Chờ duyệt" : "") : hangOf(v); };
    const G = gvReg("dxph", { card: true, cols: COL, defG: "nvkd", all: inQ, unit: "khách", so0: { k: "ctdx", d: 1 }, get: (r, k) => gvV(r, k), gk: (r, k) => gvV(r, k, true), pos: (k) => (k === "ctdx" || k === "nvdx" ? rkOf : null), tag: (k, d) => (k === "ctdx" || k === "nvdx" ? badge(d) : ""), top: () => { P.pg = 1; }, re: () => { if (S.curEnt === "dxpv" && $("ev")) viewDxph(); } });
    const list = gvSort("dxph", list0), units = gvUnits("dxph", list), cols = gvCols("dxph", G.by).map((k) => gvCol(G, k)), ks = ["", ...cols.map((c) => c[0])], color = gvColor("dxph");
    const PS = 50, pages = Math.max(1, Math.ceil(units.length / PS));
    const fkey = [P.q, P.s, P.nv, P.nhom, P.hang, P.ap, P.f].join("|"); if (P.fkey !== fkey) { P.fkey = fkey; P.pg = 1; } // đổi bộ lọc → về trang 1
    P.pg = Math.min(Math.max(1, P.pg || 1), pages);
    const off = (P.pg - 1) * PS;
    const pager = pages > 1 ? `<div class="dxpg"><span class="mut">Trang ${P.pg} / ${pages}, ${list.length} khách</span><span class="sp"></span><button class="btn sm" type="button" data-pg="${P.pg - 1}"${P.pg > 1 ? "" : " disabled"}>‹ Trước</button>${Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - P.pg) <= 2).map((n, i, a) => (i && n - a[i - 1] > 1 ? '<span class="mut">…</span>' : "") + `<button class="btn sm${n === P.pg ? " p" : ""}" type="button" data-pg="${n}">${n}</button>`).join("")}<button class="btn sm" type="button" data-pg="${P.pg + 1}"${P.pg < pages ? "" : " disabled"}>Sau ›</button></div>` : "";
    const cnt = (k) => inF.filter((r) => isF(r, k)).length;
    function cls(h) { return ["kc", "bk", "v", "b"][rkOf(h)] || ""; }
    function badge(h) { return h ? `<span class="rkb ${cls(h)}">${esc(h)}</span>` : '<span class="mut">—</span>'; }
    const diff = (r) => ({ none: '<span class="mut">Chưa đề xuất</span>', up: '<span class="k3up">↑ Tăng hạng</span>', dn: '<span class="k3dn">↓ Giảm hạng</span>', eq: '<span class="mut">= Giữ nguyên</span>', new: '<span class="mut">Đề xuất mới</span>' })[kind(r)]; // new: công ty chưa đề xuất hạng nên không so tăng / giảm được
    const isD = (r, k) => { const d = D.get(r.id); return !!d && k in d; };
    const sel = (r) => {
      const cur = hangOf(val(r, "nvdx")), hit = opts.find((o) => o === cur) || opts.find((o) => cur && hk(o) === hk(cur)); // hạng đã lưu viết khác kiểu vẫn hiện đúng
      return `<select class="dxsel${isD(r, "nvdx") ? " dirty" : ""}" data-id="${esc(r.id)}"><option value="">— Chọn —</option>${(cur && !hit ? [...opts, cur] : opts).map((o) => `<option value="${esc(o)}"${cur && o === (hit || cur) ? " selected" : ""}>${esc(o)}</option>`).join("")}</select>`;
    };
    const ly = (r) => `<textarea class="dxly${isD(r, "lydo") ? " dirty" : ""}" rows="2" data-id="${esc(r.id)}" placeholder="${kind(r) === "up" || kind(r) === "dn" ? "Nên ghi lý do khi khác hạng công ty" : "Lý do (không bắt buộc)"}">${esc(val(r, "lydo") || "")}</textarea>`;
    const apCell = (r) => {
      const c = String(val(r, "duyet") || ""), s = apSt(r), hit = apOpts.find((o) => nz(o).trim() === nz(c).trim());
      if (!apCan(r)) return s === "none" ? '<span class="mut">—</span>' : s === "wait" ? '<span class="mut">Chờ duyệt</span>' : `<span class="${s === "no" ? "k3dn" : "k3up"}">${esc(c)}</span>`;
      return `<select class="dxap dxsel ${s}${isD(r, "duyet") ? " dirty" : ""}" data-id="${esc(r.id)}" aria-label="Duyệt"><option value="">— Chờ duyệt —</option>${(c && !hit ? [...apOpts, c] : apOpts).map((o) => `<option value="${esc(o)}"${c && o === (hit || c) ? " selected" : ""}>${esc(o)}</option>`).join("")}</select>`;
    };
    const apWho = (r) => { const w = isD(r, "duyet") ? (/ok|no/.test(apOf(val(r, "duyet") || "")) ? S.boot.user.name : "") : r.v.nguoiduyet; return w ? esc(w) : '<span class="mut">—</span>'; }; // vừa chọn, chưa Lưu: hiện tên người đang duyệt
    const miss = (st.meta.fields || []).filter((f) => !f.found && ["khach", "tinh", "nvkd", "nhom", "quy", "ctdx", "nvdx", "lydo", "duyet", "nguoiduyet"].includes(f.k)).map((f) => f.label);
    const card = (k, l, n, c) => `<div class="card stat${P.f === k ? " on" : ""}" data-dxf="${k}"><div class="l">${l}</div><div class="n"${c ? ` style="color:${c}"` : ""}>${n}</div></div>`;
    const opt = (v, cur, lab) => `<option value="${esc(v)}"${v === cur ? " selected" : ""}>${esc(lab || v)}</option>`;
    const APL = { "": "", wait: "Chờ duyệt", ok: "Đã duyệt", no: "Không duyệt" };
    const chg = (r) => (kind(r) === "up" || kind(r) === "dn" ? "chg" : "");
    const C = { khach: (r) => `<td class="dxname"><b>${esc(r.v.khach || "")}</b></td>`, ctdx: (r) => `<td>${badge(hangOf(r.v.ctdx))}</td>`, nvdx: (r) => `<td>${mine(r) ? sel(r) : badge(hangOf(r.v.nvdx))}</td>`, diff: (r) => `<td class="nw">${diff(r)}</td>`, lydo: (r) => `<td class="dxlyc">${mine(r) ? ly(r) : esc(r.v.lydo || "")}</td>`, duyet: (r) => `<td>${apCell(r)}</td>`, nguoiduyet: (r) => `<td>${apWho(r)}</td>` };
    const row = (r, n) => `<tr${gvRc(color(r), chg(r))}><td class="num">${n}</td>${cols.map(([k]) => (C[k] ? C[k](r) : `<td>${esc(r.v[k] || "")}</td>`)).join("")}</tr>`;
    const mCard = (r) => `<div${gvRc(color(r), ("dxc " + chg(r)).trim())}><div class="h"><b>${esc(r.v.khach || "")}</b>${diff(r)}</div><div class="mut">${esc([r.v.tinh, r.v.nvkd, r.v.nhom, r.v.quy].filter(Boolean).join(" · "))}</div><div class="r"><div><span>CTY đề xuất</span>${badge(hangOf(r.v.ctdx))}</div><div><span>NVKD đề xuất</span>${mine(r) ? sel(r) : badge(hangOf(r.v.nvdx))}</div></div>${mine(r) ? ly(r) : r.v.lydo ? `<div class="mut dxlyt">Lý do: ${esc(r.v.lydo)}</div>` : ""}${apv ? `<div class="r dxapr"><div><span>Duyệt</span>${apCell(r)}</div><div><span>Người duyệt</span>${apWho(r)}</div></div>` : ""}</div>`;
    // vẽ lại (do lọc / tải ngầm) khi đang gõ: giữ con trỏ ở đúng ô
    const fo = document.activeElement, keep = fo && host.contains(fo) && fo.getAttribute("data-id") ? { id: fo.getAttribute("data-id"), c: fo.className.split(" ")[0], card: !!fo.closest(".dxcards"), s: fo.selectionStart, e: fo.selectionEnd } : null;
    host.innerHTML = `<div class="dxbar fbar">` + fBox("dx", (quys.length ? `<select id="dxq">${quys.map((q) => opt(q, P.q, "Quý phân hạng: " + q)).join("")}</select>` : "") +
      `<input id="dxs" placeholder="Tìm khách hàng…" value="${esc(P.s)}">` +
      (role !== "Nhân viên" ? `<select id="dxnv">${opt("", P.nv, "NVKD: Tất cả")}${withCur(uniq("nvkd"), P.nv).map((x) => opt(x, P.nv)).join("")}</select><select id="dxnh">${opt("", P.nhom, "Nhóm KD: Tất cả")}${withCur(uniq("nhom"), P.nhom).map((x) => opt(x, P.nhom)).join("")}</select>` : "") +
      `<select id="dxh">${opt("", P.hang, "Hạng công ty: Tất cả")}${withCur(opts, P.hang).map((x) => opt(x, P.hang)).join("")}</select>` +
      (apv ? `<select id="dxap">${Object.entries(APL).map(([k, x]) => opt(k, P.ap, k ? x : "Duyệt: Tất cả")).join("")}</select>` : "")) + `${fSum([P.q, P.nv, P.nhom, P.hang && "Hạng công ty " + P.hang, apv && P.ap && APL[P.ap], P.s && `"${P.s}"`])}${fBtn("dx")}${gvBar("dxph")}<span class="mut" id="dxnote" style="font-size:12.5px">${st.loading ? `Đang tải thêm… (${st.rows.length} dòng)` : esc(st.note || "")}</span><span class="sp"></span>${D.size ? `<button class="btn sm" type="button" id="dxx">Hủy thay đổi</button>` : ""}<button class="btn sm p" type="button" id="dxsave"${D.size && !S.dxBusy ? "" : " disabled"}>${S.dxBusy ? "Đang lưu…" : "Lưu" + (D.size ? ` (${D.size})` : "")}</button><button class="btn sm" type="button" id="dxr">${ic("refresh")} Làm mới</button></div>` +
      (P.bad && P.bad.length ? `<div class="card dxbad"><b>${P.bad.length} dòng chưa lưu được</b> (vẫn giữ nội dung bạn nhập, sửa rồi bấm Lưu lại):<ul>${P.bad.slice(0, 10).map((x) => `<li>${esc(x)}</li>`).join("")}${P.bad.length > 10 ? `<li>… và ${P.bad.length - 10} dòng khác</li>` : ""}</ul></div>` : "") +
      (admin && miss.length ? `<div class="card" style="padding:8px 12px;margin-bottom:10px;border-color:#f5c26b;background:#fffbea;font-size:13px">App chưa nhận ra cột: <b>${esc(miss.join(", "))}</b> trong bảng "${esc(st.meta.table || "")}". Đổi tên cột trong Base cho gần đúng, hoặc gửi tên cột để sửa app.</div>` : "") +
      `<div class="stats dxst${apv ? " q6" : ""}">${card("", fil ? "Khách hàng theo bộ lọc" : "Khách hàng trong quý", inF.length)}${card("done", "Đã đề xuất", cnt("done"))}${card("up", "Đề xuất tăng hạng", cnt("up"), "var(--ok)")}${card("dn", "Đề xuất giảm hạng", cnt("dn"), "var(--bad)")}${card("none", "Chưa đề xuất", cnt("none"), "var(--warn)")}${apv ? card("wait", "Chờ duyệt", cnt("wait"), "var(--accent)") : ""}</div>` +
      `<div class="card dxw"><div class="dxt${apv ? " apv" : ""}"><table style="min-width:${cols.reduce((n, c) => n + c[3], 42)}px"><colgroup><col style="width:42px">${cols.map((c) => `<col style="width:${c[3]}px">`).join("")}</colgroup><thead><tr><th>STT</th>${cols.map(([k, t, , , c]) => gvTh("dxph", k, t, c)).join("")}</tr></thead><tbody>` +
      (list.length ? gvHtml(units, off, PS, (g, lv, again) => gvTr(G, g, lv, again, ks), row) : `<tr><td colspan="${ks.length}"><div class="empty">Không có khách hàng nào</div></td></tr>`) +
      `</tbody></table></div><div class="dxcards">${gvHtml(units, off, PS, (g, lv, again) => `<div ${gvAt(G, g, lv)}>${gvHead(G, g, again)}</div>`, mCard) || '<div class="empty">Không có khách hàng nào</div>'}</div>${pager}` +
      `<div class="mut anote" style="font-size:12px;padding:8px 2px 0">Danh sách lấy từ bảng "${esc(st.meta.table || "")}". Chỉ NVKD phụ trách khách được chọn "Phân hạng NVKD đề xuất" và ghi lý do, xong bấm <b>Lưu</b> để ghi vào Base.${apv ? " Phần Duyệt chỉ Admin và Trưởng phòng thấy: chọn xong bấm <b>Lưu</b>, app tự ghi người duyệt. NVKD đổi hạng sau khi đã duyệt thì dòng đó trở về chờ duyệt." : ""}${admin && blank ? ` Có ${blank} dòng trống tên khách hàng trong Base đang được ẩn.` : ""} Nhân viên thấy khách mình phụ trách, Trưởng phòng thấy nhóm, Admin thấy hết.</div></div>`;
    const re = () => viewDxph();
    const on = (id, ev, fn) => { const e = $(id); if (e) e[ev] = fn; };
    on("dxq", "onchange", (e) => { P.q = e.target.value; P.qSet = true; re(); });
    on("dxs", "oninput", (e) => { P.s = e.target.value; clearTimeout(S.dxT); S.dxT = setTimeout(() => { re(); const x = $("dxs"); if (x) { x.focus(); x.setSelectionRange(x.value.length, x.value.length); } }, 250); });
    on("dxnv", "onchange", (e) => { P.nv = e.target.value; re(); });
    on("dxnh", "onchange", (e) => { P.nhom = e.target.value; re(); });
    on("dxh", "onchange", (e) => { P.hang = e.target.value; re(); });
    on("dxap", "onchange", (e) => { P.ap = e.target.value; re(); });
    on("dxr", "onclick", () => { P.bad = null; const n = $("dxnote"); if (n) n.textContent = "Đang tải lại…"; entLoad("dxph", true); });
    host.querySelectorAll("[data-pg]").forEach((e) => { e.onclick = () => { P.pg = +e.getAttribute("data-pg"); re(); const w = host.querySelector(".dxw"); if (w) w.scrollIntoView({ block: "start", behavior: "smooth" }); }; });
    host.querySelectorAll("[data-dxf]").forEach((e) => { e.onclick = () => { const k = e.getAttribute("data-dxf"); P.f = P.f === k ? "" : k; re(); }; });
    // Sửa trên bảng chỉ lưu nháp trên máy; bấm "Lưu" mới ghi lần lượt từng dòng vào Base
    const setD = (id, k, v) => {
      const r = st.rows.find((x) => x.id === id); if (!r) return;
      const d = { ...(D.get(id) || {}) };
      const old = String(r.v[k] || "");
      if (String(v || "") === old || (k === "nvdx" && v && old && hk(v) === hk(old))) delete d[k]; else d[k] = v;
      if (Object.keys(d).length) D.set(id, d); else D.delete(id);
    };
    const btn = () => { const b = $("dxsave"); if (S.dxBusy) return; if (b) { b.disabled = !D.size; b.textContent = "Lưu" + (D.size ? ` (${D.size})` : ""); } };
    host.querySelectorAll(".dxsel").forEach((e) => { e.onchange = () => { setD(e.getAttribute("data-id"), e.classList.contains("dxap") ? "duyet" : "nvdx", e.value); re(); }; });
    const lys = [...host.querySelectorAll(".dxly")].filter((e) => e.offsetParent), hs = (lys.forEach((e) => { e.style.height = "auto"; }), lys.map((e) => e.scrollHeight)); // đo một lượt rồi mới đặt chiều cao: trang không phải tính lại bố cục từng ô
    lys.forEach((e, i) => { e.style.height = Math.min(hs[i] + 2, 220) + "px"; });
    host.querySelectorAll(".dxly").forEach((e) => {
      const fit = () => { e.style.height = "auto"; e.style.height = Math.min(e.scrollHeight + 2, 220) + "px"; };
      e.oninput = () => { const id = e.getAttribute("data-id"); setD(id, "lydo", e.value); e.classList.toggle("dirty", D.has(id) && "lydo" in D.get(id)); fit(); if (!$("dxx") && D.size) re(); else btn(); };
    });
    on("dxx", "onclick", () => { D.clear(); P.bad = null; re(); });
    on("dxsave", "onclick", async () => {
      const b = $("dxsave"); if (!D.size || S.dxBusy) return;
      S.dxBusy = true; if (b) { b.disabled = true; b.textContent = "Đang lưu…"; }
      let ok = 0; const bad = [];
      try {
        for (const [id, d] of [...D.entries()]) {
          const cur = E.dxph && E.dxph.rows.length ? E.dxph : st, r = cur.rows.find((x) => x.id === id) || st.rows.find((x) => x.id === id); if (!r) { D.delete(id); continue; }
          const fields = {}; for (const k of Object.keys(d)) fields[k] = k === "lydo" ? String(d[k] || "").trim() : d[k];
          try {
            const res = await api(`/api/e/dxph/${encodeURIComponent(id)}`, { method: "PATCH", body: { fields, fast: true } });
            if (res.failed && res.failed.length) bad.push((r.v.khach || id) + ": " + res.failed.map((x) => x.col + (x.msg ? " – " + x.msg : "")).join("; "));
            else {
              Object.assign(fields, res.set || {}); Object.assign(r.v, fields);
              for (const t of new Set([st, E.dxph])) if (t) (t.patch = t.patch || new Map()).set(id, { ...((t.patch && t.patch.get(id)) || {}), ...fields }); // đang tải dở: bản đọc trước khi lưu không ghi đè
              const n = D.get(id); if (n) { for (const k of Object.keys(d)) if (n[k] === d[k]) delete n[k]; if (!Object.keys(n).length) D.delete(id); } // ô sửa thêm trong lúc đang lưu thì vẫn giữ lại
              ok++;
            }
          } catch (e) { bad.push((r.v.khach || id) + ": " + e.message); }
        }
      } finally { S.dxBusy = false; }
      P.bad = bad;
      const t = E.dxph; if (ok && t && t.ckey && !t.loading && !t.note) IDB.set(t.ckey, { meta: t.meta, rows: t.rows, at: Date.now() }); // bản lưu trong máy có luôn giá trị vừa ghi
      toast(bad.length ? `Đã lưu ${ok} dòng, ${bad.length} dòng chưa lưu được` : `Đã lưu ${ok} dòng`);
      if (S.curEnt === "dxpv" && $("ev")) re();
    });
    if (!S.dxBU) { S.dxBU = true; addEventListener("beforeunload", (ev) => { if (S.dxp && S.dxp.dirty && S.dxp.dirty.size) { ev.preventDefault(); ev.returnValue = ""; } }); }
    if (keep) { const el = host.querySelector(`${keep.card ? ".dxcards" : ".dxt"} .${keep.c}[data-id="${CSS.escape(keep.id)}"]`); if (el) { el.focus(); try { if (keep.s != null) el.setSelectionRange(keep.s, keep.e); } catch { /* select */ } } }
  }
  /* ================= QUÀ TẾT (Quản trị hoạt động khách hàng → Chăm sóc) ================= */
  /* ---- SỬA TỔNG QUAN QUÀ TẾT Ở ĐÂY (hướng dẫn: docs/huong-dan-tong-quan-qua-tet.md) ----
     Mỗi dòng là một khối trên trang, hiện theo đúng thứ tự này.
     - Đổi tên khối: sửa chữ sau "ten"        - Đổi vị trí: cắt cả dòng, dán sang chỗ khác
     - Ẩn khối: xóa cả dòng (hoặc thêm // ở đầu dòng)
     - rong: bề rộng, 12 là hết trang, 6 là nửa trang; cao: 2 là cao bằng 2 khối bên cạnh. Không sửa chữ sau "khoi". */
  const QUA_KHOI = [
    { khoi: "tiendo", ten: "Tiến độ tặng quà", rong: 5 },
    { khoi: "tiendo_nvkd", ten: "Đã tặng và còn lại theo NVKD", rong: 7, cao: 2 },
    { khoi: "tyle_loai", ten: "Tỷ lệ khách hàng theo loại quà", rong: 5 },
    { khoi: "giatri_nvkd", ten: "NVKD theo giá trị đề xuất", rong: 5, cao: 2 },
    { khoi: "giatri_nhom", ten: "Giá trị đề xuất theo Nhóm KD", rong: 7 },
    { khoi: "giatri_loai", ten: "Giá trị theo loại suất quà", rong: 7 },
    { khoi: "soluong_nvkd", ten: "Số suất quà theo NVKD", rong: 5, cao: 2 },
    { khoi: "soluong_nhom", ten: "Số gói quà theo Nhóm KD", rong: 7 },
    { khoi: "soluong_mien", ten: "Suất quà theo miền", rong: 7 },
    { khoi: "soluong_tinh", ten: "Suất quà theo tỉnh", rong: 12 },
    { khoi: "bang", ten: "Bảng số liệu", rong: 12 },
  ];
  // Màu theo thứ tự lựa chọn của cột "Tên suất quà" trong Base (loại thứ 1, 2, 3…)
  const QUA_MAU = ["#2563eb", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"];
  // Tiến độ nào được tính là đã tặng xong
  const quaDone = (r) => { if (typeof r.v.tiendo === "boolean") return r.v.tiendo; const s = nz(r.v.tiendo).trim(); return /hoan thanh|da tang|da giao|da trao/.test(s) && !/chua|khong|dang/.test(s); };

  const qStr = (x) => String(x == null ? "" : x).trim();
  const qNum = (x) => { if (typeof x === "number") return x; let s = qStr(x).replace(/[^\d.,-]/g, ""); if (/^-?\d{1,3}([.,]\d{3})+$/.test(s)) s = s.replace(/[.,]/g, ""); return Number(s.replace(",", ".")) || 0; };
  const vnN = (n) => Math.round(n).toLocaleString("vi-VN");
  const vnS = (n) => { const f = (x, u) => x.toLocaleString("vi-VN", { maximumFractionDigits: 1 }) + " " + u; return n >= 1e9 ? f(n / 1e9, "tỷ") : n >= 1e6 ? f(n / 1e6, "tr") : n >= 1e4 ? f(n / 1e3, "nghìn") : vnN(n); };
  // Mùa Tết của một dòng: cột "Năm" trong Base → ngày tạo dòng → ngày dự kiến đi. Tháng 7 trở đi tính cho Tết năm sau
  const quaYear = (r) => {
    const n = r.v.nam;
    if (typeof n === "number" && n > 1e11) return new Date(n).getFullYear();
    const y = +((String(n == null ? "" : n).match(/20\d\d/) || [])[0] || 0); if (y) return y;
    const d = new Date(r.ct || toMs(r.v.lich) || Date.now()); return d.getFullYear() + (d.getMonth() >= 6 ? 1 : 0);
  };
  // Năm đang xem, dùng chung cho các tab Chăm sóc; mặc định là mùa Tết hiện tại, chưa có dữ liệu thì năm mới nhất
  const quaYears = (st) => [...new Set(st.rows.map(quaYear))].sort((a, b) => b - a);
  const quaCurY = (st) => { const ys = quaYears(st), d = new Date(), s = d.getFullYear() + (d.getMonth() >= 6 ? 1 : 0); if (!ys.includes(S.quaY)) S.quaY = ys.includes(s) ? s : ys[0] || s; return S.quaY; };
  const quaYSel = (st) => { const c = quaCurY(st), ys = quaYears(st); return `<select class="qysel" aria-label="Năm">${(ys.length ? ys : [c]).map((y) => `<option value="${y}"${y === c ? " selected" : ""}>Tết ${y}</option>`).join("")}</select>`; };
  const quaYOn = (host, fn) => host.querySelectorAll(".qysel").forEach((e) => { e.onchange = () => { S.quaY = +e.value; fn(); }; });

  /* ---- Chăm sóc → Tổng quan quà tết ---- */
  function viewQuaDash() {
    if (!waitEnts(["qua"], "quadb", viewQuaDash)) return;
    const host = $("ev"), st = E.qua;
    if (st.missing) { host.innerHTML = '<div class="card"><div class="empty">Chưa thấy bảng "Đề xuất quà tết" trong Base.</div></div>'; return; }
    const P = S.quadb = S.quadb || { nv: "", nhom: "", dim: "nvkd" };
    const role = S.boot.user.role, admin = role === "Admin", Y = quaCurY(st), found = (k) => !!(fmeta(st, k) || {}).found;
    const inY = st.rows.filter((r) => quaYear(r) === Y && (qStr(r.v.khach) || qNum(r.v.sl) || qNum(r.v.tien)));
    const rows = inY.filter((r) => (!P.nv || names(r.v.nvkd).includes(P.nv)) && (!P.nhom || qStr(r.v.nhom) === P.nhom));
    const sl = (r) => qNum(r.v.sl), hasT = found("tien") || found("gia"), tien = (r) => (found("tien") ? qNum(r.v.tien) : qNum(r.v.gia) * sl(r));
    // Loại quà: thứ tự và màu cố định theo lựa chọn trong Base; có loại mới thì tự thêm
    const NONE = "(chưa ghi)", typeOf = (r) => qStr(r.v.suat) || NONE;
    const opts = [...new Set([...((fmeta(st, "suat") || {}).options || []), ...[...new Set(st.rows.map((r) => qStr(r.v.suat)).filter(Boolean))].sort((a, b) => a.localeCompare(b, "vi"))])];
    const mau = (t) => QUA_MAU[opts.indexOf(t)] || "#94a3b8", types = [...opts, NONE].filter((t) => inY.some((r) => typeOf(r) === t));
    const tenLoai = (t) => (/^tm$/i.test(t) ? "Tiền mặt" : t === NONE ? "Chưa ghi loại quà" : "Gói quà hạng " + t);
    const sum = (l, f) => l.reduce((s, r) => s + f(r), 0), khs = (l) => new Set(l.map((r) => nz(r.v.khach).trim()).filter(Boolean)).size;
    // Gộp theo một cột; không phân biệt chữ hoa / thường
    const group = (k) => { const m = new Map(); for (const r of rows) { const n = k === "suat" ? typeOf(r) : names(r.v[k]).join(", ") || NONE, id = n.normalize("NFC").toLowerCase(); if (!m.has(id)) m.set(id, { n, l: [] }); m.get(id).l.push(r); }
      return [...m.values()].map((g) => ({ n: g.n, l: g.l, kh: khs(g.l), sl: sum(g.l, sl), tien: hasT ? sum(g.l, tien) : 0, done: sum(g.l.filter(quaDone), sl), by: Object.fromEntries(types.map((t) => [t, sum(g.l.filter((r) => typeOf(r) === t), sl)])) })); };
    const top = (k, f) => group(k).sort((a, b) => (a.n === NONE) - (b.n === NONE) || b[f] - a[f] || a.n.localeCompare(b.n, "vi"));
    const tip = (g, more) => esc([g.n, ...more].join("\n")), empty = '<div class="empty">Chưa có dữ liệu</div>';
    const lg = `<div class="q2lg">${types.map((t) => `<span><i style="background:${mau(t)}"></i>${esc(t)}</span>`).join("")}</div>`;
    const both = (v) => `<span class="fl">${vnN(v)}</span><span class="sh">${vnS(v)}</span>`;
    const parts = (g, tot) => types.filter((t) => g.by[t] > 0).map((t) => `<i style="flex:${g.by[t]} 1 0;background:${mau(t)}">${g.by[t] / tot >= 0.12 ? `<em>${vnN(g.by[t])}</em>` : ""}</i>`).join("");
    const byTip = (g) => types.filter((t) => g.by[t] > 0).map((t) => `${t}: ${vnN(g.by[t])}`);
    // Thanh ngang: tên dài (người, tỉnh)
    const hbar = (l, f, stack, lines) => { const mx = Math.max(...l.map((g) => g[f]), 1); return l.length ? `<div class="qhz">${l.map((g) => `<div class="qhr" tabindex="0" data-tip="${tip(g, lines(g))}"><span class="nm">${esc(g.n)}</span><span class="tr"><span class="qbr" style="width:calc((100% - var(--lb)) * ${(g[f] / mx).toFixed(4)})">${stack ? parts(g, mx) : '<i style="flex:1;background:var(--accent)"></i>'}</span><b>${both(g[f])}</b></span></div>`).join("")}</div>` : empty; };
    // Cột đứng: ít nhóm, tên ngắn (nhóm KD, loại quà, miền)
    const vcol = (l, f, stack, lines) => {
      if (!l.length) return empty;
      const m0 = Math.max(...l.map((g) => g[f]), 1), p = Math.pow(10, Math.floor(Math.log10(m0))), st0 = Math.max([0.2, 0.5, 1, 2].map((x) => x * p).find((x) => m0 / x <= 4.5) || 5 * p, 1), n = Math.ceil(m0 / st0), mx = n * st0;
      return `<div class="qv"><div class="ax">${Array.from({ length: n + 1 }, (_, i) => `<span style="bottom:${(i / n) * 100}%">${vnS(i * st0)}</span>`).join("")}</div><div class="pl">${Array.from({ length: n + 1 }, (_, i) => `<u style="bottom:${(i / n) * 100}%"></u>`).join("")}${l.map((g) => { const h = (g[f] / mx) * 100; return `<div class="c" tabindex="0" data-tip="${tip(g, lines(g))}"><b style="bottom:${h}%">${both(g[f])}</b><span class="qbr" style="height:${h}%">${stack ? parts(g, mx) : `<i style="flex:1;background:var(--accent)"></i>`}</span></div>`; }).join("")}</div><div class="lb">${l.map((g) => `<span>${esc(g.n)}</span>`).join("")}</div></div>`;
    };
    const tLine = (g) => [`Giá trị: ${vnN(g.tien)} đ`, `Số quà: ${vnN(g.sl)}`, `Khách hàng: ${vnN(g.kh)}`], sLine = (g) => [`Tổng: ${vnN(g.sl)}`, ...byTip(g)];
    const TOT = sum(rows, sl), DONE = sum(rows.filter(quaDone), sl), pct = TOT ? Math.round((DONE / TOT) * 100) : 0;
    const doneName = [...new Set([...((fmeta(st, "tiendo") || {}).options || []), ...st.rows.map((r) => (typeof r.v.tiendo === "boolean" ? "" : qStr(r.v.tiendo)))])].filter((x) => x && quaDone({ v: { tiendo: x } }));
    const DIM = [["nvkd", "NVKD"], ["nhom", "Nhóm KD"], ["suat", "Loại quà"], ["mien", "Miền"], ["tinh", "Tỉnh"]].filter(([k]) => found(k));
    const VE = {
      tiendo: () => `<div class="qtd"><div><span>Tổng số quà</span><b>${vnN(TOT)}</b></div><div><span>Đã tặng</span><b>${vnN(DONE)}</b></div><div><span>Còn lại</span><b>${vnN(TOT - DONE)}</b></div></div><div class="qmt" role="img" aria-label="Đã tặng ${pct}%"><i style="width:${pct}%"></i></div><div class="mut" style="font-size:12.5px"><b style="color:var(--tx)">${pct}%</b> đã tặng xong. Đã tặng = tổng số lượng của các dòng đã tích hoàn thành ở cột Tiến độ${doneName.length ? ` (${doneName.map((x) => `“${esc(x)}”`).join(", ")})` : ""}.</div>`,
      tiendo_nvkd: () => { const l = top("nvkd", "sl"), mx = Math.max(...l.map((g) => g.sl), 1); return l.length ? `<div class="qhz qh2"><div class="qhh"><span></span><span class="q2lg"><span><i style="background:var(--accent)"></i>Đã tặng</span><span><i style="background:#c7d7fb"></i>Còn lại</span></span><span>Đã tặng</span><span>Còn lại</span></div>${l.map((g) => `<div class="qhr" tabindex="0" data-tip="${tip(g, [`Tổng: ${vnN(g.sl)}`, `Đã tặng: ${vnN(g.done)}`, `Còn lại: ${vnN(g.sl - g.done)}`])}"><span class="nm">${esc(g.n)}</span><span class="tr"><span class="qbr" style="width:${((g.sl / mx) * 100).toFixed(2)}%">${g.done ? `<i style="flex:${g.done} 1 0;background:var(--accent)"></i>` : ""}${g.sl - g.done > 0 ? `<i style="flex:${g.sl - g.done} 1 0;background:#c7d7fb"></i>` : ""}</span></span><b>${vnN(g.done)}</b><b>${vnN(g.sl - g.done)}</b></div>`).join("")}</div>` : empty; },
      giatri_nvkd: () => hbar(top("nvkd", "tien"), "tien", false, tLine),
      giatri_nhom: () => vcol(top("nhom", "tien"), "tien", false, tLine),
      giatri_loai: () => vcol(top("suat", "tien"), "tien", false, tLine),
      tyle_loai: () => {
        const l = group("suat").sort((a, b) => types.indexOf(a.n) - types.indexOf(b.n)).filter((g) => g.kh), T = l.reduce((s, g) => s + g.kh, 0); if (!T) return empty;
        const C = 2 * Math.PI * 38, gap = l.length > 1 ? 2 : 0; let at = 0;
        const arcs = l.map((g) => { const w = (g.kh / T) * C, s = `<circle cx="60" cy="60" r="38" fill="none" stroke="${mau(g.n)}" stroke-width="24" stroke-dasharray="${Math.max(w - gap, 0.8).toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-at).toFixed(2)}" tabindex="0" data-tip="${tip(g, [`${vnN(g.kh)} khách`, `${((g.kh / T) * 100).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}%`])}"/>`; at += w; return s; }).join("");
        return `<div class="qpie"><svg viewBox="0 0 120 120" role="img" aria-label="Tỷ lệ khách hàng theo loại quà">${arcs}</svg><table>${l.map((g) => `<tr><td><i style="background:${mau(g.n)}"></i>${esc(g.n)}</td><td><b>${vnN(g.kh)}</b> khách</td><td>${((g.kh / T) * 100).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}%</td></tr>`).join("")}</table></div>`;
      },
      soluong_nhom: () => vcol(top("nhom", "sl"), "sl", false, sLine),
      soluong_nvkd: () => lg + hbar(top("nvkd", "sl"), "sl", true, sLine),
      soluong_mien: () => lg + vcol(top("mien", "sl"), "sl", true, sLine),
      soluong_tinh: () => lg + `<div class="qcols">${hbar(top("tinh", "sl"), "sl", true, sLine)}</div>`,
      bang: () => {
        if (!DIM.some(([k]) => k === P.dim)) P.dim = (DIM[0] || ["nvkd"])[0];
        const l = top(P.dim, hasT ? "tien" : "sl"), ts = P.dim === "suat" ? [] : types, tr = (g, c) => `<tr${c ? ` class="${c}"` : ""}><td>${esc(g.n)}</td><td class="num">${vnN(g.kh)}</td><td class="num">${vnN(g.sl)}</td>${ts.map((t) => `<td class="num">${vnN(g.by[t])}</td>`).join("")}${hasT ? `<td class="num">${vnN(g.tien)}</td>` : ""}<td class="num">${vnN(g.done)}</td><td class="num">${vnN(g.sl - g.done)}</td></tr>`;
        return `<div class="q2seg qdim">${DIM.map(([k, t]) => `<button type="button" class="${k === P.dim ? "on" : ""}" data-dim="${k}">${t}</button>`).join("")}</div><div class="tw"><table><thead><tr><th>${esc((DIM.find(([k]) => k === P.dim) || ["", ""])[1])}</th><th class="num">Khách hàng</th><th class="num">Số quà</th>${ts.map((t) => `<th class="num">${esc(t)}</th>`).join("")}${hasT ? '<th class="num">Giá trị (đ)</th>' : ""}<th class="num">Đã tặng</th><th class="num">Còn lại</th></tr></thead><tbody>${l.map((g) => tr(g)).join("")}${tr({ n: "Tổng cộng", kh: khs(rows), sl: TOT, tien: hasT ? sum(rows, tien) : 0, done: DONE, by: Object.fromEntries(types.map((t) => [t, sum(rows.filter((r) => typeOf(r) === t), sl)])) }, "tot")}</tbody></table></div>`;
      },
    };
    // Khối không có gì để so sánh (chỉ 1 NVKD / 1 nhóm) hoặc thiếu cột thì ẩn; khi có khối bị ẩn hoặc ít NVKD (khối cao sẽ trống), các khối chia đôi trang cho đều
    const nOf = (k) => new Set(rows.map((r) => qStr(r.v[k])).filter(Boolean)).size;
    const co = (k) => VE[k] && !(/^giatri/.test(k) && !hasT) && !(/_nvkd$/.test(k) && nOf("nvkd") < 2) && !(/_nhom$/.test(k) && nOf("nhom") < 2) && !(/_mien$/.test(k) && !found("mien")) && !(/_tinh$/.test(k) && !found("tinh"));
    const B = QUA_KHOI.filter((b) => co(b.khoi)), thieu = B.length < QUA_KHOI.filter((b) => VE[b.khoi]).length || nOf("nvkd") < 8;
    if (thieu) { const h = B.filter((b) => b.rong < 12); B.forEach((b, i) => { B[i] = b.rong < 12 ? { ...b, rong: h.length % 2 && b === h[h.length - 1] ? 12 : 6, cao: 1 } : b; }); }
    const miss = [["suat", "Tên suất quà"], ["sl", "Số lượng"], ["tien", "Thành tiền"], ["mien", "Miền"], ["tinh", "Tỉnh"], ["tiendo", "Tiến độ"], ["nvkd", "NVKD"], ["nhom", "Nhóm KD"]].filter(([k]) => !found(k) && !(k === "tien" && hasT) && !(k === "tiendo" && found("tiendo_cu"))).map((x) => x[1]);
    const uniq = (k) => [...new Set(inY.flatMap((r) => (k === "nvkd" ? names(r.v[k]) : [qStr(r.v[k])])).filter(Boolean))].sort((a, b) => a.localeCompare(b, "vi"));
    const flt = (id, k, cur, l) => `<select id="${id}"><option value="">${l}: Tất cả</option>${withCur(uniq(k), cur).map((x) => `<option value="${esc(x)}"${x === cur ? " selected" : ""}>${esc(x)}</option>`).join("")}</select>`;
    const kpi = (l, v, c) => `<div class="card qk"><div class="l">${c ? `<i style="background:${c}"></i>` : ""}${esc(l)}</div><div class="n">${v}</div></div>`;
    host.innerHTML = `<div class="qdash"><div class="dxbar fbar">${fBox("qd", quaYSel(st) + (role !== "Nhân viên" ? flt("qdnh", "nhom", P.nhom, "Nhóm KD") + flt("qdnv", "nvkd", P.nv, "NVKD") : ""))}${fSum(["Tết " + Y, P.nhom, P.nv])}${fBtn("qd")}<span class="sp"></span><button class="btn sm" type="button" id="qdr">${ic("refresh")} Làm mới</button></div>` +
      (admin && miss.length ? `<div class="card" style="padding:8px 12px;margin-bottom:10px;border-color:#f5c26b;background:#fffbea;font-size:13px">App chưa nhận ra cột: <b>${esc(miss.join(", "))}</b> trong bảng "${esc(st.meta.table || "")}" nên các khối liên quan đang ẩn. Đổi tên cột trong Base cho gần đúng, hoặc gửi tên cột để sửa app.</div>` : "") +
      `<div class="qks">${hasT ? kpi("Tổng giá trị đề xuất (VNĐ)", vnN(sum(rows, tien))) : ""}${kpi("Tổng số gói quà", vnN(TOT))}${kpi("Khách hàng được đề xuất quà", vnN(khs(rows)))}${types.map((t) => kpi(tenLoai(t), vnN(sum(rows.filter((r) => typeOf(r) === t), sl)), mau(t))).join("")}</div>` +
      `<div class="qg12">${B.map((b) => `<section class="card q2card" style="--r:${b.rong};--c:${b.cao || 1}"><div class="q2h"><h3>${esc(b.ten)}</h3></div><div class="q2b">${VE[b.khoi]()}</div></section>`).join("")}</div></div>`;
    quaYOn(host, viewQuaDash);
    const on = (id, fn) => { const e = $(id); if (e) e.onchange = fn; };
    on("qdnh", (e) => { P.nhom = e.target.value; P.nv = ""; viewQuaDash(); }); on("qdnv", (e) => { P.nv = e.target.value; viewQuaDash(); });
    $("qdr").onclick = () => entLoad("qua", true);
    host.querySelectorAll("[data-dim]").forEach((b) => { b.onclick = () => { const y = scrollY; P.dim = b.getAttribute("data-dim"); viewQuaDash(); scrollTo(0, y); }; });
    // Rê chuột / chạm vào cột: hiện số chi tiết
    let T = $("qdtip"); if (!T) { T = document.createElement("div"); T.id = "qdtip"; T.className = "q2tip qdt"; document.body.appendChild(T); }
    T.style.opacity = 0;
    const hide = () => { T.style.opacity = 0; };
    host.querySelectorAll("[data-tip]").forEach((e) => {
      const show = () => { const b = (e.querySelector(".qbr") || e).getBoundingClientRect(), [h, ...l] = e.getAttribute("data-tip").split("\n"); T.innerHTML = `<b>${esc(h)}</b>${l.map((x) => `<br>${esc(x)}`).join("")}`; const w = T.offsetWidth / 2 + 6, x = Math.min(Math.max(b.left + b.width / 2, w), innerWidth - w), up = b.top - T.offsetHeight - 8; T.style.left = x + "px"; T.style.top = (up > 60 ? up : b.bottom + 8) + "px"; T.style.opacity = 1; };
      e.onmouseenter = show; e.onfocus = show; e.onmouseleave = hide; e.onblur = hide;
    });
    if (!S.quaTip) { S.quaTip = true; addEventListener("scroll", () => { const t = $("qdtip"); if (t) t.style.opacity = 0; }, { passive: true }); }
  }
  /* ---- Lịch tặng quà tết (Quản trị hoạt động khách hàng → Chăm sóc) ---- */
  // Danh sách do công ty lập trong bảng "Đề xuất quà tết"; NVKD chỉ điền 4 cột QUA_ED ở dòng mình phụ trách (máy chủ đánh dấu r.own và chặn các dòng khác)
  const QUA_ED = ["lich", "hinhthuc", "tiendo", "nguoidi"];
  function viewQua() {
    if (!waitEnts(["qua"], "quav", viewQua)) return; // tên khác "qua" để danh sách chung của thực thể không vẽ đè
    const host = $("ev"), st = E.qua;
    if (st.missing) { host.innerHTML = '<div class="card"><div class="empty">Chưa thấy bảng "Đề xuất quà tết" trong Base (cần các cột: Tên khách hàng, NVKD, Nhóm KD, Tỉnh, Tên suất quà, Số lượng, Dự kiến lịch đi TT, Hình thức, Tiến độ, Người đi cùng).</div></div>'; return; }
    const P = S.qua = S.qua || { s: "", nv: "", nhom: "", tinh: "", td: "", f: "" };
    const role = S.boot.user.role, admin = role === "Admin";
    const str = (x) => String(x == null ? "" : x).trim();
    const D = P.dirty = P.dirty || new Map(); // bản nháp chưa lưu: id → { cột: giá trị }, bấm "Lưu" mới ghi vào Base
    const val = (r, k) => { const d = D.get(r.id); return d && k in d ? d[k] : r.v[k]; };
    const kindK = (k) => (fmeta(st, k) || {}).kind || "none";
    const canK = (k) => ["date", "datetime", "sel", "multi", "text", ...(k === "tiendo" ? ["bool"] : [])].includes(kindK(k)); // cột ghi được trong Base
    const mine = (r) => S.boot.canWrite && (admin || r.own === true);
    const Y = quaCurY(st), inY = st.rows.filter((r) => quaYear(r) === Y), rows = inY.filter((r) => str(r.v.khach)), blank = inY.length - rows.length;
    const uniq = (k) => [...new Set(rows.map((r) => str(r.v[k])).filter(Boolean))].sort((a, b) => a.localeCompare(b, "vi"));
    // Lựa chọn của cột: theo Base; cột không có sẵn lựa chọn thì lấy theo Hồ sơ nhân sự (Người đi cùng) và các giá trị đang có
    const opts = {};
    for (const k of ["hinhthuc", "tiendo", "nguoidi"]) { const a = (fmeta(st, k) || {}).options || [], b = (fmeta(st, k + "_cu") || {}).options || []; opts[k] = a.length ? a : b.length ? b : [...new Set([...(k === "nguoidi" ? st.meta.people || [] : []), ...uniq(k)])]; }
    // Tiến độ là nút tích: tích = đã hoàn thành, bỏ tích = để trống. Giá trị ghi vào Base theo kiểu cột (ô tích hoặc lựa chọn có chữ "hoàn thành")
    const tdBool = kindK("tiendo") === "bool", tdOn = tdBool || opts.tiendo.find((x) => quaDone({ v: { tiendo: x } }) && /hoan thanh/.test(nz(x))) || opts.tiendo.find((x) => quaDone({ v: { tiendo: x } })) || "Đã hoàn thành", tdOff = tdBool ? false : "";
    const has = (r) => typeof r.v.lich === "number" || !!str(r.v.lich);
    // Theo các bộ lọc phía trên (3 ô số liệu đếm trên danh sách này); P.f là ô số liệu đang bấm, chỉ lọc danh sách bên dưới
    const fil = !!(P.s || P.nv || P.nhom || P.tinh || P.td), inF = rows.filter((r) => (!P.s || nz(r.v.khach).includes(nz(P.s))) && (!P.nv || names(r.v.nvkd).includes(P.nv)) && (!P.nhom || str(r.v.nhom) === P.nhom) && (!P.tinh || str(r.v.tinh) === P.tinh) && (!P.td || (P.td === "1") === quaDone(r)));
    const list0 = inF.filter((r) => !P.f || (P.f === "co") === has(r))
      .sort((a, b) => str(a.v.ma).localeCompare(str(b.v.ma), "vi", { numeric: true }) || (a.ct || 0) - (b.ct || 0)); // thứ tự như trong Base
    // Cột của lưới: [khóa, tên cột, kiểu, bề rộng, lớp]. Nhóm, sắp xếp theo dữ liệu đã lưu: sửa xong bấm Lưu dòng mới chuyển nhóm
    const qty = (l) => l.reduce((n, r) => n + qNum(r.v.sl), 0), dt = /^date/.test(kindK("lich")) ? "date" : "text";
    const COL = [["khach", "Tên khách hàng", "text", 320], ["tinh", "Tỉnh", "text", 78], ["nvkd", "NVKD", "person", 84], ["suat", "Tên suất quà", "text", 56, "wr qsm"], ["sl", "Số lượng", "num", 54, "wr qsl"], ["lich", "Dự kiến lịch đi TT", dt, 118, "wr"], ["hinhthuc", "Hình thức", "text", 84, "wr"], ["tiendo", "Tiến độ hoàn thành", "bool", 78, "wr qsl"], ["nguoidi", "Người đi cùng", "text", 110, "wr"], ["nhom", "Nhóm KD", "text", 80, "wr"]];
    const G = gvReg("qua", { card: true, cols: COL, defG: "nvkd", all: rows, dateUp: true, get: (r, k) => (k === "tiendo" ? quaDone(r) : k === "sl" ? (str(r.v.sl) ? qNum(r.v.sl) : null) : k === "lich" ? r.v.lich : str(r.v[k])),
      note: (l) => `${vnN(l.length)} khách · đã tặng ${vnN(qty(l.filter(quaDone)))}/${vnN(qty(l))}`, sums: { sl: (l) => vnN(qty(l)) }, top: () => { P.pg = 1; }, re: () => { if (S.curEnt === "quav" && $("ev")) viewQua(); } });
    const list = gvSort("qua", list0), units = gvUnits("qua", list), by = G.by, cols = gvCols("qua", by).map((k) => gvCol(G, k)), ks = ["", ...cols.map((c) => c[0])], color = gvColor("qua");
    const PS = 50, pages = Math.max(1, Math.ceil(units.length / PS)), fkey = [Y, P.s, P.nv, P.nhom, P.tinh, P.td, P.f].join("|");
    if (P.fkey !== fkey) { P.fkey = fkey; P.pg = 1; }
    P.pg = Math.min(Math.max(1, P.pg || 1), pages);
    const off = (P.pg - 1) * PS;
    const pager = pages > 1 ? `<div class="dxpg"><span class="mut">Trang ${P.pg} / ${pages}, ${list.length} dòng</span><span class="sp"></span><button class="btn sm" type="button" data-pg="${P.pg - 1}"${P.pg > 1 ? "" : " disabled"}>‹ Trước</button>${Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - P.pg) <= 2).map((n, i, a) => (i && n - a[i - 1] > 1 ? '<span class="mut">…</span>' : "") + `<button class="btn sm${n === P.pg ? " p" : ""}" type="button" data-pg="${n}">${n}</button>`).join("")}<button class="btn sm" type="button" data-pg="${P.pg + 1}"${P.pg < pages ? "" : " disabled"}>Sau ›</button></div>` : "";
    const show = (r, k) => { const v = r.v[k]; return v == null || v === "" ? '<span class="mut">—</span>' : k === "lich" ? fmtDate(v) : esc(v); };
    const ctl = (r, k) => {
      if (k === "tiendo") { const w = mine(r) && canK(k), dt = D.get(r.id); return `<label class="qcl"${str(r.v.tiendo) && !tdBool ? ` title="Trong Base: ${esc(str(r.v.tiendo))}"` : ""}><input type="checkbox" class="qin qck${dt && k in dt ? " dirty" : ""}" data-id="${esc(r.id)}" data-k="tiendo" aria-label="Đã hoàn thành"${quaDone({ v: { tiendo: val(r, k) } }) ? " checked" : ""}${w ? "" : " disabled"}><em>Hoàn thành</em></label>`; }
      if (!mine(r) || !canK(k)) return show(r, k);
      const v = val(r, k), dt = D.get(r.id), at = `class="qin${dt && k in dt ? " dirty" : ""}" data-id="${esc(r.id)}" data-k="${k}" aria-label="${esc((fmeta(st, k) || {}).label || "")}"`;
      if (k === "lich") return /^date/.test(kindK(k)) ? `<input type="date" ${at} value="${typeof v === "number" ? toLocalInput(v) : ""}">` : `<input type="text" ${at} value="${esc(str(v))}">`;
      if (!opts[k].length) return `<input type="text" ${at} value="${esc(str(v))}">`;
      const o = opts[k], c = str(v);
      return `<select ${at}><option value="">— Chọn —</option>${(c && !o.includes(c) ? [c, ...o] : o).map((x) => `<option value="${esc(x)}"${x === c ? " selected" : ""}>${esc(x)}</option>`).join("")}</select>`;
    };
    // chỉ vẽ bảng (máy tính) hoặc thẻ (điện thoại) theo bề rộng, khớp với mốc 640px trong app.css; đổi bề rộng thì vẽ lại
    const nar = S.quaNar = host.getBoundingClientRect().width <= 640;
    if (!S.quaRs) { S.quaRs = true; addEventListener("resize", () => { const h = $("ev"); if (S.curEnt === "quav" && h && (h.getBoundingClientRect().width <= 640) !== S.quaNar) viewQua(); }); }
    const cell = (r, k) => (k === "khach" ? `<td class="dxname"><b>${esc(r.v.khach)}</b></td>` : QUA_ED.includes(k) ? `<td${k === "tiendo" ? ' class="qsl"' : ""}>${ctl(r, k)}</td>` : `<td${k === "sl" ? ' class="qsl"' : k === "suat" ? ' class="qsm"' : ""}>${esc(str(r.v[k]))}</td>`);
    const row = (r, n) => `<tr${gvRc(color(r))}><td class="num">${n}</td>${cols.map(([k]) => cell(r, k)).join("")}</tr>`;
    const mCard = (r) => `<div${gvRc(color(r), "dxc")}><div class="h"><b>${esc(r.v.khach)}</b></div><div class="mut">${esc([!by.includes("nvkd") && r.v.nvkd, !by.includes("nhom") && r.v.nhom, r.v.tinh].filter(Boolean).join(" · "))}</div><div class="qg">${esc([r.v.suat, r.v.sl == null ? "" : "Số lượng: " + r.v.sl].filter(Boolean).join(" · "))}</div><div class="r">${[["lich", "Dự kiến lịch đi TT"], ["hinhthuc", "Hình thức"], ["tiendo", "Tiến độ"], ["nguoidi", "Người đi cùng"]].map(([k, l]) => `<div><span>${l}</span>${ctl(r, k)}</div>`).join("")}</div></div>`;
    const miss = (st.meta.fields || []).filter((f) => !f.found && st.meta.list.includes(f.k)).map((f) => f.label);
    const card = (k, l, n, c) => `<div class="card stat${P.f === k ? " on" : ""}" data-qf="${k}"><div class="l">${l}</div><div class="n"${c ? ` style="color:${c}"` : ""}>${n}</div></div>`;
    const opt = (v, cur, lab) => `<option value="${esc(v)}"${v === cur ? " selected" : ""}>${esc(lab || v)}</option>`;
    const flt = (id, k, cur, lab) => `<select id="${id}">${opt("", cur, lab + ": Tất cả")}${withCur(k === "nvkd" ? [...new Set(uniq(k).flatMap(names))] : uniq(k), cur).map((x) => opt(x, cur)).join("")}</select>`;
    const nCo = inF.filter(has).length;
    // vẽ lại khi đang gõ (tải ngầm xong): giữ con trỏ ở đúng ô
    const fo = document.activeElement, keep = fo && host.contains(fo) && fo.classList.contains("qin") ? { id: fo.getAttribute("data-id"), k: fo.getAttribute("data-k"), card: !!fo.closest(".dxcards"), s: fo.type === "text" ? fo.selectionStart : null, e: fo.type === "text" ? fo.selectionEnd : null } : null;
    host.innerHTML = `<div class="dxbar fbar">` + fBox("qua", `${quaYSel(st)}<input id="qs" placeholder="Tìm khách hàng…" value="${esc(P.s)}">` +
      (role !== "Nhân viên" ? flt("qnv", "nvkd", P.nv, "NVKD") + flt("qnh", "nhom", P.nhom, "Nhóm KD") : "") + flt("qti", "tinh", P.tinh, "Tỉnh") + `<select id="qtd">${opt("", P.td, "Tiến độ: Tất cả")}${opt("1", P.td, "Đã hoàn thành")}${opt("0", P.td, "Chưa hoàn thành")}</select>`) +
      fSum(["Tết " + Y, P.nv, P.nhom, P.tinh, P.td && (P.td === "1" ? "Đã hoàn thành" : "Chưa hoàn thành"), P.s && `"${P.s}"`]) + fBtn("qua") + gvBar("qua") +
      `<span class="qbt"><button class="btn sm" type="button" id="qx">Hủy thay đổi</button><button class="btn sm p" type="button" id="qsave">Lưu</button><button class="btn sm" type="button" id="qr">${ic("refresh")} Làm mới</button></span></div>` +
      (admin && miss.length ? `<div class="card" style="padding:8px 12px;margin-bottom:10px;border-color:#f5c26b;background:#fffbea;font-size:13px">App chưa nhận ra cột: <b>${esc(miss.join(", "))}</b> trong bảng "${esc(st.meta.table || "")}". Đổi tên cột trong Base cho gần đúng, hoặc gửi tên cột để sửa app.</div>` : "") +
      `<div class="stats dxst q3">${card("", fil ? "Khách theo bộ lọc" : "Khách trong danh sách", inF.length)}${card("co", "Đã có lịch đi TT", nCo, "var(--ok)")}${card("chua", "Chưa có lịch đi TT", inF.length - nCo, "var(--warn)")}</div>` +
      `<div class="card dxw"><div class="dxt qt"><table style="min-width:${cols.reduce((n, c) => n + c[3], 42)}px"><colgroup><col style="width:42px">${cols.map((c) => (c[0] === "khach" ? "<col>" : `<col style="width:${c[3]}px">`)).join("")}</colgroup><thead><tr><th>STT</th>${cols.map(([k, t, , , c]) => gvTh("qua", k, t, c)).join("")}</tr></thead><tbody>` +
      (nar ? "" : gvHtml(units, off, PS, (g, lv, again) => gvTr(G, g, lv, again, ks, G.sums), row)) + (list.length ? "" : `<tr><td colspan="${ks.length}"><div class="empty">Không có khách hàng nào</div></td></tr>`) +
      `</tbody></table></div><div class="dxcards">${(!nar ? "" : gvHtml(units, off, PS, (g, lv, again) => `<div ${gvAt(G, g, lv)}>${gvHead(G, g, again)}</div>`, mCard)) || '<div class="empty">Không có khách hàng nào</div>'}</div>${pager}` +
      `<div class="mut anote" style="font-size:12px;padding:8px 2px 0">Danh sách lấy từ bảng "${esc(st.meta.table || "")}". NVKD chỉ sửa được 4 cột Dự kiến lịch đi TT, Hình thức, Tiến độ (tích khi đã tặng xong), Người đi cùng ở dòng mình phụ trách, xong bấm <b>Lưu</b> để ghi vào Base. Bấm tên cột để sắp xếp, bấm lần nữa để đảo chiều.${blank ? ` Có ${blank} dòng trống tên khách hàng trong Base đang được ẩn.` : ""} Nhân viên thấy khách mình phụ trách, Trưởng phòng thấy nhóm, Admin thấy và sửa được hết.</div></div><div class="qfl" id="qfl"><span id="qfn"></span><button class="btn sm p" type="button" id="qfs">Lưu</button></div>`;
    const re = () => viewQua();
    const on = (id, ev, fn) => { const e = $(id); if (e) e[ev] = fn; };
    quaYOn(host, re);
    on("qs", "oninput", (e) => { P.s = e.target.value; clearTimeout(S.quaT); S.quaT = setTimeout(() => { if (S.curEnt !== "quav") return; re(); const x = $("qs"); if (x) { x.focus(); x.setSelectionRange(x.value.length, x.value.length); } }, 250); });
    for (const [id, k] of [["qnv", "nv"], ["qnh", "nhom"], ["qti", "tinh"], ["qtd", "td"]]) on(id, "onchange", (e) => { P[k] = e.target.value; re(); });
    on("qr", "onclick", () => entLoad("qua", true));

    host.querySelectorAll("[data-pg]").forEach((e) => { e.onclick = () => { P.pg = +e.getAttribute("data-pg"); re(); const w = host.querySelector(".dxw"); if (w) w.scrollIntoView({ block: "start", behavior: "smooth" }); }; });
    host.querySelectorAll("[data-qf]").forEach((e) => { e.onclick = () => { const k = e.getAttribute("data-qf"); P.f = P.f === k ? "" : k; re(); }; });
    const btn = () => { const b = $("qsave"), x = $("qx"); if (b && !S.quaBusy) { b.disabled = !D.size; b.textContent = "Lưu" + (D.size ? ` (${D.size})` : ""); } if (x) x.style.display = D.size ? "" : "none"; if ($("qfl")) { $("qfl").style.display = D.size ? "" : "none"; $("qfn").textContent = D.size + " dòng chưa lưu"; } };
    btn();
    host.querySelectorAll(".qin").forEach((e) => {
      e.oninput = () => {
        const id = e.getAttribute("data-id"), k = e.getAttribute("data-k"), r = st.rows.find((x) => x.id === id); if (!r) return;
        const ck = e.type === "checkbox", v = ck ? (e.checked ? tdOn : tdOff) : e.type === "date" ? (e.value ? new Date(e.value + "T00:00:00").getTime() : "") : e.value, d = { ...(D.get(id) || {}) };
        const old = e.type === "date" ? (typeof r.v[k] === "number" ? toLocalInput(r.v[k]) : "") : str(r.v[k]);
        if (ck ? e.checked === quaDone(r) : e.value.trim() === old) delete d[k]; else d[k] = v;
        if (Object.keys(d).length) D.set(id, d); else D.delete(id);
        // ô ở bảng và ở thẻ điện thoại cùng một dữ liệu
        host.querySelectorAll(`.qin[data-k="${k}"][data-id="${CSS.escape(id)}"]`).forEach((x) => { if (x !== e) { if (ck) x.checked = e.checked; else x.value = e.value; } x.classList.toggle("dirty", k in d); });
        btn();
      };
    });
    on("qfs", "onclick", () => $("qsave").click());
    on("qx", "onclick", () => { D.clear(); re(); });
    on("qsave", "onclick", async () => {
      const b = $("qsave"); if (!D.size || S.quaBusy) return;
      S.quaBusy = true; if (b) { b.disabled = true; b.textContent = "Đang lưu…"; }
      let ok = 0; const bad = [];
      try {
        for (const [id, d] of [...D.entries()]) {
          const r = st.rows.find((x) => x.id === id); if (!r) { D.delete(id); continue; }
          const fields = {}; for (const k of Object.keys(d)) fields[k] = typeof d[k] === "string" ? d[k].trim() : d[k];
          if (typeof fields.lich === "number" && Math.abs(new Date(fields.lich).getFullYear() - new Date().getFullYear()) > 5) { bad.push(r.v.khach + ": ngày dự kiến đi chưa đúng (" + fmtDate(fields.lich) + ")"); continue; }
          try {
            const res = await api(`/api/e/qua/${encodeURIComponent(id)}`, { method: "PATCH", body: { fields, fast: true } });
            const fail = (res.failed || []).map((x) => x.col), left = {};
            for (const k of Object.keys(fields)) if (fail.some((c) => nz(c).replace(/ ?\(app\)$/, "") === nz((fmeta(st, k) || {}).label))) left[k] = d[k]; else if (fields[k] === "") delete r.v[k]; else r.v[k] = fields[k];
            if (fail.length) { bad.push(r.v.khach + ": chưa ghi được cột " + fail.join(", ")); if (Object.keys(left).length) D.set(id, left); else D.delete(id); } else { D.delete(id); ok++; }
          } catch (e) { bad.push(r.v.khach + ": " + e.message); }
        }
      } finally { S.quaBusy = false; }
      toast(bad.length ? `Đã lưu ${ok} dòng, ${bad.length} dòng chưa lưu được: ${bad[0]}` : `Đã lưu ${ok} dòng`);
      if (S.curEnt === "quav") re();
    });
    if (!S.quaBU) { S.quaBU = true; addEventListener("beforeunload", (ev) => { if (S.qua && S.qua.dirty && S.qua.dirty.size) { ev.preventDefault(); ev.returnValue = ""; } }); }
    if (keep) { const el = host.querySelector(`${keep.card ? ".dxcards" : ".dxt"} .qin[data-k="${keep.k}"][data-id="${CSS.escape(keep.id)}"]`); if (el) { el.focus(); if (keep.s != null) try { el.setSelectionRange(keep.s, keep.e); } catch { /* ô chọn */ } } }
  }
  function viewLapMT() {
    if (!waitEnts(["mt", "kh"], "lapmt", viewLapMT)) return;
    const host = $("ev"), st = E.mt;
    if (st.missing) { host.innerHTML = `<div class="card"><div class="empty">Chưa thấy bảng Mục tiêu tuần trong Base. Tạo bảng có tên chứa "Mục tiêu tuần" với các cột: Mã mục tiêu tuần, Tuần, Khách hàng, Nhân viên, Mục tiêu thị trường, Mục tiêu telesale, Mục tiêu sản lượng giao hàng đặt, Sản lượng bán hàng tồn, Sản lượng hàng đặt ký mới.</div></div>`; return; }
    const now = isoWeekC(Date.now());
    const L = S.lmt = S.lmt || { week: wkKeyC(now.y, now.w), q: "", pick: new Map(), dirty: new Map(), mine: true, weekOk: false };
    // nhãn tuần: "Tuần 51/2026 (14/12 – 20/12)"
    const wkLabel = (() => { const [y, ww] = L.week.split("-W").map(Number), j4 = new Date(y, 0, 4), mon = new Date(j4.getTime() - ((j4.getDay() + 6) % 7) * 864e5 + (ww - 1) * 7 * 864e5), sun = new Date(mon.getTime() + 6 * 864e5), dm = (d) => `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`; return `Tuần ${ww}/${y} (${dm(mon)} – ${dm(sun)})`; })();
    const [wy] = L.week.split("-W").map(Number);
    const fm = (k) => fmeta(st, k), has = (k) => fm(k) && fm(k).found;
    const cols = MT_T.filter(has), me = nz(S.boot.user.name || "").trim();
    const khBy = new Map(); for (const r of (E.kh && E.kh.rows) || []) { khBy.set(r.id, r); khBy.set(nz(r.v.ten || "").trim(), r); }

    const rows = st.rows.filter((r) => weekKeyC(r.v.tuan, wy) === L.week && (!L.mine || !has("nv") || !r.v.nv || nz(r.v.nv).includes(me)))
      .sort((a, b) => String(a.v.ma || "").localeCompare(String(b.v.ma || ""), "vi", { numeric: true }));
    const inWeek = new Set(rows.map((r) => nz(String(r.v.khach || "")).trim()));
    const locked = (r) => S.boot.user.role !== "Admin" && /da duyet|(?<!(khong|cho|dang|chua) )phe duyet|^duyet$|da chot|khoa/.test(nz(r.v.trangthai || "").trim());
    const val = (r, k) => (L.dirty.has(r.id) && k in L.dirty.get(r.id) ? L.dirty.get(r.id)[k] : r.v[k]);
    const nDirty = L.dirty.size;
    const mtW = !!S.boot.canWrite || canAdd("mt"); // ô mục tiêu: người có quyền Sửa hoặc Thêm (vừa lập tuần) đều nhập được
    // Kết quả tìm khách hàng (chỉ hiện khi đã gõ)
    const q = L.q.trim();
    const found = q ? E.kh.rows.filter((r) => !r.v.thuhoi).map((r) => ({ r, s: Math.max(fuzzy(q, r.v.ten || ""), [r.v.malark, r.v.mst, r.v.sdtdn].some((x) => x && nz(x).includes(nz(q))) ? 90 : 0) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 25) : [];
    const pickBar = () => (L.pick.size ? `<span>Đã chọn <b>${L.pick.size}</b> khách hàng: ${esc([...L.pick.values()].slice(0, 4).map((x) => x.name).join(", "))}${L.pick.size > 4 ? "…" : ""}</span><button class="btn sm" id="mtclr" type="button">Bỏ chọn</button>` : '<span class="mut" style="font-size:12px">Tích chọn khách hàng ở kết quả tìm kiếm (chọn được nhiều), rồi bấm Thêm</span>') + `<span class="sp"></span><button class="btn ok sm" id="mtadd" type="button"${L.pick.size ? "" : " disabled"}>＋ Thêm vào mục tiêu ${esc(wkLabel)}</button>`;
    const cell = (r, k) => { const f = fm(k), v = val(r, k), num = f.kind === "num", d = L.dirty.has(r.id) && k in L.dirty.get(r.id);
      return `<td data-l="${esc(f.label)}"><input class="mtin${d ? " dirty" : ""}" data-id="${esc(r.id)}" data-k="${k}" ${num ? 'type="number" step="any" inputmode="decimal"' : 'type="text"'} value="${esc(v == null ? "" : v)}"${locked(r) || !mtW ? " disabled" : ""}></td>`; };
    // Lưới: nhóm mặc định theo nhân viên khi xem của nhiều người
    const kv = (r) => (has("ma") && r.v.ma ? r.v.ma : r.v.khach || ""), G = gvReg("lapmt", { cols: [["kh", has("ma") ? "Mã mục tiêu tuần" : "Khách hàng", "text"], ...(!L.mine && has("nv") ? [["nv", "Nhân viên", "person"]] : []), ...cols.map((k) => [k, fm(k).label, fm(k).kind === "num" ? "num" : "text"]), ...(has("trangthai") ? [["trangthai", "Trạng thái", "text"]] : [])], defG: "nv", all: rows, unit: "khách",
      get: (r, k) => (k === "kh" ? kv(r) : r.v[k]), sums: Object.fromEntries(cols.map((k) => [k, (l) => sumK(l, k, val).toLocaleString("vi-VN")])), re: () => { if (S.curEnt === "lapmt" && $("ev")) viewLapMT(); } });
    const units = gvUnits("lapmt", gvSort("lapmt", rows)), gc = gvCols("lapmt", G.by), color = gvColor("lapmt");
    const C = { kh: (r) => (has("ma") ? `<td data-l="Mã" title="${esc(r.v.khach || "")}">${r.v.ma ? esc(r.v.ma) : `<b>${esc(r.v.khach || "")}</b>`}</td>` : `<td data-l="Khách hàng"><b>${esc(r.v.khach || "")}</b></td>`), nv: (r) => `<td data-l="Nhân viên">${esc(r.v.nv || "")}</td>`, trangthai: (r) => `<td data-l="Trạng thái">${r.v.trangthai ? `<span class="tag">${esc(r.v.trangthai)}</span>` : ""}</td>` };
    host.innerHTML =
      `<div class="card"><div class="bar sub mtbar"><label class="mtstep">① Chọn tuần lập mục tiêu</label><button class="btn sm" id="mtp" type="button" title="Tuần trước">◀</button><input type="week" id="mtw" value="${esc(L.week)}"><button class="btn sm" id="mtn" type="button" title="Tuần sau">▶</button><label class="mtchk"><input type="checkbox" id="mtmine"${L.mine ? " checked" : ""}> Chỉ của tôi</label><span class="sp"></span>` +
      (mtW ? `<button class="btn p sm" id="mtsave" type="button"${nDirty ? "" : " disabled"}>💾 Lưu${nDirty ? ` (${nDirty})` : ""}</button>` : "") + `</div>` +
      (canAdd("mt") && !L.weekOk ? `<div class="bar sub mtbar"><span>Đang chọn: <b>${esc(wkLabel)}</b></span><span class="sp"></span><button class="btn p sm" id="mtok" type="button">✓ Lập mục tiêu cho tuần này</button></div>` : "") +
      (canAdd("mt") && L.weekOk ? `<div class="mtpick"><div class="mtstep" style="padding:8px 2px 4px">② Chọn khách hàng cho <b>${esc(wkLabel)}</b> <a href="#" id="mtchg" style="font-size:12px;margin-left:6px">Đổi tuần</a></div><input id="mtq" placeholder="Gõ tên, mã Lark, MST hoặc SĐT khách hàng để thêm vào mục tiêu tuần…" value="${esc(L.q)}" autocomplete="off">` +
        (q ? `<div class="mtres">${found.length ? found.map(({ r }) => { const inw = inWeek.has(nz(r.v.ten || "").trim()); return `<label class="mtr${inw ? " in" : ""}"><input type="checkbox" data-kh="${esc(r.id)}"${L.pick.has(r.id) || inw ? " checked" : ""}${inw ? " disabled" : ""}><b>${esc(r.v.ten || "")}</b><span class="mut">${esc([r.v.malark, r.v.tinh, r.v.diachi_moi].filter(Boolean).join(" · "))}</span>${inw ? '<span class="tag">Đã có trong tuần</span>' : ""}</label>`; }).join("") : '<div class="empty" style="padding:10px">Không tìm thấy khách hàng</div>'}</div>` : "") +
        `<div class="bar sub" id="mtpb">${pickBar()}</div></div>` : "") +
      `</div>` +
      statCards([["Khách hàng trong tuần", rows.length], ["Đã nhập chỉ tiêu", rows.filter((r) => cols.some((k) => { const v = val(r, k); return v !== undefined && v !== null && v !== ""; })).length], ["Chưa lưu", nDirty]]
        // tổng của tuần (gồm cả số đang sửa chưa lưu): thị trường, telesale, sản lượng bán tồn, sản lượng bán đặt
        .concat([["mttt", "Tổng thị trường"], ["mttele", "Tổng Telesale"], ["slton", "Tổng SL bán tồn"], ["slgiao", "Tổng SL bán đặt"]].filter(([k]) => has(k)).map(([k, l]) => [l, sumK(rows, k, val)]))) +
      `<div class="card">${rows.length ? `<div class="bar sub">${gvBar("lapmt")}</div>` : ""}<div class="tw mtg"><table><thead><tr><th class="num">STT</th>${gc.map((k) => gvTh("lapmt", k, gvCol(G, k)[1])).join("")}</tr></thead><tbody>` +
      (rows.length ? gvHtml(units, 0, units.length, (g, lv, again) => gvTr(G, g, lv, again, ["", ...gc], G.sums), (r, n) => `<tr${gvRc(color(r))}><td class="stt">${n}</td>${gc.map((k) => (C[k] ? C[k](r) : cell(r, k))).join("")}</tr>`)
        : `<tr><td colspan="9"><div class="empty">Chưa có mục tiêu nào trong tuần này. Tìm và tích chọn khách hàng ở trên để thêm.</div></td></tr>`) +
      `</tbody></table></div></div>` +
      (st.meta && st.meta.missing && st.meta.missing.length ? `<div class="mut anote" style="font-size:12px;padding:8px 2px">Bảng chưa có cột: ${esc(st.meta.missing.filter((x) => !/nguoi nhap|ghi chu|trang thai|nhom/i.test(nz(x))).join(", "))}</div>` : "");
    // Sự kiện
    const w = $("mtw"); w.onchange = () => { if (L.dirty.size && !confirm("Có thay đổi chưa lưu. Đổi tuần sẽ bỏ các thay đổi này?")) { w.value = L.week; return; } L.dirty.clear(); L.week = w.value || L.week; L.weekOk = false; L.pick.clear(); viewLapMT(); };
    const ok = $("mtok"); if (ok) ok.onclick = () => { L.weekOk = true; viewLapMT(); const x = $("mtq"); if (x) x.focus(); };
    const chg = $("mtchg"); if (chg) chg.onclick = (e) => { e.preventDefault(); L.weekOk = false; L.pick.clear(); L.q = ""; viewLapMT(); };
    const shift = (dd) => { if (L.dirty.size && !confirm("Có thay đổi chưa lưu. Đổi tuần sẽ bỏ các thay đổi này?")) return; const [y, ww] = L.week.split("-W").map(Number), j4 = new Date(y, 0, 4), mon = new Date(j4.getTime() - ((j4.getDay() + 6) % 7) * 864e5 + (ww - 1 + dd) * 7 * 864e5 + 3 * 864e5), x = isoWeekC(mon.getTime()); L.dirty.clear(); L.week = wkKeyC(x.y, x.w); L.weekOk = false; L.pick.clear(); viewLapMT(); };
    $("mtp").onclick = () => shift(-1); $("mtn").onclick = () => shift(1);
    $("mtmine").onchange = (e) => { L.mine = e.target.checked; viewLapMT(); };
    const qi = $("mtq");
    if (qi) { qi.oninput = () => { L.q = qi.value; clearTimeout(S.mtT); S.mtT = setTimeout(() => { viewLapMT(); const x = $("mtq"); if (x) { x.focus(); x.setSelectionRange(x.value.length, x.value.length); } }, 250); }; }
    // Tích chọn: chỉ vẽ lại thanh "Đã chọn", giữ nguyên danh sách kết quả và vị trí cuộn
    const wirePick = () => {
      const clr = $("mtclr"); if (clr) clr.onclick = () => { L.pick.clear(); viewLapMT(); };
      const add = $("mtadd"); if (add) add.onclick = () => doAdd(add);
    };
    host.querySelectorAll("[data-kh]").forEach((x) => { x.onchange = () => { const r = khBy.get(x.getAttribute("data-kh")); if (x.checked) L.pick.set(r.id, { id: r.id, name: r.v.ten || "" }); else L.pick.delete(r.id); const pb = $("mtpb"); if (pb) { pb.innerHTML = pickBar(); wirePick(); } }; });
    const doAdd = (add) => {
      add.disabled = true; add.textContent = "Đang thêm…";
      api("/api/e/mt/bulk", { method: "POST", body: { week: L.week, kh: [...L.pick.values()] } }).then((d) => {
        const fl = d.failed || [];
        const msg = `Đã thêm ${d.created} khách hàng vào mục tiêu tuần` + (d.skipped.length ? ` · ${d.skipped.length} khách đã có trong tuần` : "") + (fl.length ? ` · ${fl.length} không thêm được` : "");
        if (fl.length || d.warn) alert(msg + (fl.length ? ":\n\n- " + fl.slice(0, 15).join("\n- ") : "") + (d.warn ? "\n\n" + d.warn : "")); else toast(msg);
        if (!d.created) { add.disabled = false; add.textContent = "＋ Thêm vào mục tiêu " + wkLabel; return; }
        L.pick.clear(); L.q = ""; entLoad("mt", true);
        // Lark có thể cần vài giây mới tìm thấy bản ghi vừa tạo: tải lại thêm một lần
        setTimeout(() => { if (S.curEnt === "lapmt") entLoad("mt", true); }, 3500);
      }).catch((e) => { alert(e.message); add.disabled = false; add.textContent = "＋ Thêm vào mục tiêu " + wkLabel; });
    };
    wirePick();
    host.querySelectorAll(".mtin").forEach((x) => {
      x.oninput = () => {
        const id = x.getAttribute("data-id"), k = x.getAttribute("data-k"), r = st.rows.find((y) => y.id === id), num = x.type === "number";
        const v = x.value === "" ? "" : num ? Number(x.value) : x.value, o = L.dirty.get(id) || {};
        const orig = r.v[k] == null ? "" : r.v[k];
        if (String(v) === String(orig)) delete o[k]; else o[k] = v;
        if (Object.keys(o).length) L.dirty.set(id, o); else L.dirty.delete(id);
        x.classList.toggle("dirty", k in o);
        const b = $("mtsave"); if (b) { b.disabled = !L.dirty.size; b.textContent = "💾 Lưu" + (L.dirty.size ? ` (${L.dirty.size})` : ""); }
      };
    });
    const sv = $("mtsave");
    if (sv) sv.onclick = () => {
      if (!L.dirty.size) return;
      sv.disabled = true; sv.textContent = "Đang lưu…";
      const list = [...L.dirty].map(([id, fields]) => ({ id, fields }));
      api("/api/e/mt/save", { method: "POST", body: { rows: list } }).then((d) => {
        for (const { id, fields } of list) { if ((d.denied || []).includes(id)) continue; const r = st.rows.find((y) => y.id === id); if (r) Object.assign(r.v, fields); L.dirty.delete(id); }
        toast(`Đã lưu ${d.saved} dòng` + (d.denied && d.denied.length ? ` · ${d.denied.length} dòng không sửa được (đã duyệt hoặc không có quyền)` : ""));
        viewLapMT();
      }).catch((e) => { toast(e.message); sv.disabled = false; sv.textContent = "💾 Lưu" + ` (${L.dirty.size})`; });
    };
  }
  // Rời trang khi còn mục tiêu chưa lưu: hỏi lại
  window.addEventListener("beforeunload", (e) => { if (S.lmt && S.lmt.dirty.size) { e.preventDefault(); e.returnValue = ""; } });

  /* ================= PIPELINE BÁN HÀNG (v135, 6 giai đoạn từ v138) ================= */
  const CH_ST = ["Ghi nhận cơ hội", "Đánh giá cơ hội", "Phát triển cơ hội", "Chuyển sang báo giá", "Chốt", "Không chốt"], CH_CLS = { [CH_ST[1]]: "info", [CH_ST[2]]: "pur", [CH_ST[3]]: "warn", "Chốt": "ok", "Không chốt": "bad" };
  const chTag = (s) => `<span class="tag ${CH_CLS[s] || ""}">${esc(s)}</span>`;
  const chLive = (v) => CH_ST.indexOf(v.giaidoan || CH_ST[0]) < 4 && CH_ST.includes(v.giaidoan || CH_ST[0]); // còn đang theo
  const hasCh = () => S.boot.modules.some((m) => m.key === "cohoi");
  const canChEdit = () => !S.boot.preview && (S.boot.editMods || []).includes("cohoi");
  const chVnd = (n) => (n == null || n === "" ? "—" : Math.round(n).toLocaleString("vi-VN") + " đ"), chKg = (n) => (n == null || n === "" ? "—" : n.toLocaleString("vi-VN", { maximumFractionDigits: 3 }) + " kg");
  // Số gõ tay kiểu Việt Nam: "5.000" = 5000, "1.200,5" = 1200,5; "21.5" vẫn hiểu là 21,5. Trống = 0, gõ sai = NaN
  const chNum = (s) => { s = String(s || "").replace(/[\s₫đ]|kg/gi, ""); if (!s) return 0; if (s.includes(",")) s = s.replace(/\./g, "").replace(",", "."); else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ""); return /^\d+(\.\d+)?$/.test(s) ? Number(s) : NaN; };
  const chNumS = (n) => (n ? Number(n).toLocaleString("vi-VN", { maximumFractionDigits: 3 }) : "");
  const chMs = (s) => (s ? new Date(s + "T00:00:00").getTime() : null); // ô ngày → 0 giờ hôm đó

  // Danh sách, Khách hàng 360, lịch hẹn cùng cập nhật sau khi lưu
  function chSync(x, gone) {
    const st = E.ch, id = gone || x.id;
    if (st && st.meta && !st.metaOnly) {
      const i = st.rows.findIndex((r) => r.id === id);
      if (gone) { if (i >= 0) st.rows.splice(i, 1); if (st.sel === gone) st.sel = st.hl = null; } else if (i >= 0) st.rows[i] = x.row; else st.rows.unshift(x.row);
      if (st.ckey && !st.loading) IDB.set(st.ckey, { meta: st.meta, rows: st.rows, at: Date.now() });
      if (S.curEnt === "ch" && $("lst")) entDraw("ch", false, true);
    }
    S.mycAt = 0; k3drop();
    document.querySelectorAll(".dsec[data-opp]").forEach((s) => { s.removeAttribute("data-loaded"); if (s.style.display !== "none") loadOpp(s); });
    if ($("vkh") || $("vhen")) loadMyCus(true);
  }
  // Cấu trúc bảng + lựa chọn cho form (giữ 10 phút)
  function ensureCh() {
    const st = E.ch, meta = st && st.meta ? Promise.resolve(true) : api("/api/e/ch?only=meta").then((d) => {
      if (d.missing || !d.meta) { toast("Pipeline bán hàng chưa kết nối dữ liệu. Admin mở mục Pipeline bán hàng để tạo bảng."); return false; }
      if (!E.ch || !E.ch.meta) E.ch = { rows: [], meta: d.meta, next: "", loading: false, F: {}, page: 1, size: autoSize(), sort: d.meta.sort || null, sel: null, compact: false, metaOnly: true };
      return true;
    });
    return meta.then((ok) => ok && (S.chOpt && Date.now() - S.chOpt.at < 600_000 ? true : api("/api/cohoi/opts").then((o) => { S.chOpt = { ...o, at: Date.now() }; return true; }))).catch((e) => { toast(e.message); return false; });
  }
  const chOpts = (l, cur, blank) => (blank != null ? `<option value="">${esc(blank)}</option>` : "") + [...new Set([...(cur && !l.includes(cur) ? [cur] : []), ...l])].map((o) => `<option value="${esc(o)}"${o === cur ? " selected" : ""}>${esc(o)}</option>`).join("");

  /* ---- Kết nối dữ liệu (Admin) ---- */
  function chConnect(host, onReady) {
    if (S.boot.user.role !== "Admin" || S.boot.preview) { host.innerHTML = '<div class="card"><div class="empty">Pipeline bán hàng chưa kết nối dữ liệu. Nhờ Admin mở mục này và bấm Tạo bảng.</div></div>'; return; }
    const draw = (d) => {
      const miss = d.tables.filter((t) => !t.table).length, lack = d.tables.some((t) => t.lack.length);
      host.innerHTML = `<div class="card chcn"><h3>Kết nối dữ liệu</h3><p>${d.ready ? "Đã nối đủ. App đọc và ghi vào ba bảng dưới đây trong Base." : "Module này dùng ba bảng riêng trong Base. Bấm nút bên dưới, app tự tạo bảng và đủ cột. Các bảng cũ trong Base giữ nguyên."}</p>` +
        `<ul>${d.tables.map((t) => `<li><b>${esc(t.table || t.name)}</b> ${!t.table ? '<span class="tag warn">Chưa có</span>' : t.lack.length ? '<span class="tag bad">Thiếu cột</span>' : '<span class="tag ok">Đã nối</span>'}<span>${t.lack.length ? "Thiếu: " + esc(t.lack.join(", ")) : esc(t.what)}</span></li>`).join("")}</ul>` +
        `<p class="mut">Liên kết với bảng khách hàng: <b>${esc(d.kh || "chưa thấy")}</b>. Liên kết với bảng nhân sự: <b>${esc(d.staff || "chưa thấy, NVKD ghi bằng chữ")}</b>.</p>` +
        (d.done && d.done.length ? `<div class="chok">Đã tạo: ${esc(d.done.join(", "))}</div>` : "") + (d.fail && d.fail.length ? `<div class="chno">Chưa tạo được:<br>${d.fail.map(esc).join("<br>")}</div>` : "") +
        `<div class="chcb">${d.ready ? (onReady ? '<button class="btn p" type="button" data-go>Bắt đầu dùng</button>' : "") : `<button class="btn p" type="button" data-mk>${miss ? "Tạo bảng" : lack ? "Bổ sung cột thiếu" : "Thử lại"}</button>`}</div></div>`;
      const mk = host.querySelector("[data-mk]"); if (mk) mk.onclick = () => { mk.disabled = true; mk.textContent = "Đang tạo bảng…"; api("/api/cohoi/setup", { method: "POST", body: {} }).then(draw).catch((e) => { mk.disabled = false; mk.textContent = "Tạo bảng"; toast(e.message); }); };
      const go2 = host.querySelector("[data-go]"); if (go2) go2.onclick = onReady;
    };
    host.innerHTML = '<div class="empty">Đang kiểm tra kết nối…</div>';
    api("/api/cohoi/setup").then(draw).catch((e) => { host.innerHTML = `<div class="card"><div class="empty">${esc(e.message)}</div></div>`; });
  }

  // Lưu xong: cập nhật danh sách và mọi khung đang mở cơ hội này
  function chDone(x) { chSync(x); document.querySelectorAll(".chm,#det").forEach((h) => { if (h._chv && h._chv.id === x.id && h.querySelector(".chd")) h._chv.set(x); }); }

  /* ---- Xem một cơ hội: giai đoạn, hàng hóa, lịch sử trao đổi ---- */
  const chCalls = (ph, id) => ph.map((p) => `<span class="cbx"><span class="cwho">${esc(p.who)}<b>${esc(p.tel)}</b></span><a class="btn ok sm" href="tel:${p.tel}" data-chcall="Gọi điện" data-id="${esc(id)}">📞 Gọi</a><a class="btn sm zl" href="https://zalo.me/${p.tel}" target="_blank" rel="noopener" data-chcall="Zalo" data-id="${esc(id)}">Zalo</a></span>`).join("");
  // o: { close: đóng khung, modal: đang nằm trong hộp thoại }
  function chView(host, id, first, o) {
    let d = { id, row: first || { id, v: {} }, lines: null, logs: null };
    // Khung này có thể đã đóng hoặc chuyển sang cơ hội khác trong lúc chờ máy chủ: khi đó không vẽ đè
    const me = host._chv = { id, set: (x) => { d = x; paint(); } }, alive = () => host.isConnected && host._chv === me && !!host.querySelector(".chd"), put = chDone;
    const paint = (er) => {
      const v = d.row.v, st = v.giaidoan || CH_ST[0], ed = canChEdit() && !!d.lines, live = chLive(v), t0 = day0(Date.now()), late = live && typeof v.hentiep === "number" && v.hentiep < t0;
      const kv = (l, x) => (x ? `<div class="drow"><span class="dl">${l}</span><span class="dv">${x}</span></div>` : "");
      const lines = d.lines || [], sl = lines.reduce((a, x) => a + (x.sl || 0), 0), tien = lines.reduce((a, x) => a + (x.tien || 0), 0);
      const hang = !d.lines ? (er ? `<div class="empty">${esc(er)}</div>` : skBox(skRows(2))) : !lines.length ? `<div class="empty">Chưa nhập mặt hàng nào${ed ? '. Bấm <b>Sửa</b> để thêm hàng.' : ""}</div>` :
        `<div class="chtb"><table><thead><tr><th>Sản phẩm</th><th>Size</th><th>Loại hàng</th><th class="num">Số lượng (kg)</th><th class="num">Đơn giá (đ/kg)</th><th class="num">Thành tiền (đ)</th></tr></thead><tbody>${lines.map((x) => `<tr><td data-l="Sản phẩm"><b>${esc(x.sp || x.nhomsp || "")}</b>${x.sp && x.nhomsp ? `<small>${esc(x.nhomsp)}</small>` : ""}${x.ghichu ? `<small>${esc(x.ghichu)}</small>` : ""}</td><td data-l="Size">${esc(x.size || "")}</td><td data-l="Loại hàng">${esc(x.kieu || "")}</td><td data-l="Số lượng (kg)" class="num">${chNumS(x.sl)}</td><td data-l="Đơn giá (đ/kg)" class="num">${chNumS(x.gia)}</td><td data-l="Thành tiền (đ)" class="num">${chNumS(x.tien)}</td></tr>`).join("")}</tbody><tfoot><tr><td colspan="3">Tổng cộng</td><td class="num" data-l="Tổng số lượng (kg)">${chNumS(sl)}</td><td></td><td class="num" data-l="Tổng tiền (đ)">${chNumS(tien)}</td></tr></tfoot></table></div>`;
      const logs = !d.logs ? (er ? '<div class="empty"></div>' : skBox(skRows(2))) : d.logs.map((x) => `<div class="chit"><div><b>${fmtDT(x.ngay)}</b> <span class="tag">${esc(x.hinhthuc || "")}</span> <span class="mut">${esc(x.nguoi || "")}</span></div><p>${esc(x.noidung || "")}</p>${x.hentiep ? `<small>Hẹn tiếp ${fmtDate(x.hentiep)}${x.viechen ? ": " + esc(x.viechen) : ""}</small>` : ""}</div>`).join("") || '<div class="empty">Chưa ghi lần trao đổi nào</div>';
      const kr = khByName(v.khach), ph = d.lines && phonesOf(kr);
      host.innerHTML = `<div class="card dt chd"><div class="sec"><span>${esc([v.khach, v.ma].filter(Boolean).join(" · ") || "Cơ hội")}</span><span class="sp"></span>${d.lines && (canAdd("ch") || ed) ? '<button class="btn p sm" type="button" data-log>✍ Ghi trao đổi</button>' : ""}${ed ? '<button class="btn sm" type="button" data-ed>Sửa</button>' : ""}${ed && S.boot.canDelete ? '<button class="btn d sm" type="button" data-rm>Xóa</button>' : ""}${o.modal ? "" : '<button class="btn sm" type="button" data-cl>Đóng</button>'}</div>` +
        `<div class="chst">${CH_ST.map((s, i) => `<button type="button" class="${s === st ? "on " + (CH_CLS[s] || "new") : live && i < CH_ST.indexOf(st) ? "past" : ""}" data-st="${esc(s)}"${ed && s !== st ? "" : " disabled"}>${esc(s)}</button>`).join("")}</div>` +
        (ph && ph.length ? `<div class="cbar">${chCalls(ph, id)}</div>` : "") +
        `<div class="chkp"><div><span>Tổng tiền</span><b>${chVnd(v.tongtien)}</b></div><div><span>Số lượng</span><b>${chKg(v.tongsl)}</b></div><div class="${late ? "late" : ""}"><span>Hẹn tiếp${late ? " (quá hạn)" : ""}</span><b>${v.hentiep ? fmtDate(v.hentiep) : "—"}</b>${v.viechen ? `<em>${esc(v.viechen)}</em>` : ""}</div>${live || !v.ngayxong ? `<div><span>Dự kiến chốt</span><b>${v.ngaychot ? fmtDate(v.ngaychot) : "—"}</b></div>` : `<div><span>Ngày kết thúc</span><b>${fmtDate(v.ngayxong)}</b>${v.lydo ? `<em>${esc(v.lydo)}</em>` : ""}</div>`}</div>` +
        `<div class="chb"><h4>Hàng hóa</h4>${hang}</div><div class="chgr"><div class="chb"><h4>Lịch sử trao đổi</h4>${logs}</div><div class="chb"><h4>Thông tin</h4>${kv("NVKD phụ trách", v.nvkd ? names(v.nvkd).map(person).join("") : "")}${kv("Nhóm KD", esc(v.nhom || ""))}${kv("Nguồn", esc(v.nguon || ""))}${kv("Từ phiếu", esc(v.phieu || ""))}${kv("Lý do không chốt", esc(v.lydo || ""))}${kv("Ghi chú", v.ghichu ? `<span style="white-space:pre-line">${esc(v.ghichu)}</span>` : "")}${kv("Người tạo", v.manv ? names(v.manv).map(person).join("") : "")}${kv("Ngày tạo", typeof v.tgtao === "number" ? fmtDT(v.tgtao) : esc(v.tgtao || ""))}</div></div></div>`;
      const on = (s, fn) => { const b = host.querySelector(s); if (b) b.onclick = fn; };
      on("[data-cl]", () => o.close()); on("[data-ed]", () => chForm(d, null, put)); on("[data-log]", () => chLogForm(d, "", put));
      on("[data-rm]", () => { if (!confirm(`Xóa cơ hội ${v.ma || ""} của ${v.khach || "khách này"}, gồm cả hàng hóa và lịch sử trao đổi? Không khôi phục được.`)) return; api("/api/cohoi/" + encodeURIComponent(id), { method: "DELETE" }).then((r) => { toast(r.note || "Đã xóa cơ hội"); o.close(); chSync(null, id); }).catch((e) => toast(e.message)); });
      host.querySelectorAll("[data-st]").forEach((b) => { b.onclick = () => chStageForm(d, b.getAttribute("data-st"), put); });
    };
    paint();
    const ld = () => api("/api/cohoi/" + encodeURIComponent(id)).then((x) => { if (!alive()) return; d = x; paint(); const st = E.ch, i = st && st.rows ? st.rows.findIndex((r) => r.id === id) : -1; if (i >= 0) st.rows[i] = x.row; }).catch((e) => { if (e.message !== "401" && alive()) paint(e.message); });
    if (!(E.kh && E.kh.rows && E.kh.rows.length)) ensureKh().then(() => { if (alive() && d.lines) paint(); }); // số điện thoại khách
    return ld();
  }
  // Mở một cơ hội trong hộp thoại (từ lịch hẹn, Khách hàng 360, hoặc ngay sau khi tạo)
  function chShow(id) { const ov = modal("Chi tiết cơ hội", '<div class="chm"></div>', [], true); chView(ov.querySelector(".chm"), id, null, { modal: true, close: () => { const c = ov.querySelector("[data-c]"); if (c) c.click(); } }); }

  /* ---- Đổi giai đoạn, ghi trao đổi ---- */
  const chSend = (path, method, body, cl, er, after, msg) => api(path, { method, body }).then((x) => { cl(); toast(msg); after(x); }).catch((e) => er(e.message));
  const chWhy = (cur) => `<div class="fld w" data-why><label>Lý do không chốt <b class="rq">*</b></label><select id="chly">${chOpts(S.chOpt.lydo, cur, "Chọn lý do")}</select></div>`;
  // s trống: kéo thẻ vào cột "Cập nhật kết quả", người dùng chọn Chốt hay Không chốt ngay trong ô này
  function chStageForm(d, s, after) {
    ensureCh().then((ok) => {
      if (!ok) return;
      const ask = !s, no = s === "Không chốt", nm = d.row.v.khach || d.row.v.ma || "";
      const ov = modal(ask ? `Kết quả: ${nm}` : `Chuyển sang: ${s}`, (ask ? `<div class="fld w"><label>Kết quả <b class="rq">*</b></label><select id="chkq">${chOpts(CH_ST.slice(4), "", "Chọn kết quả")}</select></div>` : nm ? `<div class="fld w">${esc(nm)}</div>` : "") + (no || ask ? chWhy(d.row.v.lydo) : "") + `<div class="fld w"><label>Ghi chú (không bắt buộc)</label><textarea id="chnt" rows="3"></textarea></div>` + (no || ask || s === "Chốt" ? '<div class="fld w mut">Cơ hội kết thúc thì app thôi nhắc hẹn. Cần theo lại, bạn bấm về giai đoạn trước.</div>' : ""), [{ t: "Lưu", cls: "btn p", fn: (cl, er, root) => {
        const to = ask ? root.querySelector("#chkq").value : s, no2 = to === "Không chốt"; if (!to) return er("Cần chọn kết quả");
        const ly = no2 ? root.querySelector("#chly").value : ""; if (no2 && !ly) return er("Cần chọn lý do không chốt");
        chSend("/api/cohoi/" + encodeURIComponent(d.id), "PATCH", { fields: { giaidoan: to, ...(no2 ? { lydo: ly } : {}), note: root.querySelector("#chnt").value } }, cl, er, after, "Đã chuyển sang " + to);
      } }]);
      ov.querySelector(".md").classList.add("md1");
      if (ask) { const q = ov.querySelector("#chkq"), w = ov.querySelector("[data-why]"), sw = () => { w.style.display = q.value === "Không chốt" ? "" : "none"; }; q.onchange = sw; sw(); setTimeout(() => q.focus(), 50); }
    });
  }
  function chLogForm(d, how, after) {
    ensureCh().then((ok) => {
      if (!ok) return;
      const v = d.row.v, st = v.giaidoan || CH_ST[0], cur = st === CH_ST[0] ? CH_ST[1] : st, keep = typeof v.hentiep === "number" && v.hentiep > Date.now(); // hẹn chưa tới thì giữ sẵn trong form
      const ov = modal("Ghi trao đổi: " + (v.khach || v.ma || ""), `<div class="fld"><label>Hình thức</label><select id="chht">${chOpts(S.chOpt.hinhthuc, how || S.chOpt.hinhthuc[0])}</select></div><div class="fld"><label>Ngày trao đổi</label><input type="date" id="chng" value="${toLocalInput(Date.now())}" max="${toLocalInput(Date.now())}"></div>` +
        `<div class="fld w"><label>Nội dung <b class="rq">*</b></label><textarea id="chnd" rows="4" placeholder="Khách nói gì, cần gì, giá khách đang so…"></textarea></div>` +
        `<div class="fld"><label>Hẹn tiếp</label><input type="date" id="chhn" value="${keep ? toLocalInput(v.hentiep) : ""}"></div><div class="fld"><label>Việc hẹn</label><input id="chvh" value="${keep ? esc(v.viechen || "") : ""}" placeholder="Ví dụ: gửi báo giá, gọi lại"></div>` +
        `<div class="fld w"><label>Giai đoạn</label><select id="chgd">${chOpts(CH_ST, cur)}</select></div>${chWhy(v.lydo)}`, [{ t: "Lưu (Ctrl+Enter)", cls: "btn p", fn: (cl, er, root) => {
        const q = (i) => root.querySelector("#" + i).value.trim(), g = q("chgd"), no = g === "Không chốt";
        if (!q("chnd")) return er("Cần nhập nội dung trao đổi");
        if (no && !q("chly")) return er("Cần chọn lý do không chốt");
        const today = q("chng") === toLocalInput(Date.now());
        chSend("/api/cohoi/" + encodeURIComponent(d.id) + "/log", "POST", { hinhthuc: q("chht"), ngay: today || !q("chng") ? Date.now() : chMs(q("chng")), noidung: q("chnd"), hentiep: chMs(q("chhn")), viechen: q("chvh"), giaidoan: g, ...(no ? { lydo: q("chly") } : {}) }, cl, er, after, "Đã ghi trao đổi");
      } }]);
      const gd = ov.querySelector("#chgd"), w = ov.querySelector("[data-why]"), sw = () => { w.style.display = gd.value === "Không chốt" ? "" : "none"; }; gd.onchange = sw; sw(); chGuard(ov);
      setTimeout(() => ov.querySelector("#chnd").focus(), 50);
    });
  }

  /* ---- Pipeline theo giai đoạn: 5 cột như sơ đồ quy trình, cột 5 gồm Chốt và Không chốt ---- */
  const CH_COL = [...CH_ST.slice(0, 4).map((s) => [s, [s]]), ["Cập nhật kết quả", CH_ST.slice(4)]];
  const chMode = () => { if (!S.chv) { try { S.chv = localStorage.getItem("crm_chv") === "list" ? "list" : "board"; } catch { S.chv = "board"; } } return S.chv; };
  const chSeg = () => `<span class="q2seg chvw" role="group" aria-label="Cách xem">${[["board", "Theo giai đoạn"], ["list", "Danh sách"]].map(([k, t]) => `<button type="button" class="${chMode() === k ? "on" : ""}" aria-pressed="${chMode() === k}" data-chv="${k}">${t}</button>`).join("")}</span>`;
  function chSegOn() {
    const bar = document.querySelector('[data-gvbar="e.ch"]'); if (bar) bar.hidden = chMode() === "board"; // bảng theo giai đoạn tự chia cột nên không cần Nhóm, Ẩn hiện cột
    document.querySelectorAll("[data-chv]").forEach((b) => { b.onclick = () => { S.chv = b.getAttribute("data-chv"); try { localStorage.setItem("crm_chv", S.chv); } catch { /* bỏ qua */ } entDraw("ch", true); }; });
  }
  function drawBoard(rows) {
    const st = E.ch, lst = $("lst"), P = S.kb = S.kb || { lim: {}, on: -1 }, t0 = day0(Date.now()), ed = canChEdit(), LIM = 30;
    const ofS = (r) => (CH_ST.includes(r.v.giaidoan) ? r.v.giaidoan : CH_ST[0]), hen = (r) => (typeof r.v.hentiep === "number" ? r.v.hentiep : Infinity);
    const cols = CH_COL.map(([t, l], i) => ({ t, l, i, rows: rows.filter((r) => l.includes(ofS(r))).sort(i < 4 ? (a, b) => hen(a) - hen(b) || (Number(b.v.tongtien) || 0) - (Number(a.v.tongtien) || 0) : (a, b) => (b.v.ngayxong || 0) - (a.v.ngayxong || 0)) })); // hẹn sớm (quá hạn) lên trước
    if (P.on < 0 && !st.loading) P.on = Math.max(0, cols.findIndex((c) => c.rows.length)); // điện thoại: mở sẵn giai đoạn đầu tiên có cơ hội
    const sum = (l, k) => l.reduce((n, r) => n + (Number(r.v[k]) || 0), 0);
    const card = (r) => {
      const v = r.v, late = chLive(v) && hen(r) < t0, td = hen(r) === t0;
      return `<article class="kbc${st.hl === r.id ? " sel" : ""}" data-id="${esc(r.id)}" tabindex="0"${ed ? ' draggable="true"' : ""}><b class="kbn">${esc(v.khach || "(chưa có khách hàng)")}</b>${CH_ST.indexOf(ofS(r)) > 3 ? chTag(v.giaidoan) : ""}${v.hang ? `<div class="kbi">${esc(v.hang)}</div>` : ""}` +
        (v.tongtien || v.tongsl ? `<div class="kbv"><b>${v.tongtien ? chVnd(v.tongtien) : ""}</b><span>${v.tongsl ? chKg(v.tongsl) : ""}</span></div>` : "") +
        (chLive(v) ? (v.hentiep ? `<div class="kbh${late ? " late" : td ? " due" : ""}">${late ? "Quá hẹn" : "Hẹn"} ${td ? "hôm nay" : fmtDate(v.hentiep)}${v.viechen ? ": " + esc(v.viechen) : ""}</div>` : '<div class="kbh mut">Chưa có hẹn tiếp</div>') : `<div class="kbh mut">${v.lydo ? esc(v.lydo) : v.ngayxong ? "Kết thúc " + fmtDate(v.ngayxong) : ""}</div>`) +
        `<div class="kbo">${v.nvkd ? names(v.nvkd).map(person).join("") : '<span class="mut">Chưa có NVKD</span>'}</div></article>`;
    };
    const sub = (c) => (c.i < 4 ? `${vnS(sum(c.rows, "tongtien"))} đ` : `${c.rows.filter((r) => r.v.giaidoan === "Chốt").length} chốt, ${c.rows.filter((r) => r.v.giaidoan !== "Chốt").length} không chốt`);
    const y = Object.fromEntries([...lst.querySelectorAll(".kbl")].map((e) => [e.getAttribute("data-c"), e.scrollTop])), xs = lst.querySelector(".kbs") ? lst.querySelector(".kbs").scrollLeft : null;
    lst.innerHTML = `<div class="kbs" role="tablist">${cols.map((c) => `<button type="button" role="tab" aria-selected="${P.on === c.i}" class="${P.on === c.i ? "on" : ""}" data-kb="${c.i}">${c.i + 1}. ${esc(c.t)} <b>${c.rows.length}</b></button>`).join("")}</div>` +
      `<div class="kb">${cols.map((c) => `<section class="kbcol${P.on === c.i ? " on" : ""}" data-c="${c.i}" aria-label="${esc(c.t)}"><h3><span>${c.i + 1}. ${esc(c.t)}</span></h3><div class="kbt"><b>${c.rows.length}</b> cơ hội<span>${sub(c)}</span></div><div class="kbl" data-c="${c.i}">${c.rows.slice(0, P.lim[c.i] || LIM).map(card).join("") || `${st.loading ? skKan() : '<div class="kbe">Chưa có cơ hội</div>'}`}${c.rows.length > (P.lim[c.i] || LIM) ? `<button type="button" class="btn sm" data-kbm="${c.i}">Xem thêm ${c.rows.length - (P.lim[c.i] || LIM)}</button>` : ""}</div></section>`).join("")}</div>`;
    lst.querySelectorAll(".kbl").forEach((e) => { e.scrollTop = y[e.getAttribute("data-c")] || 0; }); const kbs = lst.querySelector(".kbs"); if (xs != null) kbs.scrollLeft = xs;
    $("pg").innerHTML = ""; gvClose();
    lst.querySelectorAll("[data-kb]").forEach((b) => { b.onclick = () => { P.on = +b.getAttribute("data-kb"); drawBoard(rows); }; });
    lst.querySelectorAll("[data-kbm]").forEach((b) => { b.onclick = () => { const i = b.getAttribute("data-kbm"); P.lim[i] = (P.lim[i] || LIM) + 60; drawBoard(rows); }; });
    const on = kbs.querySelector(".on"); if (on && kbs.offsetParent) { const a = on.getBoundingClientRect(), b = kbs.getBoundingClientRect(); if (a.right > b.right || a.left < b.left) kbs.scrollLeft += a.left - b.left - 12; }
    lst.querySelectorAll(".kbc").forEach((el) => {
      const id = el.getAttribute("data-id"), open = () => { st.sel = st.hl = id; lst.querySelectorAll(".kbc.sel").forEach((x) => x.classList.remove("sel")); el.classList.add("sel"); drawDetail("ch"); };
      el.onclick = open; el.onkeydown = (e) => { if (e.key === "Enter" && e.target === el) open(); };
      if (!ed) return;
      el.ondragstart = (e) => { P.drag = id; e.dataTransfer.effectAllowed = "move"; try { e.dataTransfer.setData("text/plain", id); } catch { /* bỏ qua */ } setTimeout(() => el.classList.add("drag"), 0); };
      el.ondragend = () => { P.drag = null; el.classList.remove("drag"); lst.querySelectorAll(".kbcol.over").forEach((x) => x.classList.remove("over")); };
    });
    // Kéo thẻ sang cột khác: mở ô xác nhận giai đoạn mới (kèm ghi chú); cột 5 thì chọn Chốt hay Không chốt
    if (ed) lst.querySelectorAll(".kbcol").forEach((c) => {
      const l = CH_COL[+c.getAttribute("data-c")][1], cur = () => { const r = P.drag && st.rows.find((x) => x.id === P.drag); return r && !l.includes(ofS(r)) ? r : null; };
      c.ondragover = (e) => { if (!cur()) return; e.preventDefault(); e.dataTransfer.dropEffect = "move"; c.classList.add("over"); };
      c.ondragleave = (e) => { if (!c.contains(e.relatedTarget)) c.classList.remove("over"); };
      c.ondrop = (e) => { const r = cur(); c.classList.remove("over"); if (!r) return; e.preventDefault(); chStageForm({ id: r.id, row: r }, l.length > 1 ? "" : l[0], chDone); };
    });
  }
  // Form đang nhập dở: bấm ra ngoài, Esc hoặc Đóng thì hỏi lại
  function chGuard(ov) {
    let dirty = false; const ask = () => !dirty || ov._busy || confirm("Bỏ phần đang nhập, không lưu?");
    ov.addEventListener("input", () => { dirty = true; }); ov.addEventListener("change", () => { dirty = true; });
    ov.addEventListener("mousedown", (e) => { if (e.target === ov && !ask()) e.stopImmediatePropagation(); }, true);
    const c = ov.querySelector("[data-c]"), f = c.onclick; c.onclick = () => { if (ask()) f(); };
    const k = (e) => { if (!ov.isConnected) return document.removeEventListener("keydown", k, true); if (e.key === "Escape" && [...document.querySelectorAll(".ov")].pop() === ov && !ask()) e.stopImmediatePropagation(); };
    document.addEventListener("keydown", k, true);
  }

  /* ---- Form cơ hội: khách hàng, hẹn, nhiều dòng hàng ---- */
  // d: cơ hội đang sửa (trống = tạo mới); pre: điền sẵn { khId, khName, nguon, phieu, hentiep, viechen, log }
  function chForm(d, pre, after) {
    pre = pre || {};
    ensureCh().then((ok) => {
      if (!ok) return;
      const st = E.ch, O = S.chOpt, v = d ? d.row.v : {}, boss = ["Admin", "SA", "Trưởng phòng"].includes(S.boot.user.role);
      const pick = (k) => `<div class="pick msel remote single" id="ff_${k}" data-init=""><div class="chips"></div><input placeholder="Gõ để tìm"><div class="sug"></div></div>`;
      const date = (k, lb, x) => `<div class="fld"><label>${lb}</label><input type="date" id="ff_${k}" value="${typeof x === "number" ? toLocalInput(x) : ""}"></div>`;
      const nd = pre.log ? pre.log.noidung || "" : "";
      const body = `<div class="fld ${boss ? "s2" : "s3"}"><label>Khách hàng <b class="rq">*</b></label>${pick("khach")}</div><div class="fld"><label>Nguồn</label><select id="ff_nguon">${chOpts(O.nguon, d ? v.nguon : pre.nguon, "")}</select></div>` +
        (boss ? `<div class="fld"><label>NVKD phụ trách</label>${pick("nvkd")}</div>` : "") +
        `<div class="fld w"><label>Hàng hóa</label><div class="chln"><div class="chr chh"><span>Nhóm sản phẩm</span><span>Sản phẩm</span><span>Size</span><span>Loại hàng</span><span class="num">Số lượng (kg)</span><span class="num">Đơn giá (đ/kg)</span><span class="num">Thành tiền (đ)</span><span></span></div><div id="chrs"></div><div class="chf2"><button class="btn sm" type="button" id="chadd">+ Thêm dòng</button><span id="chtot"></span></div></div></div>` +
        `<datalist id="chdsp">${O.sp.map((x) => `<option value="${esc(x)}">`).join("")}</datalist><datalist id="chdsz">${O.size.map((x) => `<option value="${esc(x)}">`).join("")}</datalist>` +
        (d ? "" : `<div class="fld w"><label>Nội dung đã trao đổi với khách</label><textarea id="ff_nd" rows="3" placeholder="Ghi vào lịch sử trao đổi của cơ hội">${esc(nd)}</textarea></div>`) +
        date("ngaychot", "Dự kiến chốt", v.ngaychot) + date("hentiep", "Hẹn tiếp", d ? v.hentiep : pre.hentiep) + `<div class="fld s2"><label>Việc hẹn tiếp</label><input id="ff_viechen" value="${esc((d ? v.viechen : pre.viechen) || "")}" placeholder="Ví dụ: gửi báo giá, gọi lại"></div>` +
        `<div class="fld w"><label>Ghi chú</label><textarea id="ff_ghichu" rows="2">${esc(v.ghichu || "")}</textarea></div>${pre.phieu ? `<div class="fld w mut">Tạo từ phiếu: ${esc(pre.phieu)}</div>` : ""}`;
      const ov = modal(d ? `Sửa cơ hội ${v.ma || ""}` : "Thêm cơ hội", body, [{ t: "Lưu (Ctrl+Enter)", cls: "btn p", fn: (cl, er, root) => {
        const el = (k) => root.querySelector("#ff_" + k), val = (k) => { const x = el(k); return !x ? "" : x._val ? x._val[0] || "" : x.value.trim(); };
        if (!val("khach")) return er("Cần chọn khách hàng");
        const lines = []; let bad = "";
        rs.querySelectorAll(".chr").forEach((r, i) => {
          const g = (k) => r.querySelector(`[data-k=${k}]`).value.trim(), x = { id: r.getAttribute("data-id") || "", nhomsp: g("nhomsp"), sp: g("sp"), size: g("size"), kieu: g("kieu"), sl: chNum(g("sl")), gia: chNum(g("gia")), ghichu: r._note || "" };
          if (blank(r)) return;
          if (!bad && !x.nhomsp && !x.sp) bad = `Dòng hàng ${i + 1}: cần nhập nhóm sản phẩm hoặc sản phẩm`;
          if (!bad && (Number.isNaN(x.sl) || Number.isNaN(x.gia))) bad = `Dòng hàng ${i + 1}: ${Number.isNaN(x.sl) ? "số lượng" : "đơn giá"} chưa đúng, chỉ nhập số`;
          lines.push(x);
        });
        if (bad) return er(bad);
        const fields = { khach: [val("khach")], nguon: val("nguon"), ngaychot: chMs(val("ngaychot")), hentiep: chMs(val("hentiep")), viechen: val("viechen"), ghichu: val("ghichu"), ...(boss && val("nvkd") ? { nvkd: [val("nvkd")] } : {}), ...(!d && pre.phieu ? { phieu: pre.phieu } : {}) };
        const nd2 = d ? "" : val("nd"), hd = { "Thị trường": "Gặp trực tiếp", "Telesale": "Gọi điện", "Khách gọi đến": "Gọi điện" };
        const send = { fields, lines, ...(nd2 ? { log: { ngay: (pre.log && pre.log.ngay) || Date.now(), hinhthuc: (pre.log && pre.log.hinhthuc) || hd[fields.nguon] || "Khác", noidung: nd2 } } : {}) };
        api(d ? "/api/cohoi/" + encodeURIComponent(d.id) : "/api/cohoi", { method: d ? "PATCH" : "POST", body: send }).then((x) => { cl(); toast(d ? "Đã lưu cơ hội" : `Đã tạo cơ hội ${x.row.v.ma || ""}`); S.chOpt.at = 0; if (after) return after(x);
          const ls = S.curEnt === "ch" && $("lst") && E.ch && !E.ch.metaOnly; if (ls) E.ch.sel = E.ch.hl = x.id; // đang ở danh sách: mở ngay ở khung bên phải
          chSync(x); if (!ls) chShow(x.id); }).catch((e) => er(e.message));
      } }]);
      ov.querySelector(".md").classList.add("chf");
      if (!d && O.warn) ov.querySelector("#er").textContent = O.warn;
      const fl = ["khach", ...(boss ? ["nvkd"] : [])].map((k) => ({ ...fmeta(st, k) }));
      wireForm("ch", d ? d.row : null, fl, ov);
      const put = (k, id, name) => { const p = ov.querySelector("#ff_" + k); if (p && id) { p._val = [id]; p._lab = { ...(p._lab || {}), [id]: name || id }; p._paint(); } };
      put("khach", d ? d.khId : pre.khId, d ? v.khach : pre.khName); if (d) put("nvkd", d.nvId, v.nvkd); else if (boss) { const i = ov.querySelector("#ff_nvkd input"); if (i) i.placeholder = "Để trống: NVKD đang phụ trách khách"; }
      // các dòng hàng
      const rs = ov.querySelector("#chrs"), tot = ov.querySelector("#chtot"), blank = (r) => { const g = (k) => r.querySelector(`[data-k=${k}]`).value.trim(); return !["sp", "size", "sl", "gia"].some(g) && (!g("nhomsp") || g("nhomsp") === r._inh); };
      const calc = () => {
        let sl = 0, tien = 0, n = 0;
        rs.querySelectorAll(".chr").forEach((r) => { const g = (k) => r.querySelector(`[data-k=${k}]`), a = chNum(g("sl").value), b = chNum(g("gia").value), t = (a || 0) * (b || 0); g("sl").classList.toggle("bad", Number.isNaN(a)); g("gia").classList.toggle("bad", Number.isNaN(b)); r.querySelector("[data-t]").textContent = t ? Math.round(t).toLocaleString("vi-VN") : ""; if (!blank(r)) n++; sl += a || 0; tien += Math.round(t); });
        tot.innerHTML = `${n} mặt hàng · ${chKg(sl)} · <b>${chVnd(tien)}</b>`;
      };
      const row = (x) => {
        const r = document.createElement("div"); r.className = "chr"; r.setAttribute("data-id", x.id || ""); r._note = x.ghichu || "";
        const c = (lb, h, cls) => `<label class="${cls || ""}"><span>${lb}</span>${h}</label>`;
        r.innerHTML = c("Nhóm sản phẩm", O.nhomsp.length ? `<select data-k="nhomsp">${chOpts(O.nhomsp, x.nhomsp, "")}</select>` : `<input data-k="nhomsp" value="${esc(x.nhomsp || "")}">`) + c("Sản phẩm", `<input data-k="sp" list="chdsp" value="${esc(x.sp || "")}" autocomplete="off">`) + c("Size", `<input data-k="size" list="chdsz" value="${esc(x.size || "")}" autocomplete="off">`) +
          c("Loại hàng", `<select data-k="kieu">${chOpts(O.kieu, x.kieu, "")}</select>`) + c("Số lượng (kg)", `<input data-k="sl" inputmode="decimal" value="${chNumS(x.sl)}">`, "num") + c("Đơn giá (đ/kg)", `<input data-k="gia" inputmode="decimal" value="${chNumS(x.gia)}">`, "num") + '<div class="chtt num"><span>Thành tiền (đ)</span><b data-t></b></div><button type="button" class="chx" title="Bỏ dòng này" aria-label="Bỏ dòng này">×</button>';
        r.querySelector(".chx").onclick = () => { r.remove(); if (!rs.children.length) row({}); calc(); ov.dispatchEvent(new Event("change")); };
        r.querySelectorAll("[data-k=sl],[data-k=gia]").forEach((i) => { i.addEventListener("blur", () => { const n = chNum(i.value); if (n) i.value = chNumS(n); }); i.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.ctrlKey && !e.metaKey && i.getAttribute("data-k") === "gia" && r === rs.lastElementChild) { e.preventDefault(); add(); } }); });
        r.addEventListener("input", calc); rs.appendChild(r); return r;
      };
      // dòng mới lấy sẵn nhóm sản phẩm và loại hàng của dòng trên
      const add = () => { const l = rs.lastElementChild, g = (k) => (l ? l.querySelector(`[data-k=${k}]`).value : ""), r = row({ nhomsp: g("nhomsp"), kieu: g("kieu") }); r._inh = g("nhomsp"); calc(); r.querySelector("[data-k=sp]").focus(); };
      ov.querySelector("#chadd").onclick = add;
      if (d && d.lines && d.lines.length) d.lines.forEach(row); else row({});
      calc(); chGuard(ov);
    });
  }
  // Tạo cơ hội từ phiếu Telesale / Thu thập: điền sẵn khách, nguồn, nội dung, lịch hẹn
  function chFrom(key, r) {
    const v = r.v, tele = key === "tele", nm = String(v.khach || "").trim();
    ensureKh().then(() => {
      const k = khByName(nm); if (!k && nm) toast("Không thấy khách hàng của phiếu trong danh sách của bạn, hãy chọn lại");
      const hen = toMs(v.hengoilai);
      chForm(null, { khId: k && k.id, khName: k && k.v.ten, nguon: tele ? "Telesale" : "Thị trường", phieu: [tele ? "Telesale" : "Thu thập", v.ma].filter(Boolean).join(" "), hentiep: hen && hen >= day0(Date.now()) ? hen : null, viechen: v.congviec || "",
        log: { ngay: toMs(tele ? v.ngay : v.vao) || toMs(v.ngay) || Date.now(), hinhthuc: tele ? (/zalo/.test(nz(v.kenh || "")) ? "Zalo" : "Gọi điện") : "Gặp trực tiếp", noidung: tele ? v.noidung || "" : v.thongtin || v.giatt || v.tinhhinh || "" } });
    });
  }
  // Tab Cơ hội trong Khách hàng 360
  function loadOpp(sec) {
    if (sec.getAttribute("data-loaded")) return;
    sec.setAttribute("data-loaded", "1"); sec.innerHTML = skMenu();
    const id = sec.getAttribute("data-opp"), kr = (E.kh && E.kh.rows.find((x) => x.id === id)) || { id, v: {} };
    return k3get("cohoi", id).then((d) => {
      if (d.missing || d.denied) { sec.innerHTML = `<div class="empty">${esc(d.note || "")}</div>`; return; }
      const live = d.rows.filter((x) => chLive(x.v)), sum = live.reduce((a, x) => a + (x.v.tongtien || 0), 0);
      sec.innerHTML = `<div class="bar sub"><span class="cnt0">${d.rows.length} cơ hội${live.length ? `, ${live.length} đang theo, giá trị ${chVnd(sum)}` : ""}</span><span class="sp"></span>${canAdd("ch") && !kr.v.thuhoi ? '<button class="btn p sm" type="button" data-mk>+ Tạo cơ hội</button>' : ""}</div>` +
        (d.rows.length ? `<div class="tw chop"><table><thead><tr><th>Mã</th><th>Giai đoạn</th><th>Mặt hàng</th><th class="num">Số lượng (kg)</th><th class="num">Tổng tiền (đ)</th><th>Hẹn tiếp</th><th>NVKD</th></tr></thead><tbody>${d.rows.map(({ id: i, v }) => `<tr data-id="${esc(i)}"><td data-l="Mã">${esc(v.ma || "")}</td><td data-l="Giai đoạn">${chTag(v.giaidoan || CH_ST[0])}</td><td data-l="Mặt hàng">${esc(v.hang || "")}</td><td data-l="Số lượng (kg)" class="num">${chNumS(v.tongsl)}</td><td data-l="Tổng tiền (đ)" class="num">${chNumS(v.tongtien)}</td><td data-l="Hẹn tiếp">${v.hentiep ? fmtDate(v.hentiep) : ""}</td><td data-l="NVKD">${esc(v.nvkd || "")}</td></tr>`).join("")}</tbody></table></div>` : '<div class="empty">Khách hàng này chưa có cơ hội nào</div>');
      const b = sec.querySelector("[data-mk]"); if (b) b.onclick = () => chForm(null, { khId: id, khName: kr.v.ten });
      sec.querySelectorAll("tr[data-id]").forEach((t) => { t.onclick = () => chShow(t.getAttribute("data-id")); });
    }).catch((e) => { sec.removeAttribute("data-loaded"); sec.innerHTML = `<div class="empty">${esc(e.message)}</div>`; });
  }
  // Nút ở thẻ lịch hẹn, nút Gọi / Zalo của cơ hội: gọi xong ghi ngay vào lịch sử trao đổi
  const chLogOpen = (id, how) => api("/api/cohoi/" + encodeURIComponent(id)).then((d) => chLogForm(d, how, chDone)).catch((e) => toast(e.message));
  document.addEventListener("click", (e) => {
    const g = (a) => e.target.closest && e.target.closest(`[${a}]`), c = g("data-chcall"), o = g("data-chopen"), l = g("data-chlog");
    if (c) setTimeout(() => chLogOpen(c.getAttribute("data-id"), c.getAttribute("data-chcall")), 400); else if (o) chShow(o.getAttribute("data-chopen")); else if (l) chLogOpen(l.getAttribute("data-chlog"), "");
  });

  /* ---- Form thêm / sửa ---- */
  // Ô chọn khách hàng: bấm vào ô thì hiện thanh tìm kiếm + danh sách (không gõ trực tiếp vào ô)
  function searchPick(p, inp, sug, what) {
    const bar = document.createElement("div"); bar.className = "sugbar";
    bar.innerHTML = `<input class="sq" type="search" placeholder="Tìm ${esc(what)}…" autocomplete="off"><button type="button">Đóng</button>`;
    p.insertBefore(bar, sug);
    const sq = bar.querySelector("input");
    inp.readOnly = true; inp.placeholder = "Bấm để chọn " + what; inp.onblur = null; inp.style.cursor = "pointer";
    new MutationObserver(() => { if (!sug.classList.contains("on")) bar.classList.remove("on"); }).observe(sug, { attributes: true, attributeFilter: ["class"] });
    bar.querySelector("button").onclick = (e) => { e.preventDefault(); sug.classList.remove("on"); bar.classList.remove("on"); sq.blur(); };
    sq.oninput = () => { inp.value = sq.value; inp.dispatchEvent(new Event("input")); };
    sug.addEventListener("mousedown", () => setTimeout(() => { sq.value = ""; }, 0), true);
    p.addEventListener("click", (e) => {
      if (e.target.closest(".sug,.sugbar,[data-x]")) return;
      bar.classList.add("on"); sq.value = ""; inp.value = ""; sq.focus(); inp.dispatchEvent(new Event("focus"));
    });
  }
  const TALL = new Set(["thongtin", "muctieu", "ghichu", "dskh", "ncc", "giatt", "tinhhinh", "noidung", "congviec"]);
  function openForm(key, row, opts) {
    const st = E[key], meta = st.meta, edit = !!row;
    const mode = opts && opts.mode; // "checkin" | "draft" (phiếu nháp đang ở khách)
    let fl = meta.form.map((x) => ({ ...fmeta(st, x.k), req: x.req })).filter((f) => f && f.found && f.kind !== "ro");
    if (mode === "checkin") fl = fl.filter((f) => ["kehoach", "tinh", "khach"].includes(f.k)).map((f) => ({ ...f, req: true }));
    if (mode === "draft") fl = fl.filter((f) => !["kehoach", "ra", "vao", "ngay", "tinh", "khach"].includes(f.k)); // check-out: không cho sửa ngày, tỉnh, khách hàng
    const dinfo = mode === "draft" && row ? `<div class="fld w ckinfo"><div><span>Khách hàng</span><b>${esc(row.v.khach || "—")}</b></div><div><span>Tỉnh</span><b>${esc(row.v.tinh || "—")}</b></div><div><span>Giờ vào</span><b>${row.v.vao ? esc(hm(row.v.vao)) : "—"}</b></div></div>` : "";
    const body = fl.map((f) => {
      const v = row && !((f.k === "dskh" && row.v.dskh_fb) || (f.k === "khach" && row.v.khach_fb)) ? row.v[f.k] : undefined, id = "ff_" + f.k; // dskh lấy từ cột cũ thì không đưa vào form sửa
      let inp = "";
      switch (f.kind) {
        case "sel":
          if (f.ref) { inp = `<div class="pick msel remote single" id="${id}" data-init="${esc(v == null ? "" : v)}"><div class="chips"></div><input placeholder="Gõ để tìm"><div class="sug"></div></div>`; break; }
          inp = `<select id="${id}"><option value=""></option>${(f.options || []).map((o) => `<option value="${esc(o)}"${o === v ? " selected" : ""}>${esc(o)}</option>`).join("")}</select>`; break;
        case "multi":
          inp = f.single
            ? `<select id="${id}"><option value=""></option>${(f.options || []).map((o) => `<option value="${esc(o)}"${o === v ? " selected" : ""}>${esc(o)}</option>`).join("")}</select>`
            : `<div class="pick msel${f.ref ? " remote" : ""}${f.k === "thamgia" ? " single" : ""}" id="${id}" data-init="${esc(v == null ? "" : v)}"><div class="chips"></div><input placeholder="${f.ref === "kh" ? "Bấm để xem danh sách, gõ để tìm khách hàng" : f.ref ? "Gõ để tìm" : "Chọn"}"><div class="sug"></div></div>`;
          break;
        case "num": inp = `<input type="number" step="any" id="${id}" value="${v == null ? "" : esc(v)}">`; break;
        case "date": inp = `<input type="date" id="${id}" value="${typeof v === "number" ? toLocalInput(v) : ""}">`; break;
        case "datetime": inp = `<span class="rg"><input type="datetime-local" id="${id}" value="${typeof v === "number" ? toLocalInput(v, true) : ""}"><button class="btn sm" type="button" data-now="${id}">Bây giờ</button></span>`; break;
        case "bool": inp = `<select id="${id}"><option value="false">Không</option><option value="true"${v ? " selected" : ""}>Có</option></select>`; break;
        case "user": case "link":
          inp = f.plans ? `<select id="${id}"><option value="">Đang tải…</option></select>`
            : `<div class="pick" id="${id}" data-e="${key}" data-k="${f.k}"><div class="chips"></div><input placeholder="${edit && v ? "Hiện tại: " + esc(v) + " (gõ để đổi)" : "Gõ để tìm"}"><div class="sug"></div></div>`; break;
        case "att": { const isImg = /anh|hinh/.test(nz(f.label)); inp = `<div class="up" id="${id}" data-k="${f.k}"><div class="chips"></div><div class="upb">${isImg ? '<button type="button" class="btn sm" data-cam>Chụp ảnh</button>' : ""}<button type="button" class="btn sm" data-gal>${isImg ? "Chọn ảnh từ máy / bộ nhớ" : "Chọn tệp từ máy"}</button></div>${isImg ? '<input type="file" class="upi" accept="image/*" capture="environment" data-cam hidden>' : ""}<input type="file" class="upi" accept="image/*,application/pdf,.pdf,.xls,.xlsx,.csv,.doc,.docx,.ppt,.pptx,.zip" multiple hidden>${edit && v && v.length ? `<span class="mut">Đã có ${v.length} tệp (chọn tệp mới để thêm/thay)</span>` : ""}</div>`; break; }
        default:
          if (f.rows) inp = `<div class="ncc" id="${id}"><table><thead><tr>${f.rows.map((c) => `<th>${esc(c)}</th>`).join("")}<th></th></tr></thead><tbody></tbody></table><button class="btn sm" type="button" data-addrow>+ Thêm dòng</button></div>`;
          else if (TALL.has(f.k)) inp = `<textarea id="${id}" rows="3">${esc(v == null ? "" : v)}</textarea>`;
          else inp = `<input id="${id}" value="${v == null ? "" : esc(v)}">`;
      }
      return `<div class="fld${TALL.has(f.k) || f.rows || f.kind === "att" || f.kind === "multi" || (f.ref === "kh" && key === "cg") ? " w" : ""}" data-f="${f.k}"><label>${esc(f.label)}${f.req ? ' <b class="rq">*</b>' : ""}</label>${inp}</div>`;
    }).join("");
    S.lastOpts = opts || null;
    // Telesale: bấm giờ — bắt đầu lúc bấm Gọi/Zalo (hoặc lúc mở form), kết thúc lúc bấm Lưu
    if (key === "tele" && !edit) S.teleT0 = (opts && opts.tele && opts.tele.t0) || Date.now();
    const btns = mode === "checkin" ? [{ t: "Check-in", cls: "btn p", fn: (cl, er, root) => submitForm(key, row, fl, root, cl, er, false, { mode: "checkin", gps: opts.gps }) }]
      : mode === "draft" ? [{ t: "Lưu nháp (Ctrl+Enter)", cls: "btn p", fn: (cl, er, root) => submitForm(key, row, fl, root, cl, er, false, { mode: "draft" }) },
        { t: "Check-out", cls: "btn ok", fn: (cl, er, root) => { toast("Đang lấy vị trí…"); getGps().then((g) => g ? submitForm(key, row, fl, root, cl, er, false, { mode: "checkout", gps: g }) : er("Chưa lấy được GPS nên chưa check-out được. " + S.gpsErr)); } }]
      : [{ t: "Lưu (Ctrl+Enter)", cls: "btn p", fn: (cl, er, root) => submitForm(key, row, fl, root, cl, er) },
        key === "ttin" && !edit ? { t: "Lưu & thêm tiếp (Ctrl+Shift+Enter)", cls: "btn", again: true, fn: (cl, er, root) => submitForm(key, row, fl, root, cl, er, true) } : null];
    const ov = modal(mode === "checkin" ? "Check-in — Thông tin thu thập" : mode === "draft" ? "Check-out — nhập thông tin thu thập" : (opts && opts.tele ? "Ghi kết quả trao đổi" + (opts.tele.kenh ? " (" + opts.tele.kenh + ")" : "") : (edit ? "Sửa" : "Thêm mới") + " — " + meta.title), dinfo + body + (meta.apHint && !mode ? `<div class="fld w" data-f="aphint"><label>Người phê duyệt</label><div class="mut" style="font-size:12px;color:#b45309">${esc(meta.apHint)}</div></div>` : ""), btns);

    if (key === "ttin" || key === "tele") ov.querySelector(".md").classList.add("md1");
    if (key === "pn") ov.querySelector(".md").classList.add("pnf"); // pháp nhân: form rộng, danh sách gợi ý hiện ngay dưới ô (không bị che)
    if (mode) ov.querySelector(".md").classList.add("ck"); // form thu thập: 1 cột, dàn xuống dưới
    ov._mode = mode; ov._plan = opts && opts.plan; ov._keep = opts && opts.keep; ov._kh = opts && opts.kh; // ov._kh: khách điền sẵn { id, name, tinh } // kế hoạch mặc định (thêm thông tin thu thập từ một kế hoạch)
    wireForm(key, row, fl, ov);
    S.formCb = (opts && opts.onSaved) || null;
    if (key === "tele" && opts && opts.tele) teleFill(ov, st, opts.tele);
    if (opts && opts.prefill) for (const [k, v] of Object.entries(opts.prefill)) { const el = ov.querySelector("#ff_" + k); if (el && el._paint) { el._val = v; el._paint(); } }
  }

  function wireForm(key, row, fl, ov) {
    const st = E[key], meta = st.meta, edit = !!row, mode = ov._mode;
    ov.querySelectorAll("[data-now]").forEach((b) => { b.onclick = () => { $(b.getAttribute("data-now")).value = toLocalInput(Date.now(), true); }; });
    // chọn nhiều giá trị từ danh sách tuỳ chọn của cột (dạng thẻ, có tìm kiếm như Base)
    ov.querySelectorAll(".msel").forEach((p) => {
      const f = fl.find((x) => "ff_" + x.k === p.id), opts = f.options || [];
      if (p.classList.contains("remote")) {
        // Tùy chọn tham chiếu: danh sách phụ thuộc Tỉnh đang chọn (khách hàng thuộc tỉnh đó)
        p._val = (p.getAttribute("data-init") || "").split(/,\s*/).filter(Boolean);
        p._lab = {};
        const inp = p.querySelector("input"), sug = p.querySelector(".sug"), chips = p.querySelector(".chips");
        const paint = () => { chips.innerHTML = p._val.map((x, i) => `<span class="chip">${esc((p._lab && p._lab[x]) || x)}<a data-x="${i}">×</a></span>`).join(""); chips.querySelectorAll("[data-x]").forEach((a) => { a.onclick = () => { p._val.splice(+a.getAttribute("data-x"), 1); paint(); }; }); };
        const single = p.classList.contains("single");
        if (single) p._val = p._val.slice(0, 1);
        p._paint = paint;
        const provs = () => { const t = $("ff_tinh"); return !t ? [] : (t._val ? t._val : (t.value ? [t.value] : [])); };
        // Người mua hàng: gợi ý người liên hệ của khách hàng đã chọn ở trên
        const khLabel = () => { const k = $("ff_khach"); const id = k && k._val && k._val[0]; return id ? String((k._lab && k._lab[id]) || id) : ""; };
        const search = () => {
          const pv = provs();
          const show = (h) => { sug.innerHTML = h; sug.classList.add("on"); };
          // khách hàng (không lọc theo tỉnh): chưa gõ thì không hiện danh sách, chỉ nhắc cách tìm
          if (f.ref === "kh" && key !== "ttkh" && !inp.value.trim()) return show('<i class="mut">Gõ tên, mã Lark, MST hoặc SĐT khách hàng — tìm gần đúng, không cần dấu</i>');
          const render = (l) => {
            const typed = inp.value.trim();
            // cột chữ (không phải liên kết bảng): cho dùng luôn tên vừa gõ nếu không có trong danh sách
            if (f.ref === "contact" && !f.viaLink && typed && !l.some((x) => nz(x.id) === nz(typed))) l = l.concat([{ id: typed, label: typed, add: true }]);
            l.forEach((x) => { p._lab[x.id] = x.add ? x.id : x.label; });
            const none = f.ref === "kh" ? (key === "ch" && !["Admin", "SA"].includes(S.boot.user.role) ? "Không tìm thấy. Ở đây chỉ hiện khách bạn phụ trách hoặc được xem." : "Không có khách hàng phù hợp") :f.ref === "staff" ? "Không có nhân viên phù hợp" : "Không có kết quả — gõ tên để thêm";
            show(l.filter((x) => !p._val.includes(x.id)).map((x) => `<a data-o="${esc(x.id)}">${x.add ? "+ Dùng tên: " : ""}${esc(x.label)}</a>`).join("") || `<i class="mut">${none}</i>`);
            sug.querySelectorAll("a").forEach((a) => { a.onmousedown = (e) => { e.preventDefault(); if (single) p._val = [a.getAttribute("data-o")]; else p._val.push(a.getAttribute("data-o")); inp.value = ""; paint(); if (single) sug.classList.remove("on"); else search(); }; });
          };
          // Khách hàng: tìm ngay trên danh sách khách đã tải (nhanh, không chờ máy chủ); chưa tải xong thì hỏi máy chủ và tải danh sách ở nền
          if (f.ref === "kh" && key !== "ttkh") {
            const KS = E.kh;
            if (f.localKh && KS && KS.rows && KS.rows.length && !KS.metaOnly) {
              const q = inp.value.trim(), nq = nz(q);
              return render(KS.rows.filter((r) => !r.v.thuhoi).map((r) => ({ r, s: Math.max(fuzzy(q, r.v.ten || ""), [r.v.malark, r.v.mst, r.v.sdtdn].some((x) => x && nz(x).includes(nq)) ? 90 : 0) }))
                .filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 30)
                .map(({ r }) => ({ id: f.viaLink ? r.id : String(r.v.ten || ""), label: [r.v.ten, r.v.tinh].filter(Boolean).join(" · ") })));
            }
            if (!KS || !KS.rows || !KS.rows.length) ensureKh();
          }
          api(`/api/lookup?e=${key}&k=${f.k}&q=${encodeURIComponent(inp.value)}${f.ref === "kh" && key === "ttkh" ? "&tinh=" + encodeURIComponent(pv.join("|")) : ""}${f.ref === "contact" ? "&kh=" + encodeURIComponent(khLabel()) : ""}`).then(render).catch((e) => show(`<i class="mut">${esc(e.message)}</i>`));
        };
        let tm;
        inp.oninput = () => { clearTimeout(tm); tm = setTimeout(search, 250); };
        inp.onfocus = search; inp.onblur = () => setTimeout(() => sug.classList.remove("on"), 150);
        paint();
        return;
      }
      p._val = (p.getAttribute("data-init") || "").split(/,\s*/).filter((x) => opts.includes(x));
      const inp = p.querySelector("input"), sug = p.querySelector(".sug"), chips = p.querySelector(".chips");
      const paint = () => { chips.innerHTML = p._val.map((x, i) => `<span class="chip">${esc((p._lab && p._lab[x]) || x)}<a data-x="${i}">×</a></span>`).join(""); chips.querySelectorAll("[data-x]").forEach((a) => { a.onclick = () => { p._val.splice(+a.getAttribute("data-x"), 1); paint(); p.dispatchEvent(new Event("change")); }; }); };
      const list = () => {
        const q = nz(inp.value);
        sug.innerHTML = opts.filter((o) => !p._val.includes(o) && nz(o).includes(q)).slice(0, 60).map((o) => `<a data-o="${esc(o)}">${esc(o)}</a>`).join("") || '<i class="mut">Không có lựa chọn</i>';
        sug.classList.add("on");
        sug.querySelectorAll("a").forEach((a) => { a.onmousedown = (e) => { e.preventDefault(); p._val.push(a.getAttribute("data-o")); inp.value = ""; paint(); p.dispatchEvent(new Event("change")); list(); }; });
      };
      inp.oninput = list; inp.onfocus = list; inp.onblur = () => setTimeout(() => sug.classList.remove("on"), 150);
      paint();
    });
    // chọn người / bản ghi liên kết
    ov.querySelectorAll(".pick:not(.msel)").forEach((p) => {
      p._val = []; const inp = p.querySelector("input"), sug = p.querySelector(".sug"), chips = p.querySelector(".chips");
      const paint = () => { chips.innerHTML = p._val.map((x, i) => `<span class="chip">${esc(x.label)}<a data-x="${i}">×</a></span>`).join(""); chips.querySelectorAll("[data-x]").forEach((a) => { a.onclick = () => { p._val.splice(+a.getAttribute("data-x"), 1); paint(); }; }); };
      p._paint = paint;
      let tm;
      const search = () => {
        const kk = p.getAttribute("data-k"), tinhEl = $("ff_tinh");
        if (kk === "khach" && tinhEl && !tinhEl.value) { sug.innerHTML = '<i class="mut">Chọn Tỉnh ở trên trước</i>'; sug.classList.add("on"); return Promise.resolve(); }
        return api(`/api/lookup?e=${p.getAttribute("data-e")}&k=${kk}&q=${encodeURIComponent(inp.value)}${kk === "khach" && tinhEl ? "&tinh=" + encodeURIComponent(tinhEl.value) : ""}`).then((l) => {
        sug.innerHTML = l.map((x) => `<a data-id="${esc(x.id)}" data-l="${esc(x.label)}">${esc(x.label)}</a>`).join("") || '<i class="mut">Không có kết quả</i>';
        sug.classList.add("on");
        sug.querySelectorAll("a").forEach((a) => { a.onmousedown = (e) => { e.preventDefault(); const one = ["khach", "nguoipheduyet", "nguoipheduyet_app", "thamgia", "laixe", "nguoilh", "nguoimua"].includes(p.getAttribute("data-k")); // chỉ chọn 1 (khách hàng của phiếu; người phê duyệt)
          if (one) p._val = [{ id: a.getAttribute("data-id"), label: a.getAttribute("data-l") }]; else if (!p._val.some((x) => x.id === a.getAttribute("data-id"))) p._val.push({ id: a.getAttribute("data-id"), label: a.getAttribute("data-l") }); inp.value = ""; sug.classList.remove("on"); paint(); }; });
      });
      };
      inp.oninput = () => { clearTimeout(tm); tm = setTimeout(search, 250); };
      inp.onfocus = search; inp.onblur = () => setTimeout(() => sug.classList.remove("on"), 150);
    });
    // Ô chọn: bấm vào ô là mở danh sách + gõ để tìm; có nút Đóng; bấm ra ngoài thì đóng
    ov.querySelectorAll(".pick").forEach((p) => {
      const inp = p.querySelector("input"), sug = p.querySelector(".sug");
      if (!inp || !sug) return;
      if (/^ff_(dskh|khach|thamgia|nguoipheduyet|nguoipheduyet_app|laixe|nguoimua|nguoilh)$/.test(p.id)) { searchPick(p, inp, sug, /^ff_(dskh|khach)$/.test(p.id) ? "khách hàng" : p.id === "ff_nguoimua" ? "người mua hàng" : "nhân viên"); return; }
      if (inp.placeholder === "Chọn" || inp.placeholder === "Gõ để tìm") inp.placeholder = "Bấm để chọn hoặc gõ để tìm";
      new MutationObserver(() => {
        if (sug.classList.contains("on") && !sug.querySelector(".sugx")) {
          const d = document.createElement("div"); d.className = "sugx";
          d.innerHTML = '<span>Gõ tên để lọc, bấm để chọn</span><button type="button">Đóng</button>';
          d.querySelector("button").onmousedown = (e) => { e.preventDefault(); sug.classList.remove("on"); inp.blur(); };
          sug.prepend(d);
        }
      }).observe(sug, { childList: true });
      p.addEventListener("mousedown", (e) => {
        if (e.target.closest(".sug") || e.target.closest("[data-x]")) return;
        if (document.activeElement === inp) inp.dispatchEvent(new Event("focus")); else setTimeout(() => inp.focus(), 0);
      });
    });
    if (key === "ttkh") ov.querySelectorAll(".pick").forEach((p) => { const i = p.querySelector("input"); if (!i || /^ff_(dskh|khach|thamgia|nguoipheduyet|nguoipheduyet_app|laixe)$/.test(p.id)) return; i.readOnly = true; i.placeholder = "Bấm để chọn"; i.style.cursor = "pointer"; p.addEventListener("mousedown", () => { const s = p.querySelector(".sugx span"); if (s) s.textContent = "Bấm để chọn"; }); });
    const outside = (e) => { if (!ov.isConnected) return document.removeEventListener("mousedown", outside, true); ov.querySelectorAll(".sug.on").forEach((s) => { if (!s.parentElement.contains(e.target)) s.classList.remove("on"); }); };
    document.addEventListener("mousedown", outside, true);    // mặc định người đề xuất = chính mình
    const nvk = ov.querySelector('.pick[data-k="nvkd"]');
    if (nvk && !edit && S.boot.user.openId && S.boot.user.mainOrg !== false) { nvk._val = [{ id: S.boot.user.openId, label: S.boot.user.name }]; nvk._paint(); }
    // Telesale thêm mới: chọn khách hàng → hiện nút Gọi / Zalo theo số của khách; bấm thì tính giờ bắt đầu từ lúc đó (kết thúc lúc bấm Lưu)
    if (key === "tele" && !edit) {
      const kp = ov.querySelector("#ff_khach");
      if (kp) {
        const box = document.createElement("div"); box.className = "tcb"; kp.parentElement.appendChild(box);
        // tên khách: theo mã bản ghi (liên kết bảng) trước; nhãn gợi ý có kèm " · Tỉnh" thì bỏ phần đó
        const nameOf = () => { const id = kp._val && kp._val[0]; if (!id) return kp.value || ""; const r = E.kh && E.kh.rows && E.kh.rows.find((x) => x.id === id); return r ? String(r.v.ten || "") : String((kp._lab && kp._lab[id]) || id).split(" · ")[0]; };
        const upd = () => {
          const n = nameOf();
          if (!n) { box.innerHTML = ""; return; }
          box.innerHTML = '<span class="mut">Đang tải số điện thoại…</span>';
          ensureKh().then(() => { if (nameOf() !== n || !box.isConnected) return; box.innerHTML = contactBtns(khByName(n), n) + `<span class="mut" data-t0>Bắt đầu tính giờ: ${esc(hm(S.teleT0 || Date.now()))}</span>`; });
        };
        const chips = kp.querySelector(".chips");
        if (chips) new MutationObserver(upd).observe(chips, { childList: true });
        kp.addEventListener("change", upd);
        setTimeout(upd, 60);
      }
    }
    // Chuyển giao: chọn khách hàng → hiện Tỉnh và NV đang phụ trách (theo bảng khách hàng đại diện)
    if (key === "cg") {
      const kp = ov.querySelector("#ff_khach");
      if (kp) {
        const box = document.createElement("div"); box.className = "fld w ckinfo"; kp.parentElement.after(box);
        const nameOf = () => { const id = kp._val && kp._val[0]; if (!id) return kp.value || ""; const r = E.kh && E.kh.rows && E.kh.rows.find((x) => x.id === id); return r ? String(r.v.ten || "") : String((kp._lab && kp._lab[id]) || id).split(" · ")[0]; };
        const info = (k) => `<div><span>Tỉnh</span><b>${esc((k && k.v.tinh) || "—")}</b></div><div><span>NV đang phụ trách</span><b>${esc((k && k.v.nvkd) || "—")}</b></div>`;
        const upd = () => {
          const n = nameOf();
          if (!n) { box.innerHTML = info(null); return; }
          ensureKh().then(() => { if (nameOf() !== n || !box.isConnected) return; box.innerHTML = info(khByName(n)); });
        };
        const chips = kp.querySelector(".chips");
        if (chips) new MutationObserver(upd).observe(chips, { childList: true });
        kp.addEventListener("change", upd);
        setTimeout(upd, 60);
      }
    }
    // Telesale: chọn kết quả "Hẹn gọi lại" thì gợi ý ngày hẹn = ngày mai
    if (key === "tele") { const kq = $("ff_ketqua"), hg = $("ff_hengoilai"); if (kq && hg) kq.addEventListener("change", () => { if (/hen/.test(nz(kq.value)) && !hg.value) { hg.value = toLocalInput(Date.now() + 864e5, hg.type === "datetime-local"); } }); }
    // Telesale: người liên hệ mặc định là người đang nhập (cột liên kết bảng thì máy chủ tự điền nếu để trống)
    if (key === "tele" && !edit) {
      const lh = $("ff_nguoilh"), fm = fmeta(st, "nguoilh"), me = S.boot.user.name;
      if (lh && fm && me) {
        if (lh.classList.contains("remote") && !fm.viaLink) { lh._val = [me]; lh._lab[me] = me; lh._paint(); }
        else if (fm.kind === "user" && S.boot.user.openId && S.boot.user.mainOrg !== false && lh._paint) { lh._val = [{ id: S.boot.user.openId, label: me }]; lh._paint(); }
        else if (lh.tagName === "INPUT") lh.value = me;
      }
      if (fm && fm.viaLink && lh) { const i = lh.querySelector("input"); if (i) i.placeholder = "Để trống = chính bạn · bấm để chọn nhân viên khác"; }
    }
    // tải ảnh
    ov.querySelectorAll(".up").forEach((u) => {
      u._val = []; const chips = u.querySelector(".chips");
      const cb = u.querySelector("[data-cam]"), gb = u.querySelector("[data-gal]"), ins = [...u.querySelectorAll("input.upi")];
      if (cb) cb.onclick = () => u.querySelector("input[data-cam]").click();
      if (gb) gb.onclick = () => u.querySelector("input.upi:not([data-cam])").click();
      const paint = () => { chips.innerHTML = u._val.map((x, i) => `<span class="chip">${esc(x.n)}<a data-x="${i}">×</a></span>`).join(""); chips.querySelectorAll("[data-x]").forEach((a) => { a.onclick = () => { u._val.splice(+a.getAttribute("data-x"), 1); paint(); }; }); };
      ins.forEach((inp) => { inp.onchange = async () => {
        for (const f of [...inp.files]) {
          const chip = document.createElement("span"); chip.className = "chip"; chip.textContent = "Đang tải " + f.name; chips.appendChild(chip);
          const fd = new FormData(); fd.append("file", f);
          try { const d = await api("/api/upload", { method: "POST", body: fd }); u._val.push({ t: d.token, n: d.name }); } catch (e) { toast(e.message); }
          paint();
        }
        inp.value = "";
      }; });
    });
    // bảng NCC
    ov.querySelectorAll(".ncc").forEach((n) => {
      const f = fl.find((x) => "ff_" + x.k === n.id), tb = n.querySelector("tbody");
      const add = (vals) => { const tr = document.createElement("tr"); tr.innerHTML = f.rows.map((_, i) => `<td><input value="${esc((vals && vals[i]) || "")}"></td>`).join("") + '<td><a class="x">×</a></td>'; tr.querySelector(".x").onclick = () => tr.remove(); tb.appendChild(tr); };
      const cur = row && row.v[f.k] ? String(row.v[f.k]).split("\n").filter(Boolean) : [];
      (cur.length ? cur : [""]).forEach((l) => add(l ? l.split(" | ") : null));
      n.querySelector("[data-addrow]").onclick = () => add(null);
    });
    // kế hoạch đang diễn ra
    const pl = ov.querySelector("select#ff_kehoach");
    if (pl) api("/api/plans/active").then((l) => {
      pl.innerHTML = '<option value="">Chọn kế hoạch</option>' + l.map((x) => `<option value="${esc(x.id)}">${esc(x.label)}</option>`).join("");
      if (ov._plan) { if (!l.some((x) => x.id === ov._plan.id)) pl.insertAdjacentHTML("beforeend", `<option value="${esc(ov._plan.id)}">${esc(ov._plan.label)}</option>`); pl.value = ov._plan.id; pl.disabled = true; }
      else if (ov._keep && l.some((x) => x.id === ov._keep)) pl.value = ov._keep;
      else if (l.length === 1) pl.value = l[0].id;
      if (!l.length && !ov._plan) pl.innerHTML = '<option value="">Không có kế hoạch đang diễn ra</option>';
      pl.dispatchEvent(new Event("change"));
    });
    // Tỉnh chỉ gồm các tỉnh của kế hoạch đã chọn; đổi tỉnh thì xóa khách hàng đã chọn
    const tsel = ov.querySelector("select#ff_tinh");
    // Check-in từ danh sách khách của kế hoạch (Việc của tôi): điền sẵn khách hàng + tỉnh của khách, giữ khách khi tỉnh tự đặt lại
    const khTinh = () => {
      const k0 = ov._kh; if (!k0 || !k0.tinh || !tsel) return;
      let o = [...tsel.options].find((x) => nz(x.value) === nz(k0.tinh));
      if (!o) { tsel.insertAdjacentHTML("beforeend", `<option value="${esc(k0.tinh)}">${esc(k0.tinh)}</option>`); o = tsel.options[tsel.options.length - 1]; }
      tsel.value = o.value;
    };
    if (ov._kh) {
      const kp = ov.querySelector("#ff_khach"), fm = key === "ttin" && E.ttin && fmeta(E.ttin, "khach");
      if (kp && kp._paint) {
        // 2 loại ô chọn: .msel (tuỳ chọn / tham chiếu) giữ chuỗi + nhãn ở _lab; ô liên kết / người (.pick không msel) giữ { id, label }
        if (kp.classList.contains("msel")) {
          const id = fm && fm.viaLink ? ov._kh.id : ov._kh.name; // tham chiếu qua liên kết → mã bản ghi, còn lại → tên
          kp._val = [id]; kp._lab = kp._lab || {}; kp._lab[id] = ov._kh.name;
        } else kp._val = [{ id: ov._kh.id, label: ov._kh.name }];
        kp._keepTinh = true; kp._paint();
      }
      khTinh(); if (tsel) tsel.dispatchEvent(new Event("change"));
    }
    if (pl && tsel) {
      const allOpt = tsel.innerHTML; let plans = {};
      api("/api/plans/active").then((l) => { l.forEach((x) => { plans[x.id] = x.tinh || ""; }); pl.dispatchEvent(new Event("change")); }).catch(() => {});
      pl.addEventListener("change", () => {
        const list = String(plans[pl.value] || "").split(/,\s*/).filter((x) => x && !/^opt[A-Za-z0-9]{6,}$/.test(x)), cur = tsel.value; // bỏ mã lựa chọn thay cho tên; không còn tên → đủ danh sách
        if (!list.length) { if (tsel.innerHTML !== allOpt) { tsel.innerHTML = allOpt; tsel.value = cur; } return; }
        tsel.innerHTML = '<option value=""></option>' + list.map((x) => `<option value="${esc(x)}">${esc(x)}</option>`).join("");
        tsel.value = [...tsel.options].some((o) => o.value === cur) ? cur : (tsel.options.length === 2 ? tsel.options[1].value : "");
        khTinh();
        tsel.dispatchEvent(new Event("change"));
      });
      tsel.addEventListener("change", () => { const k = $("ff_khach"); if (k && k._val && k._val.length && !k._keepTinh) { k._val = []; k._paint && k._paint(); } });
    }
    // mặc định cho form thu thập
    if (key === "ttin" && !edit && mode !== "checkin") {
      const last = JSON.parse(localStorage.getItem("crm_last_ttin") || "{}");
      if ($("ff_ngay")) $("ff_ngay").value = toLocalInput(Date.now(), $("ff_ngay").type === "datetime-local");
      if ($("ff_vao")) $("ff_vao").value = toLocalInput(Date.now(), true);
      if (last.tinh && $("ff_tinh")) $("ff_tinh").value = last.tinh;
    }
    // ngày bắt đầu / kết thúc → số ngày
    if (key === "ttkh") {
      const calc = () => { const a = $("ff_start"), b = $("ff_end"), n = $("ff_songay"); if (a && b && n && a.value && b.value) n.value = Math.max(1, Math.round((new Date(b.value) - new Date(a.value)) / 864e5) + 1); };
      ["ff_start", "ff_end"].forEach((i) => { if ($(i)) $(i).onchange = calc; });
    }
    // trường điều kiện (máy cần nhập)
    const upd = () => {
      (meta.cond || []).forEach((c) => {
        const box = ov.querySelector(`[data-f="${c.k}"]`), src = $("ff_" + c.on);
        if (!box || !src) return;
        const vals = src.classList.contains("msel") ? src._val : [src.value];
        box.style.display = vals.some((x) => new RegExp(c.re).test(nz(x))) ? "" : "none";
      });
    };
    (meta.cond || []).forEach((c) => { const s = $("ff_" + c.on); if (s) { s.addEventListener("change", upd); } });
    upd();
  }

  function submitForm(key, row, fl, root, cl, er, again, extra) {
    const st = E[key], edit = !!row, out = {}, xm = extra && extra.mode;
    for (const f of fl) {
      const box = root.querySelector(`[data-f="${f.k}"]`);
      if (box && box.style.display === "none") continue;
      const el = root.querySelector("#ff_" + f.k);
      if (!el) continue;
      let v;
      if (el.classList.contains("remote") && f.kind === "sel") v = el._val[0] || "";
      else if (f.kind === "multi") v = f.single ? (el.value ? [el.value] : []) : el._val.slice();
      else if (f.kind === "user" || f.kind === "link") v = f.plans ? (el.value ? [el.value] : []) : el._val.map((x) => x.id);
      else if (f.kind === "att") v = el._val.map((x) => x.t);
      else if (f.rows) v = [...el.querySelectorAll("tbody tr")].map((tr) => [...tr.querySelectorAll("input")].map((i) => i.value.trim())).filter((c) => c.some(Boolean)).map((c) => c.join(" | ")).join("\n");
      else if (f.kind === "num") v = el.value === "" ? "" : Number(el.value);
      else if (f.kind === "date") v = el.value ? new Date(el.value + "T00:00:00").getTime() : "";
      else if (f.kind === "datetime") v = el.value ? new Date(el.value).getTime() : "";
      else v = el.value.trim();
      const empty = v === "" || v == null || (Array.isArray(v) && !v.length);
      if (xm === "checkout" && f.k === "anh" && empty && !(row && row.v.anh && row.v.anh.length)) return er(`Cần nhập: ${f.label}`);
      if (f.req && empty && xm !== "draft" && !(edit && (f.kind === "user" || f.kind === "link" || f.kind === "att"))) return er(`Cần nhập: ${f.label}`);
      if (edit) {
        const old = row.v[f.k];
        if (f.kind === "user" || f.kind === "link" || f.kind === "att") { if (empty) continue; }
        else if (String(old == null ? "" : old) === String(v)) continue;
        else if (f.kind === "multi" && String(old || "").split(/,\s*/).sort().join() === v.slice().sort().join()) continue;
      } else if (empty) continue;
      out[f.k] = v;
    }
    if (key === "ttin" && !edit) localStorage.setItem("crm_last_ttin", JSON.stringify({ tinh: out.tinh || "" }));
    if (key === "tele" && !edit && S.teleT0) {
      const t1 = Date.now(), has = (k) => { const m = fmeta(st, k); return m && m.found; };
      if (has("batdau")) out.batdau = S.teleT0;
      if (has("ketthuc")) out.ketthuc = t1;
      if (has("thoiluong")) out.thoiluong = Math.min(60, Math.max(0.1, Math.round((t1 - S.teleT0) / 6000) / 10)); // tối đa 60 phút/lần (quên đóng form không làm phồng số liệu)
    }
    const fastRow = (d) => {
      const pk = (k) => { const el = root.querySelector("#ff_" + k); return (el && el._val && el._val[0] && el._val[0].label) || ""; };
      const base = edit ? JSON.parse(JSON.stringify(row)) : { id: d.id, v: { khach: pk("khach"), kehoach: ((root.querySelector("#ff_kehoach") || {}).selectedOptions || [{}])[0].textContent || "", nv: S.boot.user.name } };
      for (const [k, v] of Object.entries(out)) if (typeof v === "string" || typeof v === "number") base.v[k] = v;
      return base.id ? base : null;
    };
    if (xm === "checkin") { out.vao = Date.now(); out.ngay = Date.now(); out.gpsin = extra.gps ? gpsText(extra.gps) : "Không lấy được GPS"; }
    if (xm === "checkout") { out.ra = Date.now(); if (extra.gps) out.gpsout = gpsText(extra.gps); }
    api(`/api/e/${key}${edit ? "/" + row.id : ""}`, { method: edit ? "PATCH" : "POST", body: { fields: out, draft: xm === "checkin", checkout: xm === "checkout", fast: !!xm } })
      .then((d) => { if (!d.row && xm) d.row = fastRow(d); cl(); if (xm === "checkin" && out.kehoach && out.kehoach[0] && d.id) OPN().map[out.kehoach[0]] = { id: d.id, row: d.row, t: Date.now() }; if (xm === "checkout" && row) { const o = OPN(); for (const k of Object.keys(o.map)) if (o.map[k].id === row.id) delete o.map[k]; } if (xm) { OPN().at = 0; refreshPlanBtns(); if ($("vcp")) loadMyPlans(); } if (key === "ttin" && $("vch")) setTimeout(() => loadPresence("vch", true), 1500); if (key === "tele" || key === "ttin") S.mycAt = 0; if (key === "tele" && ($("vkh") || $("vhen"))) setTimeout(() => loadMyCus(true), 800); if (again) setTimeout(() => openForm(key, null, { ...(S.lastOpts || {}), keep: out.kehoach && out.kehoach[0] }), 50); if (d.failed && d.failed.length) modal("Đã lưu, nhưng một số cột chưa ghi được", `<div class="fld w">${d.failed.map((x) => `<p><b>${esc(x.col)}</b> = ${esc(x.value)}<br><span class="mut">${esc(x.msg)}</span></p>`).join("")}</div>`, []); else toast("Đã lưu"); if (key === "ttin" || key === "ttkh") dropCollect(); if (key === "ttin" || key === "tele" || key === "kh") k3drop(); { const cb = S.formCb; S.formCb = null; if (cb) cb(d.row); } if (st.metaOnly) return; if (d.row) { const i = st.rows.findIndex((x) => x.id === d.row.id); if (i >= 0) st.rows[i] = d.row; else st.rows.unshift(d.row); if (!edit) { st.page = 1; st.sel = null; } IDB.set([S.boot.user.openId || S.boot.user.name, S.prev || "", key, st.year || ""].join("|"), { meta: st.meta, rows: st.rows, at: Date.now() }); entDraw(key, false, true); if (S.curEnt === "goi") viewQueue(); return; } const keep = st.sel; if (S.curEnt === key) skVeil($("ev")); entLoad(key, true, st.year); E[key].sel = edit ? keep : null; if (S.curEnt === "goi") viewQueue(); })
      .catch((e) => er(e.message));
  }

  /* ---- Lịch thị trường (Gantt) ---- */
  function viewGantt() {
    const host = $("ev");
    const G = S.gantt = S.gantt || { mode: "week", anchor: Date.now(), sel: ["run", "prop", "done"] };
    if (!E.ttkh) { host.innerHTML = skList(); entLoad("ttkh", false); const t = setInterval(() => { if (E.ttkh && (!E.ttkh.loading || E.ttkh.missing)) { clearInterval(t); if (S.tab[S.cur] === "lich") viewGantt(); } else if (S.tab[S.cur] !== "lich") clearInterval(t); }, 400); return; }
    const st = E.ttkh;
    if (st.missing) { host.innerHTML = `<div class="card"><div class="empty">${esc(st.missing)}</div></div>`; return; }
    const DAY = 864e5, a = new Date(G.anchor);
    let rs, re, ticks = [];
    const day0 = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
    if (G.mode === "week") { const d = day0(a); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); rs = d.getTime(); re = rs + 7 * DAY; }
    else if (G.mode === "month") { rs = new Date(a.getFullYear(), a.getMonth(), 1).getTime(); re = new Date(a.getFullYear(), a.getMonth() + 1, 1).getTime(); }
    else if (G.mode === "quarter") { const q = Math.floor(a.getMonth() / 3) * 3; rs = new Date(a.getFullYear(), q, 1).getTime(); re = new Date(a.getFullYear(), q + 3, 1).getTime(); }
    else { rs = new Date(a.getFullYear(), 0, 1).getTime(); re = new Date(a.getFullYear() + 1, 0, 1).getTime(); }
    if (G.mode === "week" || G.mode === "month") for (let t = rs; t < re; t += DAY) { const d = new Date(t); ticks.push({ s: t, e: t + DAY, l: String(d.getDate()), w: ["CN", "T2", "T3", "T4", "T5", "T6", "T7"][d.getDay()] }); }
    else if (G.mode === "quarter") for (let t = rs; t < re; t += 7 * DAY) { const d = new Date(t); ticks.push({ s: t, e: Math.min(t + 7 * DAY, re), l: `${d.getDate()}/${d.getMonth() + 1}` }); }
    else for (let mth = 0; mth < 12; mth++) { const s = new Date(a.getFullYear(), mth, 1).getTime(), e = new Date(a.getFullYear(), mth + 1, 1).getTime(); ticks.push({ s, e, l: "T" + (mth + 1) }); }
    // Chỉ các kế hoạch đã được duyệt; phân loại theo Tình trạng kế hoạch
    const cls = (r) => { const s = nz(r.v.tinhtrang || ""); return /hoan thanh/.test(s) ? "done" : /dang dien ra/.test(s) ? "run" : /de xuat/.test(s) ? "prop" : ""; };
    const approved = (r) => /^(da )?duyet/.test(nz(r.v.duyet || "").trim()); // "Duyệt" / "Đã duyệt"; loại "Không phê duyệt"
    const S0 = (r) => (typeof r.v.start === "number" ? r.v.start : r.v.end), E0 = (r) => (typeof r.v.end === "number" ? r.v.end : r.v.start); // thiếu ngày bắt đầu thì lấy ngày kết thúc
    const NAMES = { run: "Đang diễn ra", prop: "Đang đề xuất", done: "Đã hoàn thành" };
    const plans = st.rows.filter((r) => typeof S0(r) === "number" && S0(r) < re && E0(r) + DAY > rs && approved(r) && G.sel.includes(cls(r))).sort((x, y) => S0(x) - S0(y));
    const span = re - rs, pct = (t) => ((t - rs) / span) * 100;
    const titleOf = { week: () => `${new Date(rs).toLocaleDateString("vi-VN")} – ${new Date(re - DAY).toLocaleDateString("vi-VN")}`, month: () => `Tháng ${a.getMonth() + 1}/${a.getFullYear()}`, quarter: () => `Quý ${Math.floor(a.getMonth() / 3) + 1}/${a.getFullYear()}`, year: () => `Năm ${a.getFullYear()}` }[G.mode]();
    const today = Date.now();
    host.innerHTML = `<div class="card"><div class="bar fbar gbr">${fBox("gantt", `<div class="seg">${[["week", "Tuần"], ["month", "Tháng"], ["quarter", "Quý"], ["year", "Năm"]].map(([k, l]) => `<button class="btn sm${G.mode === k ? " p" : ""}" data-m="${k}">${l}</button>`).join("")}</div>`)}<button class="btn sm" data-n="-1">‹</button><b>${titleOf}</b><button class="btn sm" data-n="1">›</button>${fBtn("gantt")}${fBox("gantt", '<button class="btn sm" data-n="0">Hôm nay</button>')}<span class="sp"></span>` +
      Object.keys(NAMES).map((k) => `<button type="button" class="chipf ${k}${G.sel.includes(k) ? " on" : ""}" data-h="${k}">${NAMES[k]}</button>`).join("") + `</div>` +
      `<div class="gantt"><div class="grow ghead"><div class="glab">Kế hoạch</div><div class="gtrack">${ticks.map((t) => `<span class="gt" style="left:${pct(t.s)}%;width:${pct(t.e) - pct(t.s)}%">${t.w ? `<small>${t.w}</small>` : ""}${t.l}</span>`).join("")}</div></div>` +
      (plans.length ? plans.map((r) => { const s = Math.max(S0(r), rs), e = Math.min(E0(r) + DAY, re); return `<div class="grow" data-id="${esc(r.id)}"><div class="glab" title="${esc(r.v.tieude || "")}"><b>${esc(r.v.tieude || r.v.noidung || "")}</b><small>${esc([r.v.tinh, r.v.allnv || r.v.thamgia || r.v.nvkd].filter(Boolean).join(" · "))}</small></div><div class="gtrack">${ticks.map((t) => `<i class="gl" style="left:${pct(t.s)}%"></i>`).join("")}${today >= rs && today < re ? `<i class="gnow" style="left:${pct(today)}%"></i>` : ""}<span class="gbar ${cls(r)}" style="left:${pct(s)}%;width:${Math.max(pct(e) - pct(s), 0.8)}%" title="${esc((r.v.tieude || "") + " · " + fmtDate(S0(r)) + " – " + fmtDate(E0(r)))}">${esc(r.v.tieude || "")}</span></div></div>`; }).join("") : '<div class="empty">Không có kế hoạch trong kỳ này</div>') + "</div></div>";
    host.querySelectorAll("[data-m]").forEach((b) => { b.onclick = () => { G.mode = b.getAttribute("data-m"); viewGantt(); }; });
    host.querySelectorAll("[data-n]").forEach((b) => { b.onclick = () => {
      const n = +b.getAttribute("data-n"), d = new Date(G.anchor);
      if (!n) G.anchor = Date.now();
      else if (G.mode === "week") G.anchor += n * 7 * DAY;
      else if (G.mode === "month") { d.setMonth(d.getMonth() + n); G.anchor = d.getTime(); }
      else if (G.mode === "quarter") { d.setMonth(d.getMonth() + 3 * n); G.anchor = d.getTime(); }
      else { d.setFullYear(d.getFullYear() + n); G.anchor = d.getTime(); }
      viewGantt();
    }; });
    host.querySelectorAll("[data-h]").forEach((c) => { c.onclick = () => { const k = c.getAttribute("data-h"); G.sel = G.sel.includes(k) ? G.sel.filter((x) => x !== k) : [...G.sel, k]; viewGantt(); }; });
    host.insertAdjacentHTML("beforeend", '<div id="det"></div>');
    host.querySelectorAll(".grow[data-id]").forEach((g) => { onOpen(g, () => { st.sel = g.getAttribute("data-id"); drawDetail("ttkh"); }); });
  }

  /* ================= Bảng chung ================= */
  function fmt(f, v) {
    if (v == null || v === "") return "";
    if (f.type === 5 && typeof v === "number") return new Date(v).toLocaleDateString("vi-VN");
    if (f.type === 2 && typeof v === "number") return v.toLocaleString("vi-VN");
    if (f.type === 3) return `<span class="tag">${esc(v)}</span>`;
    if (Array.isArray(v)) return v.length + " tệp";
    return esc(v);
  }
  function viewTable(m) {
    GEN = { q: "", data: null, mod: m };
    const g = GEN, here = () => GEN === g && $("tb"); // đã chuyển sang mục / tab khác thì không vẽ nữa
    const hub = m.parent ? modOf(m.parent) : null, add = canAddMod(m.key) ? `<button class="btn p${hub ? " sm" : ""}" id="add">${ic("plus")} Thêm mới</button>` : "";
    $m().innerHTML = (hub ? hubHead(hub, S.tab[hub.key]) : `<div class="head"><h1>${esc(m.title)}</h1><div class="sp"></div>${add}</div>`) + `<div class="card"><div class="bar"><input id="q" placeholder="Tìm kiếm"><span class="gvb" data-gvbar="t.${esc(m.key)}"></span><span class="cnt" id="cnt"></span>${hub && add ? `<span class="sp"></span>${add}` : ""}</div><div id="tb">${skBox(skTable(8))}</div></div>`;
    if (hub) wireHub(hub);
    api("/api/m/" + m.key).then((d) => {
      if (!here()) return;
      if (d.missing) { $("tb").innerHTML = `<div class="empty">Chưa kết nối bảng "${esc(m.title)}" trong Base.<br>${esc(d.hint)}</div>`; return; }
      GEN.data = d; draw();
      $("q").oninput = function () { GEN.q = this.value; draw(); };
      const add = $("add"); if (add) add.onclick = () => form(null);
    }).catch((e) => { if (e.message !== "401" && here()) $("tb").innerHTML = `<div class="empty">${esc(e.message)}</div>`; });
  }
  function draw() {
    const d = GEN.data; if (!d) return;
    // 8 cột đầu hiện sẵn, các cột còn lại bật ở nút Ẩn hiện cột. Nhóm mặc định theo cột NVKD (nhận ra qua tên cột)
    const all = d.fields.filter((f) => [1, 2, 3, 4, 5, 13, 15, 11, 7, 18, 20, 19, 21].includes(f.type)), cols = all.slice(0, 8), id = "t." + GEN.mod.key;
    const nvs = [/nvkd/, /nhan vien|nguoi (phu trach|thuc hien|ban)/, /phu trach|\bsale\b|nguoi tao/], nv = nvs.map((x) => all.find((c) => x.test(nz(c.name)) && ![2, 5, 7].includes(c.type) && !/^ma /.test(nz(c.name)))).find(Boolean);
    // Bảng không có cột NVKD (vd hợp đồng) nhưng có tên khách hàng: thêm cột NVKD phụ trách lấy theo danh sách khách hàng
    const kc = !nv && [/^khach hang dai dien/, /^(ten )?khach hang$/].map((x) => all.find((c) => x.test(nz(c.name).trim()))).find(Boolean), KV = "NVKD phụ trách", kr = kc && E.kh && E.kh.rows || [];
    if (kc && !d.khAsk) { d.khAsk = true; const w = () => { if (GEN.data !== d || !$("tb")) return; draw(); if (E.kh && E.kh.loading) setTimeout(w, 700); }; if (!kr.length || E.kh.loading) ensureKh().then((ok) => { if (ok) w(); }); }
    if (kr.length) { const m = new Map(kr.map((x) => [nz(x.v.ten || "").trim(), x.v.nvkd])), at = all.length > 8 ? 8 : all.length; for (const x of d.rows) x.nv = m.get(nz(x.v[kc.name] || "").trim()) || ""; all.splice(at, 0, { name: KV, type: 1, kv: true }); }
    const gv = (r, k) => (k === KV && kr.length ? r.nv : r.v[k]), typ = (c) => { if (c === nv || c.kv || c.type === 11) return "person"; if ([2, 5, 7].includes(c.type)) return { 2: "num", 5: "date", 7: "bool" }[c.type]; const x = d.rows.find((y) => y.v[c.name] != null && y.v[c.name] !== ""), v = x && x.v[c.name]; return typeof v === "number" ? (v > 1e11 ? "date" : "num") : "text"; };
    const G = gvReg(id, { cols: all.map((c) => [c.name, c.name, typ(c)]), extra: all.slice(8).filter((c) => c !== nv && !c.kv).map((c) => c.name), defG: nv ? nv.name : kr.length ? KV : null, all: d.rows, get: (r, k) => { const v = gv(r, k); return Array.isArray(v) ? v.join(", ") : v; }, re: () => { if (GEN.data === d && $("tb")) draw(); } });
    const q = GEN.q.trim().toLowerCase();
    const rows = gvSort(id, d.rows.filter((r) => !q || cols.some((c) => String(r.v[c.name] == null ? "" : r.v[c.name]).toLowerCase().includes(q))));
    const units = gvUnits(id, rows), by = new Map(all.map((c) => [c.name, c])), ks = gvCols(id, G.by), color = gvColor(id), tp = new Map(G.cols.map((c) => [c[0], c[2]])), num = (k) => (tp.get(k) === "num" ? "num" : "");
    const cel = (k, v) => (typeof v === "number" && tp.get(k) === "date" ? fmtDate(v) : typeof v === "number" && tp.get(k) === "num" ? v.toLocaleString("vi-VN") : fmt(by.get(k), v)); // cột tra cứu, công thức trả về số thì vẫn hiện đúng kiểu ngày / số
    $("cnt").textContent = `${rows.length} / ${d.rows.length} dòng${d.next ? ", chưa tải hết" : ""}`; gvPaint(id);
    $("tb").innerHTML = `<div class='tw'><table><thead><tr>${ks.map((k) => gvTh(id, k, k, num(k))).join("")}</tr></thead><tbody>` +
      gvHtml(units, 0, units.length, (g, lv, again) => gvTr(G, g, lv, again, ks), (r) => `<tr data-id="${esc(r.id)}"${gvRc(color(r))}>${ks.map((k) => { const v = gv(r, k); return `<td${num(k) ? ' class="num"' : ""} title="${esc(typeof v === "string" ? v : "")}">${cel(k, v)}</td>`; }).join("")}</tr>`) +
      "</tbody></table></div>" + (rows.length ? "" : '<div class="empty">Chưa có dữ liệu</div>') + (d.next ? '<div class="more"><button class="btn" id="mr">Tải thêm</button></div>' : "");
    $("tb").querySelectorAll("tbody tr[data-id]").forEach((t) => { onOpen(t, () => form(d.rows.find((r) => r.id === t.getAttribute("data-id")))); });
    const mr = $("mr"); if (mr) mr.onclick = () => { mr.disabled = true; api(`/api/m/${GEN.mod.key}?pt=${encodeURIComponent(d.next)}`).then((n) => { d.rows = d.rows.concat(n.rows); d.next = n.next; if (GEN.data === d && $("tb")) draw(); }); };
  }
  function form(row) {
    const d = GEN.data, canW = row ? S.boot.canWrite : canAddMod(GEN.mod.key), admin = S.boot.canDelete;
    const fl = d.fields.filter((f) => f.editable);
    const body = fl.map((f) => {
      const v = row ? row.v[f.name] : "";
      let inp;
      if (f.type === 3 && f.options) inp = `<select data-n="${esc(f.name)}"><option value=""></option>${f.options.map((o) => `<option value="${esc(o)}"${o === v ? " selected" : ""}>${esc(o)}</option>`).join("")}</select>`;
      else if (f.type === 5) inp = `<input type="date" data-n="${esc(f.name)}" value="${typeof v === "number" ? toLocalInput(v) : ""}">`;
      else if (f.type === 2) inp = `<input type="number" step="any" data-n="${esc(f.name)}" value="${esc(v)}">`;
      else if (f.type === 7) inp = `<select data-n="${esc(f.name)}"><option value="false">Không</option><option value="true"${v === true ? " selected" : ""}>Có</option></select>`;
      else inp = `<input data-n="${esc(f.name)}" value="${esc(v)}">`;
      return `<div class="fld"><label>${esc(f.name)}</label>${inp}</div>`;
    }).join("");
    modal(row ? "Chi tiết" : "Thêm mới", body, [
      admin && row ? { t: "Xóa", cls: "btn d", fn: (cl, er) => { if (!confirm("Xóa dòng này? Không khôi phục được.")) return; api(`/api/m/${GEN.mod.key}/${row.id}`, { method: "DELETE" }).then(() => { cl(); viewTable(GEN.mod); }).catch((e) => er(e.message)); } } : null,
      canW ? { t: "Lưu", cls: "btn p", fn: (cl, er, root) => {
        const f = {}; root.querySelectorAll("[data-n]").forEach((e) => { f[e.getAttribute("data-n")] = e.value; });
        api(`/api/m/${GEN.mod.key}${row ? "/" + row.id : ""}`, { method: row ? "PATCH" : "POST", body: { fields: f } }).then(() => { cl(); toast("Đã lưu"); viewTable(GEN.mod); }).catch((e) => er(e.message));
      } } : null,
    ]);
  }

  function modal(title, body, btns, wide) {
    const ov = document.createElement("div"); ov.className = "ov";
    ov.innerHTML = `<div class="md${wide ? " wide" : ""}"><h3>${esc(title)}</h3><div class="${wide ? "bdw" : "bd"}">${body}</div><div class="err" id="er"></div><div class="ft"><button class="btn" data-c>Đóng</button></div></div>`;
    document.body.appendChild(ov);
    const kd = (e) => {
      const top = [...document.querySelectorAll(".ov")].pop(); if (top !== ov) return;
      if (e.key === "Escape") { close(); return; }
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { const bs = [...ov.querySelectorAll(".ft button")].filter((x) => !x.hasAttribute("data-c")); const t = e.shiftKey ? bs.find((x) => x.hasAttribute("data-again")) : bs.find((x) => x.classList.contains("p")); if (t) { e.preventDefault(); t.click(); } }
    };
    const close = () => { document.removeEventListener("keydown", kd); ov.remove(); }, er = (t) => { ov.querySelector("#er").textContent = t; };
    document.addEventListener("keydown", kd);
    ov.querySelector("[data-c]").onclick = close;
    ov.addEventListener("mousedown", (e) => { if (e.target === ov) close(); });
    btns.filter(Boolean).forEach((b) => {
      const x = document.createElement("button"); x.className = b.cls; x.textContent = b.t; if (b.again) x.setAttribute("data-again", "1");
      x.onclick = () => {
        if (ov._busy) return; // chống bấm lặp khi đang lưu (tránh sinh nhiều bản ghi)
        ov._busy = true; const old = x.textContent; x.textContent = "Đang lưu…";
        const bs = [...ov.querySelectorAll(".ft button")]; bs.forEach((y) => { y.disabled = true; });
        const free = () => { ov._busy = false; x.textContent = old; bs.forEach((y) => { y.disabled = false; }); };
        const er2 = (t) => { if (t) free(); er(t); };
        er(""); try { b.fn(close, er2, ov); } catch (e) { free(); er(e.message); }
      };
      ov.querySelector(".ft").appendChild(x);
    });
    return ov;
  }

  /* ---- Cấu hình hiển thị (Admin): chọn cột Base hiện thêm ở danh sách / chi tiết ---- */
  // ---- Dọn cột Base (Admin): xem cột từng bảng, cột app dùng bị khoá, tích cột thừa rồi xoá ----
  function viewCols() {
    $m().innerHTML = '<div class="head"><h1>Dọn cột Base</h1></div><div id="dc">' + skBox(`<div class="card">${skTable(8)}</div>`) + "</div>";
    api("/api/admin/cols").then((res) => {
      const cur = S.dcTab && res.bang.some((b) => b.k === S.dcTab) ? S.dcTab : res.bang[0].k;
      S.dcTab = cur;
      $("dc").innerHTML = `<div class="card" style="margin-bottom:12px;display:flex;align-items:center;gap:10px;flex-wrap:wrap"><b>Chọn bảng:</b><select id="dcb" style="min-width:240px">${res.bang.map((b) => `<option value="${b.k}"${b.k === cur ? " selected" : ""}>${esc(b.title)}</option>`).join("")}</select>` +
        `<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="dcfree"${S.dcFree ? " checked" : ""}> Chỉ hiện cột xoá được</label><span class="mut" id="dcn"></span></div>` +
        `<div class="note" style="margin-bottom:12px">Cột <b>app đang dùng</b> và cột là <b>nguồn dữ liệu</b> của chúng bị khoá, không xoá được. Mỗi lần xoá tối đa 15 cột. Nên ưu tiên cột <b>tra cứu / công thức</b> không dùng (làm Lark chậm nhất). Xoá nhầm thì khôi phục trong Lịch sử của Base trên Lark. Nên làm ngoài giờ.</div><div id="dct"><div class="empty">Đang đọc cột…</div></div>`;
      $("dcb").onchange = (e) => { S.dcTab = e.target.value; viewCols(); };
      $("dcfree").onchange = (e) => { S.dcFree = e.target.checked; viewCols(); };
      api("/api/admin/cols?e=" + cur).then((d) => {
        if (!d.table) { $("dct").innerHTML = '<div class="empty">Chưa thấy bảng này trong Base</div>'; return; }
        const ro = (c) => /tra cứu|công thức/.test(c.kieu);
        const all = d.cols.slice().sort((a, b) => (!!a.lock - !!b.lock) || (ro(b) - ro(a)));
        const cols = S.dcFree ? all.filter((c) => !c.lock) : all;
        $("dcn").textContent = `${d.table}: ${d.cols.length} cột · app dùng ${d.cols.filter((c) => c.used).length} · xoá được ${d.cols.filter((c) => !c.lock).length}`;
        $("dct").innerHTML = `<div class="card"><div class="tw"><table><thead><tr><th style="width:34px"><input type="checkbox" id="dca" title="Chọn tất cả cột xoá được đang hiện"></th><th>Cột trong Base</th><th>Kiểu</th><th>Tình trạng</th></tr></thead><tbody>` +
          cols.map((c) => `<tr><td>${c.lock ? "🔒" : `<input type="checkbox" data-id="${esc(c.id)}">`}</td><td>${esc(c.name)}</td><td>${esc(c.kieu)}</td><td class="mut" style="font-size:12px">${c.lock ? esc(c.lock) : c.warn ? `<span style="color:#b45309">⚠ ${esc(c.warn)}</span>` : "App không dùng — xoá được"}</td></tr>`).join("") +
          `</tbody></table></div><div style="margin-top:12px;display:flex;gap:10px;align-items:center"><button class="btn" id="dcx" style="background:#dc2626;color:#fff" disabled>Xoá cột đã chọn</button><span class="mut" id="dcs"></span></div></div>`;
        const boxes = () => [...document.querySelectorAll("#dct [data-id]")];
        const upd = () => { const n = boxes().filter((x) => x.checked).length; $("dcx").disabled = !n || n > 15; $("dcs").textContent = n ? `Đã chọn ${n} cột` + (n > 15 ? " (tối đa 15 cột mỗi lần)" : "") : ""; };
        boxes().forEach((x) => { x.onchange = upd; });
        $("dca").onchange = (e) => { boxes().slice(0, 15).forEach((x) => { x.checked = e.target.checked; }); upd(); };
        $("dcx").onclick = () => {
          const ids = boxes().filter((x) => x.checked).map((x) => x.getAttribute("data-id"));
          const names = ids.map((id) => d.cols.find((c) => c.id === id).name);
          modal("Xoá cột trong Base", `<p>Xoá <b>${ids.length}</b> cột khỏi bảng <b>${esc(d.table)}</b>? Dữ liệu trong các cột này sẽ mất (khôi phục được trong Lịch sử của Base trên Lark).</p><div class="mut" style="font-size:12px;max-height:200px;overflow:auto">${names.map(esc).join("<br>")}</div>`, [{ t: "Xoá", cls: "btn p", fn: (cl, er) => {
            api("/api/admin/cols/delete", { method: "POST", body: { e: cur, ids } }).then((r) => {
              cl();
              const msg = [r.deleted.length ? `Đã xoá ${r.deleted.length} cột.` : "", r.skipped.length ? `Bỏ qua ${r.skipped.length}: ` + r.skipped.map((s) => s.name + " (" + s.reason + ")").join("; ") : "", r.failed.length ? "Lỗi: " + r.failed.map((s) => s.name + " — " + s.msg).join("; ") : "", r.lost.length ? "⚠ APP MẤT CỘT: " + r.lost.join(", ") + " — khôi phục ngay trong Lịch sử của Base!" : "App vẫn đủ cột."].filter(Boolean).join(" ");
              modal("Kết quả", `<p>${esc(msg)}</p>`, []);
              viewCols();
            }).catch((e) => er(e.message));
          } }]);
        };
      }).catch((e) => { $("dct").innerHTML = `<div class="empty">${esc(e.message)}</div>`; });
    }).catch((e) => { $("dc").innerHTML = `<div class="empty">${esc(e.message)}</div>`; });
  }

  function viewDisplay() {
    $m().innerHTML = '<div class="head"><h1>Cấu hình hiển thị</h1></div><div id="dcf">' + skCard("", 5) + "</div>";
    api("/api/display-config").then((res) => {
      const cur = (S.dcfTab && res.entities.some((e) => e.key === S.dcfTab)) ? S.dcfTab : res.entities[0].key;
      S.dcfTab = cur;
      const KIND = { text: "Văn bản", num: "Số", sel: "Chọn", multi: "Chọn nhiều", date: "Ngày", datetime: "Ngày giờ", bool: "Có/Không", user: "Người", url: "Liên kết web", att: "Tệp", link: "Liên kết bảng", ro: "Công thức/Tra cứu" };
      const tabs = `<div class="card" style="margin-bottom:12px;display:flex;align-items:center;gap:10px;flex-wrap:wrap"><b>Chọn bảng:</b><select id="dcsel" style="min-width:260px;max-width:100%">${res.entities.map((e) => `<option value="${e.key}"${e.key === cur ? " selected" : ""}>${esc(e.title)}${e.table ? " — " + esc(e.table) : ""}</option>`).join("")}</select><span class="mut">${res.entities.length} bảng đã kết nối trên app</span></div>`;
      let body = "";
      const SELV = [["", "Không hiện"], ["list", "Danh sách"], ["detail", "Chi tiết"], ["both", "Danh sách + Chi tiết"]];
      const opts = (list, v) => list.map(([k, l]) => `<option value="${k}"${k === v ? " selected" : ""}>${esc(l)}</option>`).join("");
      let cols = [];
      {
        const ent = res.entities.find((e) => e.key === cur);
        cols = ent.columns.slice().sort((a, b) => (b.cfg && (b.cfg.detail || b.cfg.list) ? 1 : 0) - (a.cfg && (a.cfg.detail || a.cfg.list) ? 1 : 0));
        body = `<div class="card"><div class="sec">Cột trong Base chưa dùng trên app${ent.table ? ` — bảng "${esc(ent.table)}"` : ""}</div>` +
          `<div class="note">Mỗi cột chọn nơi hiển thị; nhãn chọn từ gợi ý hoặc gõ tên khác. Chỉ hiển thị, không sửa được. Tự lưu khi thay đổi. Cột mới thêm trong Base sẽ tự xuất hiện ở đây (tải lại trang). Người khác thấy sau tối đa 5 phút hoặc khi Ctrl+F5.</div>` +
          (ent.missing ? '<div class="empty">Chưa thấy bảng này trong Base</div>' : !ent.columns.length ? '<div class="empty">Không còn cột nào chưa dùng</div>' :
          `<div class="tw"><table><thead><tr><th>Cột trong Base</th><th>Kiểu</th><th>Hiển thị ở</th><th>Nhãn</th><th>Thứ tự</th></tr></thead><tbody>` +
          cols.map((c, i) => { const v = c.cfg ? (c.cfg.detail && c.cfg.list ? "both" : c.cfg.detail ? "detail" : c.cfg.list ? "list" : "") : ""; return `<tr style="cursor:default" data-i="${i}"><td>${esc(c.name)}</td><td>${esc(KIND[c.kind] || c.kind)}</td><td><select data-f="where">${opts(SELV, v)}</select></td><td><input data-f="label" list="dcl-${i}" value="${esc((c.cfg && c.cfg.label) || "")}" placeholder="${esc(c.name)}"><datalist id="dcl-${i}"><option value="${esc(c.name)}"></datalist></td><td><select data-f="order">${Array.from({ length: 21 }, (_, n) => `<option value="${n}"${(c.cfg ? c.cfg.order : 0) === n ? " selected" : ""}>${n}</option>`).join("")}</select></td></tr>`; }).join("") + "</tbody></table></div>") + "</div>";
      }
      $("dcf").innerHTML = tabs + body;
      $("dcsel").onchange = (e) => { S.dcfTab = e.target.value; viewDisplay(); };
      const saved = () => { IDB.clear && IDB.clear(); Object.keys(E).forEach((k) => delete E[k]); };
      const post = (b, menu) => api("/api/display-config", { method: "POST", body: b }).then(() => { toast("Đã lưu"); saved(); if (menu) api("/api/boot").then((bt) => { S.boot = bt; shell(); go("cauhinh"); }); }).catch((e) => toast(e.message));
      document.querySelectorAll("#dcf [data-i]").forEach((tr) => {
        const c = cols[+tr.getAttribute("data-i")], g = (f) => tr.querySelector(`[data-f="${f}"]`);
        const go2 = () => { const w = g("where").value; post({ ent: cur, col: c.name, label: g("label").value, detail: w === "detail" || w === "both", list: w === "list" || w === "both", order: g("order").value }); };
        tr.querySelectorAll("[data-f]").forEach((x) => { x.onchange = go2; });
      });
    }).catch((e) => { $("dcf").innerHTML = `<div class="empty">${esc(e.message)}</div>`; });
  }
  /* ---- Phân quyền ---- */  const ROLES = ["Admin", "SA", "Trưởng phòng", "Nhân viên", "Chỉ xem"], SCOPES = ["Toàn công ty", "Phòng ban", "Chỉ bản thân"];
  function viewPerm() {
    $m().innerHTML = '<div class="head"><h1>Phân quyền</h1></div><div id="pm">' + skBox(`<div class="card">${skTable(6)}</div>`) + "</div>";
    api("/api/permissions").then((res) => {
      const rows = res.rows; S.perms = res;
      const order = ["Chờ duyệt", "Đang dùng", "Đã mời", "Đã nghỉ"];
      S.depts = [...new Set(rows.map((r) => r.dept).filter(Boolean))];
      const act0 = rows.filter((r) => r.status !== "Đã nghỉ"), nLinked = act0.filter((r) => r.staff).length;
      const staffCard = `<div class="card" style="margin-bottom:16px;display:flex;align-items:center;gap:12px;flex-wrap:wrap"><div style="flex:1;min-width:240px"><b>Hồ sơ nhân sự:</b> ${res.staffTable ? `bảng "${esc(res.staffTable)}"` : '<span class="tag warn">chưa thấy bảng</span>'} · đã nối <b>${nLinked}/${act0.length}</b> người dùng` +
        `<div class="mut" style="font-size:12px;margin-top:4px">App tự nối theo ID Lark → Email login → Họ tên (khi không trùng). Người mới được nối ngay khi đăng nhập hoặc khi duyệt.</div></div><button class="btn p sm" id="pmlink">${ic("refresh")} Nối hồ sơ nhân sự</button><button class="btn sm" id="pmcols">Tạo cột Mã NV ở các bảng</button><button class="btn sm" id="pmfill">Điền bù "Mã NV tạo"</button></div>`;
      $("pm").innerHTML = staffCard + order.map((st) => {
        const list = rows.filter((r) => r.status === st);
        if (!list.length) return "";
        return `<div class="card" style="margin-bottom:16px"><div class="sec">${st} <span class="tag${st === "Chờ duyệt" ? " warn" : ""}">${list.length}</span></div><div class="tw"><table><thead><tr><th>Họ tên</th><th>Mã NV</th><th>Email</th><th>Vai trò</th><th>Nhóm KD (hồ sơ)</th><th>Được xem</th><th>Sửa</th><th>Xóa</th><th>Xem thêm</th><th></th></tr></thead><tbody>` +
          list.map((r) => {
            const act = st === "Chờ duyệt"
              ? `<button class="btn p sm" data-a="ok" data-id="${esc(r.recordId)}">Duyệt</button> <button class="btn d sm" data-a="no" data-id="${esc(r.recordId)}">Từ chối</button>`
              : `<button class="btn sm" data-a="ed" data-id="${esc(r.recordId)}">Sửa</button>${st === "Đang dùng" ? ` <button class="btn sm" data-a="pv" data-id="${esc(r.recordId)}">${ic("eye")} Xem thử</button>` : ""}`;
            const extra = [...r.viewNames, ...r.viewGroups].join(", ") + (r.viewMods && r.viewMods.length ? ` · Module: ${r.viewMods.length}/${(res.modules || []).length}` : "");
            const sc = r.staff ? `<span title="${esc([r.staff.name, r.staff.dept].filter(Boolean).join(" · "))}">${esc(r.staff.code || r.staff.name || "✓")}</span>${r.staff.quit ? ' <span class="tag th">Nghỉ việc</span>' : ""}` : '<span class="tag warn">Chưa nối</span>';
            return `<tr style='cursor:default'><td>${esc(r.name)}</td><td>${sc}</td><td>${esc(r.email)}</td><td>${esc(r.role)}</td><td>${esc((r.staff && r.staff.dept) || r.dept || "")}</td><td style="white-space:normal">${esc(seeText(r.role, (r.staff && r.staff.dept) || r.dept))}</td><td>${r.role === "Admin" ? "Có" : permEditTxt(r)}</td><td>${r.role === "Admin" ? "Có" : r.canDelete ? "Có" : "Không"}</td><td title="${esc(extra)}">${esc(extra)}</td><td>${act}</td></tr>`;
          }).join("") + "</tbody></table></div></div>";
      }).join("");
      // Tạo cột "Mã NV tạo" / "Mã NV sửa" / "Thời gian sửa (app)" ở mọi bảng app đang nối: chạy thử trước, bấm xác nhận mới tạo
      $("pmcols").onclick = (ev) => {
        const b = ev.currentTarget; b.disabled = true; b.textContent = "Đang kiểm tra…";
        const show = (res) => {
          const tr = res.rows.map((x) => `<tr style="cursor:default"><td>${esc(x.mod)}<div class="mut" style="font-size:11px">${esc(x.table)}</div></td><td style="white-space:normal">${x.add.length ? `<b>${esc(x.add.join(", "))}</b>` : "—"}</td><td style="white-space:normal" class="mut">${esc(x.have.join(", ") || "—")}</td><td style="white-space:normal;color:var(--bad)">${esc(x.fail.join("; "))}</td></tr>`).join("");
          const tot = res.rows.reduce((s, x) => s + x.add.length, 0);
          const body = `<div><p>${res.dry ? `<b>Chạy thử</b>: chưa tạo gì. Có <b>${tot}</b> cột cần tạo.` : "<b>Đã tạo</b> cột trong Base."} Bảng đã có cột thì bỏ qua. Cần app có quyền sửa cấu trúc bảng (Base cho ứng dụng quyền <i>có thể chỉnh sửa</i>).</p>` +
            `<div class="tw"><table><thead><tr><th>Bảng</th><th>${res.dry ? "Sẽ tạo" : "Đã tạo"}</th><th>Đã có</th><th>Lỗi</th></tr></thead><tbody>${tr}</tbody></table></div></div>`;
          const btns = res.dry && tot ? [{ t: `Tạo ${tot} cột trong Base`, cls: "btn p", fn: (cl, er) => { api("/api/admin/ensure-cols", { method: "POST", body: { dry: false } }).then((r2) => { cl(); show(r2); }).catch((e) => er(e.message)); } }] : [];
          modal(res.dry ? "Tạo cột Mã NV: chạy thử" : "Tạo cột Mã NV: kết quả", body, btns, true);
        };
        api("/api/admin/ensure-cols", { method: "POST", body: { dry: true } }).then(show).catch((e) => toast(e.message))
          .finally(() => { b.disabled = false; b.textContent = "Tạo cột Mã NV ở các bảng"; });
      };
      $("pmfill").onclick = (ev) => {
        const b = ev.currentTarget; b.disabled = true; b.textContent = "Đang chạy thử…";
        const show = (res) => {
          const tr = res.rows.map((x) => `<tr style="cursor:default"><td>${esc(x.title)}${x.table ? `<div class="mut" style="font-size:11px">${esc(x.table)}</div>` : ""}</td><td>${x.total}</td><td>${x.have}</td><td><b>${x.fill}</b></td><td>${x.miss}</td><td style="white-space:normal">${esc(x.note || x.missNames.join("; "))}</td></tr>`).join("");
          const tot = res.rows.reduce((s, x) => s + x.fill, 0);
          const body = `<div><p>${res.dry ? "<b>Chạy thử</b> — chưa ghi gì vào Base." : "<b>Đã ghi</b> vào Base."} App lấy người tạo theo cột Người nhập (app), rồi tới các cột người phụ trách, khớp với Hồ sơ nhân sự (ID Lark → Mã NV → Họ và tên).</p>` +
            `<div class="tw"><table><thead><tr><th>Bảng</th><th>Tổng</th><th>Đã có</th><th>${res.dry ? "Sẽ điền" : "Đã điền"}</th><th>Không khớp</th><th>Ghi chú / tên không khớp</th></tr></thead><tbody>${tr}</tbody></table></div></div>`;
          const btns = res.dry && tot ? [{ t: `Ghi ${tot} bản ghi vào Base`, cls: "btn p", fn: (cl, er) => { api("/api/admin/fill-manv", { method: "POST", body: { dry: false } }).then((r2) => { cl(); show(r2); }).catch((e) => er(e.message)); } }] : [];
          modal(res.dry ? "Điền bù Mã NV tạo — chạy thử" : "Điền bù Mã NV tạo — kết quả", body, btns, true);
        };
        api("/api/admin/fill-manv", { method: "POST", body: { dry: true } }).then(show).catch((e) => toast(e.message))
          .finally(() => { b.disabled = false; b.textContent = 'Điền bù "Mã NV tạo"'; });
      };
      $("pmlink").onclick = (ev) => {
        const b = ev.currentTarget; b.disabled = true; b.textContent = "Đang nối…";
        api("/api/permissions/link-staff", { method: "POST", body: {} }).then((rep) => {
          const li = rep.unlinked.map((u) => `<tr style="cursor:default"><td>${esc(u.name || "(không tên)")}</td><td>${esc(u.email || "")}</td><td>${esc(u.status || "")}</td><td>${esc(u.reason)}</td></tr>`).join("");
          const body = (rep.error ? `<div class="note" style="color:var(--red,#c0392b)"><b>Lỗi:</b> ${esc(rep.error)}</div>` : "") +
            `<p>Bảng hồ sơ: <b>${esc(rep.table || "—")}</b>${rep.field ? ` · cột liên kết: <b>${esc(rep.field)}</b>` : ""}</p>` +
            `<p>Đã nối <b>${rep.linked}/${rep.total}</b> người dùng${rep.added ? ` (vừa nối thêm ${rep.added})` : ""}.</p>` +
            (li ? `<div class="sec">Chưa nối được (${rep.unlinked.length}) — chọn tay Mã NV trong Base, hoặc bổ sung Email login / ID Lark trong hồ sơ</div><div class="tw"><table><thead><tr><th>Họ tên</th><th>Email</th><th>Trạng thái</th><th>Lý do</th></tr></thead><tbody>${li}</tbody></table></div>` : rep.error ? "" : "<p>✓ Tất cả người dùng đã nối hồ sơ.</p>");
          modal("Kết quả nối hồ sơ nhân sự", `<div>${body}</div>`, [{ t: "Tải lại trang Phân quyền", cls: "btn p", fn: (cl) => { cl(); viewPerm(); } }], true);
        }).catch((e) => { toast(e.message); b.disabled = false; b.textContent = "Nối hồ sơ nhân sự"; });
      };
      document.querySelectorAll("#pm [data-a]").forEach((b) => {
        b.onclick = () => {
          const r = rows.find((x) => x.recordId === b.getAttribute("data-id")), a = b.getAttribute("data-a");
          if (a === "no") { if (confirm("Từ chối " + r.name + "?")) patch(r.recordId, { status: "Đã nghỉ" }); return; }
          if (a === "pv") return setPreview("u:" + r.recordId);
          permForm(r, a === "ok");
        };
      });
    });
  }
  // Cột "Quyền sửa" ở danh sách Phân quyền: Sửa … · Thêm … ("Không" trong cột Sửa / Thêm module = không module nào)
  function permEditTxt(r) {
    const none = (l) => l && l.length === 1 && /^khong$/.test(nz(l[0]));
    const off = r.canEdit === false || (r.canEdit == null && r.role === "Chỉ xem");
    if (off) return "Không";
    const ed = !r.editMods || !r.editMods.length ? (r.canEdit == null ? "theo vai trò" : "tất cả") : none(r.editMods) ? "không" : r.editMods.length + " module";
    const ad = !Array.isArray(r.addMods) ? "như Sửa" : none(r.addMods) ? "không" : r.addMods.length + " module";
    return `Sửa: ${ed} · Thêm: ${ad}`;
  }
  function patch(id, body) { api("/api/permissions/" + id, { method: "PATCH", body }).then(() => { toast("Đã cập nhật"); refreshBoot(); }).catch((e) => toast(e.message)); }
  function refreshBoot() { api("/api/boot").then((b) => { S.boot = b; shell(); go("phanquyen"); }); }
  const sel = (n, list, v) => `<select data-n="${n}"><option value=""></option>${list.map((o) => `<option value="${esc(o)}"${o === v ? " selected" : ""}>${esc(o)}</option>`).join("")}</select>`;
  const selv = (n, list, v) => `<select data-n="${n}">${list.map(([o, t]) => `<option value="${o}"${o === v ? " selected" : ""}>${t}</option>`).join("")}</select>`;
  function permForm(r, approve) {
    const team = (r.staff && r.staff.dept) || "";
    // "Xem thêm nhân viên": toàn bộ người đang làm trong Hồ sơ nhân sự (lưu Mã NV; dữ liệu cũ lưu tên vẫn được tích)
    const staffList = (S.perms.staffList || []).filter((s) => !(r.staff && s.code && s.code === r.staff.code));
    const onN = r.viewNames.map((x) => x.toLowerCase());
    const chk = (cls, list, on) => `<div class="chk ${cls}">${list.map((o) => `<label><input type="checkbox" value="${esc(o)}"${on.includes(o) ? " checked" : ""}> ${esc(o)}</label>`).join("")}</div>`;
    const chkN = `<input type="search" class="vnq" placeholder="Tìm tên / Mã NV / nhóm…" style="width:100%;margin-bottom:6px"><div class="chk vn" style="max-height:220px;overflow:auto">${staffList.map((s) => { const v = s.code || s.name, on = onN.includes(v.toLowerCase()) || onN.includes(s.name.toLowerCase()); return `<label data-q="${esc((s.name + " " + (s.code || "") + " " + (s.team || "")).toLowerCase())}"><input type="checkbox" value="${esc(v)}"${on ? " checked" : ""}> ${esc(s.name)}${s.code ? ` <span class="mut">(${esc(s.code)}${s.team ? " · " + esc(s.team) : ""})</span>` : ""}</label>`; }).join("")}</div>`;
    // Module được xem: trống trong Base = tất cả → tích hết
    const mods = S.perms.modules || [], vm = r.viewMods || [];
    // so khớp tên module bỏ phần số thứ tự đầu tên (đổi số thứ tự module không làm mất quyền đã phân)
    const bare = (s) => nz(s).replace(/^\d+\s*\.\s*/, "").trim(), hit = (list, m) => list.some((x) => x === m.key || [m.title, ...(m.old || [])].some((t) => bare(x) === bare(t))); // old: tên cũ của module
    const modOn = (m) => !vm.length || hit(vm, m);
    // Module được sửa: Quyền sửa = Không (hoặc vai trò Chỉ xem) → không sửa module nào; "Sửa module" trống → sửa mọi module đang xem
    const em = r.editMods || [], noEdit = r.canEdit === false || (r.canEdit == null && r.role === "Chỉ xem");
    const edOn = (m) => modOn(m) && !noEdit && (!em.length || hit(em, m));
    // Module được thêm dữ liệu mới: cột "Thêm module" còn trống (chưa phân) → giống cột Sửa
    const am = Array.isArray(r.addMods) ? r.addMods : null;
    const adOn = (m) => modOn(m) && !noEdit && (am ? hit(am, m) : edOn(m));
    const chkM = `<div class="tw pmmod"><table><thead><tr><th>Module</th><th><label><input type="checkbox" class="vmall"${mods.every(modOn) ? " checked" : ""}> Xem</label></th><th><label><input type="checkbox" class="amall"${mods.every(adOn) ? " checked" : ""}> Thêm</label></th><th><label><input type="checkbox" class="emall"${mods.every(edOn) ? " checked" : ""}> Sửa</label></th></tr></thead><tbody>` +
      mods.map((m) => `<tr style="cursor:default"><td>${esc(m.label || m.title)}</td><td><input type="checkbox" class="vm" value="${esc(m.title)}"${modOn(m) ? " checked" : ""}></td><td><input type="checkbox" class="am" value="${esc(m.title)}"${adOn(m) ? " checked" : ""}${modOn(m) ? "" : " disabled"}></td><td><input type="checkbox" class="em" value="${esc(m.title)}"${edOn(m) ? " checked" : ""}${modOn(m) ? "" : " disabled"}></td></tr>`).join("") + "</tbody></table></div>" +
      '<div class="mut" style="font-size:11.5px;margin-top:4px">Thêm = được tạo bản ghi mới (Thêm mới, Ghi Telesale, Check-in, thêm pháp nhân, làm phiếu chuyển giao…). Sửa = được sửa bản ghi đã có. Chỉ tích Thêm: nhân viên vẫn lưu nháp / check-out được phiếu thu thập do mình check-in.</div>';
    const body = `<div class="fld w"><label>Hồ sơ nhân sự</label><div>${r.staff ? esc([r.staff.code, r.staff.name, r.staff.phong, team ? "Nhóm KD: " + team : ""].filter(Boolean).join(" – ")) : '<span class="tag warn">Chưa nối</span> <span class="mut">bấm "Nối hồ sơ nhân sự" hoặc chọn tay Mã NV trong Base. Chưa nối thì Trưởng phòng xem theo ô Nhóm KD bên dưới</span>'}</div></div>` +
      `<div class="fld"><label>Vai trò</label>${sel("role", ROLES, r.role || (approve ? "Nhân viên" : ""))}</div>` +
      `<div class="fld"><label>Nhóm KD</label>${team ? `<input data-n="dept" value="${esc(team)}" readonly title="Theo cột Nhóm KD trong Hồ sơ nhân sự (sửa trong hồ sơ)">` : sel("dept", [...new Set([...S.perms.groupOptions, ...(r.dept && S.perms.groupOptions.includes(r.dept) ? [] : r.dept ? [r.dept] : [])])], r.dept || "")}<div class="mut" style="font-size:11px">${team ? "Theo Hồ sơ nhân sự" : "Hồ sơ chưa có Nhóm KD → chọn ở đây"}</div></div>` +
      `<div class="fld w"><label>Được xem dữ liệu</label><div class="mut" id="pmsee" style="font-size:13px;color:#0f2a4a"></div></div>` +
      `<div class="fld"><label>Quyền xóa bản ghi</label>${selv("canDelete", [["no", "Không được xóa"], ["yes", "Được xóa"]], r.canDelete ? "yes" : "no")}</div>` +
      (approve ? "" : `<div class="fld"><label>Trạng thái</label>${sel("status", ["Đang dùng", "Chờ duyệt", "Đã mời", "Đã nghỉ"], r.status)}</div>`) +
      `<div class="fld w"><label>Xem thêm dữ liệu của nhóm khác</label>${chk("vg", [...new Set([...S.perms.groupOptions, ...r.viewGroups])], r.viewGroups)}</div>` +
      `<div class="fld w"><label>Xem thêm dữ liệu của nhân viên khác <span class="mut">(người có Nhóm KD trong hồ sơ)</span></label>${chkN}</div>` +
      `<div class="fld w"><label>Module được xem / thêm mới / sửa <span class="mut">(Tổng quan, Công việc của tôi luôn có; Admin xem, thêm và sửa tất cả)</span></label>${chkM}</div>`;
    modal((approve ? "Duyệt: " : "Sửa: ") + r.name, body, [{ t: approve ? "Duyệt" : "Lưu", cls: "btn p", fn: (cl, er, root) => {
      const b = {}; root.querySelectorAll("[data-n]").forEach((e) => { b[e.getAttribute("data-n")] = e.value; });
      b.viewGroups = [...root.querySelectorAll(".vg input:checked")].map((x) => x.value);
      b.viewNames = [...root.querySelectorAll(".vn input:checked")].map((x) => x.value);
      const vmAll = root.querySelectorAll("input.vm"), vmOn = [...root.querySelectorAll("input.vm:checked")].map((x) => x.value);
      if (!vmOn.length && b.role !== "Admin") return er("Cần tích Xem ít nhất 1 module");
      b.viewMods = vmOn.length === vmAll.length ? [] : vmOn; // tích hết = tất cả (kể cả module thêm sau này)
      const emOn = [...root.querySelectorAll("input.em:checked")].map((x) => x.value);
      const amOn = [...root.querySelectorAll("input.am:checked")].map((x) => x.value);
      b.canEdit = emOn.length || amOn.length ? "yes" : "no"; // không tích Thêm / Sửa module nào = chỉ xem
      b.editMods = emOn.length === vmOn.length ? [] : emOn.length ? emOn : ["Không"]; // sửa hết các module được xem = trống; "Không" = không sửa module nào
      b.addMods = amOn; // luôn ghi rõ (trống → máy chủ ghi "Không")
      b.scope = ROLE_SCOPE[b.role] || "Chỉ bản thân"; // phạm vi xem theo vai trò (ghi lại vào cột "Phạm vi xem" cho dễ nhìn trong Base)
      if (approve) b.status = "Đang dùng";
      api("/api/permissions/" + r.recordId, { method: "PATCH", body: b }).then(() => { cl(); toast("Đã cập nhật"); refreshBoot(); }).catch((e) => er(e.message));
    } }]);
    // Dòng "Được xem dữ liệu" cập nhật theo vai trò + các ô tích
    const root = [...document.querySelectorAll(".ov")].pop();
    // Form rộng, kéo giãn được ở góc dưới phải; nút ⤢ = phóng to toàn màn hình
    const md = root.querySelector(".md"); md.classList.add("pmf");
    const h3 = md.querySelector("h3"); h3.insertAdjacentHTML("beforeend", '<button type="button" class="btn sm pmfx" title="Phóng to / thu nhỏ">⤢</button>');
    h3.querySelector(".pmfx").onclick = () => { md.classList.toggle("full"); md.style.width = md.style.height = ""; };
    const upd = () => {
      const role = root.querySelector('[data-n="role"]').value, tm = team || root.querySelector('[data-n="dept"]').value;
      const g = [...root.querySelectorAll(".vg input:checked")].map((x) => x.value), n = [...root.querySelectorAll(".vn input:checked")].map((x) => x.parentNode.textContent.trim());
      root.querySelector("#pmsee").textContent = seeText(role, tm) + (["Admin", "SA"].includes(role) ? "" : (g.length ? " + nhóm: " + g.join(", ") : "") + (n.length ? " + nhân viên: " + n.join(", ") : ""));
    };
    root.querySelectorAll('[data-n="role"],[data-n="dept"],.vg input,.vn input').forEach((x) => { x.onchange = upd; x.oninput = upd; });
    // Bảng module: bỏ Xem thì bỏ luôn Sửa; ô "Xem"/"Sửa" ở tiêu đề = chọn tất cả
    const vmAllBox = root.querySelector(".vmall"), emAllBox = root.querySelector(".emall"), amAllBox = root.querySelector(".amall");
    const vmB = [...root.querySelectorAll("input.vm")], emB = [...root.querySelectorAll("input.em")], amB = [...root.querySelectorAll("input.am")];
    const sync = () => { vmB.forEach((v, i) => { for (const e of [emB[i], amB[i]]) { e.disabled = !v.checked; if (!v.checked) e.checked = false; } }); vmAllBox.checked = vmB.every((y) => y.checked); emAllBox.checked = emB.every((y) => y.checked); amAllBox.checked = amB.every((y) => y.checked); };
    vmAllBox.onchange = () => { vmB.forEach((x) => { x.checked = vmAllBox.checked; }); sync(); };
    emAllBox.onchange = () => { emB.forEach((x, i) => { x.checked = emAllBox.checked && vmB[i].checked; }); sync(); };
    amAllBox.onchange = () => { amB.forEach((x, i) => { x.checked = amAllBox.checked && vmB[i].checked; }); sync(); };
    vmB.concat(emB, amB).forEach((x) => { x.onchange = sync; });
    root.querySelector(".vnq").oninput = (e) => { const q = e.target.value.toLowerCase().trim(); root.querySelectorAll(".vn label").forEach((l) => { l.style.display = !q || l.getAttribute("data-q").includes(q) ? "" : "none"; }); };
    upd();
  }
  const ROLE_SCOPE = { Admin: "Toàn công ty", SA: "Toàn công ty", "Trưởng phòng": "Nhóm KD", "Nhân viên": "Chỉ bản thân", "Chỉ xem": "Chỉ bản thân" };
  // Mô tả phạm vi xem theo vai trò
  function seeText(role, team) {
    if (role === "Admin" || role === "SA") return "Toàn bộ dữ liệu";
    if (role === "Trưởng phòng") return team ? `Của mình + mọi nhân viên Nhóm KD "${team}" (theo hồ sơ)` : "Của mình (chưa có Nhóm KD trong hồ sơ)";
    return role ? "Chỉ dữ liệu của mình" : "";
  }

  window.addEventListener("hashchange", () => { const h = location.hash.slice(1); if (S.boot && h && h !== S.hash) openHash(h); });
  init();
})();
