/* Ứng dụng CRM: router + các màn hình */
(function () {
  const { esc, num, fmt, toDate, today, thisMonth, sameDay, avatar, staff, badge, progress, icon, toast, openForm, selectHtml, uniq } = UI;
  const D = () => (window.App && App._scoped) || Store.data;   // dữ liệu trong phạm vi của người dùng (xem buildScoped)

  /* ---- Bổ sung cấu hình dùng chung (idempotent, không phụ thuộc phiên bản schema.js đang chạy) ---- */
  (function ensureSchema() {
    OPT.donVi = OPT.donVi || ['tấn', 'kg', 'cuộn', 'tấm', 'm', 'cái'];
    OPT.donViVatTu = OPT.donViVatTu || ['cái', 'hộp', 'chai', 'thùng', 'bộ', 'túi', 'gói', 'xấp', 'cuốn', 'chiếc', 'kg'];
    OPT.nhomSP = OPT.nhomSP || ['Mạ màu', 'Mạ kẽm', 'Mạ lạnh'];
    OPT.trangThaiSKU = OPT.trangThaiSKU || ['Đang bán', 'Ngừng bán'];
    if (!OPT.vaiTro.includes('SA')) OPT.vaiTro.push('SA');
    if (OPT.nhomSP && !OPT.nhomSP.includes('Cán nóng')) OPT.nhomSP.push('Cán nóng');
    if (ENTITIES.MucTieu && !ENTITIES.MucTieu.fields.some(f => f.key === 'sl_can_nong')) {
      ENTITIES.MucTieu.fields.push({ key: 'sl_can_nong', label: 'SL năm trước - Cán nóng (tấn)', type: 'number' }, { key: 'mt_can_nong', label: 'Mục tiêu - Cán nóng (tấn)', type: 'number' });
    }
    if (ENTITIES.MucTieu && !ENTITIES.MucTieu.fields.some(f => f.key === 'top_kh')) {
      ENTITIES.MucTieu.fields.push({ key: 'top_kh', label: 'KH thuộc Top', type: 'list', options: ['Top 10', 'Top 20', 'Top 50', 'Top 100'] });
    }
    if (ENTITIES.KeHoach && !ENTITIES.KeHoach.fields.some(f => f.key === 'tu_ngay')) {
      // Kế hoạch theo chuyến đi: từ ngày – đến ngày, nhiều tỉnh, mục tiêu chuyến đi (tháng tự lấy theo ngày bắt đầu)
      const fs = ENTITIES.KeHoach.fields.filter(f => !['thang', 'tinh'].includes(f.key));
      const i = fs.findIndex(f => f.key === 'nvkd');
      fs.splice(i + 1, 0,
        { key: 'tieu_de', label: 'Tiêu đề kế hoạch (tự tạo: tuần bắt đầu · tỉnh · NV đề xuất)', type: 'songay', placeholder: 'Tự tạo khi chọn ngày, tỉnh', full: true },
        { key: 'tu_ngay', label: 'Ngày bắt đầu', type: 'date', required: true },
        { key: 'den_ngay', label: 'Ngày kết thúc', type: 'date', required: true },
        { key: 'so_ngay', label: 'Số ngày dự kiến đi (tự tính)', type: 'songay' },
        { key: 'tinh', label: 'Tỉnh/TP (chọn nhiều)', type: 'multi', options: OPT.tinh, required: true, full: true },
        { key: 'khach_hang_du_kien', label: 'Khách hàng dự kiến (chọn từ danh sách khách hàng)', type: 'multi', search: true, required: true, full: true,
          optionsFn: () => (((window.App && App._scoped) || Store.data).KhachHang || []).slice().sort((a, b) => String(a.ten).localeCompare(b.ten, 'vi')).map(k => `${k.ten}${k.ma_kh ? ' (' + k.ma_kh + ')' : ''}`) },
        { key: 'nguoi_tham_gia', label: 'Người tham gia cùng chuyến (chọn từ bảng nhân viên)', type: 'multi', full: true,
          optionsFn: () => (Store.data.NhanVien || []).filter(n => n.trang_thai !== 'Nghỉ việc').map(n => n.ten) },
        { key: 'muc_tieu_chuyen_di', label: 'Mục tiêu chuyến đi', type: 'multi', options: ['Tặng quà tết', 'Chăm sóc', 'Tìm mới', 'Khảo sát', 'Thu nợ', 'Bán hàng'], required: true, full: true },
        { key: 'tep_dinh_kem', label: 'File đính kèm (ảnh hoặc tệp)', type: 'files', full: true });
      ENTITIES.KeHoach.fields = fs;
      OPT.trangThaiKeHoach.splice(0, OPT.trangThaiKeHoach.length, 'Đang đề xuất', 'Đã duyệt', 'Đang thực hiện', 'Hoàn thành', 'Hủy');
      ENTITIES.KeHoach.title = r => 'Kế hoạch ' + (r.tu_ngay || r.thang) + ' · ' + r.nvkd;
    }
    if (ENTITIES.NhanVien && !ENTITIES.NhanVien.fields.some(f => f.key === 'nvkd_phu_trach')) {
      const fs = ENTITIES.NhanVien.fields, i = fs.findIndex(f => f.key === 'vai_tro');
      fs.splice(i >= 0 ? i + 1 : fs.length, 0, { key: 'nvkd_phu_trach', label: 'NVKD phụ trách (SA xem được toàn bộ thông tin của các NVKD được chọn)', type: 'nvkdmulti', full: true });
    }
    window.PERM = window.PERM || { tables: [], acts: [['xem', 'Xem'], ['them', 'Thêm'], ['sua', 'Sửa'], ['xoa', 'Xóa']], full: r => ['quản lý', 'admin'].includes(String(r || '').trim().toLowerCase()) };
    const base = [['KhachHang', 'Khách hàng'], ['CoHoi', 'Pipeline bán hàng'], ['Telesale', 'Telesale'], ['MucTieu', 'Mục tiêu sản lượng'], ['TangQua', 'Đề xuất tặng quà tết'],
      ['ThiTruong', 'Thu thập thị trường'], ['KeHoach', 'Kế hoạch thị trường'], ['SKU', 'Danh mục SKU'], ['VatTu', 'Danh mục vật tư'], ['NhanVien', 'Nhân viên']];
    PERM.tables = base.concat((PERM.tables || []).filter(t => t[0] !== 'SanPham' && !base.some(b => b[0] === t[0])));   // Danh mục sản phẩm đã bỏ
    PERM.defaults = function (role, table) {
      const P = (xem, them, sua, xoa) => ({ xem, them, sua, xoa });
      if (this.full(role)) return P(true, true, true, true);
      if (table === 'NhanVien') return P(true, false, false, false);
      if (['SKU', 'VatTu'].includes(table)) return P(true, true, false, false);
      return P(true, true, true, false);
    };
    // SKU: cột Hàng tồn (1 = SKU có hàng tồn → được nhập mục tiêu hàng tồn); Mục tiêu SKU: tách hàng tồn / hàng đặt
    if (ENTITIES.SKU && !ENTITIES.SKU.fields.some(f => f.key === 'hang_ton')) {
      const fs = ENTITIES.SKU.fields, i = fs.findIndex(f => f.key === 'trang_thai');
      fs.splice(i >= 0 ? i + 1 : fs.length, 0, { key: 'hang_ton', label: 'Hàng tồn (chọn "Có hàng tồn" nếu SKU này có hàng tồn kho)', type: 'select', options: [['1', 'Có hàng tồn']] });
    }
    if (ENTITIES.MucTieuSKU) {
      const fs = ENTITIES.MucTieuSKU.fields, f1 = fs.find(f => f.key === 'mt');
      if (f1) f1.label = 'Mục tiêu hàng tồn (tấn)';
      if (!fs.some(f => f.key === 'mt_dat')) fs.push({ key: 'mt_dat', label: 'Mục tiêu hàng đặt (tấn)', type: 'number' });
    }
    ENTITIES.VatTu = {
      label: 'Vật tư', icon: 'gift', title: r => r.ten_vt,
      fields: [
        { key: 'ten_vt', label: 'Tên vật tư', required: true, full: true },
        { key: 'don_vi', label: 'Đơn vị tính', type: 'list', options: OPT.donViVatTu },
        { key: 'don_gia', label: 'Đơn giá (VNĐ)', type: 'money' },
        { key: 'ghi_chu', label: 'Ghi chú', type: 'textarea', full: true },
      ],
    };
  })();

  const NAV = [
    { group: 'Tổng quan', items: [{ id: 'tong-quan', label: 'Tổng quan CRM', icon: 'home' }] },
    { group: 'Khách hàng', items: [{ id: 'khach-hang', label: 'Khách hàng', icon: 'users', count: () => D().KhachHang.length }] },
    { group: 'Bán hàng', items: [
      { id: 'muc-tieu', label: 'Mục tiêu sản lượng', icon: 'chart' },
      { id: 'pipeline', label: 'Pipeline bán hàng', icon: 'target', count: () => D().CoHoi.filter(isOpen).length },
      { id: 'telesale', label: 'Telesale', icon: 'phone', count: () => callbackQueue().length || '' },
    ] },
    { group: 'Thị trường', items: [
      { id: 'thi-truong', label: 'Thu thập thị trường', icon: 'radar' },
      { id: 'ke-hoach', label: 'Kế hoạch thị trường', icon: 'calendar' },
    ] },
    { group: 'Hoạt động', items: [{ id: 'qua-tet', label: 'Đề xuất tặng quà tết', icon: 'gift' }, ] },
    { group: 'Thiết lập', items: [{ id: 'nhan-vien', label: 'Nhân viên', icon: 'user', show: () => isAdminUser() }, { id: 'vat-tu', label: 'Danh mục vật tư', icon: 'gift' }, { id: 'sku', label: 'Danh mục SKU', icon: 'box' }, { id: 'trung-lap', label: 'Dữ liệu trùng', icon: 'target', show: () => isAdminUser(), count: () => DupPage.count() || '' }, { id: 'phan-quyen', label: 'Phân quyền', icon: 'user', show: () => isAdminUser() }, { id: 'nhat-ky', label: 'Nhật ký làm việc', icon: 'calendar', show: () => isAdminUser() }] },
  ];

  /* Trang → bảng dữ liệu (để kiểm tra quyền xem / thêm) */
  const ROUTE_TABLE = { 'khach-hang': 'KhachHang', pipeline: 'CoHoi', telesale: 'Telesale', 'muc-tieu': 'MucTieu', 'thi-truong': 'ThiTruong', 'ke-hoach': 'KeHoach', sku: 'SKU', 'vat-tu': 'VatTu', 'qua-tet': 'TangQua', 'nhan-vien': 'NhanVien' };

  const App = {
    ui: {},
    /* Quyền của người đang dùng trên 1 bảng: act = xem | them | sua | xoa (máy chủ kiểm tra lại) */
    can(table, act) {
      table = table === 'MucTieuSKU' ? 'MucTieu' : table;
      if (!PERM.tables.some(x => x[0] === table)) return true;
      const me = myStaff();
      const role = String(me ? me.vai_tro : (Store.me && Store.me.vai_tro) || '').trim();
      if (role.toLowerCase() === 'admin') return true;
      if (Store.mode === 'demo' && !me) return true;
      const r = role || 'NVKD';
      const row = (D().PhanQuyen || []).find(x => same(x.vai_tro, r) && same(x.bang, table));
      if (!row) return PERM.defaults(r, table)[act];
      return /^(x|1|true|có|co|yes|y)$/i.test(String(row[act] ?? '').trim());
    },
    route: 'tong-quan',
    /* Người đang truy cập (khi Admin đang xem thử vai trò: người được chọn xem thử) */
    currentUser() {
      if (this.preview) return (myStaff() || {}).ten || '';
      return this.realUser();
    },
    realUser() {
      if (Store.me) return Store.me.ten || Store.me.email;
      try { return localStorage.getItem('crm-user') || ''; } catch (e) { return ''; }
    },
    /* Chủ sở hữu mặc định = người đang truy cập. Cột chủ sở hữu theo từng bảng: */
    OWNER: { KhachHang: 'nvkd', CoHoi: 'nvkd', ThiTruong: 'nvkd', KeHoach: 'nvkd', Telesale: 'nhan_vien' },
    ownerField(table) { return this.OWNER[table] || ''; },
    /* Được sửa / xóa bản ghi này? Chủ sở hữu; Trưởng nhóm của nhóm chủ sở hữu; Admin / Quản lý; bản ghi chưa có chủ thì ai cũng nhận */
    owns(table, rec) {
      const f = this.ownerField(table);
      if (!f || !rec) return true;
      const me = myStaff();
      if (!me) return Store.mode === 'demo';
      if (isManager(me)) return true;
      const owner = String(rec[f] || '').trim();
      if (!owner || same(owner, me.ten)) return true;
      return isLeader(me) && !!me.nhom_kd && same(UI.staffGroup(owner), me.nhom_kd);   // SA chỉ xem, không sửa dữ liệu của NVKD
    },
    /* NVKD / Telesale: ô chủ sở hữu bị khóa = chính mình (Admin, Quản lý, Trưởng nhóm được giao cho người khác) */
    lockOwner() { const me = myStaff(); return !!me && !isManager(me) && !isLeader(me); },
    /* Admin xem thử giao diện theo vai trò: { role, staffId } hoặc null. Chỉ xem, không ghi dữ liệu. */
    preview: null,
    setPreview(role, staffId) {
      if (!role || !canPreview()) this.preview = null;
      else {
        const list = D().NhanVien.filter(n => n.trang_thai !== 'Nghỉ việc' && same(n.vai_tro, role));
        this.preview = { role, staffId: staffId || (list[0] && list[0].id) || '' };
      }
      Store.preview = !!this.preview;
      try { this.preview ? sessionStorage.setItem('crm-preview', JSON.stringify(this.preview)) : sessionStorage.removeItem('crm-preview'); } catch (e) { }
      Object.values(this.ui).forEach(v => { if (v && v.edits) v.edits = {}; });   // bỏ số liệu đang gõ dở
      if (location.hash !== '#/tong-quan') location.hash = '#/tong-quan'; else this.render();
    },
    st(view, defaults) { return (this.ui[view] = this.ui[view] || { ...defaults }); },

    showError(msg) {
      document.getElementById('app').innerHTML = `<div class="login-wrap"><div class="login-card">
        <div class="brand" style="padding:0 0 6px"><div class="brand-logo">TL</div>CRM TIẾN LỢI</div>
        <h2>Chưa tải được dữ liệu</h2><div class="login-err">${esc(msg)}</div>
        <p class="muted small">Nếu vừa cập nhật code trên GitHub: kiểm tra đã cập nhật <b>đủ các file</b> trong public/js (app.js, store.js, ui.js, schema.js) rồi nhấn Ctrl + F5. Nếu lỗi do Google Sheet: thử lại sau ít phút.</p>
        <button class="btn btn-primary" onclick="location.reload()">Thử lại</button></div></div>`;
    },
    async start() {
      try { await this.startInner(); }
      catch (e) { console.error(e); this.showError('Lỗi giao diện: ' + (e && e.message || e)); }
    },
    async startInner() {
      document.getElementById('app').innerHTML = '<div class="loading">Đang tải dữ liệu…</div>';
      await Store.init();
      if (Store.mode === 'login') return renderLogin();
      if (Store.mode === 'error') return this.showError(Store.loginError);
      try { const p = JSON.parse(sessionStorage.getItem('crm-preview') || 'null'); if (p && canPreview()) { this.preview = p; Store.preview = true; } } catch (e) { }
      if (!this.currentUser() && D().NhanVien[0]) try { localStorage.setItem('crm-user', D().NhanVien[0].ten); } catch (e) { }
      window.addEventListener('hashchange', () => this.render());
      window.matchMedia(NARROW_Q).addEventListener('change', () => { if (!document.querySelector('.modal')) this.render(); });
      // Đang hiện dữ liệu lần trước → khi tải xong dữ liệu mới thì vẽ lại
      if (Store.pending) Store.pending.then(r => {
        if (r === 'login') return renderLogin();
        if (r === 'offline') toast('Chưa kết nối được Google Sheet — đang hiện dữ liệu lần trước', true);
        if (!document.querySelector('.modal')) this.render(); else this._staleUi = true;
      });
      window.addEventListener('beforeunload', e => { if (Targets.dirtyCount()) { e.preventDefault(); e.returnValue = ''; } });
      this.render();
    },

    render() {
      syncCustomerGroups();
      this._scoped = buildScoped();
      // (đã bỏ: tỉnh lấy theo khách hàng, không còn theo nhân viên)
      this.route = (location.hash.replace(/^#\/?/, '') || 'tong-quan').split('?')[0];
      if (['nhat-ky', 'nhan-vien', 'trung-lap', 'phan-quyen'].includes(this.route) && !isAdminUser()) { location.hash = '#/tong-quan'; this.route = 'tong-quan'; }   // chỉ Admin
      const view = VIEWS[this.route] || VIEWS['tong-quan'];
      const active = document.activeElement;
      const focusKey = active && active.dataset && active.dataset.filter;
      const caret = focusKey && active.selectionStart;
      const scroll = document.querySelector('.main')?.scrollTop || 0;

      document.getElementById('app').innerHTML = `<div class="app">${sidebar()}<div class="main">
        <div class="topbar-mobile"><button class="btn btn-sm" data-act="menu">${icon('menu')}</button>CRM TIẾN LỢI</div>
        ${App.preview ? previewBanner() : ''}
        <div class="page">${ROUTE_TABLE[this.route] && !App.can(ROUTE_TABLE[this.route], 'xem') ? '<div class="card"><div class="empty">Vai trò của bạn không có quyền xem mục này. Liên hệ Admin.</div></div>' : view.render()}</div></div></div>`;
      bindCommon(view);
      const tb = ROUTE_TABLE[this.route] || (this.route === 'tong-quan' ? 'KhachHang' : '');
      if (tb && !App.can(tb, 'them')) document.querySelectorAll('.page-head [data-act^="new"]').forEach(el => el.remove());
      if (!ROUTE_TABLE[this.route] || App.can(ROUTE_TABLE[this.route], 'xem')) view.mount && view.mount();
      document.querySelector('.main').scrollTop = scroll;
      if (focusKey) {
        const el = document.querySelector(`[data-filter="${focusKey}"]`);
        if (el) { el.focus(); try { el.setSelectionRange(caret, caret); } catch (e) { } }
      }
    },
  };

  const isMobile = () => window.matchMedia('(max-width: 860px)').matches;
  const NARROW_Q = '(max-width: 1799px)';   // < 1800px: bảng Mục tiêu dùng bố cục bấm tên khách mở chi tiết (lưới đầy đủ 3 nhóm sản phẩm cần ≥ 1800px)
  const isNarrow = () => window.matchMedia(NARROW_Q).matches;

  /* Nhóm KD của khách hàng luôn theo nhóm KD của NVKD phụ trách (bảng Nhân viên); NVKD chưa có nhóm thì giữ giá trị cũ */
  function syncCustomerGroups() {
    const groupOf = UI.staffGroup || (name => { const s = String(name || '').trim().toLowerCase(); const n = s && D().NhanVien.find(x => String(x.ten || '').trim().toLowerCase() === s); return n ? String(n.nhom_kd || '').trim() : ''; });
    Store.data.KhachHang.forEach(k => { if (String(k.nhom_kd_tay) === '1' && k.nhom_kd) return; const g = groupOf(k.nvkd); if (g) k.nhom_kd = g; });   // nhóm do Admin chọn tay thì giữ
  }

  /* Phạm vi xem dữ liệu theo vai trò (giống máy chủ): Admin / Quản lý thấy hết; Trưởng nhóm thấy của nhóm; NVKD chỉ của mình.
     Chế độ Google Sheet: máy chủ đã lọc sẵn. Hàm này dùng cho chế độ demo và khi Admin xem thử vai trò. */
  function buildScoped() {
    const raw = Store.data;
    if (!(App.preview || Store.mode === 'demo')) return null;
    const me = myStaff();
    if (!me || isManager(me)) return null;
    const ownerOk = owner => {
      owner = String(owner || '').trim();
      if (!owner) return false;
      if (same(owner, me.ten)) return true;
      if (saCovers(me, owner)) return true;
      return isLeader(me) && !!me.nhom_kd && same(UI.staffGroup(owner), me.nhom_kd);
    };
    const khById = {}; raw.KhachHang.forEach(k => { khById[String(k.id)] = k; });
    const seeKh = k => !!k && canSeeKh(me, k);
    const byCustomer = r => seeKh(khById[String(r.khach_hang_id)] || raw.KhachHang.find(x => r.ma_kh && same(x.ma_kh, r.ma_kh)));
    const rec = (f, withCust) => r => ownerOk(r[f]) || (!!withCust && byCustomer(r));
    const CoHoi = raw.CoHoi.filter(rec('nvkd', true));
    const deals = new Set(CoHoi.map(c => String(c.id)));
    return { ...raw,
      KhachHang: raw.KhachHang.filter(seeKh),
      CoHoi, CoHoiSP: (raw.CoHoiSP || []).filter(x => deals.has(String(x.co_hoi_id))),
      ThiTruong: raw.ThiTruong.filter(rec('nvkd')), KeHoach: raw.KeHoach.filter(rec('nvkd')),
      Telesale: raw.Telesale.filter(rec('nhan_vien', true)),
      HoatDong: raw.HoatDong.filter(a => a.doi_tuong === 'KhachHang' ? seeKh(khById[String(a.doi_tuong_id)]) : same(a.nguoi_thuc_hien, me.ten)),
    };
  }


  function sidebar() {
    const me = App.currentUser();
    return `<aside class="sidebar">
      <div class="brand"><div class="brand-logo">TL</div>CRM TIẾN LỢI<button class="btn btn-ghost btn-sm sidebar-close" data-act="menu-close" title="Thu gọn menu">${icon('x')}</button></div>
      ${NAV.map(g => `<div class="nav-group"><div class="nav-title">${g.group}</div>
        ${g.items.filter(i => (!i.show || i.show()) && (!ROUTE_TABLE[i.id] || App.can(ROUTE_TABLE[i.id], 'xem'))).map(i => `<a class="nav-item ${App.route === i.id ? 'active' : ''}" href="#/${i.id}">${icon(i.icon)}${i.label}${i.count ? `<span class="count">${i.count()}</span>` : ''}</a>`).join('')}</div>`).join('')}
      <div class="sidebar-foot">
        ${Store.me ? `<div class="who" style="margin-bottom:10px">${avatar(me)}<div style="min-width:0"><div class="name" style="overflow:hidden;text-overflow:ellipsis">${esc(me)}</div>${Store.me.ten ? `<div class="meta" style="overflow:hidden;text-overflow:ellipsis">${esc(Store.me.email)}</div>` : ''}</div></div>
          <button class="btn btn-sm" data-act="logout" style="width:100%;justify-content:center;margin-bottom:10px">Đăng xuất</button>` :
        `<div class="field" style="min-width:0;margin-bottom:10px"><label>Bạn là</label>
          <select class="input" data-act="me">${D().NhanVien.map(n => `<option ${n.ten === me ? 'selected' : ''}>${esc(n.ten)}</option>`).join('')}</select></div>`}
        ${canPreview() ? previewBox() : ''}
        <div class="between"><span class="mode-pill ${Store.mode}" title="${Store.timing ? `Lần tải gần nhất: ${(Store.timing.google_ms / 1000).toFixed(1)} giây chờ Google Sheet (Apps Script xử lý ${((Store.timing.script_ms || 0) / 1000).toFixed(1)} giây)` : ''}">${Store.mode === 'live' ? (Store.syncing ? 'Đang cập nhật…' : 'Google Sheet') : 'Chế độ demo'}</span>
        ${Store.mode === 'demo' ? '<button class="btn btn-sm btn-ghost" data-act="reset-demo" title="Xóa dữ liệu demo và tạo lại">Làm mới</button>' : '<button class="btn btn-sm btn-ghost" data-act="reload">Tải lại</button>'}</div>
      </div></aside><div class="sidebar-backdrop" data-act="menu-close"></div>`;
  }

  function bindCommon(view) {
    const root = document.getElementById('app');
    root.querySelectorAll('[data-filter]').forEach(el => {
      const ev = el.tagName === 'INPUT' && el.type !== 'month' ? 'input' : 'change';
      el.addEventListener(ev, () => { App.st(App.route)[el.dataset.filter] = el.value; App.render(); });
    });
    root.querySelector('[data-act="pv-role"]')?.addEventListener('change', e => App.setPreview(e.target.value));
    root.querySelector('[data-act="pv-staff"]')?.addEventListener('change', e => App.setPreview(App.preview.role, e.target.value));
    root.querySelector('[data-act="me"]')?.addEventListener('change', e => { try { localStorage.setItem('crm-user', e.target.value); } catch (x) { } App.render(); });
    root.onclick = async e => {
      const el = e.target.closest('[data-act]');
      if (!el || el.tagName === 'SELECT') return;
      const act = el.dataset.act;
      if (act === 'menu') return document.querySelector('.sidebar').classList.toggle('open');
      if (act === 'menu-close') return document.querySelector('.sidebar').classList.remove('open');
      if (act === 'pv-exit') return App.setPreview('');
      if (act === 'reset-demo') { if (confirm('Xóa dữ liệu demo đã nhập và tạo lại dữ liệu mẫu?')) Store.resetDemo(); return; }
      if (act === 'reload') { await Store.reload(); App.render(); return toast('Đã tải lại dữ liệu'); }
      if (act === 'logout') { if (confirm('Đăng xuất khỏi CRM?')) Store.logout(); return; }
      view.actions && view.actions[act] && view.actions[act](el.dataset, e);
    };
  }

  /* ---------------- Màn hình đăng nhập (OTP qua email) ---------------- */
  function renderLogin() {
    const root = document.getElementById('app');
    let email = '';
    const step1 = (err = Store.loginError) => {
      root.innerHTML = `<div class="login-wrap"><form class="login-card" id="lf">
        <div class="brand" style="padding:0 0 6px"><div class="brand-logo">TL</div>CRM TIẾN LỢI</div>
        <h2>Đăng nhập</h2><p class="muted small">Nhập email công ty, hệ thống sẽ gửi mã 6 số vào hộp thư của bạn.</p>
        <div class="field"><label>Email</label><input class="input" id="l-email" type="email" autocomplete="email" placeholder="ten@tienloigroup.vn" value="${esc(email)}" required></div>
        ${err ? `<div class="login-err">${esc(err)}</div>` : ''}
        <button class="btn btn-primary" id="l-btn" type="submit">Gửi mã đăng nhập</button></form></div>`;
      const f = document.getElementById('lf'), btn = document.getElementById('l-btn');
      document.getElementById('l-email').focus();
      f.onsubmit = async e => {
        e.preventDefault();
        email = document.getElementById('l-email').value.trim().toLowerCase();
        if (!email) return;
        btn.disabled = true; btn.textContent = 'Đang gửi mã…';
        const res = await Store.requestOtp(email).catch(err => ({ ok: false, error: err.message }));
        res.ok ? step2() : step1(res.error);
      };
    };
    const step2 = (err = '') => {
      root.innerHTML = `<div class="login-wrap"><form class="login-card" id="lf">
        <div class="brand" style="padding:0 0 6px"><div class="brand-logo">TL</div>CRM TIẾN LỢI</div>
        <h2>Nhập mã</h2><p class="muted small">Đã gửi mã tới <b>${esc(email)}</b>. Kiểm tra cả thư mục Spam / Quảng cáo.</p>
        <div class="field"><label>Mã 6 số</label><input class="input otp" id="l-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required></div>
        ${err ? `<div class="login-err">${esc(err)}</div>` : ''}
        <button class="btn btn-primary" id="l-btn" type="submit">Đăng nhập</button>
        <button class="btn btn-ghost btn-sm" id="l-back" type="button">← Đổi email / gửi lại mã</button></form></div>`;
      const btn = document.getElementById('l-btn');
      document.getElementById('l-code').focus();
      document.getElementById('l-back').onclick = () => step1('');
      document.getElementById('lf').onsubmit = async e => {
        e.preventDefault();
        btn.disabled = true; btn.textContent = 'Đang kiểm tra…';
        const res = await Store.verifyOtp(email, document.getElementById('l-code').value).catch(err => ({ ok: false, error: err.message }));
        if (res.ok) { root.innerHTML = '<div class="loading">Đang tải dữ liệu…</div>'; location.reload(); }
        else step2(res.error);
      };
    };
    step1();
  }

  /* ---------------- Hàm tính toán dùng chung ---------------- */
  const isOpen = c => Stage.isOpen(c.giai_doan);   // giai đoạn lấy từ OPT.giaiDoan (đổi tên không phải sửa code)
  const inMonth = (v, m) => String(UI.localInput('date', v)).slice(0, 7) === m;
  const search = (q, ...vals) => !q || vals.join(' ').toLowerCase().includes(q.toLowerCase());
  /* ---- Phát hiện dữ liệu trùng (mã KH / MST / SĐT / tên không phân biệt hoa-thường, dấu) ---- */
  const normKey = v => String(v == null ? '' : v).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const digitsOf = v => String(v == null ? '' : v).replace(/\D/g, '');
  function dupGroups(rows, fields) {   // fields: [[key, label, normalizer, minLen]]
    const out = [];
    fields.forEach(([f, label, norm, min]) => {
      const m = {};
      rows.forEach(r => { const k = norm(r[f]); if (k && k.length >= (min || 1)) (m[k] = m[k] || []).push(r); });
      Object.keys(m).filter(k => m[k].length > 1).forEach(k => out.push({ field: f, label, value: m[k][0][f], rows: m[k] }));
    });
    return out;
  }
  const KH_DUP_FIELDS = [['ma_kh', 'Mã KH', normKey, 1], ['mst', 'MST', digitsOf, 4], ['sdt', 'SĐT', digitsOf, 4], ['ten', 'Tên khách hàng', normKey, 3]];
  function khDupMap() {   // id → danh sách lý do trùng
    const m = {};
    dupGroups(D().KhachHang, KH_DUP_FIELDS).forEach(g => g.rows.forEach(r => { (m[r.id] = m[r.id] || []).push(g.label); }));
    return m;
  }
  /* Demo / sửa: hỏi lại nếu bản ghi sắp lưu trùng khách hàng khác (chế độ Google Sheet thì máy chủ kiểm tra) */
  function confirmKhDup(data, selfId) {
    if (Store.mode !== 'demo') return;
    const ma = String(data.ma_kh || '').trim().toLowerCase(), mst = digitsOf(data.mst), sdt = digitsOf(data.sdt), ten = normKey(data.ten);
    const hits = Store.data.KhachHang.filter(k => k.id !== selfId).map(k => {
      const why = [];
      if (ma && String(k.ma_kh || '').trim().toLowerCase() === ma) why.push('mã KH');
      if (mst.length >= 4 && digitsOf(k.mst) === mst) why.push('MST');
      if (sdt.length >= 4 && digitsOf(k.sdt) === sdt) why.push('SĐT');
      if (ten.length >= 3 && normKey(k.ten) === ten) why.push('tên');
      return why.length ? '• ' + k.ten + ' (' + (k.ma_kh || '—') + ') — trùng ' + why.join(', ') : '';
    }).filter(Boolean);
    if (hits.length && !confirm('⚠ Trùng dữ liệu với ' + hits.length + ' khách hàng đã có:\n' + hits.slice(0, 6).join('\n') + '\n\nVẫn lưu?')) throw new Error('Đã hủy vì trùng dữ liệu.');
  }

  const missingInfo = k =>!k.tinh || !k.nhom_kd || (k.loai !== 'Cá nhân' && !k.mst);
  const salesNames = () => uniq(D().NhanVien.map(n => n.ten));
  const kpi = (label, value, hint = '', cls = '', act = '') => `<div class="kpi ${cls}" ${act ? `data-act="${act}" style="cursor:pointer"` : ''}><div class="label">${label}</div><div class="value">${value}</div>${hint ? `<div class="hint">${hint}</div>` : ''}</div>`;
  const head = (crumb, title, sub, actions = '') => `<div class="page-head"><div><div class="crumb">${crumb}</div><h1>${title}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div><div class="head-actions">${actions}</div></div>`;
  const bars = (rows, fmtVal = v => v) => {
    const max = Math.max(1, ...rows.map(r => r.value));
    return `<div class="bars">${rows.map(r => `<div class="bar-row"><span>${esc(r.label)}</span><div class="track"><div class="fill" style="width:${r.value / max * 100}%;background:${r.color || 'var(--primary)'}"></div></div><span class="val">${fmtVal(r.value)}</span></div>`).join('')}</div>`;
  };

  /* Hàng đợi gọi lại: lấy cuộc gọi mới nhất của mỗi KH, nếu có hẹn gọi lại <= cuối hôm nay */
  function latestCallByCustomer() {
    const map = {};
    D().Telesale.forEach(t => {
      const key = t.khach_hang_id || ('sdt:' + t.sdt);
      if (!map[key] || toDate(t.ngay) > toDate(map[key].ngay)) map[key] = t;
    });
    return map;
  }
  function callbackQueue() {
    const end = new Date(); end.setHours(23, 59, 59);
    return Object.values(latestCallByCustomer()).filter(t => t.hen_goi_lai && toDate(t.hen_goi_lai) <= end)
      .sort((a, b) => toDate(a.hen_goi_lai) - toDate(b.hen_goi_lai));
  }

  /* ========================================================= */
  /* TỔNG QUAN                                                  */
  /* ========================================================= */
  const Dashboard = {
    render() {
      const d = D(); const m = thisMonth();
      const open = d.CoHoi.filter(isOpen);
      const won = d.CoHoi.filter(c => c.giai_doan === Stage.won() && inMonth(c.ngay_cap_nhat, m));
      const callsToday = d.Telesale.filter(t => sameDay(t.ngay, new Date()));
      const week = Date.now() - 7 * 864e5;
      const tt7 = d.ThiTruong.filter(t => toDate(t.ngay) >= week);
      const plans = d.KeHoach.filter(p => p.thang === m);
      const target = plans.reduce((s, p) => s + num(p.muc_tieu_doanh_so), 0);
      const done = plans.reduce((s, p) => s + num(p.thuc_hien_doanh_so), 0);
      const calls7 = d.Telesale.filter(t => toDate(t.ngay) >= week);
      const acts = d.HoatDong.slice().sort((a, b) => toDate(b.thoi_gian) - toDate(a.thoi_gian)).slice(0, 10);
      const cb = callbackQueue();

      return head('Tổng quan', 'Tổng quan CRM', `Tháng ${m.slice(5)}/${m.slice(0, 4)} · ${Store.mode === 'live' ? 'dữ liệu Google Sheet' : 'dữ liệu demo'}`,
        `<button class="btn btn-dark" data-act="new-kh">${icon('plus', 15)} Khách hàng</button>`) +
        `<div class="kpis">
          ${kpi('Tổng khách hàng', fmt.int(d.KhachHang.length), `${d.KhachHang.filter(k => inMonth(k.ngay_tao, m)).length} KH mới tháng này`)}
          ${kpi('Pipeline đang mở', fmt.short(open.reduce((s, c) => s + num(c.gia_tri), 0)), `${open.length} cơ hội`)}
          ${kpi('Doanh số thắng tháng', fmt.short(won.reduce((s, c) => s + num(c.gia_tri), 0)), `${won.length} cơ hội thắng`, 'good')}
          ${kpi('Kế hoạch doanh số', target ? Math.round(done / target * 100) + '%' : '—', `${fmt.short(done)} / ${fmt.short(target)}`)}
          ${kpi('Cuộc gọi hôm nay', callsToday.length, `${cb.length} khách cần gọi lại`)}
          ${kpi('Tin thị trường 7 ngày', tt7.length, `${tt7.filter(t => t.muc_do === 'Cao').length} tin quan trọng`)}
        </div>
        <div class="grid-3">
          <div style="display:flex;flex-direction:column;gap:14px">
            <div class="card"><div class="card-head"><h3>Pipeline theo giai đoạn</h3><a href="#/pipeline" class="small">Mở pipeline →</a></div><div class="card-body">
              ${bars(OPT.giaiDoan.map(g => ({ label: g, value: d.CoHoi.filter(c => c.giai_doan === g).reduce((s, c) => s + num(c.gia_tri), 0), color: g === Stage.won() ? 'var(--green)' : g === Stage.lost() ? 'var(--red)' : '' })), fmt.short)}</div></div>
            <div class="grid-2">
              <div class="card"><div class="card-head"><h3>Kế hoạch tháng theo NVKD</h3><a href="#/ke-hoach" class="small">Chi tiết →</a></div><div class="card-body">
                ${plans.length ? plans.map(p => `<div style="margin-bottom:10px"><div class="between small"><span>${staff(p.nvkd)}</span><span class="muted">${fmt.short(p.thuc_hien_doanh_so)} / ${fmt.short(p.muc_tieu_doanh_so)}</span></div>${progress(num(p.thuc_hien_doanh_so), num(p.muc_tieu_doanh_so))}</div>`).join('') : '<div class="muted small">Chưa có kế hoạch tháng này.</div>'}
              </div></div>
              <div class="card"><div class="card-head"><h3>Telesale 7 ngày</h3><a href="#/telesale" class="small">Gọi ngay →</a></div><div class="card-body">
                ${bars(OPT.ketQua.map(k => ({ label: k, value: calls7.filter(t => t.ket_qua === k).length })).filter(r => r.value), v => v + ' cuộc')}
              </div></div>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:14px">
            <div class="card"><div class="card-head"><h3>Cần gọi lại hôm nay</h3><span class="badge b-orange">${cb.length}</span></div><div class="card-body">
              ${cb.slice(0, 6).map(t => `<div class="mini-card"><div class="t"><span>${esc(t.ten_kh)}</span><span class="small ${toDate(t.hen_goi_lai) < new Date() ? '' : 'muted'}" style="color:${toDate(t.hen_goi_lai) < new Date() ? 'var(--red)' : ''}">${fmt.dt(t.hen_goi_lai)}</span></div><div class="s">${esc(t.ket_qua)} · ${esc(t.nhan_vien)}</div></div>`).join('') || '<div class="muted small">Không có lịch gọi lại.</div>'}
            </div></div>
            <div class="card"><div class="card-head"><h3>Hoạt động gần đây</h3></div><div class="card-body"><ul class="timeline">
              ${acts.map(a => `<li><div>${esc(a.noi_dung)}</div><div class="when">${esc(a.nguoi_thuc_hien || '')} · ${fmt.rel(a.thoi_gian)}${a.doi_tuong === 'KhachHang' && Store.get('KhachHang', a.doi_tuong_id) ? ' · ' + esc(Store.get('KhachHang', a.doi_tuong_id).ten) : ''}</div></li>`).join('') || '<li class="muted">Chưa có hoạt động.</li>'}
            </ul></div></div>
          </div>
        </div>`;
    },
    actions: { 'new-kh': () => Customers.actions.new() },
  };

  /* ========================================================= */
  /* KHÁCH HÀNG                                                 */
  /* ========================================================= */
  const Customers = {
    rows() {
      const s = App.st('khach-hang', { nvkd: '', nhom: '', tinh: '', tt: '', q: '', missing: false, dup: false, top: '' });
      const dm = s.dup ? khDupMap() : null;
      return D().KhachHang.filter(k =>
        (!s.nvkd || k.nvkd === s.nvkd) && (!s.nhom || k.nhom_kd === s.nhom) && (!s.tinh || k.tinh === s.tinh) &&
        (!s.tt || k.trang_thai === s.tt) && (!s.missing || missingInfo(k)) && (!dm || dm[k.id]) &&
        search(s.q, k.ten, k.ma_kh, k.nguoi_lien_he, k.sdt, k.mst)
      ).sort((a, b) => String(b.ngay_cap_nhat).localeCompare(String(a.ngay_cap_nhat)));
    },
    /* Khách hàng theo các điều kiện lọc (NVKD, nhóm, tỉnh, tìm kiếm) — dùng để tính các ô tổng */
    base() {
      const s = App.st('khach-hang', { nvkd: '', nhom: '', tinh: '', tt: '', q: '', missing: false, dup: false });
      return D().KhachHang.filter(k => (!s.nvkd || k.nvkd === s.nvkd) && (!s.nhom || k.nhom_kd === s.nhom) && (!s.tinh || k.tinh === s.tinh) && search(s.q, k.ten, k.ma_kh, k.nguoi_lien_he, k.sdt, k.mst));
    },
    render() {
      const s = App.st('khach-hang', {});
      const all = this.base();   // các ô tổng tính theo điều kiện lọc đang chọn
      const rows = this.rows();
      const dupM = khDupMap(), nDup = all.filter(k => dupM[k.id]).length;
      const sel = s.sel && Store.get('KhachHang', s.sel);
      return head('Khách hàng', 'Danh sách khách hàng', `${rows.length} / ${all.length} khách hàng`,
        `<button class="btn" data-act="export">Xuất CSV</button><button class="btn btn-primary" data-act="new">${icon('plus', 15)} Tạo khách hàng</button>`) +
        `<div class="kpis">
          ${kpi('Tổng khách hàng', fmt.int(all.length), '', '', 'kpi-all')}
          ${kpi('Đang giao dịch', fmt.int(all.filter(k => k.trang_thai === 'Đang giao dịch').length), '', '', 'kpi-gd')}
          ${kpi('Tiềm năng', fmt.int(all.filter(k => k.trang_thai === 'Tiềm năng').length), '', '', 'kpi-tn')}
          ${kpi('Thiếu thông tin (tỉnh, nhóm KD, MST)', fmt.int(all.filter(missingInfo).length), s.missing ? 'Đang lọc — bấm để bỏ lọc' : 'Bấm để lọc', 'warn', 'kpi-missing')}
          ${nDup || s.dup ? kpi('Khách hàng trùng dữ liệu', fmt.int(nDup), s.dup ? 'Đang lọc — bấm để bỏ lọc' : 'Trùng mã KH / MST / SĐT / tên — bấm để lọc', 'warn', 'kpi-dup') : ''}
        </div>
        <div class="filters">
          <div class="field search"><label>Tìm kiếm</label><input class="input" data-filter="q" value="${esc(s.q)}" placeholder="Tên, mã KH, SĐT, MST…"></div>
          ${selectHtml('nvkd', 'NVKD phụ trách', uniq(all.map(k => k.nvkd)), s.nvkd)}
          ${selectHtml('nhom', 'Nhóm KD', uniq(all.map(k => k.nhom_kd)), s.nhom)}
          ${selectHtml('tinh', 'Tỉnh/TP', uniq(all.map(k => k.tinh)), s.tinh)}
          ${selectHtml('tt', 'Trạng thái', OPT.trangThaiKH, s.tt)}
        </div>
        <div class="${sel ? 'split' : ''}">
          <div class="table-wrap"><table><thead><tr><th>Khách hàng</th><th>Liên hệ</th><th>Tỉnh/TP</th><th class="hide-mobile">Nhóm KD</th><th>NVKD</th><th class="hide-mobile">Nguồn</th><th>Hạng</th><th>Trạng thái</th></tr></thead><tbody>
          ${rows.map(k => `<tr class="clickable ${sel && sel.id === k.id ? 'selected' : ''}" data-act="select" data-id="${esc(k.id)}">
            <td><div class="who">${avatar(k.ten)}<div><div class="name">${esc(k.ten)}</div><div class="meta">${esc(k.ma_kh)}${k.loai ? ' · ' + esc(k.loai) : ''}${dupM[k.id] ? ` <span class="badge b-red" title="Trùng: ${esc(dupM[k.id].join(', '))}">Trùng ${esc(dupM[k.id].join(', '))}</span>` : ''}</div></div></div></td>
            <td><div>${esc(k.nguoi_lien_he)}</div><div class="meta muted small">${esc(k.sdt)}</div></td>
            <td>${esc(k.tinh) || '<span class="badge b-orange">Thiếu</span>'}</td>
            <td class="hide-mobile">${esc(k.nhom_kd) || '<span class="badge b-orange">Thiếu</span>'}</td>
            <td>${staff(k.nvkd)}</td><td class="hide-mobile">${esc(k.nguon)}</td><td>${badge(k.diem)}</td><td>${badge(k.trang_thai)}</td></tr>`).join('')}
          </tbody></table>${rows.length ? '' : '<div class="empty">Không có khách hàng phù hợp bộ lọc.</div>'}</div>
          ${sel ? this.detail(sel) : ''}
        </div>`;
    },
    detail(k) {
      const deals = D().CoHoi.filter(c => c.khach_hang_id === k.id);
      const calls = D().Telesale.filter(t => t.khach_hang_id === k.id).sort((a, b) => toDate(b.ngay) - toDate(a.ngay));
      const acts = D().HoatDong.filter(a => a.doi_tuong_id === k.id).sort((a, b) => toDate(b.thoi_gian) - toDate(a.thoi_gian));
      return `<div class="card detail"><div class="card-body">
        <div class="between"><div class="detail-head">${avatar(k.ten, 'lg')}<div><h2>${esc(k.ten)}</h2><div class="muted small">${esc(k.nguoi_lien_he)}${k.chuc_vu ? ' · ' + esc(k.chuc_vu) : ''}</div></div></div>
          <button class="btn btn-ghost btn-sm" data-act="close">${icon('x')}</button></div>
        <div class="row mt" style="flex-wrap:wrap">${badge(k.trang_thai)} ${k.diem ? badge(k.diem) : ''} ${missingInfo(k) ? '<span class="badge b-orange">Thiếu thông tin</span>' : ''}</div>
        <div class="row mt" style="flex-wrap:wrap">
          ${k.sdt ? `<a class="btn btn-sm" href="tel:${esc(k.sdt)}">${icon('phone', 14)} Gọi</a>` : ''}
          <button class="btn btn-sm" data-act="log-call" data-id="${esc(k.id)}">Ghi cuộc gọi</button>
          <button class="btn btn-sm" data-act="new-deal" data-id="${esc(k.id)}">+ Cơ hội</button>
          <button class="btn btn-sm" data-act="edit" data-id="${esc(k.id)}">Sửa thông tin</button>
          ${App.can('KhachHang', 'xoa') && App.owns('KhachHang', k) ? `<button class="btn btn-sm btn-danger" data-act="del" data-id="${esc(k.id)}">Xóa khách hàng</button>` : ''}
        </div>
        <div class="section-title">Thông tin</div>
        <dl class="kv">
          <dt>Mã KH</dt><dd>${esc(k.ma_kh) || '—'}</dd><dt>MST</dt><dd>${esc(k.mst) || '—'}</dd>
          <dt>Điện thoại</dt><dd>${esc(k.sdt) || '—'}</dd><dt>Email</dt><dd>${esc(k.email) || '—'}</dd>
          <dt>Địa chỉ</dt><dd>${esc([k.dia_chi, k.tinh].filter(Boolean).join(', ')) || '—'}</dd>
          <dt>Nhóm KD</dt><dd>${esc(k.nhom_kd) || '—'}</dd><dt>NVKD</dt><dd>${staff(k.nvkd)}</dd>
          <dt>Nguồn</dt><dd>${esc(k.nguon) || '—'}</dd><dt>Ngày tạo</dt><dd>${fmt.date(k.ngay_tao)}</dd>
          ${k.ghi_chu ? `<dt>Ghi chú</dt><dd>${esc(k.ghi_chu)}</dd>` : ''}
        </dl>
        <div class="section-title">Cơ hội (${deals.length})</div>
        ${deals.map(c => `<div class="mini-card" data-act="edit-deal" data-id="${esc(c.id)}" style="cursor:pointer"><div class="t"><span>${esc(c.ten)}</span><span>${fmt.short(c.gia_tri)}</span></div><div class="s between"><span>Dự kiến ${fmt.date(c.ngay_du_kien)}</span>${badge(c.giai_doan)}</div></div>`).join('') || '<div class="muted small">Chưa có cơ hội.</div>'}
        <div class="section-title">Cuộc gọi (${calls.length})</div>
        ${calls.slice(0, 5).map(t => `<div class="mini-card"><div class="t"><span>${badge(t.ket_qua)}</span><span class="small muted">${fmt.dt(t.ngay)}</span></div><div class="s">${esc(t.nhan_vien)}${t.ghi_chu ? ' · ' + esc(t.ghi_chu) : ''}</div></div>`).join('') || '<div class="muted small">Chưa có cuộc gọi.</div>'}
        <div class="section-title">Hành trình tương tác</div>
        <div class="row" style="margin-bottom:12px"><input class="input" id="note-input" placeholder="Thêm ghi chú, kết quả gặp khách…"><button class="btn btn-sm btn-dark" data-act="add-note" data-id="${esc(k.id)}">Lưu</button></div>
        <ul class="timeline">${acts.map(a => `<li><div>${esc(a.noi_dung)}</div><div class="when">${esc(a.loai)} · ${esc(a.nguoi_thuc_hien || '')} · ${fmt.rel(a.thoi_gian)}</div></li>`).join('') || '<li class="muted">Chưa có hoạt động.</li>'}</ul>
      </div></div>`;
    },
    actions: {
      new() {
        const n = D().KhachHang.length + 1;
        openForm('KhachHang', null, {
          defaults: { loai: 'Pháp nhân', trang_thai: 'Tiềm năng', nvkd: App.currentUser() },
          beforeSave(data) { if (!data.ma_kh) data.ma_kh = 'KH-' + String(Math.max(n, ...D().KhachHang.map(k => num(k.ma_kh) + 1))).padStart(4, '0'); confirmKhDup(data, ''); },
          onSaved(row) { App.st('khach-hang', {}).sel = row.id; Store.log('Khách hàng', 'KhachHang', row.id, 'Tạo khách hàng mới'); location.hash = '#/khach-hang'; },
        });
      },
      select(ds) { const s = App.st('khach-hang', {}); s.sel = s.sel === ds.id ? null : ds.id; App.render(); },
      close() { App.st('khach-hang', {}).sel = null; App.render(); },
      edit(ds) { openForm('KhachHang', Store.get('KhachHang', ds.id), { beforeSave(d) { confirmKhDup(d, ds.id); }, onDeleted: () => { App.st('khach-hang', {}).sel = null; } }); },
      async del(ds) {
        const k = Store.get('KhachHang', ds.id);
        if (!k) return;
        if (!confirm(`Bạn có đồng ý xóa khách hàng "${k.ten}" không?\nThao tác này không hoàn tác được.`)) return;
        try { await Store.remove('KhachHang', k.id); App.st('khach-hang', {}).sel = null; toast('Đã xóa khách hàng'); App.render(); }
        catch (err) { alert(err.message); }
      },
      'edit-deal'(ds) { Pipeline.actions.edit(ds); },
      'new-deal'(ds) { Pipeline.actions.new({ khach_hang_id: ds.id }); },
      'log-call'(ds) { Telesale.quickForm(ds.id); },
      async 'add-note'(ds) {
        const inp = document.getElementById('note-input');
        if (!inp.value.trim()) return;
        await Store.log('Ghi chú', 'KhachHang', ds.id, inp.value.trim());
        App.render();
      },
      'kpi-all'() { Object.assign(App.st('khach-hang', {}), { tt: '', missing: false, dup: false }); App.render(); },
      'kpi-gd'() { Object.assign(App.st('khach-hang', {}), { tt: 'Đang giao dịch', missing: false, dup: false }); App.render(); },
      'kpi-tn'() { Object.assign(App.st('khach-hang', {}), { tt: 'Tiềm năng', missing: false, dup: false }); App.render(); },
      'kpi-missing'() { const s = App.st('khach-hang', {}); s.missing = !s.missing; s.dup = false; s.tt = ''; App.render(); },
      'kpi-dup'() { const s = App.st('khach-hang', {}); s.dup = !s.dup; s.missing = false; s.tt = ''; App.render(); },
      export() { exportCsv('khach-hang.csv', ENTITIES.KhachHang.fields, Customers.rows(), ['ma_kh']); },
    },
  };

  /* ========================================================= */
  /* PIPELINE                                                   */
  /* ========================================================= */
  const DEFAULT_PROB = new Proxy({}, { get: (_, s) => Stage.prob(s) });   // xác suất theo vị trí giai đoạn
  const Pipeline = {
    render() {
      const s = App.st('pipeline', { nvkd: '', q: '' });
      const deals = D().CoHoi.filter(c => (!s.nvkd || c.nvkd === s.nvkd) && search(s.q, c.ten, c.ten_kh));
      const open = deals.filter(isOpen);
      const closed = deals.filter(c => !isOpen(c));
      const winRate = closed.length ? Math.round(closed.filter(c => c.giai_doan === Stage.won()).length / closed.length * 100) : 0;
      return head('Bán hàng', 'Pipeline', '',
        `<button class="btn btn-primary" data-act="new">${icon('plus', 15)} Thêm cơ hội</button>`) +
        `<div class="kpis">
          ${kpi('Giá trị đang mở', fmt.short(open.reduce((a, c) => a + num(c.gia_tri), 0)), open.length + ' cơ hội')}
          ${kpi('Dự báo (theo xác suất)', fmt.short(open.reduce((a, c) => a + num(c.gia_tri) * num(c.xac_suat) / 100, 0)))}
          ${kpi('Đã thắng', fmt.short(deals.filter(c => c.giai_doan === Stage.won()).reduce((a, c) => a + num(c.gia_tri), 0)), '', 'good')}
          ${kpi('Tỷ lệ thắng', winRate + '%', closed.length + ' cơ hội đã đóng')}
        </div>
        <div class="filters">
          <div class="field search"><label>Tìm kiếm</label><input class="input" data-filter="q" value="${esc(s.q)}" placeholder="Tên cơ hội, khách hàng…"></div>
          ${selectHtml('nvkd', 'NVKD', uniq(D().CoHoi.map(c => c.nvkd)), s.nvkd)}
        </div>
        <div class="kanban">${[...OPT.giaiDoan, ...(deals.some(c => c.giai_doan && !OPT.giaiDoan.includes(c.giai_doan)) ? ['__other'] : [])].map(g => {
          const list = g === '__other' ? deals.filter(c => c.giai_doan && !OPT.giaiDoan.includes(c.giai_doan)) : deals.filter(c => (c.giai_doan || Stage.first()) === g);
          return `<div class="col ${g === '__other' ? 'col-other' : ''}" data-stage="${g === '__other' ? '' : esc(g)}"><div class="col-head"><span class="t">${g === '__other' ? 'Giai đoạn khác (kéo sang giai đoạn mới)' : esc(g)} <span class="muted">${list.length}</span></span><span class="s">${fmt.short(list.reduce((a, c) => a + num(c.gia_tri), 0))}</span></div>
            ${list.map(c => `<div class="deal" draggable="true" data-id="${esc(c.id)}" data-act="edit"><div class="t">${esc(c.ten)}</div><div class="c">${esc(c.ten_kh)}${nItems(c) ? ` · ${nItems(c)} SKU` : ''}</div>
              <div class="r"><span class="v">${fmt.short(c.gia_tri)}</span><span class="small muted">${c.ngay_du_kien ? fmt.date(c.ngay_du_kien) : ''}</span></div>
              <div class="r" style="margin-top:6px">${staff(c.nvkd)}<span class="small muted">${num(c.xac_suat)}%</span></div></div>`).join('')}
          </div>`;
        }).join('')}</div>`;
    },
    mount() {
      document.querySelectorAll('.deal').forEach(el => el.addEventListener('dragstart', e => { e.dataTransfer.setData('text/plain', el.dataset.id); }));
      document.querySelectorAll('.col').forEach(col => {
        col.addEventListener('dragover', e => { e.preventDefault(); col.classList.add('drag-over'); });
        col.addEventListener('dragleave', () => col.classList.remove('drag-over'));
        col.addEventListener('drop', async e => {
          e.preventDefault(); col.classList.remove('drag-over');
          const id = e.dataTransfer.getData('text/plain'); const stage = col.dataset.stage;
          const c = Store.get('CoHoi', id);
          if (!c || !stage || c.giai_doan === stage) return;
          if (!App.can('CoHoi', 'sua') || !App.owns('CoHoi', c)) return toast('Bạn chỉ chuyển giai đoạn cho cơ hội của mình.', true);
          try {
            await Store.update('CoHoi', id, { giai_doan: stage, xac_suat: DEFAULT_PROB[stage] });
            Store.log('Cơ hội', 'KhachHang', c.khach_hang_id, `Chuyển cơ hội "${c.ten}" sang ${stage}`);
            toast(`Đã chuyển sang "${stage}"`); App.render();
          } catch (err) { toast('Lỗi: ' + err.message, true); }
        });
      });
    },
    actions: {
      new(defaults = {}) {
        openForm('CoHoi', null, {
          extra: dealExtra(null),
          defaults: { giai_doan: Stage.first(), xac_suat: Stage.prob(Stage.first()), nvkd: App.currentUser(), ...defaults },
          onSaved(row) { Store.log('Cơ hội', 'KhachHang', row.khach_hang_id, `Tạo cơ hội "${row.ten}" (${fmt.short(row.gia_tri)})`); },
        });
      },
      edit(ds) {
        const old = Store.get('CoHoi', ds.id);
        const prev = old.giai_doan;
        openForm('CoHoi', old, { extra: dealExtra(old), onSaved(row) { if (row.giai_doan !== prev) Store.log('Cơ hội', 'KhachHang', row.khach_hang_id, `Chuyển cơ hội "${row.ten}" sang ${row.giai_doan}`); } });
      },
    },
  };

  /* ========================================================= */
  /* TELESALE                                                   */
  /* ========================================================= */
  /* ========================================================= */
  /* CHI TIẾT SẢN PHẨM TRONG CƠ HỘI (lấy theo DANH MỤC SKU)      */
  /* ========================================================= */
  const foldText = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();
  const nItems = c => (D().CoHoiSP || []).filter(x => String(x.co_hoi_id) === String(c.id)).length;

  /* Khối "Chi tiết sản phẩm" trong form Cơ hội: gõ mã / tên SKU → chọn từ danh mục SKU, nhập số lượng (tấn) + đơn giá;
     giá trị cơ hội = tổng thành tiền. SKU chưa có thì tạo ngay tại form (vào danh mục SKU). */
  function dealExtra(deal) {
    let lines = (deal ? (D().CoHoiSP || []).filter(x => String(x.co_hoi_id) === String(deal.id)) : []).map(x => ({
      id: x.id, sku_id: x.sku_id || x.san_pham_id || '', ma_sku: x.ma_sku || x.ma_sp || '', ten_sku: x.ten_sku || x.ten_sp || '',
      so_luong: qtyInput(x.so_luong), don_vi: x.don_vi || 'tấn', don_gia: num(x.don_gia) ? num(x.don_gia).toLocaleString('vi-VN') : '', ghi_chu: x.ghi_chu || '' }));
    let touched = false, root = null, form = null, ro = false, menuList = [], menuIdx = 0;
    const $ = s => root.querySelector(s);
    const money = l => Math.round(UI.parseQty(l.so_luong) * UI.parseMoney(l.don_gia));
    const total = () => lines.reduce((a, l) => a + money(l), 0);
    const canNew = () => App.can('SKU', 'them');
    const have = k => lines.find(l => (l.sku_id && String(l.sku_id) === String(k.id)) || same(l.ma_sku, k.ma_sku));
    const unitOptions = cur => uniq([...OPT.donVi, cur]).map(u => `<option ${u === cur ? 'selected' : ''}>${esc(u)}</option>`).join('');

    const html = `<div class="deal-items">
      <div class="section-title" style="margin-top:4px">Chi tiết sản phẩm (theo danh mục SKU)</div>
      <div class="row sku-pick-row dp-picker">
        <div class="sku-search"><input class="input" type="text" id="dp-pick" placeholder="Gõ mã hoặc tên SKU để chọn từ danh mục SKU" autocomplete="off"><div class="sku-menu" id="dp-menu" hidden></div></div>
        <button type="button" class="btn" data-dp="new" title="SKU chưa có trong danh mục">Tạo SKU mới</button></div>
      <div id="dp-new" class="sku-new" hidden></div>
      <div id="dp-body"></div></div>`;

    const syncValue = () => {
      const el = form && form.elements.gia_tri;
      if (!el || ro) return;
      if (lines.length) { el.value = total().toLocaleString('vi-VN'); el.readOnly = true; el.title = 'Tự bằng tổng thành tiền các SKU bên dưới'; }
      else { el.readOnly = false; el.title = ''; }
    };
    const refresh = () => {
      lines.forEach((l, i) => { const c = root.querySelector(`tr[data-i="${i}"] [data-tt]`); if (c) c.textContent = fmt.money(money(l)); });
      const t = $('#dp-total'); if (t) t.textContent = fmt.money(total());
      const q = $('#dp-qty'); if (q) q.textContent = fmtSL(lines.reduce((a, l) => a + UI.parseQty(l.so_luong), 0));
      syncValue();
    };
    const draw = () => {
      $('#dp-body').innerHTML = lines.length ? `<div class="table-wrap"><table class="target-table dp-table"><thead><tr><th>SKU</th><th class="num">Số lượng</th><th>ĐVT</th><th class="num">Đơn giá (VNĐ)</th><th class="num">Thành tiền</th><th></th></tr></thead>
        <tbody>${lines.map((l, i) => `<tr data-i="${i}">
          <td><div class="name">${esc(l.ma_sku)}</div>${l.ten_sku && !same(l.ten_sku, l.ma_sku) ? `<div class="meta muted small">${esc(l.ten_sku)}</div>` : ''}</td>
          <td class="num"><input class="input cell" data-f="so_luong" inputmode="decimal" value="${esc(l.so_luong)}"></td>
          <td><select class="input" data-f="don_vi">${unitOptions(l.don_vi)}</select></td>
          <td class="num"><input class="input cell" data-f="don_gia" inputmode="numeric" value="${esc(l.don_gia)}"></td>
          <td class="num" data-tt></td>
          <td>${ro ? '' : `<button type="button" class="btn btn-sm btn-ghost" data-dp="del" title="Bỏ SKU này">${icon('x', 14)}</button>`}</td></tr>`).join('')}</tbody>
        <tfoot><tr><td>Tổng</td><td class="num" id="dp-qty"></td><td></td><td></td><td class="num" id="dp-total"></td><td></td></tr></tfoot></table></div>`
        : `<div class="muted small" style="padding:4px 0">Chưa có SKU. Gõ mã hoặc tên SKU ở ô phía trên rồi bấm chọn để thêm; có chi tiết thì giá trị cơ hội tự bằng tổng thành tiền.</div>`;
      refresh();
    };
    const focusLine = (l, f = 'so_luong') => { const el = root.querySelector(`tr[data-i="${lines.indexOf(l)}"] [data-f="${f}"]`); if (el) { el.scrollIntoView({ block: 'nearest' }); el.focus(); el.select && el.select(); } };

    /* --- ô chọn SKU: chỉ hiện danh sách khi đã gõ ký tự --- */
    const closeMenu = () => { $('#dp-menu').hidden = true; };
    const drawMenu = () => {
      const raw = $('#dp-pick').value.trim(), q = foldText(raw);
      const inLines = lines.filter(l => foldText(l.ma_sku + ' ' + l.ten_sku).includes(q));
      menuList = (D().SKU || []).filter(k => k.trang_thai !== 'Ngừng bán' && !have(k) && foldText([k.ma_sku, k.ten_sku, k.quy_cach].join(' ')).includes(q))
        .sort((a, b) => String(a.nhom).localeCompare(b.nhom, 'vi') || String(a.ma_sku).localeCompare(b.ma_sku)).slice(0, 50);
      menuIdx = Math.min(menuIdx, Math.max(0, menuList.length - 1));
      if (!menuList.length && inLines.length) return closeMenu();
      $('#dp-menu').innerHTML = (menuList.length ? menuList.map((k, i) => `<div class="sku-opt ${i === menuIdx ? 'on' : ''}" data-dopt="${i}">
          <b>${esc(k.ma_sku)}</b><span class="t">${same(k.ten_sku, k.ma_sku) ? '' : esc(k.ten_sku)}${k.quy_cach ? ' · ' + esc(k.quy_cach) : ''}</span>${k.nhom ? `<span class="badge ${groupOf(k.nhom) === 'mau' ? 'b-purple' : 'b-blue'}">${esc(k.nhom)}</span>` : ''}</div>`).join('')
        : `<div class="sku-opt empty">Không có SKU nào trong danh mục khớp "${esc(raw)}".</div>`) +
        (canNew() ? `<div class="sku-opt create" data-dopt="new">${icon('plus', 13)} Tạo SKU mới${raw ? ` “${esc(raw)}”` : ''}</div>` : '');
      $('#dp-menu').hidden = false;
    };
    const addSku = k => {
      const ex = have(k);
      if (ex) { toast(`Đã có SKU ${k.ma_sku} ở bên dưới — không thêm lại.`); $('#dp-pick').value = ''; closeMenu(); return focusLine(ex); }
      const l = { id: '', sku_id: k.id, ma_sku: k.ma_sku, ten_sku: k.ten_sku, so_luong: '', don_vi: 'tấn', don_gia: '', ghi_chu: '' };
      lines.push(l); touched = true;
      $('#dp-pick').value = ''; closeMenu(); draw(); focusLine(l);
    };
    const pickOpt = o => {
      if (o === 'new') { closeMenu(); return showNew($('#dp-pick').value.trim()); }
      const k = menuList[Number(o)]; if (k) addSku(k);
    };

    /* --- tạo SKU mới ngay tại form cơ hội (tự sinh id, vào danh mục SKU) --- */
    const showNew = (typed = '') => {
      const looksCode = typed && !/\s/.test(typed);
      const box = $('#dp-new'); box.hidden = false;
      box.innerHTML = `<div class="section-title" style="margin-top:0">SKU mới (chưa có trong danh mục SKU)</div>
        <div class="form-grid">
          <div class="field"><label>Mã SKU <span class="req">*</span></label><input class="input" id="dn-ma" value="${esc(looksCode ? typed : '')}"></div>
          <div class="field"><label>Nhóm sản phẩm <span class="req">*</span></label><select class="input" id="dn-nhom"><option value="">— Chọn —</option>${OPT.nhomSP.map(o => `<option>${esc(o)}</option>`).join('')}</select></div>
          <div class="field full"><label>Tên SKU <span class="req">*</span></label><input class="input" id="dn-ten" value="${esc(looksCode ? '' : typed)}"></div>
          <div class="field full"><label>Quy cách</label><input class="input" id="dn-qc" placeholder="Độ dày, khổ, lớp mạ…"></div>
        </div>
        <div class="row mt" style="justify-content:flex-end"><button type="button" class="btn btn-sm" data-dp="ns-cancel">Hủy</button><button type="button" class="btn btn-sm btn-primary" data-dp="ns-save">Tạo SKU và thêm vào cơ hội</button></div>`;
      (looksCode ? $('#dn-ten') : $('#dn-ma')).focus();
    };
    const saveNew = async btn => {
      const d = { ma_sku: $('#dn-ma').value.trim(), ten_sku: $('#dn-ten').value.trim(), nhom: $('#dn-nhom').value, quy_cach: $('#dn-qc').value.trim(), trang_thai: 'Đang bán' };
      if (!d.ma_sku || !d.ten_sku || !d.nhom) return toast('Nhập mã SKU, tên SKU và chọn nhóm sản phẩm', true);
      if ((D().SKU || []).some(x => same(x.ma_sku, d.ma_sku) || same(x.ten_sku, d.ten_sku))) return toast('SKU "' + d.ma_sku + '" đã có trong danh mục — gõ tên ở ô tìm để chọn', true);
      btn.disabled = true; btn.textContent = 'Đang tạo…';
      try {
        const row = await Store.create('SKU', d);
        $('#dp-new').hidden = true; $('#dp-new').innerHTML = ''; toast('Đã thêm SKU ' + row.ma_sku + ' vào danh mục');
        addSku(row);
      } catch (err) { toast('Lỗi: ' + err.message, true); btn.disabled = false; btn.textContent = 'Thử lại'; }
    };

    return {
      html,
      mount(el, f, o) {
        root = el; form = f; ro = !!o.readOnly;
        if (ro) $('.dp-picker').remove();
        draw();
        const box = () => root.querySelector('.deal-items');
        root.addEventListener('input', e => {
          if (!e.target.closest('.deal-items')) return;
          if (e.target.id === 'dp-pick') { menuIdx = 0; return e.target.value.trim() ? drawMenu() : closeMenu(); }
          const fld = e.target.dataset.f; if (!fld) return;
          const l = lines[Number(e.target.closest('tr').dataset.i)];
          if (fld === 'so_luong') e.target.value = UI.typeQty(e.target.value);
          else if (fld === 'don_gia') { const v = e.target.value.trim(); e.target.value = v === '' ? '' : UI.parseMoney(v).toLocaleString('vi-VN'); }
          l[fld] = e.target.value; touched = true; refresh();
        });
        root.addEventListener('change', e => { if (e.target.matches('.deal-items select[data-f]')) { lines[Number(e.target.closest('tr').dataset.i)].don_vi = e.target.value; touched = true; } });
        root.addEventListener('mousedown', e => { const o2 = e.target.closest('[data-dopt]'); if (o2) { e.preventDefault(); pickOpt(o2.dataset.dopt); } });
        root.addEventListener('click', e => {
          const b = e.target.closest('[data-dp]'); if (!b || !box().contains(b)) return;
          e.preventDefault();
          const a = b.dataset.dp;
          if (a === 'new') return showNew($('#dp-pick').value.trim());
          if (a === 'ns-cancel') { $('#dp-new').hidden = true; return; }
          if (a === 'ns-save') return saveNew(b);
          if (a === 'del') { lines.splice(Number(b.closest('tr').dataset.i), 1); touched = true; draw(); }
        });
        root.addEventListener('keydown', e => {
          if (!e.target.closest('.deal-items')) return;
          if (e.target.id === 'dp-pick') {
            const open = !$('#dp-menu').hidden;
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!open) return e.target.value.trim() ? drawMenu() : undefined; menuIdx = Math.max(0, Math.min(menuList.length - 1, menuIdx + (e.key === 'ArrowDown' ? 1 : -1))); return drawMenu(); }
            if (e.key === 'Escape' && open) { e.stopPropagation(); return closeMenu(); }
            if (e.key === 'Enter') {
              e.preventDefault();
              if (menuList.length) return pickOpt(menuIdx);
              const q = foldText(e.target.value), ex = lines.find(l => foldText(l.ma_sku + ' ' + l.ten_sku).includes(q));
              if (q && ex) { toast(`Đã có SKU ${ex.ma_sku} ở bên dưới — không thêm lại.`); e.target.value = ''; closeMenu(); return focusLine(ex); }
              return canNew() && q ? pickOpt('new') : undefined;
            }
            return;
          }
          if (e.key !== 'Enter') return;
          e.preventDefault();   // Enter không được gửi cả form cơ hội
          if (e.target.closest('#dp-new')) return saveNew(root.querySelector('[data-dp="ns-save"]'));
          const fld = e.target.dataset.f;
          if (fld) { const all = [...root.querySelectorAll(`.deal-items input[data-f="${fld}"]`)]; const nx = all[all.indexOf(e.target) + 1]; if (nx) { nx.focus(); nx.select(); } }
        });
        $('#dp-pick').addEventListener('blur', () => setTimeout(() => { if (root.isConnected) closeMenu(); }, 150));
      },
      /* Sau khi lưu cơ hội: lưu chi tiết SKU (chỉ khi có thay đổi) */
      async save(row) {
        if (!touched) return;
        await Store.saveDealItems(row.id, lines.map(l => ({ id: l.id || undefined, sku_id: l.sku_id, ma_sku: l.ma_sku, ten_sku: l.ten_sku,
          so_luong: UI.parseQty(l.so_luong), don_vi: l.don_vi, don_gia: UI.parseMoney(l.don_gia), ghi_chu: l.ghi_chu })));
      },
    };
  }

  const Telesale = {
    queue(tab, q) {
      const last = latestCallByCustomer();
      const kh = D().KhachHang;
      if (tab === 'callback') return callbackQueue().map(t => ({ kh: Store.get('KhachHang', t.khach_hang_id), call: t, name: t.ten_kh, phone: t.sdt }));
      if (tab === 'new') return kh.filter(k => !last[k.id] && k.trang_thai !== 'Ngừng giao dịch').map(k => ({ kh: k, name: k.ten, phone: k.sdt }));
      return kh.filter(k => search(q, k.ten, k.sdt, k.nguoi_lien_he)).map(k => ({ kh: k, call: last[k.id], name: k.ten, phone: k.sdt }));
    },
    render() {
      const s = App.st('telesale', { tab: 'callback', q: '', day: today(), nv: '', sel: null, kq: '' });
      const all = D().Telesale;
      const todayCalls = all.filter(t => sameDay(t.ngay, new Date()));
      const connected = todayCalls.filter(t => !['Không nghe máy', 'Sai số'].includes(t.ket_qua));
      const list = this.queue(s.tab, s.q);
      const sel = s.sel && Store.get('KhachHang', s.sel);
      const logRows = all.filter(t => (!s.day || UI.localInput('date', t.ngay) === s.day) && (!s.nv || t.nhan_vien === s.nv)).sort((a, b) => toDate(b.ngay) - toDate(a.ngay));
      const tabs = [['callback', `Cần gọi lại (${callbackQueue().length})`], ['new', 'Chưa từng gọi'], ['all', 'Tất cả KH']];

      return head('Bán hàng', 'Telesale', 'Chọn khách → gọi → ghi kết quả. Hẹn gọi lại sẽ tự vào hàng đợi.',
        `<button class="btn btn-primary" data-act="new-call">${icon('plus', 15)} Ghi cuộc gọi</button>`) +
        `<div class="kpis">
          ${kpi('Cuộc gọi hôm nay', todayCalls.length)}
          ${kpi('Tỷ lệ kết nối', todayCalls.length ? Math.round(connected.length / todayCalls.length * 100) + '%' : '—', connected.length + ' cuộc nghe máy')}
          ${kpi('Quan tâm / Hẹn gặp', todayCalls.filter(t => ['Quan tâm', 'Hẹn gặp'].includes(t.ket_qua)).length)}
          ${kpi('Chốt đơn hôm nay', todayCalls.filter(t => t.ket_qua === 'Chốt đơn').length, '', 'good')}
        </div>
        <div class="grid-2" style="grid-template-columns:minmax(0,1fr) minmax(0,1.3fr)">
          <div class="card"><div class="tabs" style="padding:0 10px;margin:0">${tabs.map(([k, l]) => `<div class="tab ${s.tab === k ? 'active' : ''}" data-act="tab" data-tab="${k}">${l}</div>`).join('')}</div>
            ${s.tab === 'all' ? `<div style="padding:10px"><input class="input" data-filter="q" value="${esc(s.q)}" placeholder="Tìm tên, SĐT…"></div>` : ''}
            <div style="max-height:460px;overflow-y:auto">${list.slice(0, 200).map(it => `<div class="call-item ${sel && it.kh && sel.id === it.kh.id ? 'active' : ''}" data-act="pick" data-id="${esc(it.kh ? it.kh.id : '')}">
              ${avatar(it.name)}<div class="grow"><div class="n">${esc(it.name)}</div><div class="m">${esc(it.phone || 'Chưa có SĐT')}${it.call ? ' · ' + esc(it.call.ket_qua) + ' ' + fmt.rel(it.call.ngay) : ''}</div></div>
              ${it.call && it.call.hen_goi_lai && s.tab === 'callback' ? `<span class="badge ${toDate(it.call.hen_goi_lai) < new Date() ? 'b-red' : 'b-orange'}">${fmt.dt(it.call.hen_goi_lai)}</span>` : ''}</div>`).join('') || '<div class="empty">Không có khách nào trong danh sách này.</div>'}</div>
          </div>
          <div class="card"><div class="card-body">${sel ? this.callPanel(sel, s) : '<div class="empty">Chọn một khách hàng bên trái để bắt đầu gọi.</div>'}</div></div>
        </div>
        <div class="between mt"><div class="section-title" style="margin:0">Nhật ký cuộc gọi</div>
          <div class="row"><input type="date" class="input" data-filter="day" value="${esc(s.day)}" style="width:auto">
          <select class="input" data-filter="nv" style="width:auto"><option value="">Tất cả nhân viên</option>${uniq(all.map(t => t.nhan_vien)).map(n => `<option ${n === s.nv ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div></div>
        <div class="table-wrap mt"><table><thead><tr><th>Thời gian</th><th>Khách hàng</th><th>SĐT</th><th>Nhân viên</th><th>Kết quả</th><th class="num">Phút</th><th>Hẹn gọi lại</th><th>Ghi chú</th></tr></thead><tbody>
          ${logRows.map(t => `<tr class="clickable" data-act="edit-call" data-id="${esc(t.id)}"><td>${fmt.dt(t.ngay)}</td><td><b>${esc(t.ten_kh)}</b></td><td>${esc(t.sdt)}</td><td>${staff(t.nhan_vien)}</td><td>${badge(t.ket_qua)}</td><td class="num">${esc(t.thoi_luong_phut)}</td><td>${fmt.dt(t.hen_goi_lai)}</td><td style="white-space:normal;max-width:320px">${esc(t.ghi_chu)}</td></tr>`).join('')}
        </tbody></table>${logRows.length ? '' : '<div class="empty">Chưa có cuộc gọi trong ngày đã chọn.</div>'}</div>`;
    },
    callPanel(k, s) {
      const history = D().Telesale.filter(t => t.khach_hang_id === k.id).sort((a, b) => toDate(b.ngay) - toDate(a.ngay));
      return `<div class="between"><div class="detail-head">${avatar(k.ten, 'lg')}<div><h2>${esc(k.ten)}</h2><div class="muted small">${esc(k.nguoi_lien_he)} · ${esc(k.tinh)} · NVKD ${esc(k.nvkd)}</div></div></div>
          ${k.sdt ? `<a class="btn btn-primary" href="tel:${esc(k.sdt)}">${icon('phone', 15)} ${esc(k.sdt)}</a>` : '<span class="badge b-orange">Chưa có SĐT</span>'}</div>
        <div class="section-title">Kết quả cuộc gọi</div>
        <div class="result-btns">${OPT.ketQua.map(r => `<button class="btn btn-sm ${s.kq === r ? 'on' : ''}" data-act="kq" data-v="${esc(r)}">${esc(r)}</button>`).join('')}</div>
        <div class="form-grid mt">
          <div class="field"><label>Thời lượng (phút)</label><input class="input" type="number" id="c-min" min="0"></div>
          <div class="field"><label>Hẹn gọi lại</label><input class="input" type="datetime-local" id="c-cb"></div>
          <div class="field full"><label>Ghi chú</label><textarea class="input" id="c-note" placeholder="Nhu cầu, phản hồi, thông tin bổ sung…"></textarea></div>
        </div>
        <div class="row mt" style="justify-content:flex-end"><button class="btn" data-act="open-kh" data-id="${esc(k.id)}">Xem hồ sơ</button><button class="btn btn-dark" data-act="save-call" data-id="${esc(k.id)}">Lưu cuộc gọi</button></div>
        <div class="section-title">Lịch sử gọi (${history.length})</div>
        ${history.slice(0, 5).map(t => `<div class="mini-card"><div class="t"><span>${badge(t.ket_qua)}</span><span class="small muted">${fmt.dt(t.ngay)} · ${esc(t.nhan_vien)}</span></div>${t.ghi_chu ? `<div class="s">${esc(t.ghi_chu)}</div>` : ''}</div>`).join('') || '<div class="muted small">Chưa gọi lần nào.</div>'}`;
    },
    quickForm(khId) {
      const kh = khId && Store.get('KhachHang', khId);
      openForm('Telesale', null, {
        title: 'Ghi cuộc gọi',
        defaults: { ngay: UI.nowLocal(), nhan_vien: App.currentUser(), khach_hang_id: khId || '', ten_kh: kh ? kh.ten : '', sdt: kh ? kh.sdt : '' },
        beforeSave(d) { if (d.khach_hang_id && !d.sdt) d.sdt = (Store.get('KhachHang', d.khach_hang_id) || {}).sdt || ''; },
        onSaved(row) { if (row.khach_hang_id) Store.log('Cuộc gọi', 'KhachHang', row.khach_hang_id, `Gọi điện: ${row.ket_qua}${row.ghi_chu ? ' — ' + row.ghi_chu : ''}`); },
      });
    },
    actions: {
      tab(ds) { App.st('telesale', {}).tab = ds.tab; App.render(); },
      pick(ds) { if (!ds.id) return; Object.assign(App.st('telesale', {}), { sel: ds.id, kq: '' }); App.render(); },
      kq(ds) { App.st('telesale', {}).kq = ds.v; document.querySelectorAll('[data-act="kq"]').forEach(b => b.classList.toggle('on', b.dataset.v === ds.v)); },
      'open-kh'(ds) { App.st('khach-hang', {}).sel = ds.id; location.hash = '#/khach-hang'; },
      'new-call'() { Telesale.quickForm(App.st('telesale', {}).sel); },
      'edit-call'(ds) { openForm('Telesale', Store.get('Telesale', ds.id)); },
      async 'save-call'(ds) {
        const s = App.st('telesale', {});
        if (!s.kq) return toast('Chọn kết quả cuộc gọi', true);
        const k = Store.get('KhachHang', ds.id);
        const row = {
          ngay: UI.nowLocal(), nhan_vien: App.currentUser(), khach_hang_id: k.id, ten_kh: k.ten, sdt: k.sdt, ket_qua: s.kq,
          thoi_luong_phut: num(document.getElementById('c-min').value), hen_goi_lai: document.getElementById('c-cb').value, ghi_chu: document.getElementById('c-note').value.trim(),
        };
        try {
          await Store.create('Telesale', row);
          Store.log('Cuộc gọi', 'KhachHang', k.id, `Gọi điện: ${row.ket_qua}${row.ghi_chu ? ' — ' + row.ghi_chu : ''}`, row.nhan_vien);
          s.kq = '';
          toast('Đã lưu cuộc gọi');
          if (['Hẹn gặp', 'Chốt đơn'].includes(row.ket_qua) && confirm('Tạo cơ hội bán hàng cho khách này?')) Pipeline.actions.new({ khach_hang_id: k.id, ten: 'Cơ hội từ Telesale', giai_doan: row.ket_qua === 'Chốt đơn' ? Stage.won() : (OPT.giaiDoan[1] || Stage.first()), nvkd: k.nvkd });
          App.render();
        } catch (err) { toast('Lỗi: ' + err.message, true); }
      },
    },
  };

  /* ========================================================= */
  /* THU THẬP THỊ TRƯỜNG                                        */
  /* ========================================================= */
  const Market = {
    render() {
      const s = App.st('thi-truong', { loai: '', tinh: '', nvkd: '', q: '' });
      const all = D().ThiTruong;
      const rows = all.filter(t => (!s.loai || t.loai_thong_tin === s.loai) && (!s.tinh || t.tinh === s.tinh) && (!s.nvkd || t.nvkd === s.nvkd) &&
        search(s.q, t.noi_dung, t.doi_thu, t.san_pham, t.khu_vuc)).sort((a, b) => toDate(b.ngay) - toDate(a.ngay));
      const d30 = all.filter(t => toDate(t.ngay) >= Date.now() - 30 * 864e5);
      return head('Thị trường', 'Thu thập thị trường', 'Thông tin đối thủ, giá bán, nhu cầu, khách hàng mới do NVKD ghi nhận',
        `<button class="btn" data-act="export">Xuất CSV</button><button class="btn btn-primary" data-act="new">${icon('plus', 15)} Ghi nhận thông tin</button>`) +
        `<div class="kpis">${kpi('Tin 30 ngày', d30.length, `${d30.filter(t => t.muc_do === 'Cao').length} quan trọng`)}
          ${['Đối thủ', 'Giá bán', 'Khách hàng mới', 'Nhu cầu thị trường'].map(l => kpi(l, d30.filter(t => t.loai_thong_tin === l).length, '30 ngày', '', 'f-' + OPT.loaiTT.indexOf(l))).join('')}</div>
        <div class="filters">
          <div class="field search"><label>Tìm kiếm</label><input class="input" data-filter="q" value="${esc(s.q)}" placeholder="Nội dung, đối thủ, sản phẩm…"></div>
          ${selectHtml('loai', 'Loại thông tin', OPT.loaiTT, s.loai)}
          ${selectHtml('tinh', 'Tỉnh/TP', uniq(all.map(t => t.tinh)), s.tinh)}
          ${selectHtml('nvkd', 'Người thu thập', uniq(all.map(t => t.nvkd)), s.nvkd)}
        </div>
        <div class="grid-3">
          <div class="card">${rows.map(t => `<div class="feed-item" data-act="edit" data-id="${esc(t.id)}" style="cursor:pointer">
            <div class="top">${badge(t.loai_thong_tin)} ${t.muc_do ? badge(t.muc_do) : ''} <b>${esc(t.tinh)}</b>${t.khu_vuc ? ' · ' + esc(t.khu_vuc) : ''}</div>
            <div class="body">${esc(t.noi_dung)}</div>
            <div class="foot"><span>${staff(t.nvkd)}</span><span>${fmt.date(t.ngay)}</span>${t.doi_thu ? `<span>Đối thủ: <b>${esc(t.doi_thu)}</b></span>` : ''}${t.san_pham ? `<span>SP: ${esc(t.san_pham)}</span>` : ''}${t.gia ? `<span>Giá: <b>${fmt.money(t.gia)}</b></span>` : ''}${t.link_anh ? `<a href="${esc(t.link_anh)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">Ảnh</a>` : ''}</div>
          </div>`).join('') || '<div class="empty">Chưa có thông tin phù hợp.</div>'}</div>
          <div style="display:flex;flex-direction:column;gap:14px">
            <div class="card"><div class="card-head"><h3>Theo tỉnh/TP (30 ngày)</h3></div><div class="card-body">${bars(uniq(d30.map(t => t.tinh)).map(p => ({ label: p, value: d30.filter(t => t.tinh === p).length })).sort((a, b) => b.value - a.value).slice(0, 8), v => v + ' tin')}</div></div>
            <div class="card"><div class="card-head"><h3>Theo người thu thập (30 ngày)</h3></div><div class="card-body">${bars(uniq(d30.map(t => t.nvkd)).map(p => ({ label: p, value: d30.filter(t => t.nvkd === p).length, color: 'var(--accent)' })).sort((a, b) => b.value - a.value), v => v + ' tin')}</div></div>
          </div>
        </div>`;
    },
    actions: {
      new() { openForm('ThiTruong', null, { defaults: { ngay: today(), nvkd: App.currentUser(), muc_do: 'Trung bình' } }); },
      edit(ds) { openForm('ThiTruong', Store.get('ThiTruong', ds.id)); },
      export() { exportCsv('thi-truong.csv', ENTITIES.ThiTruong.fields, D().ThiTruong); },
      ...Object.fromEntries(OPT.loaiTT.map((l, i) => ['f-' + i, () => { App.st('thi-truong', {}).loai = l; App.render(); }])),
    },
  };

  /* ========================================================= */
  /* KẾ HOẠCH THỊ TRƯỜNG                                        */
  /* ========================================================= */
  const Plan = {
    split: v => String(v || '').split(/\s*;\s*/).filter(Boolean),
    when(p) {
      if (!p.tu_ngay) return '—';
      const a = fmt.date(p.tu_ngay), b = p.den_ngay ? fmt.date(p.den_ngay) : '';
      return `${a}${b && b !== a ? ' → ' + b : ''}${p.so_ngay ? `<div class="muted">${esc(p.so_ngay)} ngày</div>` : ''}`;
    },
    titleOf: p => p.tieu_de || ('Kế hoạch ' + (p.tu_ngay ? fmt.date(p.tu_ngay) : p.thang) + (p.nvkd ? ' · ' + p.nvkd : '')),
    render() {
      const s = App.st('ke-hoach', { thang: '', nvkd: '', tt: '', sel: '' });
      const all = D().KeHoach.filter(p => (!s.thang || String(p.thang).slice(0, 7) === s.thang) && (!s.nvkd || p.nvkd === s.nvkd));
      const rows = all.filter(p => !s.tt || p.trang_thai === s.tt)
        .sort((a, b) => String(b.tu_ngay || b.thang).localeCompare(String(a.tu_ngay || a.thang)));
      const cnt = st => all.filter(p => p.trang_thai === st).length;
      const cur = rows.find(p => String(p.id) === String(s.sel)) || null;
      const kpiBox = (label, value) => `<div class="plan-kpi"><span>${label}</span><b>${value}</b></div>`;
      const files = p => UI.parseFiles(p.tep_dinh_kem).map(f => `<a class="file-chip" href="${esc(f.url)}" target="_blank" rel="noopener" ${/^data:/.test(f.url) ? `download="${esc(f.name)}"` : ''}>📎 ${esc(f.name)}</a>`).join(' ');
      const detail = p => {
        const khs = this.split(p.khach_hang_du_kien), ts = this.split(p.tinh);
        return `<div class="plan-card plan-detail"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><h3 style="margin:0">Chi tiết kế hoạch · ${esc(this.titleOf(p))}</h3><button class="btn btn-sm" data-act="edit" data-id="${esc(p.id)}">Xem / sửa</button></div>
          <div class="plan-kpis" style="margin-top:12px">
            ${kpiBox('Số ngày dự kiến', p.so_ngay ? esc(p.so_ngay) + ' ngày' : '—')}
            ${kpiBox('Khách hàng dự kiến', khs.length)}
            <div class="plan-kpi"><span>Tỉnh / TP</span><b class="sm">${esc(ts.join(', ')) || '—'}</b></div>
            <div class="plan-kpi"><span>Trạng thái</span><b class="sm">${badge(p.trang_thai)}</b></div>
          </div>
          <dl>
            <dt>Mục tiêu chuyến đi</dt><dd>${this.split(p.muc_tieu_chuyen_di).map(x => `<span class="badge">${esc(x)}</span>`).join(' ') || '—'}</dd>
            <dt>Người đề xuất</dt><dd>${esc(p.nvkd) || '—'}</dd>
            <dt>Cùng đi</dt><dd>${esc(this.split(p.nguoi_tham_gia).join(', ')) || '—'}</dd>
            <dt>Khách hàng dự kiến</dt><dd>${esc(khs.join('; ')) || '—'}</dd>
            <dt>File đính kèm</dt><dd>${files(p) || '—'}</dd>
            ${p.hoat_dong ? `<dt>Hoạt động dự kiến</dt><dd>${esc(p.hoat_dong)}</dd>` : ''}${p.ghi_chu ? `<dt>Ghi chú</dt><dd>${esc(p.ghi_chu)}</dd>` : ''}
          </dl></div>`;
      };
      return head('Thị trường', 'Kế hoạch thị trường', 'Kế hoạch đi thị trường theo từng chuyến: thời gian, tỉnh, khách hàng, mục tiêu',
        `<button class="btn" data-act="copy">Sao chép từ tháng trước</button>`) +
        `<div class="plan-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px"><h3 style="margin:0">Kế hoạch thị trường</h3><button class="btn btn-primary" data-act="new">${icon('plus', 15)} Tạo kế hoạch</button></div>
          <div class="filters"><div class="field"><label>Tháng</label><select class="input" data-filter="thang"><option value="">Tất cả các tháng</option>${UI.monthOptions(s.thang)}</select></div>
            ${selectHtml('nvkd', 'NV đề xuất', salesNames(), s.nvkd)}${selectHtml('tt', 'Trạng thái', OPT.trangThaiKeHoach, s.tt)}</div>
          <div class="plan-kpis">${kpiBox('Tổng kế hoạch', all.length)}${kpiBox('Đang đề xuất', cnt('Đang đề xuất'))}${kpiBox('Đã duyệt', cnt('Đã duyệt'))}${kpiBox('Đang thực hiện', cnt('Đang thực hiện'))}${kpiBox('Hoàn thành', cnt('Hoàn thành'))}</div>
          <div class="table-wrap"><table class="plan-table"><thead><tr><th>Kế hoạch</th><th>Thời gian</th><th>Mục tiêu</th><th>Người lập</th><th>Trạng thái</th></tr></thead><tbody>
            ${rows.map(p => `<tr data-act="pick" data-id="${esc(p.id)}" class="${cur && cur.id === p.id ? 'sel' : ''}">
              <td><div class="name">${esc(this.titleOf(p))}</div><div class="small muted">${esc(this.split(p.tinh).join(', '))}${p.khach_hang_du_kien ? ' · ' + this.split(p.khach_hang_du_kien).length + ' KH' : ''}</div></td>
              <td class="small">${this.when(p)}</td>
              <td>${this.split(p.muc_tieu_chuyen_di).map(x => `<span class="badge">${esc(x)}</span>`).join(' ') || '<span class="muted">—</span>'}</td>
              <td>${staff(p.nvkd)}${p.nguoi_tham_gia ? `<div class="small muted">+ ${esc(this.split(p.nguoi_tham_gia).join(', '))}</div>` : ''}</td>
              <td>${badge(p.trang_thai)}</td></tr>`).join('')}
          </tbody></table>${rows.length ? '' : '<div class="empty">Chưa có kế hoạch nào. Bấm "Tạo kế hoạch" để lập chuyến đi thị trường.</div>'}</div></div>
        ${cur ? detail(cur) : (rows.length ? '<p class="small muted">Bấm vào một kế hoạch để xem chi tiết.</p>' : '')}`;
    },
    actions: {
      new() {
        const today = new Date().toISOString().slice(0, 10);
        openForm('KeHoach', null, { defaults: { thang: today.slice(0, 7), tu_ngay: today, den_ngay: today, nvkd: App.currentUser(), trang_thai: 'Đang đề xuất' } });
      },
      pick(ds) { const s = App.st('ke-hoach', {}); s.sel = s.sel === ds.id ? '' : ds.id; App.render(); },
      edit(ds) { openForm('KeHoach', Store.get('KeHoach', ds.id)); },
      async copy() {
        const s = App.st('ke-hoach', {});
        if (!s.thang) return toast('Chọn một tháng cụ thể ở bộ lọc "Tháng" để sao chép kế hoạch của tháng trước sang tháng đó', true);
        const [y, mo] = s.thang.split('-').map(Number);
        const prev = new Date(y, mo - 2, 1); const pm = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
        const src = D().KeHoach.filter(p => String(p.thang).slice(0, 7) === pm);
        if (!src.length) return toast(`Tháng ${pm} không có kế hoạch để sao chép`, true);
        if (!confirm(`Sao chép ${src.length} kế hoạch từ ${pm} sang ${s.thang}? (ngày đi đặt mùng 1, bạn sửa lại sau)`)) return;
        try {
          for (const p of src) await Store.create('KeHoach', { thang: s.thang, tu_ngay: s.thang + '-01', den_ngay: s.thang + '-01', so_ngay: 1, muc_tieu_chuyen_di: p.muc_tieu_chuyen_di, khach_hang_du_kien: p.khach_hang_du_kien, nguoi_tham_gia: p.nguoi_tham_gia, nvkd: p.nvkd, tinh: p.tinh, khu_vuc: p.khu_vuc, hoat_dong: p.hoat_dong, trang_thai: 'Đang đề xuất' });
          toast('Đã sao chép'); App.render();
        } catch (err) { toast('Lỗi: ' + err.message, true); }
      },
    },
  };

  /* ========================================================= */
  /* MỤC TIÊU SẢN LƯỢNG - tấn (theo khách hàng, có phân quyền) */
  /* Quyền thật được kiểm tra ở Apps Script; phần dưới chỉ để   */
  /* hiển thị đúng danh sách cho người đang dùng.               */
  /* ========================================================= */
  const same = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();
  function realStaff() {
    const list = D().NhanVien.filter(n => n.trang_thai !== 'Nghỉ việc');
    if (Store.me) return list.find(n => same(n.email, Store.me.email)) || null;
    return list.find(n => n.ten === App.realUser()) || null;
  }
  function previewStaff() {
    const p = App.preview;
    const list = D().NhanVien.filter(n => n.trang_thai !== 'Nghỉ việc' && same(n.vai_tro, p.role));
    return list.find(n => String(n.id) === String(p.staffId)) || list[0] || { id: 'preview', ten: '(xem thử) ' + p.role, vai_tro: p.role, nhom_kd: '', email: '' };
  }
  /* Nhân viên đang thao tác (hoặc nhân viên được Admin chọn xem thử) */
  function myStaff() { return App.preview ? previewStaff() : realStaff(); }
  /* Chỉ Admin thật (hoặc chế độ demo) được xem thử theo vai trò */
  const canPreview = () => {
    if (Store.mode === 'demo') return true;
    const r = realStaff();
    return !!r && String(r.vai_tro || '').trim().toLowerCase() === 'admin';
  };
  function previewBox() {
    const roles = uniq([...OPT.vaiTro, ...D().NhanVien.map(n => String(n.vai_tro || '').trim())]).filter(r => r && r.toLowerCase() !== 'admin');
    const p = App.preview;
    const staffList = p ? D().NhanVien.filter(n => n.trang_thai !== 'Nghỉ việc' && same(n.vai_tro, p.role)) : [];
    return `<div class="preview-box ${p ? 'on' : ''}"><label>Xem thử theo vai trò</label>
      <select class="input" data-act="pv-role"><option value="">Admin (bản thân)</option>${roles.map(r => `<option ${p && p.role === r ? 'selected' : ''}>${esc(r)}</option>`).join('')}</select>
      ${p && staffList.length ? `<select class="input" data-act="pv-staff">${staffList.map(n => `<option value="${esc(n.id)}" ${String(n.id) === String(p.staffId) ? 'selected' : ''}>${esc(n.ten)}${n.nhom_kd ? ' · ' + esc(n.nhom_kd) : ''}</option>`).join('')}</select>` : ''}
      ${p ? '<div class="small muted" style="margin-top:4px">Chỉ xem: thao tác lưu bị khóa.</div>' : ''}</div>`;
  }
  function previewBanner() {
    const me = myStaff() || {};
    return `<div class="preview-banner">Đang xem thử với vai trò <b>${esc(App.preview.role)}</b>${me.ten ? ` — <b>${esc(me.ten)}</b>${me.nhom_kd ? ` (${esc(me.nhom_kd)})` : ''}` : ''}. Bạn thấy đúng những gì họ thấy; thao tác lưu bị khóa.
      <button class="btn btn-sm" data-act="pv-exit">Thoát xem thử</button></div>`;
  }
  /* Tự chẩn đoán vì sao dữ liệu không hiện: Apps Script chưa cập nhật, hoặc tab trong Sheet sai tên cột */
  const REQUIRED_COLS = { SKU: ['ma_sku', 'ten_sku', 'nhom'], MucTieuSKU: ['nam', 'ma_kh', 'ma_sku'], MucTieu: ['nam', 'ma_kh'], KhachHang: ['ma_kh', 'ten', 'nvkd'] };
  function dataIssues(tables) {
    if (Store.mode !== 'live') return '';
    const out = [];
    const miss = (Store.missing || []).filter(t => tables.includes(t));
    if (miss.length) out.push(`Máy chủ Apps Script đang chạy <b>bản Code.gs cũ</b> nên chưa đọc được bảng <b>${miss.join(', ')}</b>. Cách sửa: dán Code.gs mới → <b>Deploy → Manage deployments → ✏️ → Version: New version → Deploy</b> (không chọn "New deployment"), rồi bấm Tải lại.`);
    tables.forEach(t => {
      const rows = D()[t] || [], need = REQUIRED_COLS[t];
      if (!need || !rows.length) return;
      const lack = need.filter(c => !(c in rows[0]));
      if (lack.length) out.push(`Tab <b>${t}</b> trong Google Sheet thiếu cột <b>${lack.join(', ')}</b> ở dòng 1 (có thể đang dùng tên cột khác như "Mã SKU"). Tên cột phải viết đúng như mẫu: ${need.map(c => `<code>${c}</code>`).join(', ')}.`);
    });
    // Dòng mục tiêu SKU có nhưng không hiện trong popup: sai năm, hoặc mã KH không khớp
    if (tables.includes('MucTieuSKU') && !miss.includes('MucTieuSKU')) {
      const nam = String(App.st('muc-tieu', {}).nam || new Date().getFullYear() + 1);
      const T = D().MucTieuSKU || [];
      // Mục tiêu theo SKU là tùy chọn: không báo lỗi khi chưa có dòng nào trong tab MucTieuSKU
      const other = {};
      T.forEach(x => { const y = String(x.nam || '').trim(); if (y !== nam && y !== String(Number(nam) - 1)) other[y || '(trống)'] = (other[y || '(trống)'] || 0) + 1; });
      Object.keys(other).forEach(y => out.push(`${other[y]} dòng SKU có cột <code>nam</code> = <b>${esc(y)}</b>, trong khi trang đang xem <b>năm mục tiêu ${nam}</b> nên không hiện. Cột <code>nam</code> là năm MỤC TIÊU: sản lượng 2026 thì ghi <code>nam</code> = <b>${Number(new Date().getFullYear()) + 1}</b>, số tấn 2026 để ở cột <code>sl_nam_truoc</code>.${/^\d{4}$/.test(y) ? ` (Hoặc chọn "Năm ${esc(y)}" ở bộ lọc Năm mục tiêu.)` : ''}`));
      const kh = D().KhachHang;
      const lost = T.filter(x => !kh.some(k => String(k.id) === String(x.khach_hang_id) || (x.ma_kh && same(k.ma_kh, x.ma_kh))));
      if (lost.length) out.push(`${lost.length} dòng SKU có mã KH không khớp khách hàng nào (vd: ${lost.slice(0, 3).map(x => `<code>${esc(x.ma_kh || '(trống)')}</code>`).join(', ')}). Mã trong tab MucTieuSKU phải trùng cột <code>ma_kh</code> của tab KhachHang.`);
    }
    return out.length ? `<div class="data-warn"><b>Dữ liệu chưa hiển thị đầy đủ</b><ul>${out.map(x => `<li>${x}</li>`).join('')}</ul></div>` : '';
  }
  const isManager = me => !!me && (same(me.vai_tro, 'Quản lý') || same(me.vai_tro, 'Admin'));   // Admin = toàn quyền
  const isLeader = me => !!me && same(me.vai_tro, 'Trưởng nhóm');
  /* SA: xem được toàn bộ thông tin của các NVKD chọn ở "NVKD phụ trách" (trang Nhân viên) */
  const isSA = me => !!me && same(me.vai_tro, 'SA');
  const saList = me => isSA(me) ? String(me.nvkd_phu_trach || '').split(/[,;\n|]+/).map(s => s.trim().toLowerCase()).filter(Boolean) : [];
  const saCovers = (me, owner) => { owner = String(owner || '').trim().toLowerCase(); return !!owner && saList(me).includes(owner); };
  /* Nhật ký, Nhân viên, Dữ liệu trùng, Phân quyền: chỉ Admin (chế độ demo chưa chọn nhân viên cũng coi là Admin) */
  const isAdminUser = () => {
    const me = myStaff();
    if (!me) return Store.mode === 'demo' && !App.preview;
    return same(me.vai_tro, 'Admin');
  };
  const canSeeKh = (me, k) => !!me && (isManager(me) || same(k.nvkd, me.ten) || saCovers(me, k.nvkd) || (isLeader(me) && !!me.nhom_kd && same(k.nhom_kd, me.nhom_kd)));

  const MT_GROUPS = [['mau', 'Mạ màu', 'sl_ma_mau', 'mt_ma_mau'], ['kem', 'Mạ kẽm + Mạ lạnh', 'sl_kem_lanh', 'mt_kem_lanh'], ['nong', 'Cán nóng', 'sl_can_nong', 'mt_can_nong']];
  const MT_KEYS = MT_GROUPS.map(g => g[3]), SL_KEYS = MT_GROUPS.map(g => g[2]);
  const sumKeys = (o, keys) => keys.reduce((a, k) => a + num(o && o[k]), 0);
  const DV = OPT.dvSanLuong || 'tấn';
  const fmtDS = v => num(v).toLocaleString('vi-VN', { maximumFractionDigits: 2 }) + ' ' + DV;
  const qtyInput = v => (v === '' || v == null ? '' : num(v).toLocaleString('vi-VN', { maximumFractionDigits: 3 }));
  /* Nhóm SKU → 'mau' | 'kem'; SKU chưa có nhóm (chưa có trong danh mục) → '' (không cộng vào nhóm nào) */
  const groupOf = nhom => (!String(nhom || '').trim() ? '' : /màu/i.test(String(nhom)) ? 'mau' : /nóng/i.test(String(nhom)) ? 'nong' : 'kem');
  const growth = (mt, ds) => {
    mt = num(mt); ds = num(ds);
    if (!mt) return '<span class="muted">—</span>';
    if (!ds) return '<span class="badge b-blue">Mới</span>';
    const p = Math.round((mt / ds - 1) * 100);
    return `<span class="growth ${p >= 0 ? 'up' : 'down'}">${p >= 0 ? '+' : ''}${p}%</span>`;
  };
  /* Các dòng mục tiêu SKU của 1 KH trong năm (khớp theo id hoặc mã KH) */
  /* SKU của 1 KH cho năm mục tiêu `nam`:
     - dòng có nam = năm mục tiêu (SL năm trước + MT);
     - dòng dán với nam = năm trước (vd 2026) chỉ có sản lượng, chưa có MT → coi là SL năm trước của SKU đó. */
  const mtOf = x => num(x.mt) + num(x.mt_dat);   // mục tiêu SKU = hàng tồn + hàng đặt
  const skuRowsOf = (k, nam) => {
    const mine = x => String(x.khach_hang_id) === String(k.id) || (x.ma_kh && same(x.ma_kh, k.ma_kh));
    const prevY = String(Number(nam) - 1);
    const all = D().MucTieuSKU.filter(mine);
    const cur = all.filter(x => String(x.nam).trim() === String(nam));
    const prev = all.filter(x => String(x.nam).trim() === prevY && num(x.sl_nam_truoc) > 0 && !mtOf(x));
    // Mỗi SKU chỉ 1 dòng: khóa = mã SKU (dòng dán tay chỉ có tên thì dùng tên); ưu tiên dòng năm mục tiêu có MT
    const key = x => String(x.ma_sku || x.ten_sku || '').trim().toLowerCase();
    const out = new Map();
    cur.slice().sort((a, b) => mtOf(b) - mtOf(a)).forEach(c => { if (!out.has(key(c))) out.set(key(c), { ...c }); });
    prev.forEach(p => {
      const c = out.get(key(p));
      if (!c) out.set(key(p), { ...p, nam: String(nam), mt: '' });
      else if (!num(c.sl_nam_truoc)) c.sl_nam_truoc = p.sl_nam_truoc;
    });
    return [...out.values()];
  };

  /* Ô "Khách hàng" có danh sách gợi ý: gõ ký tự → hiện danh sách khách hàng lọc theo; bấm chọn (hoặc Enter) để lọc bảng; xóa chữ để bỏ lọc */
  const khComboHtml = s => `<div class="field search kh-combo"><label>Khách hàng</label><input class="input" id="kh-combo" autocomplete="off" value="${esc(s.q)}" placeholder="Tên, mã KH…"><div class="sku-menu" id="kh-menu" hidden></div></div>`;
  function bindKhCombo(route, getCustomers) {
    const inp = document.getElementById('kh-combo'), menu = document.getElementById('kh-menu');
    if (!inp || !menu) return;
    const s = App.st(route);
    const fold = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();
    let list = [], idx = 0;
    const apply = v => { s.q = v; App.render(); };
    const draw = () => {
      const q = fold(inp.value);
      if (!q) { menu.hidden = true; return; }
      list = getCustomers().filter(k => fold(k.ten + ' ' + k.ma_kh).includes(q)).sort((a, b) => String(a.ten).localeCompare(b.ten, 'vi')).slice(0, 40);
      idx = Math.min(idx, Math.max(0, list.length - 1));
      menu.innerHTML = list.length ? list.map((k, i) => `<div class="sku-opt ${i === idx ? 'on' : ''}" data-kh="${i}"><b>${esc(k.ten)}</b><span class="t">${esc(k.ma_kh)}${k.nvkd ? ' · ' + esc(k.nvkd) : ''}</span></div>`).join('')
        : `<div class="sku-opt empty">Không có khách hàng nào khớp "${esc(inp.value.trim())}".</div>`;
      menu.hidden = false;
    };
    inp.addEventListener('input', () => { idx = 0; if (!inp.value.trim()) { menu.hidden = true; if (s.q) apply(''); return; } draw(); });
    inp.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (menu.hidden) return draw(); idx = Math.max(0, Math.min(list.length - 1, idx + (e.key === 'ArrowDown' ? 1 : -1))); return draw(); }
      if (e.key === 'Escape') { menu.hidden = true; return; }
      if (e.key === 'Enter') { e.preventDefault(); apply(!menu.hidden && list[idx] ? list[idx].ten : inp.value.trim()); }
    });
    menu.addEventListener('mousedown', e => { const o = e.target.closest('[data-kh]'); if (o) { e.preventDefault(); apply(list[Number(o.dataset.kh)].ten); } });
    inp.addEventListener('blur', () => setTimeout(() => { menu.hidden = true; }, 150));
  }

  const Targets = {
    st() {
      const s = App.st('muc-tieu', { nam: String(new Date().getFullYear() + 1), nvkd: '', q: '', loc: '', edits: {}, collapsed: {} });
      if (s.editsNam !== s.nam) { s.edits = {}; s.editsNam = s.nam; }
      return s;
    },
    isClosed(name) {
      const s = this.st();
      if (s.nvkd || s.q) return false;                       // đã chọn NVKD / đang tìm → mở sẵn
      if (String(name).startsWith('t:')) return !!s.collapsed[name];   // cấp tỉnh: mặc định mở
      return this._fold ? !(s.expanded || {})[name] : !!s.collapsed[name];
    },
    dirtyCount() { const s = App.ui['muc-tieu']; return s ? Object.keys(s.edits || {}).length : 0; },
    /* Giá trị 1 ô. MT nhóm = tổng MT theo SKU nếu KH đã đặt mục tiêu SKU cho nhóm đó; còn lại ưu tiên số đang sửa */
    val(r, key) {
      const g = MT_GROUPS.find(x => x[3] === key);
      if (g && r.skuMt[g[0]] !== null) return r.skuMt[g[0]];
      const e = this.st().edits[r.k.id];
      return e && e[key] !== undefined ? UI.parseQty(e[key]) : num(r.t && r.t[key]);
    },
    rows(me) {
      const s = this.st();
      const T = D().MucTieu;
      return D().KhachHang.filter(k => canSeeKh(me, k) && (!s.nvkd || k.nvkd === s.nvkd) && search(s.q, k.ten, k.ma_kh))
        .map(k => {
          const skus = skuRowsOf(k, s.nam);
          const skuMt = Object.fromEntries(MT_GROUPS.map(g => [g[0], null]));
          skus.forEach(x => { const g = groupOf(x.nhom_sp); if (g && mtOf(x) > 0) skuMt[g] = (skuMt[g] || 0) + mtOf(x); });
          return { k, skus, skuMt, nReg: skus.filter(x => mtOf(x) > 0).length, skuTotal: skus.reduce((a, x) => a + mtOf(x), 0),
            t: T.find(t => String(t.nam) === s.nam && (String(t.khach_hang_id) === String(k.id) || (t.ma_kh && same(t.ma_kh, k.ma_kh)))) || null };
        })
        .filter(r => { const has = MT_KEYS.some(k => this.val(r, k)); return !s.loc || (s.loc === 'chua' ? !has : has); })
        .sort((a, b) => sumKeys(b.t, SL_KEYS) - sumKeys(a.t, SL_KEYS) || String(a.k.ten).localeCompare(b.k.ten, 'vi'));
    },
    render() {
      const s = this.st();
      const me = myStaff();
      const nam = Number(s.nam), prev = nam - 1;
      const head0 = head('Bán hàng', `Mục tiêu sản lượng ${nam}`, '',
        `<button class="btn" data-act="export">Xuất CSV</button><button class="btn" data-act="export-sku">CSV theo SKU</button><button class="btn btn-primary" data-act="save" id="mt-save" ${this.dirtyCount() ? '' : 'disabled'}>Lưu mục tiêu${this.dirtyCount() ? ` (${this.dirtyCount()})` : ''}</button>`);
      this._rows = null;
      const warn = dataIssues(['MucTieu', 'KhachHang']);
      if (!me) return head0 + warn + `<div class="card"><div class="empty">Tài khoản ${Store.me ? `<b>${esc(Store.me.email)}</b>` : 'này'} chưa có trong danh sách <b>Nhân viên</b> nên chưa được giao khách hàng nào.<br>Liên hệ Quản lý để được thêm (đúng email, vai trò, nhóm KD).</div></div>`;

      const rows = this._rows = this.rows(me);
      const tree = this._tree = grpTree(rows);
      const canDs = isManager(me) && App.can('MucTieu', 'sua');
      const canMt = App.can('MucTieu', 'sua');
      this._fold = isManager(me);   // Admin / Quản lý: mặc định thu gọn theo NVKD, bấm NVKD mới mở danh sách
      const visible = D().KhachHang.filter(k => canSeeKh(me, k));
      const scope = isManager(me) ? `${esc(me.vai_tro)} — xem và nhập cho tất cả khách hàng, nhập được cả sản lượng năm trước.`
        : isLeader(me) ? `Trưởng nhóm — khách hàng của bạn và của ${esc(me.nhom_kd || 'nhóm')}.`
        : `Khách hàng do <b>${esc(me.ten)}</b> phụ trách.`;
      const years = [nam - 2, nam - 1, nam, nam + 1].filter((y, i, a) => a.indexOf(y) === i);
      const NCOL = 10;
      const cell = (r, key, editable) => {
        const g = MT_GROUPS.find(x => x[3] === key);
        if (g && r.skuMt[g[0]] !== null) return `<span class="sku-locked" data-act="sku" data-id="${esc(r.k.id)}" title="Tổng mục tiêu các SKU ${esc(g[1])}. Sửa trong Mục tiêu SKU."><b>${esc(fmtDS(r.skuMt[g[0]]))}</b><span class="tag">SKU</span></span>`;
        const e = s.edits[r.k.id];
        const raw = e && e[key] !== undefined ? e[key] : (r.t && r.t[key] !== '' && r.t[key] != null ? qtyInput(r.t[key]) : '');
        return editable
          ? `<input class="input cell ${e && e[key] !== undefined ? 'dirty' : ''}" data-id="${esc(r.k.id)}" data-k="${key}" inputmode="decimal" value="${esc(raw)}" placeholder="">`
          : `<span class="${raw ? '' : 'muted'}">${raw ? esc(fmtDS(num(r.t[key]))) : '—'}</span>`;
      };
      const skuCell = r => `<div class="sku-cell">
          ${r.skus.length ? `<button class="sku-chip ${r.nReg ? '' : 'empty'}" data-act="sku" data-id="${esc(r.k.id)}" title="Danh sách SKU của khách (SL năm trước + mục tiêu)">${r.skus.length} SKU${r.nReg ? `<span class="chip-extra"> · ${r.nReg} có MT</span>` : ''}</button>` : ''}
          <button class="btn btn-sm sku-add" data-act="sku-add" data-id="${esc(r.k.id)}" title="Thêm mục tiêu theo SKU">${icon('plus', 14)}</button></div>`;
      const mob = isNarrow();   // < 1240px: bố cục bấm tên khách mở chi tiết
      // KH thuộc Top (vd Top 10): nhập ngay trên bảng, lưu ở cột top_kh của bảng Mục tiêu theo từng năm
      const khNoteInput = (r, st, ph = 'vd: Top 10') => {
        const v = st.edits[r.k.id]?.top_kh ?? r.t?.top_kh ?? '';
        return canMt ? `<input class="input cell note kh-note-in ${st.edits[r.k.id]?.top_kh !== undefined ? 'dirty' : ''}" data-id="${esc(r.k.id)}" data-k="top_kh" list="top-list" value="${esc(v)}" placeholder="${esc(ph)}" title="Khách hàng thuộc Top bao nhiêu">` : `<span class="${v ? '' : 'muted'}">${esc(v) || '—'}</span>`;
      };
      const totalCells = (pfx) => `${MT_GROUPS.map(([g, , ds, mt]) => `<td class="num" id="${pfx}-${ds}"></td><td class="num" id="${pfx}-${mt}"></td><td class="num" id="${pfx}-g-${g}"></td>`).join('')}<td id="${pfx}-sku"></td><td class="num" id="${pfx}-skumt"></td><td class="num" id="${pfx}-all"></td><td></td><td></td>`;
      const custRow = r => `<tr data-row="${esc(r.k.id)}">
        <td><div class="name">${esc(r.k.ten)}</div><div class="meta muted small">${esc(r.k.ma_kh)}${r.k.tinh ? ' · ' + esc(r.k.tinh) : ''}</div></td>
        ${MT_GROUPS.map(([g, , ds, mt]) => `<td class="num">${cell(r, ds, canDs)}</td><td class="num">${cell(r, mt, canMt)}</td><td class="num" data-gid="${esc(r.k.id)}" data-g="${g}">${growth(this.val(r, mt), this.val(r, ds))}</td>`).join('')}
        <td>${skuCell(r)}</td>
        <td class="num">${r.nReg ? `<span class="sku-total" data-act="sku" data-id="${esc(r.k.id)}">${fmtDS(r.skuTotal)}</span>` : '<span class="muted">—</span>'}</td>
        <td class="num" data-gid="${esc(r.k.id)}" data-total><b>${fmtDS(MT_KEYS.reduce((a, k) => a + this.val(r, k), 0))}</b></td>
        <td>${khNoteInput(r, s)}</td>
        <td><input class="input cell note ${s.edits[r.k.id]?.ghi_chu !== undefined ? 'dirty' : ''}" data-id="${esc(r.k.id)}" data-k="ghi_chu" value="${esc(s.edits[r.k.id]?.ghi_chu ?? r.t?.ghi_chu ?? '')}" placeholder=""></td>
      </tr>`;

      return head0 + warn + `<div class="filters">
          <div class="field"><label>Năm</label><select class="input" data-filter="nam">${years.map(y => `<option value="${y}" ${String(y) === s.nam ? 'selected' : ''}>Năm ${y}</option>`).join('')}</select></div>
          ${khComboHtml(s)}
          ${isManager(me) || isLeader(me) || isSA(me) ? selectHtml('nvkd', 'NVKD', uniq(visible.map(k => k.nvkd)), s.nvkd) : ''}
          <div class="field"><label>Hiển thị</label><select class="input" data-filter="loc"><option value="">Tất cả</option><option value="chua" ${s.loc === 'chua' ? 'selected' : ''}>Chưa nhập mục tiêu</option><option value="co" ${s.loc === 'co' ? 'selected' : ''}>Đã nhập mục tiêu</option></select></div>
        </div>
        <div class="kpis kpis-target">${MT_GROUPS.map(([g, label]) => `<div class="kpi"><div class="label">${label} · ${nam}</div><div class="value" id="kpi-mt-${g}"></div><div class="hint" id="kpi-hint-${g}"></div></div>`).join('')}
          <div class="kpi"><div class="label">Tổng ${nam}</div><div class="value" id="kpi-mt-all"></div><div class="hint" id="kpi-hint-all"></div></div>
          <div class="kpi"><div class="label">Khách hàng đã nhập mục tiêu</div><div class="value" id="kpi-done"></div><div class="hint" id="kpi-done-hint"></div></div></div>
        <div class="table-wrap">${mob ? this.mobileTable(tree, cell, skuCell, nam, prev, canDs, khNoteInput) : `<table class="target-table"><thead>
          <tr><th rowspan="2">Khách hàng</th>${MT_GROUPS.map(([g, label]) => `<th colspan="3" class="grp grp-${g}">${label}</th>`).join('')}<th rowspan="2">Mục tiêu SKU</th><th rowspan="2" class="num">Tổng MT SKU</th><th rowspan="2" class="num">Tổng MT ${nam}</th><th rowspan="2">KH thuộc Top</th><th rowspan="2">Ghi chú</th></tr>
          <tr>${MT_GROUPS.map(([g]) => `<th class="num grp-${g}">SL ${prev}</th><th class="num grp-${g}">MT ${nam}</th><th class="num grp-${g}">±</th>`).join('')}</tr>
        </thead>
        ${tree.map((G, gi) => { const gClosed = this.isClosed(G.key); return `<tbody class="nv-group">
          <tr class="grp-row" data-act="toggle-nv" data-nv="${esc(G.key)}"><td><span class="chev ${gClosed ? 'closed' : ''}">${icon('chevron', 14)}</span><b>${esc(G.name)}</b><span class="muted small" style="margin-left:6px">${G.nvs.length} NVKD · ${G.rows.length} KH</span></td>${totalCells('gg' + gi)}</tr>
          ${gClosed ? '' : G.nvs.map((N, ni) => { const closed = this.isClosed(N.key); return `<tr class="nv-row" data-act="toggle-nv" data-nv="${esc(N.key)}"><td><span class="chev ${closed ? 'closed' : ''}">${icon('chevron', 14)}</span>${staff(N.name, false)}<span class="muted small" style="margin-left:6px">${N.rows.length} KH</span></td>${totalCells('gn' + gi + '_' + ni)}</tr>${closed ? '' : N.rows.map(custRow).join('')}`; }).join('')}</tbody>`; }).join('')}
        </table>
`}        ${rows.length ? '' : `<div class="empty">${visible.length ? 'Không có khách hàng phù hợp bộ lọc.' : 'Bạn chưa được giao khách hàng nào (cột "NVKD phụ trách" ở trang Khách hàng).'}</div>`}</div>
        <span hidden data-ncol="${NCOL}"></span><datalist id="top-list">${['Top 10', 'Top 20', 'Top 50', 'Top 100'].map(o => `<option value="${o}">`).join('')}</datalist>`;
    },
    /* Điện thoại: mỗi khách 1 dòng (tên + tổng MT); bấm tên → mở ô sản lượng + nhập mục tiêu ngay bên dưới */
    mobileTable(tree, cell, skuCell, nam, prev, canDs, khNoteInput) {
      const s = this.st();
      s.open = s.open || {};
      const mrow = r => { const open = !!s.open[r.k.id]; return `
            <tr class="m-row ${open ? 'open' : ''}" data-act="m-open" data-id="${esc(r.k.id)}">
              <td><div class="name"><span class="chev ${open ? '' : 'closed'}">${icon('chevron', 13)}</span>${esc(r.k.ten)}</div><div class="meta muted small">${esc(r.k.ma_kh)}${r.skus.length ? ` · ${r.skus.length} SKU${r.nReg ? ` (${r.nReg} có MT)` : ''}` : ''}</div></td>
              <td class="num" data-gid="${esc(r.k.id)}" data-total><b>${fmtDS(MT_KEYS.reduce((a, k) => a + this.val(r, k), 0))}</b></td>
            </tr>
            ${open ? `<tr class="m-detail"><td colspan="2">
              <div class="m-khnote"><span class="muted small">KH thuộc Top:</span> ${khNoteInput(r, s, 'vd: Top 10')}</div>
              ${MT_GROUPS.map(([g, label, ds, mt]) => `<div class="m-grp m-${g}"><div class="m-lbl">${label}</div>
                <div class="m-cells"><div><span>SL ${prev}</span>${cell(r, ds, canDs)}</div><div><span>MT ${nam}</span>${cell(r, mt, App.can('MucTieu', 'sua'))}</div><div><span>±</span><b data-gid="${esc(r.k.id)}" data-g="${g}">${growth(this.val(r, mt), this.val(r, ds))}</b></div></div></div>`).join('')}
              <div class="m-foot"><span class="muted small">Mục tiêu SKU</span>${skuCell(r)}${r.nReg ? `<span class="sku-total" data-act="sku" data-id="${esc(r.k.id)}">${fmtDS(r.skuTotal)}</span>` : ''}</div>
              <input class="input cell note ${s.edits[r.k.id]?.ghi_chu !== undefined ? 'dirty' : ''}" data-id="${esc(r.k.id)}" data-k="ghi_chu" value="${esc(s.edits[r.k.id]?.ghi_chu ?? r.t?.ghi_chu ?? '')}" placeholder="Ghi chú">
            </td></tr>` : ''}`; };
      return `<table class="target-table m-table"><thead><tr><th>Khách hàng</th><th class="num">Tổng MT ${nam}</th></tr></thead>
        ${tree.map((G, gi) => { const gClosed = this.isClosed(G.key); return `<tbody class="nv-group">
          <tr class="grp-row" data-act="toggle-nv" data-nv="${esc(G.key)}"><td><span class="chev ${gClosed ? 'closed' : ''}">${icon('chevron', 14)}</span><b>${esc(G.name)}</b><span class="muted small" style="margin-left:6px">${G.rows.length} KH</span></td><td class="num" id="gg${gi}-all"></td></tr>
          ${gClosed ? '' : G.nvs.map((N, ni) => { const closed = this.isClosed(N.key); return `<tr class="nv-row" data-act="toggle-nv" data-nv="${esc(N.key)}"><td><span class="chev ${closed ? 'closed' : ''}">${icon('chevron', 14)}</span>${staff(N.name, false)}<span class="muted small" style="margin-left:6px">${N.rows.length} KH</span></td><td class="num" id="gn${gi}_${ni}-all"></td></tr>${closed ? '' : N.rows.map(mrow).join('')}`; }).join('')}</tbody>`; }).join('')}
      </table>`;
    },
    mount() {
      if (!this._rows) return;
      bindKhCombo('muc-tieu', () => D().KhachHang.filter(k => canSeeKh(myStaff(), k)));
      this.refresh();
      document.querySelectorAll('.target-table input[data-k]').forEach(inp => {
        inp.addEventListener('input', () => {
          const s = this.st();
          if (/^(sl_|mt_)/.test(inp.dataset.k)) { const t = inp.value.trim(); inp.value = t === '' ? '' : UI.typeQty(t); }
          (s.edits[inp.dataset.id] = s.edits[inp.dataset.id] || {})[inp.dataset.k] = inp.value;
          inp.classList.add('dirty');
          this.refresh(inp.dataset.id);
        });
        inp.addEventListener('keydown', e => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          const all = [...document.querySelectorAll(`.target-table input[data-k="${inp.dataset.k}"]`)];
          const next = all[all.indexOf(inp) + 1];
          if (next) { next.focus(); next.select(); }
        });
      });
    },
    /* Cập nhật % tăng trưởng, tổng dòng, tổng theo NVKD, tổng chung, KPI mà không vẽ lại cả trang (giữ con trỏ khi đang gõ) */
    refresh(rowId) {
      const rows = this._rows || [];
      const $ = id => document.getElementById(id);
      const prev = Number(this.st().nam) - 1;
      if (rowId) {
        const r = rows.find(x => String(x.k.id) === String(rowId));
        if (r) document.querySelectorAll(`[data-gid="${CSS.escape(String(rowId))}"]`).forEach(el => {
          const g = MT_GROUPS.find(x => x[0] === el.dataset.g);
          if (g) el.innerHTML = growth(this.val(r, g[3]), this.val(r, g[2]));
          else if ('total' in el.dataset) el.innerHTML = `<b>${fmtDS(MT_KEYS.reduce((a, k) => a + this.val(r, k), 0))}</b>`;
        });
      }
      // % tăng trưởng chỉ so trên các KH đã nhập mục tiêu (tránh ra số âm khi mới nhập được vài KH)
      const totals = (list, pfx) => {
        const sum = (key, only) => list.reduce((a, r) => a + (!only || this.val(r, only) ? this.val(r, key) : 0), 0);
        const out = { all: 0, allDs: 0, allCmp: 0, g: {} };
        MT_GROUPS.forEach(([g, , ds, mt]) => {
          const d = sum(ds), m = sum(mt), c = sum(ds, mt);
          out.g[g] = { d, m, c }; out.all += m; out.allDs += d; out.allCmp += c;
          if ($(`${pfx}-${ds}`)) { $(`${pfx}-${ds}`).textContent = fmtDS(d); $(`${pfx}-${mt}`).textContent = fmtDS(m); $(`${pfx}-g-${g}`).innerHTML = growth(m, c); }
        });
        const nSku = list.reduce((a, r) => a + r.nReg, 0);
        if ($(`${pfx}-sku`)) $(`${pfx}-sku`).innerHTML = nSku ? `<span class="muted small">${nSku} SKU</span>` : '';
        const skuMt = list.reduce((a, r) => a + r.skuTotal, 0);
        if ($(`${pfx}-skumt`)) $(`${pfx}-skumt`).innerHTML = skuMt ? fmtDS(skuMt) : '<span class="muted">—</span>';
        if ($(`${pfx}-all`)) $(`${pfx}-all`).innerHTML = `<b>${fmtDS(out.all)}</b>`;
        return out;
      };
      (this._tree || []).forEach((G, gi) => { totals(G.rows, 'gg' + gi); G.nvs.forEach((N, ni) => { totals(N.rows, 'gn' + gi + '_' + ni); }); });
      const T = totals(rows, 'tot');
      MT_GROUPS.forEach(([g]) => {
        $('kpi-mt-' + g).textContent = fmtDS(T.g[g].m);
        $('kpi-hint-' + g).innerHTML = `SL ${prev}: ${fmtDS(T.g[g].d)}${T.g[g].m ? ' · ' + growth(T.g[g].m, T.g[g].c) : ''}`;
      });
      $('kpi-mt-all').textContent = fmtDS(T.all);
      $('kpi-hint-all').innerHTML = `SL ${prev}: ${fmtDS(T.allDs)}${T.all ? ' · ' + growth(T.all, T.allCmp) : ''}`;
      $('kpi-done').textContent = `${rows.filter(r => MT_KEYS.some(k => this.val(r, k))).length} / ${rows.length}`;
      $('kpi-done-hint').textContent = `${rows.filter(r => r.nReg).length} KH đặt theo SKU`;
      const n = this.dirtyCount(), btn = $('mt-save');
      if (btn && !btn.dataset.busy) { btn.disabled = !n; btn.textContent = 'Lưu mục tiêu' + (n ? ` (${n})` : ''); }
    },
    actions: {
      async save() {
        const s = Targets.st();
        const ids = Object.keys(s.edits);
        if (!ids.length) return;
        const rows = ids.map(id => {
          const e = s.edits[id], r = { nam: s.nam, khach_hang_id: id };
          Object.keys(e).forEach(k => { r[k] = (k === 'ghi_chu' || k === 'top_kh') ? e[k].trim() : (e[k].trim() === '' ? '' : UI.parseQty(e[k])); });
          return r;
        });
        const btn = document.getElementById('mt-save');
        btn.disabled = true; btn.dataset.busy = '1'; btn.textContent = `Đang lưu ${ids.length} khách hàng…`;
        try {
          const res = await Store.saveTargets(rows);
          const failed = new Set(res.errors.map(x => String(x.khach_hang_id)));
          ids.forEach(id => { if (!failed.has(String(id))) delete s.edits[id]; });
          if (res.errors.length) toast(`Lưu được ${res.saved.length}, lỗi ${res.errors.length}: ${res.errors[0].error}`, true);
          else toast(`Đã lưu mục tiêu ${res.saved.length} khách hàng`);
        } catch (err) { toast('Lỗi: ' + err.message, true); }
        App.render();
      },
      sku(ds) { openSkuTargets(ds.id, false); },
      'sku-add'(ds) { openSkuTargets(ds.id, true); },
      'm-open'(ds) { const s = Targets.st(); s.open = s.open || {}; s.open[ds.id] = !s.open[ds.id]; App.render(); if (s.open[ds.id]) setTimeout(() => { const i = document.querySelector(`.m-detail input[data-id="${CSS.escape(ds.id)}"][data-k^="mt_"]`); i && i.focus(); }, 30); },
      'toggle-nv'(ds) {
        const s = Targets.st();
        if (Targets._fold && !String(ds.nv).startsWith('t:')) { s.expanded = s.expanded || {}; s.expanded[ds.nv] = !s.expanded[ds.nv]; }
        else s.collapsed[ds.nv] = !s.collapsed[ds.nv];
        App.render();
      },
      export() {
        const rows = (Targets._rows || []).map(r => ({ nam: Targets.st().nam, ma_kh: r.k.ma_kh, ten_kh: r.k.ten, nvkd: r.k.nvkd, ghi_chu: r.t?.ghi_chu || '',
          ...Object.fromEntries(['sl_ma_mau', 'mt_ma_mau', 'sl_kem_lanh', 'mt_kem_lanh', 'sl_can_nong', 'mt_can_nong'].map(k => [k, Targets.val(r, k) || ''])) }));
        exportCsv(`muc-tieu-${Targets.st().nam}.csv`, ENTITIES.MucTieu.fields, rows);
      },
      'export-sku'() {
        const rows = (Targets._rows || []).flatMap(r => r.skus.map(x => ({ ...x, ten_kh: r.k.ten, ma_kh: r.k.ma_kh, nvkd: r.k.nvkd })));
        exportCsv(`muc-tieu-sku-${Targets.st().nam}.csv`, ENTITIES.MucTieuSKU.fields, rows);
      },
    },
  };

  /* ---------- Popup: mục tiêu theo SKU của 1 khách hàng ---------- */
  function openSkuTargets(khId, focusAdd) {
    const k = Store.get('KhachHang', khId);
    if (!k) return;
    const canMt = App.can('MucTieu', 'sua');
    const me = myStaff(), canSl = isManager(me) && canMt;
    const nam = Targets.st().nam, prev = Number(nam) - 1;
    const canNewSku = !!me && canMt && App.can('SKU', 'them');   // mọi nhân viên được thêm SKU mới; sửa / xóa SKU: Quản lý (trang Danh mục SKU)
    const canEditSku = isManager(me);
    const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();
    /* SKU trong danh mục: khớp mã, hoặc khớp tên (dòng dán tay chỉ có tên SKU) */
    const findSku = (ma, ten) => D().SKU.find(x => ma && same(x.ma_sku, ma)) || D().SKU.find(x => ten && same(x.ten_sku, ten)) || D().SKU.find(x => ma && same(x.ten_sku, ma));
    const toItem = (x, extra) => {
      const info = findSku(x.ma_sku, x.ten_sku);
      return { ma_sku: info ? info.ma_sku : (x.ma_sku || ''), ten_sku: info ? info.ten_sku : (x.ten_sku || x.ma_sku || ''), nhom_sp: info ? info.nhom : (x.nhom_sp || ''),
        known: !!info, ton: !!info && String(info.hang_ton || '').trim() === '1', sl: qtyInput(x.sl_nam_truoc), mt: qtyInput(x.mt), md: qtyInput(x.mt_dat), isNew: false, xoa: false, changed: false, ...extra };
    };
    const mtSum = i => UI.parseQty(i.mt) + UI.parseQty(i.md);   // hàng tồn + hàng đặt
    let items = skuRowsOf(k, nam).map(x => toItem(x))
      .sort((a, b) => UI.parseQty(b.sl) - UI.parseQty(a.sl) || mtSum(b) - mtSum(a) || String(a.ma_sku).localeCompare(b.ma_sku));
    const changes = () => items.filter(i => i.changed || i.xoa || (i.isNew && (mtSum(i) || UI.parseQty(i.sl)))).length;
    let linkTarget = null;
    const inGrid = i => !i.xoa && (UI.parseQty(i.sl) > 0 || mtSum(i) > 0 || i.isNew || i.changed);
    const sameSku = (i, info) => same(i.ma_sku, info.ma_sku) || same(i.ten_sku, info.ten_sku) || same(i.ten_sku, info.ma_sku);
    /* SKU đã có ở lưới → báo, nháy dòng đó, đưa con trỏ tới ô MT; KHÔNG thêm dòng */
    const alreadyInGrid = it => {
      toast(`Đã có thông tin SKU ${it.ma_sku || it.ten_sku} ở bên dưới — không thêm lại.`);
      $('#sku-pick').value = ''; closeMenu();
      const tr = m.el.querySelector(`tr[data-i="${items.indexOf(it)}"]`);
      if (tr) { tr.classList.remove('flash'); void tr.offsetWidth; tr.classList.add('flash'); tr.scrollIntoView({ block: 'nearest' }); const inp = tr.querySelector('input[data-f="mt"], input[data-f="md"]'); if (inp) { inp.focus(); inp.select(); } }
    };   // dòng SKU chưa có trong danh mục đang được "Thêm vào danh mục"

    const m = UI.modal({
      title: `Mục tiêu theo SKU · ${k.ten}`, wide: true,
      body: `<div class="muted small" style="margin-bottom:10px">${esc(k.ma_kh)} · NVKD ${esc(k.nvkd || '—')} · Năm mục tiêu ${nam} · đơn vị ${esc(DV)}${canSl ? '' : ` · SL ${prev} do Quản lý cập nhật`}</div>
        <div class="row sku-pick-row">
          <div class="sku-search"><input class="input" id="sku-pick" placeholder="Gõ mã hoặc tên SKU để chọn từ danh mục…" autocomplete="off"><div class="sku-menu" id="sku-menu" hidden></div></div>
          ${canNewSku ? '<button class="btn" data-sk="new-sku" title="SKU chưa có trong danh mục">Tạo SKU mới</button>' : ''}</div>
        <div id="sku-new" class="sku-new" hidden></div>
        <div id="sku-body"></div>`,
      foot: `<a href="#/sku" class="small">Danh mục SKU →</a><div class="row"><button class="btn" data-sk="cancel">Đóng</button><button class="btn btn-primary" data-sk="save">Lưu</button></div>`,
    });
    const $ = sel => m.el.querySelector(sel);
    if (!canMt) { $('.sku-pick-row').remove(); $('[data-sk="save"]').remove(); }

    /* ---------- Bảng SKU của khách ---------- */
    const draw = () => {
      const live = items.filter(inGrid);
      const row = i => {
        const idx = items.indexOf(i), info = i.known ? findSku(i.ma_sku) : null, g = groupOf(i.nhom_sp);
        return `<tr data-i="${idx}" class="${i.known ? '' : 'sku-unknown'}">
          <td><div class="name">${esc(i.known ? i.ma_sku : (i.ten_sku || i.ma_sku))}</div>
            <div class="meta muted small">${i.known ? (same(i.ten_sku, i.ma_sku) ? '' : esc(i.ten_sku)) + (info?.quy_cach ? ' · ' + esc(info.quy_cach) : '') : `<span class="badge b-orange">Chưa có trong danh mục</span> ${canNewSku ? '<a href="#" data-sk="link-new">Thêm vào danh mục</a>' : ''}`}</div></td>
          <td>${g ? `<span class="badge ${g === 'mau' ? 'b-purple' : 'b-blue'}">${esc(i.nhom_sp)}</span>`
            : i.known && canEditSku ? `<select class="input nhom-pick" data-nhom title="Chọn nhóm cho SKU này (lưu vào danh mục SKU)"><option value="">Chọn nhóm…</option>${OPT.nhomSP.map(o => `<option>${esc(o)}</option>`).join('')}</select>`
            : '<span class="badge b-orange">Chưa có nhóm</span>'}</td>
          <td class="num">${canSl ? `<input class="input cell" data-f="sl" inputmode="decimal" value="${esc(i.sl)}" placeholder="0">` : `<span class="${UI.parseQty(i.sl) ? '' : 'muted'}">${esc(i.sl || '0')} ${esc(DV)}</span>`}</td>
          <td class="num">${canMt && i.ton ? `<input class="input cell ${i.changed || i.isNew ? 'dirty' : ''}" data-f="mt" inputmode="decimal" value="${esc(i.mt)}" placeholder="">` : `<span class="${i.mt ? '' : 'muted'}" title="${i.ton ? '' : 'SKU này không có hàng tồn (cột Hàng tồn trong Danh mục SKU khác 1): chỉ nhập mục tiêu hàng đặt'}">${esc(i.mt || '—')}</span>`}</td>
          <td class="num">${canMt ? `<input class="input cell ${i.changed || i.isNew ? 'dirty' : ''}" data-f="md" inputmode="decimal" value="${esc(i.md)}" placeholder="">` : `<span>${esc(i.md || '—')}</span>`}</td>
          <td class="num" data-gr>${growth(mtSum(i), UI.parseQty(i.sl))}</td>
          <td><button class="btn btn-sm btn-ghost" data-sk="del" title="Bỏ SKU này">${icon('x', 14)}</button></td></tr>`;
      };
      $('#sku-body').innerHTML = `<div class="table-wrap"><table class="target-table sku-table"><thead><tr><th>SKU</th><th>Nhóm</th><th class="num">SL ${prev}</th><th class="num">MT hàng tồn</th><th class="num">MT hàng đặt</th><th class="num">±</th><th></th></tr></thead>
        <tbody>${live.length ? live.map(row).join('') : `<tr><td colspan="7" class="muted small">Khách hàng chưa có sản lượng ${prev} theo SKU. Gõ mã / tên SKU ở ô phía trên và bấm chọn để thêm (SKU chưa có thì <b>Tạo SKU mới</b>).</td></tr>`}</tbody>
        <tfoot id="sku-sum"></tfoot></table></div>`;
      sum();
    };
    const sum = () => {
      const live = items.filter(i => !i.xoa);
      const line = (label, L) => {
        const sl = L.reduce((a, i) => a + UI.parseQty(i.sl), 0), mt = L.reduce((a, i) => a + UI.parseQty(i.mt), 0), md = L.reduce((a, i) => a + UI.parseQty(i.md), 0);
        const slCmp = L.filter(i => mtSum(i) > 0).reduce((a, i) => a + UI.parseQty(i.sl), 0);
        return `<tr><td colspan="2">${label}</td><td class="num">${fmtDS(sl)}</td><td class="num">${fmtDS(mt)}</td><td class="num">${fmtDS(md)}</td><td class="num">${growth(mt + md, slCmp)}</td><td></td></tr>`;
      };
      const none = live.filter(i => !groupOf(i.nhom_sp));
      $('#sku-sum').innerHTML = MT_GROUPS.map(([g, label]) => line(label, live.filter(i => groupOf(i.nhom_sp) === g))).join('') +
        (none.length ? line(`<span class="muted">Chưa có nhóm (${none.length} SKU) — chọn nhóm ở cột Nhóm để cộng vào Mạ màu / Mạ kẽm + Mạ lạnh</span>`, none) : '');
      const n = changes(), btn = $('[data-sk="save"]');
      if (btn) { btn.disabled = !n; btn.textContent = n ? `Lưu (${n} thay đổi)` : 'Lưu'; }
    };

    /* ---------- Ô tìm SKU: danh sách thả xuống, bấm chọn là thêm ngay ---------- */
    let menuIdx = 0, menuList = [], menuInGrid = [];
    const drawMenu = () => {
      const q = fold($('#sku-pick').value);
      const used = new Set(items.filter(i => inGrid(i) && i.ma_sku).map(i => fold(i.ma_sku)));
      const inTable = menuInGrid = q ? items.filter(i => inGrid(i) && (fold(i.ma_sku).includes(q) || fold(i.ten_sku).includes(q))) : [];
      menuList = D().SKU.filter(x => x.trang_thai !== 'Ngừng bán' && !used.has(fold(x.ma_sku)) &&
        (!q || fold(x.ma_sku).includes(q) || fold(x.ten_sku).includes(q) || fold(x.quy_cach).includes(q)))
        .sort((a, b) => String(a.nhom).localeCompare(b.nhom, 'vi') || String(a.ma_sku).localeCompare(b.ma_sku)).slice(0, 60);
      menuIdx = Math.min(menuIdx, Math.max(0, menuList.length - 1));
      const raw = $('#sku-pick').value.trim();
      if (!menuList.length && inTable.length) return closeMenu();   // SKU đã có ở lưới: không hiện dòng nào
      $('#sku-menu').innerHTML = (menuList.length ? menuList.map((x, i) => `<div class="sku-opt ${i === menuIdx ? 'on' : ''}" data-opt="${i}">
          <b>${esc(x.ma_sku)}</b><span class="t">${same(x.ten_sku, x.ma_sku) ? '' : esc(x.ten_sku)}</span><span class="badge ${groupOf(x.nhom) === 'mau' ? 'b-purple' : 'b-blue'}">${esc(x.nhom || '—')}</span></div>`).join('')
          : inTable.length ? '' : `<div class="sku-opt empty">Không có SKU nào trong danh mục khớp "${esc(raw)}".</div>`) +
        (canNewSku ? `<div class="sku-opt create" data-opt="new">${icon('plus', 13)} Tạo SKU mới${raw ? ` “${esc(raw)}”` : ''}</div>` : '');
      $('#sku-menu').hidden = false;
    };
    const closeMenu = () => { $('#sku-menu').hidden = true; };
    const pick = opt => {
      if (opt === 'new') { closeMenu(); return showNewSku($('#sku-pick').value.trim()); }
      const info = menuList[Number(opt)];
      if (info) pushSku(info);
    };
    /* Thêm SKU xuống bảng: chưa có sản lượng năm trước thì SL = 0, gõ MT luôn */
    const pushSku = info => {
      const shown = items.find(i => inGrid(i) && sameSku(i, info));
      if (shown) return alreadyInGrid(shown);
      let it = items.find(i => sameSku(i, info));   // có dữ liệu nhưng đang ẩn (SL = 0, đã bỏ) → hiện lại
      if (it) Object.assign(it, { xoa: false, known: true, ton: String(info.hang_ton || '').trim() === '1', ma_sku: info.ma_sku, ten_sku: info.ten_sku, nhom_sp: info.nhom, isNew: it.isNew || !UI.parseQty(it.sl) });
      else { it = { ma_sku: info.ma_sku, ten_sku: info.ten_sku, nhom_sp: info.nhom, known: true, ton: String(info.hang_ton || '').trim() === '1', sl: '', mt: '', md: '', isNew: true, xoa: false, changed: false }; items.unshift(it); }
      $('#sku-pick').value = ''; closeMenu();
      draw();
      const inp = m.el.querySelector(`tr[data-i="${items.indexOf(it)}"] input[data-f="mt"], tr[data-i="${items.indexOf(it)}"] input[data-f="md"]`);
      if (inp) { inp.focus(); inp.select(); }
    };

    /* ---------- Tạo SKU mới ngay trong popup (tự sinh id) ---------- */
    const showNewSku = (typed = '', target = null) => {
      linkTarget = target;
      const looksCode = typed && !/\s/.test(typed);
      const box = $('#sku-new');
      box.hidden = false;
      box.innerHTML = `<div class="section-title" style="margin-top:0">${target ? 'Thêm SKU này vào danh mục' : 'SKU mới (chưa có trong danh mục)'}</div>
        <div class="form-grid">
          <div class="field"><label>Mã SKU <span class="req">*</span></label><input class="input" id="ns-ma" value="${esc(target ? (target.ma_sku || target.ten_sku) : (looksCode ? typed : ''))}" placeholder="vd MM-040-1200"></div>
          <div class="field"><label>Nhóm sản phẩm <span class="req">*</span></label><select class="input" id="ns-nhom"><option value="">— Chọn —</option>${OPT.nhomSP.map(o => `<option>${esc(o)}</option>`).join('')}</select></div>
          <div class="field full"><label>Tên SKU <span class="req">*</span></label><input class="input" id="ns-ten" value="${esc(target ? target.ten_sku : (looksCode ? '' : typed))}" placeholder="vd Tôn mạ màu 0.40mm khổ 1200"></div>
          <div class="field full"><label>Quy cách</label><input class="input" id="ns-qc" placeholder="Độ dày, khổ, lớp mạ…"></div>
        </div>
        <div class="row mt" style="justify-content:flex-end"><button class="btn btn-sm" data-sk="ns-cancel">Hủy</button><button class="btn btn-sm btn-primary" data-sk="ns-save">${target ? 'Thêm vào danh mục' : 'Tạo SKU và thêm vào mục tiêu'}</button></div>`;
      (target ? $('#ns-nhom') : looksCode ? $('#ns-ten') : $('#ns-ma')).focus();
    };
    const saveNewSku = async btn => {
      const d = { ma_sku: $('#ns-ma').value.trim(), ten_sku: $('#ns-ten').value.trim(), nhom: $('#ns-nhom').value, quy_cach: $('#ns-qc').value.trim(), trang_thai: 'Đang bán' };
      if (!d.ma_sku || !d.ten_sku || !d.nhom) return toast('Nhập mã SKU, tên SKU và chọn nhóm sản phẩm', true);
      if (D().SKU.some(x => same(x.ma_sku, d.ma_sku) || same(x.ten_sku, d.ten_sku))) return toast('SKU "' + d.ma_sku + '" đã có trong danh mục — gõ tên ở ô tìm để chọn', true);
      btn.disabled = true; btn.textContent = 'Đang tạo…';
      try {
        const row = await Store.create('SKU', d);
        $('#sku-new').hidden = true; $('#sku-new').innerHTML = ''; $('#sku-pick').value = '';
        toast('Đã thêm SKU ' + row.ma_sku + ' vào danh mục');
        if (linkTarget) { Object.assign(linkTarget, { ma_sku: row.ma_sku, ten_sku: row.ten_sku, nhom_sp: row.nhom, known: true, changed: true }); linkTarget = null; draw(); }
        else pushSku(row);
      } catch (err) { toast('Lỗi: ' + err.message, true); btn.disabled = false; btn.textContent = 'Thử lại'; }
    };

    /* ---------- Sự kiện ---------- */
    m.el.addEventListener('mousedown', e => {
      const o = e.target.closest('[data-opt]');
      if (o) { e.preventDefault(); pick(o.dataset.opt); }
    });
    m.el.addEventListener('click', async e => {
      const b = e.target.closest('[data-sk]');
      if (!b) return;
      e.preventDefault();
      const act = b.dataset.sk;
      if (act === 'new-sku') return showNewSku($('#sku-pick').value.trim());
      if (act === 'link-new') return showNewSku('', items[Number(b.closest('tr').dataset.i)]);
      if (act === 'ns-cancel') { $('#sku-new').hidden = true; linkTarget = null; return; }
      if (act === 'ns-save') return saveNewSku(b);
      if (act === 'cancel') { if (!changes() || confirm('Đóng và bỏ các thay đổi chưa lưu?')) m.close(); return; }
      if (act === 'del') {
        const i = items[Number(b.closest('tr').dataset.i)];
        if (i.isNew && !i.changed && !UI.parseQty(i.sl)) items.splice(items.indexOf(i), 1);
        else if (canSl || !UI.parseQty(i.sl)) i.xoa = true;          // xóa hẳn dòng
        else { i.mt = ''; i.md = ''; i.changed = true; i.isNew = false; }     // NVKD: còn SL năm trước → chỉ bỏ mục tiêu
        return draw();
      }
      if (act === 'save') {
        const todo = items.filter(i => i.changed || i.xoa || (i.isNew && (mtSum(i) || UI.parseQty(i.sl))));
        const unk = todo.filter(i => !i.xoa && !i.known);
        if (unk.length) return toast(`SKU "${unk[0].ten_sku || unk[0].ma_sku}" chưa có trong danh mục — bấm "Thêm vào danh mục" ở dòng đó trước khi lưu.`, true);
        const rows = todo.filter(i => i.ma_sku).map(i => {
          const r = { nam, khach_hang_id: k.id, ma_sku: i.ma_sku };
          if (i.xoa) r.xoa = true;
          else { if (i.ton) r.mt = i.mt.trim() === '' ? '' : UI.parseQty(i.mt); r.mt_dat = i.md.trim() === '' ? '' : UI.parseQty(i.md); if (canSl) r.sl_nam_truoc = i.sl.trim() === '' ? 0 : UI.parseQty(i.sl); }
          return r;
        });
        if (!rows.length) return m.close();
        b.disabled = true; b.textContent = 'Đang lưu…';
        try {
          const res = await Store.saveSkuTargets(rows);
          if (res.errors.length) toast(`Lỗi ${res.errors.length} SKU: ${res.errors[0].error}`, true);
          else toast(`Đã lưu mục tiêu SKU cho ${k.ten}`);
          m.close(); App.render();
        } catch (err) { toast('Lỗi: ' + err.message, true); b.disabled = false; sum(); }
      }
    });
    m.el.addEventListener('change', async e => {
      const sel = e.target.closest('select[data-nhom]');
      if (!sel || !sel.value) return;
      const it = items[Number(sel.closest('tr').dataset.i)], info = findSku(it.ma_sku, it.ten_sku);
      if (!info) return;
      sel.disabled = true;
      try {
        await Store.update('SKU', info.id, { nhom: sel.value });
        items.filter(x => same(x.ma_sku, info.ma_sku)).forEach(x => { x.nhom_sp = sel.value; });
        toast(`Đã đặt nhóm "${sel.value}" cho SKU ${info.ma_sku}`); draw();
      } catch (err) { toast('Lỗi: ' + err.message, true); sel.disabled = false; }
    });
    m.el.addEventListener('input', e => {
      if (e.target.id === 'sku-pick') { menuIdx = 0; return e.target.value.trim() ? drawMenu() : closeMenu(); }   // chỉ hiện danh sách khi đã gõ ký tự
      const inp = e.target.closest('input[data-f]');
      if (!inp) return;
      const i = items[Number(inp.closest('tr').dataset.i)];
      const t = inp.value.trim(); inp.value = t === '' ? '' : UI.typeQty(t);
      i[inp.dataset.f] = inp.value; i.changed = true; inp.classList.add('dirty');
      inp.closest('tr').querySelector('[data-gr]').innerHTML = growth(mtSum(i), UI.parseQty(i.sl));
      sum();
    });
    m.el.addEventListener('keydown', e => {
      if (e.target.id === 'sku-pick') {
        const open = !$('#sku-menu').hidden;
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!open) return e.target.value.trim() ? drawMenu() : undefined; menuIdx = Math.max(0, Math.min(menuList.length - 1, menuIdx + (e.key === 'ArrowDown' ? 1 : -1))); return drawMenu(); }
        if (e.key === 'Escape' && open) { e.stopPropagation(); return closeMenu(); }
        if (e.key === 'Enter') { e.preventDefault(); return menuList.length ? pick(menuIdx) : menuInGrid.length ? alreadyInGrid(menuInGrid[0]) : (canNewSku && pick('new')); }
        return;
      }
      if (e.key !== 'Enter') return;
      if (e.target.closest('#sku-new')) { e.preventDefault(); return saveNewSku($('[data-sk="ns-save"]')); }
      const inp = e.target.closest('input[data-f]');
      if (!inp) return;
      e.preventDefault();
      const all = [...m.el.querySelectorAll(`input[data-f="${inp.dataset.f}"]`)];
      const next = all[all.indexOf(inp) + 1];
      if (next) { next.focus(); next.select(); }
    });
    $('#sku-pick').addEventListener('blur', () => setTimeout(closeMenu, 150));
    draw();
    setTimeout(() => { const f = focusAdd ? $('#sku-pick') : m.el.querySelector('input[data-f="mt"], input[data-f="md"]') || $('#sku-pick'); f && f.focus(); }, 30);
  }

  /* ========================================================= */
  /* DANH MỤC SKU                                               */
  /* ========================================================= */
  const SkuCatalog = {
    /* Số liệu từ bảng mục tiêu SKU: mỗi SKU có bao nhiêu khách, tổng SL năm trước, tổng mục tiêu năm */
    usage(nam) {
      const prevY = String(Number(nam) - 1);
      const ck = x => String(x.khach_hang_id || x.ma_kh || '').trim().toLowerCase();
      const sk = x => String(x.ma_sku || x.ten_sku || '').trim().toLowerCase();
      const cell = new Map();
      const T = D().MucTieuSKU || [];
      T.filter(x => String(x.nam).trim() === String(nam)).forEach(x => {
        const key = ck(x) + '|' + sk(x), e = cell.get(key) || { sku: sk(x), kh: ck(x), id: x.khach_hang_id, ma_kh: x.ma_kh, ten: x.ten_kh, nvkd: x.nvkd, sl: 0, mt: 0 };
        e.sl = Math.max(e.sl, num(x.sl_nam_truoc)); e.mt += mtOf(x); cell.set(key, e);
      });
      T.filter(x => String(x.nam).trim() === prevY && num(x.sl_nam_truoc) > 0 && !mtOf(x)).forEach(x => {
        const key = ck(x) + '|' + sk(x), e = cell.get(key);
        if (!e) cell.set(key, { sku: sk(x), kh: ck(x), id: x.khach_hang_id, ma_kh: x.ma_kh, ten: x.ten_kh, nvkd: x.nvkd, sl: num(x.sl_nam_truoc), mt: 0 });
        else if (!e.sl) e.sl = num(x.sl_nam_truoc);
      });
      const out = new Map();
      cell.forEach(e => {
        const o = out.get(e.sku) || { khSl: 0, sl: 0, khMt: 0, mt: 0, slCmp: 0, list: [] };
        if (e.sl > 0) { o.khSl++; o.sl += e.sl; }
        if (e.mt > 0) { o.khMt++; o.mt += e.mt; o.slCmp += e.sl; }   // slCmp: SL của riêng các KH đã đặt mục tiêu (để so ±)
        if (e.sl > 0 || e.mt > 0) o.list.push(e);
        out.set(e.sku, o);
      });
      return out;
    },
    render() {
      const s = App.st('sku', { q: '', nhom: '', tt: '', nam: Targets.st().nam });
      const me = myStaff(), canEdit = isManager(me), canAdd = !!me;
      const all = D().SKU;
      const nam = Number(s.nam), prev = nam - 1, years = [nam - 1, nam, nam + 1];
      const use = this.usage(s.nam);
      const u = x => use.get(String(x.ma_sku).trim().toLowerCase()) || { khSl: 0, sl: 0, khMt: 0, mt: 0, list: [] };
      const rows = all.filter(x => (!s.nhom || x.nhom === s.nhom) && (!s.tt || x.trang_thai === s.tt) && search(s.q, x.ma_sku, x.ten_sku, x.quy_cach))
        .sort((a, b) => String(a.nhom).localeCompare(b.nhom, 'vi') || String(a.ma_sku).localeCompare(b.ma_sku));
      const tot = rows.reduce((a, x) => { const t = u(x); a.sl += t.sl; a.mt += t.mt; return a; }, { sl: 0, mt: 0 });
      const na = '<span class="muted">—</span>';
      // SKU có trong bảng Mục tiêu SKU nhưng chưa có trong Danh mục SKU
      const have = new Set(); all.forEach(x => { have.add(String(x.ma_sku || '').trim().toLowerCase()); have.add(String(x.ten_sku || '').trim().toLowerCase()); });
      const miss = new Set(); (D().MucTieuSKU || []).forEach(r => { const ma = String(r.ma_sku || '').trim(), ten = String(r.ten_sku || '').trim(); if ((ma || ten) && !have.has(ma.toLowerCase()) && !have.has(ten.toLowerCase())) miss.add(ma || ten); });
      this._missing = miss.size;
      return head('Thiết lập', 'Danh mục SKU', 'Dùng để đặt mục tiêu sản lượng theo SKU; số liệu SL / mục tiêu lấy từ bảng Mục tiêu SKU. Nhóm "Mạ màu" cộng vào MT mạ màu, "Mạ kẽm"/"Mạ lạnh" cộng vào MT mạ kẽm + mạ lạnh.',
        (miss.size && canAdd && App.can('SKU', 'them') ? `<button class="btn" data-act="make-missing" title="Tạo trong Danh mục SKU các SKU có ở Mục tiêu SKU nhưng chưa có">Tạo ${miss.size} SKU còn thiếu</button>` : '') +
        (canAdd ? `<button class="btn btn-primary" data-act="new">${icon('plus', 15)} Thêm SKU</button>` : '')) + dataIssues(['SKU', 'MucTieuSKU']) +
        `<div class="filters">
          <div class="field search"><label>Tìm SKU</label><input class="input" data-filter="q" value="${esc(s.q)}" placeholder="Mã, tên, quy cách…"></div>
          ${selectHtml('nhom', 'Nhóm sản phẩm', OPT.nhomSP, s.nhom)}
          ${selectHtml('tt', 'Trạng thái', OPT.trangThaiSKU, s.tt)}
          <div class="field"><label>Số liệu năm mục tiêu</label><select class="input" data-filter="nam">${years.map(y => `<option value="${y}" ${String(y) === s.nam ? 'selected' : ''}>Năm ${y}</option>`).join('')}</select></div>
        </div>
        <div class="table-wrap"><table class="target-table sku-cat"><thead><tr><th>Mã SKU</th><th>Tên SKU</th><th>Nhóm</th><th>Quy cách</th><th>Hàng tồn</th><th class="num">KH có SL ${prev}</th><th class="num">SL ${prev} (${esc(DV)})</th><th class="num">KH có MT</th><th class="num">MT ${nam} (${esc(DV)})</th><th class="num">±</th><th>Trạng thái</th><th></th></tr></thead><tbody>
          ${rows.map(x => { const t = u(x); return `<tr class="${canEdit ? 'clickable' : ''}" ${canEdit ? `data-act="edit" data-id="${esc(x.id)}"` : ''}><td><b>${esc(x.ma_sku)}</b></td><td style="white-space:normal">${esc(x.ten_sku)}</td>
            <td>${x.nhom ? `<span class="badge ${groupOf(x.nhom) === 'mau' ? 'b-purple' : 'b-blue'}">${esc(x.nhom)}</span>` : '<span class="badge b-orange">Chưa có nhóm</span>'}</td><td class="muted">${esc(x.quy_cach)}</td><td>${String(x.hang_ton || '').trim() === '1' ? '<span class="badge b-green">Có tồn</span>' : '<span class="muted">—</span>'}</td>
            <td class="num">${t.khSl || na}</td><td class="num">${t.sl ? fmtSL(t.sl) : na}</td><td class="num">${t.khMt || na}</td><td class="num">${t.mt ? `<b>${fmtSL(t.mt)}</b>` : na}</td><td class="num">${growth(t.mt, t.slCmp)}</td>
            <td>${x.trang_thai === 'Ngừng bán' ? '<span class="badge b-red">Ngừng bán</span>' : '<span class="badge b-green">Đang bán</span>'}</td>
            <td>${t.list.length ? `<button class="btn btn-sm" data-act="detail" data-id="${esc(x.id)}">Chi tiết KH</button>` : ''}</td></tr>`; }).join('')}
          ${rows.length ? `<tr class="sum-row"><td colspan="6">Tổng ${rows.length} SKU</td><td class="num"><b>${fmtSL(tot.sl)}</b></td><td></td><td class="num"><b>${fmtSL(tot.mt)}</b></td><td></td><td colspan="2"></td></tr>` : ''}
        </tbody></table>${rows.length ? '' : `<div class="empty">${all.length ? 'Không có SKU phù hợp.' : 'Chưa có SKU. ' + (canAdd ? 'Bấm "Thêm SKU", hoặc dán danh sách vào tab SKU trong Google Sheet (cột id, ma_sku, ten_sku, nhom, quy_cach, trang_thai).' : 'Liên hệ Quản lý để thêm.')}</div>`}</div>
        ${canEdit ? '' : '<p class="small muted mt">Mọi nhân viên được thêm SKU mới; chỉ Quản lý được sửa / ngừng bán SKU đã có.</p>'}`;
    },
    actions: {
      new() {
        openForm('SKU', null, {
          defaults: { trang_thai: 'Đang bán' },
          beforeSave(d) { if (D().SKU.some(x => same(x.ma_sku, d.ma_sku))) throw new Error('Mã SKU đã tồn tại'); },
        });
      },
      async 'make-missing'() {
        if (!confirm(`Tạo ${SkuCatalog._missing} SKU còn thiếu vào Danh mục SKU?\nCác SKU mới chưa có nhóm — hãy bổ sung nhóm (Mạ màu / Mạ kẽm / Mạ lạnh) sau khi tạo.`)) return;
        try { const added = await Store.createMissingSkus(); toast(added.length ? `Đã tạo ${added.length} SKU` : 'Không có SKU nào còn thiếu'); App.render(); }
        catch (err) { toast('Lỗi: ' + err.message, true); }
      },
      edit(ds) { openForm('SKU', Store.get('SKU', ds.id)); },
      /* Danh sách khách hàng có sản lượng / mục tiêu của 1 SKU (lấy từ bảng Mục tiêu SKU) */
      detail(ds) {
        const x = Store.get('SKU', ds.id); if (!x) return;
        const s = App.st('sku', {}), nam = Number(s.nam), prev = nam - 1;
        const t = SkuCatalog.usage(s.nam).get(String(x.ma_sku).trim().toLowerCase()); if (!t) return;
        const list = t.list.slice().sort((a, b) => b.sl - a.sl || b.mt - a.mt);
        const nm = e => e.ten || (Store.get('KhachHang', e.id) || {}).ten || e.ma_kh || '';
        UI.modal({ title: `${x.ma_sku} · khách hàng`, wide: true, body: `<div class="muted small" style="margin-bottom:8px">${esc(x.ten_sku)} · ${t.khSl} KH có SL ${prev}, ${t.khMt} KH đã đặt mục tiêu ${nam}</div>
          <div class="table-wrap"><table><thead><tr><th>Khách hàng</th><th>NVKD</th><th class="num">SL ${prev} (${esc(DV)})</th><th class="num">MT ${nam} (${esc(DV)})</th><th class="num">±</th></tr></thead><tbody>
          ${list.map(e => `<tr><td style="white-space:normal">${esc(nm(e))}</td><td>${staff(e.nvkd)}</td><td class="num">${e.sl ? fmtSL(e.sl) : '<span class="muted">—</span>'}</td><td class="num">${e.mt ? `<b>${fmtSL(e.mt)}</b>` : '<span class="muted">—</span>'}</td><td class="num">${growth(e.mt, e.sl)}</td></tr>`).join('')}
          <tr class="sum-row"><td colspan="2">Tổng ${list.length} khách hàng</td><td class="num"><b>${fmtSL(t.sl)}</b></td><td class="num"><b>${fmtSL(t.mt)}</b></td><td class="num">${growth(t.mt, list.filter(e => e.mt > 0).reduce((a, e) => a + e.sl, 0))}</td></tr></tbody></table></div>` });
      },
    },
  };

  /* ========================================================= */
  /* ĐỀ XUẤT TẶNG QUÀ TẾT (theo năm, theo khách hàng) + DANH MỤC VẬT TƯ */
  /* ========================================================= */
  const giftsOf = (k, nam) => (D().TangQua || []).filter(x => String(x.nam) === String(nam) &&
    (String(x.khach_hang_id) === String(k.id) || (x.ma_kh && same(x.ma_kh, k.ma_kh))));
  const giftYearDefault = () => { const n = new Date(); return String(n.getMonth() >= 5 ? n.getFullYear() + 1 : n.getFullYear()); };
  const fmtSL = v => num(v).toLocaleString('vi-VN', { maximumFractionDigits: 2 });
  const dash = '<span class="muted">—</span>';
  /* Nhóm KD → NVKD → khách hàng (dùng chung cho các trang liệt kê theo nhân viên phụ trách) */
  const grpTree = rows => {
    const gName = r => (String(r.k.nhom_kd_tay) === '1' && r.k.nhom_kd) || UI.staffGroup(r.k.nvkd) || r.k.nhom_kd || '(Chưa có nhóm)';
    const nName = r => r.k.nvkd || '(Chưa giao NVKD)';
    // Nhóm KD → NVKD phụ trách → khách hàng; nhóm và NVKD xếp theo sản lượng năm trước từ cao xuống thấp
    const w = r => r.sl != null ? num(r.sl) : sumKeys(r.t, SL_KEYS);
    const tot = list => list.reduce((a, r) => a + w(r), 0);
    const byTot = (list, nameOf) => list.sort((a, b) => tot(b.rows) - tot(a.rows) || String(nameOf(a)).localeCompare(nameOf(b), 'vi'));
    return byTot(uniq(rows.map(gName)).map(gn => {
      const gr = rows.filter(r => gName(r) === gn);
      return { key: 'g:' + gn, name: gn, rows: gr, nvs: byTot(uniq(gr.map(nName)).map(nn => { const nr = gr.filter(r => nName(r) === nn); return { key: 'n:' + gn + '|' + nn, name: nn, rows: nr }; }), x => x.name) };
    }), x => x.name);
  };

  const GiftPage = {
    st() { return App.st('qua-tet', { nam: giftYearDefault(), nvkd: '', q: '', loc: '', expanded: {}, collapsed: {} }); },
    isClosed(key) {
      const s = this.st();
      if (s.nvkd || s.q) return false;                                   // đã chọn NVKD / đang tìm → mở sẵn
      if (String(key).startsWith('t:')) return !!s.collapsed[key];   // cấp tỉnh: mặc định mở
      return this._fold ? !(s.expanded || {})[key] : !!s.collapsed[key];
    },
    rows(me) {
      const s = this.st();
      // Sản lượng năm trước (vd Tết 2027 → sản lượng 2026) lấy từ bảng Mục tiêu sản lượng của năm đó
      const slOf = k => { const t = D().MucTieu.find(t => String(t.nam) === String(s.nam) && (String(t.khach_hang_id) === String(k.id) || (t.ma_kh && same(t.ma_kh, k.ma_kh)))); return t ? sumKeys(t, SL_KEYS) : 0; };
      return D().KhachHang.filter(k => canSeeKh(me, k) && (!s.nvkd || k.nvkd === s.nvkd) && search(s.q, k.ten, k.ma_kh))
        .map(k => { const lines = giftsOf(k, s.nam); return { k, sl: slOf(k), lines, qty: lines.reduce((a, x) => a + num(x.so_luong), 0), total: lines.reduce((a, x) => a + num(x.thanh_tien), 0) }; })
        .filter(r => !s.loc || (s.loc === 'chua' ? !r.lines.length : r.lines.length))
        .sort((a, b) => b.sl - a.sl || b.total - a.total || String(a.k.ten).localeCompare(b.k.ten, 'vi'));   // sản lượng cao → thấp
    },
    render() {
      const s = this.st(), me = myStaff(), nam = Number(s.nam);
      const years = [nam - 1, nam, nam + 1].filter((y, i, a) => a.indexOf(y) === i);
      const head0 = head('Hoạt động', `Đề xuất tặng quà Tết ${nam}`, 'Chọn quà (từ danh mục vật tư) cho từng khách hàng, theo nhân viên phụ trách',
        `<button class="btn" data-act="export">Xuất CSV</button>`);
      this._rows = null;
      if (!me) return head0 + `<div class="card"><div class="empty">Tài khoản ${Store.me ? `<b>${esc(Store.me.email)}</b>` : 'này'} chưa có trong danh sách <b>Nhân viên</b> nên chưa được giao khách hàng nào.</div></div>`;
      const rows = this._rows = this.rows(me);
      const tree = this._tree = grpTree(rows);
      this._fold = isManager(me);   // Admin / Quản lý: mặc định thu gọn theo nhóm → NVKD
      const visible = D().KhachHang.filter(k => canSeeKh(me, k));
      const sum = list => ({ sl: list.reduce((a, r) => a + r.sl, 0), n: list.length, done: list.filter(r => r.lines.length).length, loai: list.reduce((a, r) => a + r.lines.length, 0), qty: list.reduce((a, r) => a + r.qty, 0), total: list.reduce((a, r) => a + r.total, 0) });
      const all = sum(rows);
      const sumCells = (list, withName) => { const t = sum(list); return `<td class="num">${t.sl ? '<b>' + fmtSL(t.sl) + '</b>' : dash}</td><td class="muted small">${t.done}/${t.n} KH đã đề xuất</td><td class="num">${t.loai || dash}</td><td class="num">${t.qty ? fmtSL(t.qty) : dash}</td><td class="num">${t.total ? `<b>${fmt.money(t.total)}</b>` : dash}</td><td></td>`; };
      const row = r => `<tr data-row="${esc(r.k.id)}">
        <td><div class="name">${esc(r.k.ten)}</div><div class="meta muted small">${esc(r.k.ma_kh)}${r.k.tinh ? ' · ' + esc(r.k.tinh) : ''}</div></td>
        <td class="num">${r.sl ? fmtSL(r.sl) : dash}</td>
        <td class="gift-list">${r.lines.length ? r.lines.map(x => `<span class="gift-chip">${esc(x.ten_vt)} × ${fmtSL(x.so_luong)}</span>`).join('') : '<span class="muted">Chưa đề xuất</span>'}</td>
        <td class="num">${r.lines.length || dash}</td><td class="num">${r.qty ? fmtSL(r.qty) : dash}</td><td class="num">${r.total ? fmt.money(r.total) : dash}</td>
        <td><button class="btn btn-sm ${r.lines.length ? '' : 'btn-primary'}" data-act="gift" data-id="${esc(r.k.id)}">${r.lines.length ? 'Sửa quà' : 'Chọn quà'}</button></td></tr>`;
      // tổng hợp theo vật tư (để mua sắm)
      const byVt = {};
      rows.forEach(r => r.lines.forEach(x => { const e = byVt[x.ten_vt] = byVt[x.ten_vt] || { ten: x.ten_vt, dv: x.don_vi, qty: 0, tt: 0, kh: new Set() }; e.qty += num(x.so_luong); e.tt += num(x.thanh_tien); e.kh.add(r.k.id); }));
      const vtRows = Object.values(byVt).sort((a, b) => b.tt - a.tt);

      return head0 + `<div class="filters">
          <div class="field"><label>Năm</label><select class="input" data-filter="nam">${years.map(y => `<option value="${y}" ${String(y) === s.nam ? 'selected' : ''}>Tết ${y}</option>`).join('')}</select></div>
          ${khComboHtml(s)}
          ${isManager(me) || isLeader(me) || isSA(me) ? selectHtml('nvkd', 'NVKD phụ trách', uniq(visible.map(k => k.nvkd)), s.nvkd) : ''}
          <div class="field"><label>Hiển thị</label><select class="input" data-filter="loc"><option value="">Tất cả</option><option value="chua" ${s.loc === 'chua' ? 'selected' : ''}>Chưa đề xuất quà</option><option value="co" ${s.loc === 'co' ? 'selected' : ''}>Đã đề xuất quà</option></select></div>
        </div>
        <div class="kpis kpis-target">
          <div class="kpi"><div class="label">Khách hàng đã đề xuất</div><div class="value">${all.done} / ${all.n}</div></div>
          <div class="kpi"><div class="label">Sản lượng ${nam - 1}</div><div class="value">${fmtDS(all.sl)}</div><div class="hint">Theo bảng Mục tiêu sản lượng</div></div>
          <div class="kpi"><div class="label">Tổng số lượng quà</div><div class="value">${fmtSL(all.qty)}</div><div class="hint">${vtRows.length} loại vật tư</div></div>
          <div class="kpi"><div class="label">Tổng thành tiền</div><div class="value">${fmt.short(all.total)}</div><div class="hint">${fmt.money(all.total)}</div></div></div>
        <div class="table-wrap"><table class="target-table gift-table"><thead><tr><th>Khách hàng</th><th class="num">SL ${nam - 1} (${DV})</th><th>Quà đề xuất</th><th class="num">Số loại</th><th class="num">Tổng SL</th><th class="num">Thành tiền</th><th></th></tr></thead>
        ${tree.map(G => { const gClosed = this.isClosed(G.key); return `<tbody class="nv-group">
          <tr class="grp-row" data-act="toggle-nv" data-nv="${esc(G.key)}"><td><span class="chev ${gClosed ? 'closed' : ''}">${icon('chevron', 14)}</span><b>${esc(G.name)}</b><span class="muted small" style="margin-left:6px">${G.nvs.length} NVKD · ${G.rows.length} KH</span></td>${sumCells(G.rows)}</tr>
          ${gClosed ? '' : G.nvs.map(N => { const closed = this.isClosed(N.key); return `<tr class="nv-row" data-act="toggle-nv" data-nv="${esc(N.key)}"><td><span class="chev ${closed ? 'closed' : ''}">${icon('chevron', 14)}</span>${staff(N.name, false)}<span class="muted small" style="margin-left:6px">${N.rows.length} KH</span></td>${sumCells(N.rows)}</tr>${closed ? '' : N.rows.map(row).join('')}`; }).join('')}</tbody>`; }).join('')}
        </table>${rows.length ? '' : `<div class="empty">${visible.length ? 'Không có khách hàng phù hợp bộ lọc.' : 'Bạn chưa được giao khách hàng nào (cột "NVKD phụ trách" ở trang Khách hàng).'}</div>`}</div>
        ${vtRows.length ? `<div class="section-title">Tổng hợp theo vật tư (theo bộ lọc hiện tại)</div>
        <div class="table-wrap"><table><thead><tr><th>Vật tư</th><th>ĐVT</th><th class="num">Tổng SL</th><th class="num">Thành tiền</th><th class="num">Số KH</th></tr></thead><tbody>
          ${vtRows.map(e => `<tr><td><b>${esc(e.ten)}</b></td><td>${esc(e.dv)}</td><td class="num">${fmtSL(e.qty)}</td><td class="num">${fmt.money(e.tt)}</td><td class="num">${e.kh.size}</td></tr>`).join('')}
          <tr class="sum-row"><td colspan="2">Tổng (${all.done} khách hàng)</td><td class="num">${fmtSL(all.qty)}</td><td class="num"><b>${fmt.money(all.total)}</b></td><td class="num"><b>${all.done}</b></td></tr></tbody></table></div>` : ''}`;
    },
    mount() { if (this._rows) bindKhCombo('qua-tet', () => D().KhachHang.filter(k => canSeeKh(myStaff(), k))); },
    actions: {
      gift(ds) { openGiftForm(ds.id); },
      'toggle-nv'(ds) {
        const s = GiftPage.st();
        if (GiftPage._fold && !String(ds.nv).startsWith('t:')) { s.expanded = s.expanded || {}; s.expanded[ds.nv] = !s.expanded[ds.nv]; }
        else s.collapsed[ds.nv] = !s.collapsed[ds.nv];
        App.render();
      },
      export() {
        const s = GiftPage.st();
        const rows = (GiftPage._rows || []).flatMap(r => r.lines.map(x => ({ ...x, nam: s.nam, sl_nam_truoc: r.sl, ten_kh: r.k.ten, ma_kh: r.k.ma_kh, nvkd: r.k.nvkd, nhom_kd: UI.staffGroup(r.k.nvkd) || r.k.nhom_kd })));
        exportCsv(`tang-qua-tet-${s.nam}.csv`, [['nam', 'Năm'], ['nhom_kd', 'Nhóm KD'], ['nvkd', 'NVKD'], ['ma_kh', 'Mã KH'], ['ten_kh', 'Khách hàng'], ['sl_nam_truoc', 'Sản lượng năm trước (tấn)'], ['ten_vt', 'Vật tư'], ['don_vi', 'ĐVT'], ['don_gia', 'Đơn giá'], ['so_luong', 'Số lượng'], ['thanh_tien', 'Thành tiền']].map(([key, label]) => ({ key, label })), rows);
      },
    },
  };

  /* Popup chọn quà cho 1 khách hàng: gõ tên vật tư → chọn từ danh mục vật tư (hoặc tạo vật tư mới tại chỗ), nhập số lượng */
  function openGiftForm(khId) {
    const k = Store.get('KhachHang', khId);
    if (!k) return;
    const nam = GiftPage.st().nam;
    const canEdit = App.can('TangQua', 'sua') && canSeeKh(myStaff(), k);
    const canNewVt = canEdit && App.can('VatTu', 'them');
    const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();
    let lines = giftsOf(k, nam).map(x => ({ id: x.id, vat_tu_id: x.vat_tu_id, ten_vt: x.ten_vt, don_vi: x.don_vi, so_luong: qtyInput(x.so_luong),
      don_gia: num(x.don_gia) ? num(x.don_gia).toLocaleString('vi-VN') : '' }));
    let touched = false, menuList = [], menuIdx = 0;
    const money = l => Math.round(UI.parseQty(l.so_luong) * UI.parseMoney(l.don_gia));
    const total = () => lines.reduce((a, l) => a + money(l), 0);
    const have = v => lines.find(l => (l.vat_tu_id && String(l.vat_tu_id) === String(v.id)) || same(l.ten_vt, v.ten_vt));

    const m = UI.modal({
      title: `Đề xuất tặng quà Tết ${nam} · ${k.ten}`, wide: true,
      body: `<div class="muted small" style="margin-bottom:6px">${esc(k.ma_kh)} · NVKD ${esc(k.nvkd || '—')}${UI.staffGroup(k.nvkd) ? ' · ' + esc(UI.staffGroup(k.nvkd)) : ''}</div>
        ${canEdit ? `<div class="row sku-pick-row"><input class="input" id="gf-pick" placeholder="Lọc nhanh danh sách vật tư (không bắt buộc)" autocomplete="off">
          ${canNewVt ? '<button class="btn" data-gf="new">Tạo vật tư mới</button>' : ''}</div>
          <div class="gf-head"><b>Tích chọn vật tư tặng</b><span class="muted small" id="gf-count"></span></div><div class="gf-list" id="gf-list"></div>` : '<div class="muted small" style="margin-bottom:8px">Chỉ xem: bạn không có quyền sửa đề xuất quà của khách này.</div>'}
        <div id="gf-new" class="sku-new" hidden></div><div id="gf-body"></div>`,
      foot: `<span></span><div class="row"><button class="btn" data-gf="cancel">Đóng</button>${canEdit ? '<button class="btn btn-primary" data-gf="save">Lưu</button>' : ''}</div>`,
    });
    const $ = s => m.el.querySelector(s);

    const refresh = () => {
      lines.forEach((l, i) => { const c = m.el.querySelector(`tr[data-i="${i}"] [data-tt]`); if (c) c.textContent = fmt.money(money(l)); });
      const t = $('#gf-total'); if (t) t.textContent = fmt.money(total());
      const q = $('#gf-qty'); if (q) q.textContent = fmtSL(lines.reduce((a, l) => a + UI.parseQty(l.so_luong), 0));
      const b = $('[data-gf="save"]'); if (b) { b.disabled = !touched; b.textContent = touched ? 'Lưu' : 'Lưu'; }
    };
    const draw = () => {
      $('#gf-body').innerHTML = lines.length ? `<div class="table-wrap"><table class="target-table dp-table"><thead><tr><th>Vật tư</th><th>ĐVT</th><th class="num">Đơn giá (VNĐ)</th><th class="num">Số lượng</th><th class="num">Thành tiền</th><th></th></tr></thead>
        <tbody>${lines.map((l, i) => `<tr data-i="${i}">
          <td><div class="name">${esc(l.ten_vt)}</div></td><td>${esc(l.don_vi)}</td>
          <td class="num">${canEdit ? `<input class="input cell" data-f="don_gia" inputmode="numeric" value="${esc(l.don_gia)}">` : esc(l.don_gia)}</td>
          <td class="num">${canEdit ? `<input class="input cell" data-f="so_luong" inputmode="decimal" value="${esc(l.so_luong)}">` : esc(l.so_luong)}</td>
          <td class="num" data-tt></td>
          <td>${canEdit ? `<button class="btn btn-sm btn-ghost" data-gf="del" title="Bỏ vật tư này">${icon('x', 14)}</button>` : ''}</td></tr>`).join('')}</tbody>
        <tfoot><tr><td colspan="3">Tổng</td><td class="num" id="gf-qty"></td><td class="num" id="gf-total"></td><td></td></tr></tfoot></table></div>`
        : `<div class="muted small" style="padding:6px 0">Chưa có quà nào được đề xuất cho khách này.${canEdit ? ' Tích chọn vật tư ở danh sách phía trên để thêm.' : ''}</div>`;
      refresh();
    };
    const focusLine = (l, f = 'so_luong') => { const el = m.el.querySelector(`tr[data-i="${lines.indexOf(l)}"] [data-f="${f}"]`); if (el) { el.scrollIntoView({ block: 'nearest' }); el.focus(); el.select(); } };

    /* danh sách vật tư tích chọn (lọc nhanh bằng ô tìm, không bắt buộc) */
    const updateCount = () => { const c = $('#gf-count'); if (c) c.textContent = lines.length ? `Đã chọn ${lines.length} vật tư` : 'Chưa chọn vật tư nào'; };
    const drawList = () => {
      const box = $('#gf-list'); if (!box) return;
      const q = fold(($('#gf-pick') || { value: '' }).value);
      const list = (D().VatTu || []).filter(v => !q || fold(v.ten_vt).includes(q)).sort((a, b) => String(a.ten_vt).localeCompare(b.ten_vt, 'vi'));
      box.innerHTML = list.map(v => `<label class="gf-opt"><input type="checkbox" data-vt="${esc(v.id)}" ${have(v) ? 'checked' : ''}><span class="n">${esc(v.ten_vt)}</span><span class="t">${num(v.don_gia) ? num(v.don_gia).toLocaleString('vi-VN') + ' ₫' : ''}${v.don_vi ? ' / ' + esc(v.don_vi) : ''}</span></label>`).join('') ||
        `<div class="muted small" style="padding:8px">${(D().VatTu || []).length ? 'Không có vật tư nào khớp.' : 'Danh mục vật tư đang trống — bấm "Tạo vật tư mới".'}</div>`;
      updateCount();
    };
    const addItem = v => {   // vật tư vừa tạo mới: thêm vào đề xuất (đã được tích)
      if (!have(v)) lines.push({ id: '', vat_tu_id: v.id, ten_vt: v.ten_vt, don_vi: v.don_vi || '', so_luong: '1', don_gia: num(v.don_gia) ? num(v.don_gia).toLocaleString('vi-VN') : '' });
      touched = true; drawList(); draw();
    };

    /* tạo vật tư mới ngay tại đây (tên, đơn vị tính, đơn giá) → vào danh mục vật tư */
    const showNew = (typed = '') => {
      const box = $('#gf-new'); box.hidden = false;
      box.innerHTML = `<div class="section-title" style="margin-top:0">Vật tư mới (chưa có trong danh mục)</div>
        <div class="form-grid">
          <div class="field full"><label>Tên vật tư <span class="req">*</span></label><input class="input" id="gn-ten" value="${esc(typed)}"></div>
          <div class="field"><label>Đơn vị tính</label><input class="input" id="gn-dv" list="gn-dvl" placeholder="hộp, chai, cuốn…"><datalist id="gn-dvl">${OPT.donViVatTu.map(o => `<option value="${esc(o)}">`).join('')}</datalist></div>
          <div class="field"><label>Đơn giá (VNĐ)</label><input class="input" id="gn-gia" inputmode="numeric"></div>
        </div>
        <div class="row mt" style="justify-content:flex-end"><button class="btn btn-sm" data-gf="ns-cancel">Hủy</button><button class="btn btn-sm btn-primary" data-gf="ns-save">Tạo vật tư và thêm vào đề xuất</button></div>`;
      $('#gn-ten').focus();
    };
    const saveNew = async btn => {
      const d = { ten_vt: $('#gn-ten').value.trim(), don_vi: $('#gn-dv').value.trim(), don_gia: UI.parseMoney($('#gn-gia').value) || '' };
      if (!d.ten_vt) return toast('Nhập tên vật tư', true);
      if ((D().VatTu || []).some(x => same(x.ten_vt, d.ten_vt))) return toast('Vật tư "' + d.ten_vt + '" đã có trong danh mục — gõ tên ở ô tìm để chọn', true);
      btn.disabled = true; btn.textContent = 'Đang tạo…';
      try { const row = await Store.create('VatTu', d); $('#gf-new').hidden = true; $('#gf-new').innerHTML = ''; toast('Đã thêm vật tư ' + row.ten_vt + ' vào danh mục'); addItem(row); }
      catch (err) { toast('Lỗi: ' + err.message, true); btn.disabled = false; btn.textContent = 'Thử lại'; }
    };

    m.el.addEventListener('input', e => {
      if (e.target.id === 'gf-pick') return drawList();   // chỉ lọc danh sách tích chọn
      const f = e.target.dataset.f; if (!f) return;
      const l = lines[Number(e.target.closest('tr').dataset.i)];
      if (f === 'so_luong') e.target.value = UI.typeQty(e.target.value);
      else { const v = e.target.value.trim(); e.target.value = v === '' ? '' : UI.parseMoney(v).toLocaleString('vi-VN'); }
      l[f] = e.target.value; touched = true; refresh();
    });
    // Tích chọn vật tư: tích → thêm vào đề xuất (SL 1), bỏ tích → bỏ khỏi đề xuất
    m.el.addEventListener('change', e => {
      const cb = e.target.closest('input[data-vt]'); if (!cb) return;
      const v = (D().VatTu || []).find(x => String(x.id) === cb.dataset.vt); if (!v) return;
      if (cb.checked) { if (!have(v)) { lines.push({ id: '', vat_tu_id: v.id, ten_vt: v.ten_vt, don_vi: v.don_vi || '', so_luong: '1', don_gia: num(v.don_gia) ? num(v.don_gia).toLocaleString('vi-VN') : '' }); touched = true; } }
      else { const ex = have(v); if (ex) { lines.splice(lines.indexOf(ex), 1); touched = true; } }
      draw(); updateCount();
    });
    m.el.addEventListener('click', async e => {
      const b = e.target.closest('[data-gf]'); if (!b) return;
      e.preventDefault();
      const a = b.dataset.gf;
      if (a === 'new') return showNew($('#gf-pick').value.trim());
      if (a === 'ns-cancel') { $('#gf-new').hidden = true; return; }
      if (a === 'ns-save') return saveNew(b);
      if (a === 'del') { lines.splice(Number(b.closest('tr').dataset.i), 1); touched = true; draw(); return drawList(); }
      if (a === 'cancel') { if (!touched || confirm('Đóng và bỏ các thay đổi chưa lưu?')) m.close(); return; }
      if (a === 'save') {
        b.disabled = true; b.textContent = 'Đang lưu…';
        try {
          await Store.saveGifts(nam, k.id, lines.map(l => ({ id: l.id || undefined, vat_tu_id: l.vat_tu_id, ten_vt: l.ten_vt, don_vi: l.don_vi, so_luong: UI.parseQty(l.so_luong), don_gia: UI.parseMoney(l.don_gia) })));
          toast(`Đã lưu quà Tết cho ${k.ten}`); m.close(); App.render();
        } catch (err) { toast('Lỗi: ' + err.message, true); b.disabled = false; b.textContent = 'Lưu'; }
      }
    });
    m.el.addEventListener('keydown', e => {
      if (e.target.id === 'gf-pick') { if (e.key === 'Enter') e.preventDefault(); return; }
      if (e.key !== 'Enter') return;
      if (e.target.closest('#gf-new')) { e.preventDefault(); return saveNew($('[data-gf="ns-save"]')); }
      const f = e.target.dataset.f; if (!f) return;
      e.preventDefault();
      const all = [...m.el.querySelectorAll(`input[data-f="${f}"]`)]; const nx = all[all.indexOf(e.target) + 1]; if (nx) { nx.focus(); nx.select(); }
    });
    drawList();
    draw();
    setTimeout(() => { const f = canEdit ? $('#gf-pick') : null; f && f.focus(); }, 30);
  }

  /* Danh mục vật tư: tên, đơn vị tính, đơn giá + số liệu đã đề xuất tặng quà trong năm */
  const VatTuPage = {
    render() {
      const s = App.st('vat-tu', { q: '', nam: GiftPage.st().nam });
      const all = D().VatTu || [];
      const rows = all.filter(x => search(s.q, x.ten_vt, x.don_vi)).sort((a, b) => String(a.ten_vt).localeCompare(b.ten_vt, 'vi'));
      const use = {};
      (D().TangQua || []).filter(x => String(x.nam) === String(s.nam)).forEach(x => {
        const key = String(x.vat_tu_id || x.ten_vt); const e = use[key] = use[key] || { qty: 0, tt: 0, kh: new Set() };
        e.qty += num(x.so_luong); e.tt += num(x.thanh_tien); e.kh.add(x.khach_hang_id || x.ma_kh);
      });
      const u = x => use[String(x.id)] || use[String(x.ten_vt)] || { qty: 0, tt: 0, kh: new Set() };
      const nam = Number(s.nam), years = [nam - 1, nam, nam + 1];
      return head('Thiết lập', 'Danh mục vật tư', 'Vật tư dùng làm quà tặng: tên, đơn vị tính, đơn giá. Thêm ở đây hoặc ngay trong form đề xuất tặng quà.',
        `<button class="btn btn-primary" data-act="new">${icon('plus', 15)} Thêm vật tư</button>`) + dataIssues(['VatTu']) +
        `<div class="filters">
          <div class="field search"><label>Tìm vật tư</label><input class="input" data-filter="q" value="${esc(s.q)}" placeholder="Tên, đơn vị…"></div>
          <div class="field"><label>Số liệu đề xuất quà năm</label><select class="input" data-filter="nam">${years.map(y => `<option value="${y}" ${String(y) === s.nam ? 'selected' : ''}>Tết ${y}</option>`).join('')}</select></div>
        </div>
        <div class="table-wrap"><table><thead><tr><th>Tên vật tư</th><th>Đơn vị tính</th><th class="num">Đơn giá</th><th class="num">KH nhận (${nam})</th><th class="num">Tổng SL (${nam})</th><th class="num">Thành tiền (${nam})</th></tr></thead><tbody>
          ${rows.map(x => { const t = u(x); return `<tr class="clickable" data-act="edit" data-id="${esc(x.id)}"><td style="white-space:normal"><b>${esc(x.ten_vt)}</b></td><td>${esc(x.don_vi)}</td>
            <td class="num">${num(x.don_gia) ? fmt.money(x.don_gia) : dash}</td><td class="num">${t.kh.size || dash}</td><td class="num">${t.qty ? fmtSL(t.qty) : dash}</td><td class="num">${t.tt ? fmt.money(t.tt) : dash}</td></tr>`; }).join('')}
        </tbody></table>${rows.length ? '' : `<div class="empty">${all.length ? 'Không có vật tư phù hợp.' : 'Chưa có vật tư. Bấm "Thêm vật tư", hoặc dán vào tab VatTu trong Google Sheet (cột id, ten_vt, don_vi, don_gia).'}</div>`}</div>
        <p class="small muted mt">Mọi nhân viên được thêm vật tư mới; sửa / xóa vật tư đã có theo quyền ở trang Phân quyền.</p>`;
    },
    actions: {
      new() { openForm('VatTu', null, {}); },
      edit(ds) { openForm('VatTu', Store.get('VatTu', ds.id)); },
    },
  };

  /* ========================================================= */
  /* NHÂN VIÊN                                                  */
  /* ========================================================= */
  const Staff = {
    render() {
      const rows = D().NhanVien;
      return head('Thiết lập', 'Nhân viên', 'Danh sách dùng cho các ô "NVKD phụ trách", "Nhân viên gọi"…',
        `<button class="btn btn-primary" data-act="new">${icon('plus', 15)} Thêm nhân viên</button>`) +
        `<div class="table-wrap"><table><thead><tr><th>Họ tên</th><th>Email</th><th>SĐT</th><th>Nhóm KD</th><th>Vai trò</th><th>NVKD phụ trách</th><th class="num">Khách hàng</th><th class="num">Cơ hội mở</th><th>Trạng thái</th></tr></thead><tbody>
        ${rows.map(n => `<tr class="clickable" data-act="edit" data-id="${esc(n.id)}"><td>${staff(n.ten, false)}</td><td>${esc(n.email)}</td><td>${esc(n.sdt)}</td><td>${esc(n.nhom_kd)}</td><td>${esc(n.vai_tro)}</td><td class="small">${esc(n.nvkd_phu_trach || "")}</td>
          <td class="num">${D().KhachHang.filter(k => k.nvkd === n.ten).length}</td><td class="num">${D().CoHoi.filter(c => c.nvkd === n.ten && isOpen(c)).length}</td><td>${badge(n.trang_thai)}</td></tr>`).join('')}
        </tbody></table></div>`;
    },
    actions: {
      new() { openForm('NhanVien', null, { defaults: { trang_thai: 'Đang làm', vai_tro: 'NVKD' } }); },
      edit(ds) { openForm('NhanVien', Store.get('NhanVien', ds.id)); },
    },
  };

  /* ========================================================= */
  /* PHÂN QUYỀN: vai trò × mục × Xem / Thêm / Sửa / Xóa         */
  /* ========================================================= */
  const PermPage = {
    roles() { return uniq([...OPT.vaiTro, ...D().NhanVien.map(n => String(n.vai_tro || '').trim())]).filter(r => r && r.toLowerCase() !== 'admin'); },
    canEdit() {
      if (Store.mode === 'demo' && !myStaff()) return true;
      const me = myStaff(), role = String(me ? me.vai_tro : '').toLowerCase();
      if (role === 'admin') return true;
      if (Store.mode === 'demo') return role === 'quản lý';
      return role === 'quản lý' && !D().NhanVien.some(n => String(n.vai_tro || '').trim().toLowerCase() === 'admin' && n.trang_thai !== 'Nghỉ việc');
    },
    value(role, table, act) {
      const s = App.st('phan-quyen', {}), k = role + '|' + table + '|' + act;
      if (s.edits && k in s.edits) return s.edits[k];
      const row = (D().PhanQuyen || []).find(x => same(x.vai_tro, role) && same(x.bang, table));
      return row ? /^(x|1|true|có|co|yes|y)$/i.test(String(row[act] ?? '').trim()) : PERM.defaults(role, table)[act];
    },
    render() {
      const roles = this.roles();
      const s = App.st('phan-quyen', { role: roles.find(r => r === 'NVKD') || roles[0], edits: {} });
      if (!roles.includes(s.role)) s.role = roles[0];
      const edit = this.canEdit(), n = Object.keys(s.edits).length;
      return head('Thiết lập', 'Phân quyền', 'Chọn vai trò, tích quyền Xem / Thêm / Sửa / Xóa cho từng mục. Admin luôn có toàn quyền.',
        edit ? `<button class="btn" data-act="reset">Về mặc định</button><button class="btn btn-primary" data-act="save" ${n ? '' : 'disabled'}>Lưu phân quyền${n ? ` (${n})` : ''}</button>` : '') +
        `<div class="tabs perm-tabs">${roles.map(r => `<div class="tab ${r === s.role ? 'active' : ''}" data-act="role" data-r="${esc(r)}">${esc(r)} <span class="muted small">(${D().NhanVien.filter(x => same(x.vai_tro, r)).length})</span></div>`).join('')}</div>
        <div class="table-wrap"><table class="perm-table"><thead><tr><th>Mục</th>${PERM.acts.map(([, l]) => `<th class="c">${l}</th>`).join('')}</tr></thead><tbody>
          ${PERM.tables.map(([tb, label]) => `<tr><td><b>${esc(label)}</b></td>${PERM.acts.map(([a]) => {
            const v = this.value(s.role, tb, a), k = s.role + '|' + tb + '|' + a;
            return `<td class="c"><input type="checkbox" class="perm-cb ${k in s.edits ? 'dirty' : ''}" data-tb="${tb}" data-a="${a}" ${v ? 'checked' : ''} ${edit ? '' : 'disabled'}></td>`;
          }).join('')}</tr>`).join('')}
        </tbody></table></div>
        <p class="small muted mt">• <b>Xem</b>: thấy mục đó trên menu và dữ liệu của nó. • <b>Thêm / Sửa / Xóa</b>: nút tương ứng trên form. Mục tiêu sản lượng: <b>Sửa</b> = được nhập mục tiêu; NVKD / Trưởng nhóm vẫn chỉ thấy khách của mình / của nhóm.
        ${edit ? '' : '<br>Chỉ Admin được sửa phân quyền.'}</p>`;
    },
    mount() {
      document.querySelectorAll('.perm-cb').forEach(cb => cb.addEventListener('change', () => {
        const s = App.st('phan-quyen', {}), k = s.role + '|' + cb.dataset.tb + '|' + cb.dataset.a;
        s.edits[k] = cb.checked;
        const row = (D().PhanQuyen || []).find(x => same(x.vai_tro, s.role) && same(x.bang, cb.dataset.tb));
        const base = row ? /^(x|1|true|có|co|yes|y)$/i.test(String(row[cb.dataset.a] ?? '').trim()) : PERM.defaults(s.role, cb.dataset.tb)[cb.dataset.a];
        if (base === cb.checked) delete s.edits[k];
        App.render();
      }));
    },
    actions: {
      role(ds) { App.st('phan-quyen', {}).role = ds.r; App.render(); },
      reset() {
        const s = App.st('phan-quyen', {});
        PERM.tables.forEach(([tb]) => PERM.acts.forEach(([a]) => { s.edits[s.role + '|' + tb + '|' + a] = PERM.defaults(s.role, tb)[a]; }));
        App.render(); toast('Đã đặt về mặc định — bấm Lưu phân quyền để áp dụng');
      },
      async save() {
        const s = App.st('phan-quyen', {});
        const keys = uniq(Object.keys(s.edits).map(k => k.split('|').slice(0, 2).join('|')));
        const rows = keys.map(k => { const [vai_tro, bang] = k.split('|'); return { vai_tro, bang, ...Object.fromEntries(PERM.acts.map(([a]) => [a, PermPage.value(vai_tro, bang, a)])) }; });
        try { await Store.savePerms(rows); s.edits = {}; toast('Đã lưu phân quyền'); App.render(); }
        catch (err) { toast('Lỗi: ' + err.message, true); }
      },
    },
  };

  /* ========================================================= */
  /* NHẬT KÝ LÀM VIỆC                                           */
  /* ========================================================= */
  const LogPage = {
    visible(rows) { return isAdminUser() ? rows : []; },   // chỉ Admin xem nhật ký
    render() {
      const s = App.st('nhat-ky', { q: '', nguoi: '', hd: '', rows: null, err: '' });
      const all = s.rows ? this.visible(s.rows) : [];
      const rows = all.filter(r => (!s.nguoi || r.nguoi === s.nguoi) && (!s.hd || r.hanh_dong === s.hd) && search(s.q, r.nguoi, r.bang, r.doi_tuong, r.chi_tiet, r.hanh_dong));
      const ACT = { 'Thêm': 'b-green', 'Sửa': 'b-blue', 'Xóa': 'b-red', 'Đăng nhập': 'b-purple' };
      return head('Hoạt động', 'Nhật ký làm việc', s.rows ? `${rows.length} / ${all.length} thao tác gần nhất` : 'Đang tải…', '<button class="btn" data-act="refresh">Tải lại</button>') +
        (s.err ? `<div class="login-err">${esc(s.err)}</div>` : '') +
        `<div class="filters">
          <div class="field search"><label>Tìm kiếm</label><input class="input" data-filter="q" value="${esc(s.q)}" placeholder="Người dùng, mục, đối tượng…"></div>
          ${selectHtml('nguoi', 'Người dùng', uniq(all.map(r => r.nguoi)), s.nguoi)}
          ${selectHtml('hd', 'Hành động', uniq(all.map(r => r.hanh_dong)), s.hd)}
        </div>
        <div class="table-wrap"><table class="log-table"><thead><tr><th>Thời gian</th><th>Người dùng</th><th>Hành động</th><th>Mục</th><th>Đối tượng</th><th class="hide-mobile">Chi tiết</th></tr></thead><tbody>
          ${rows.map(r => `<tr><td class="nowrap">${fmt.dt(r.thoi_gian)}</td><td><div class="name">${esc(r.nguoi)}</div><div class="meta muted small">${esc(r.vai_tro)}${r.nhom_kd ? ' · ' + esc(r.nhom_kd) : ''}</div></td>
            <td><span class="badge ${ACT[r.hanh_dong] || ''}">${esc(r.hanh_dong)}</span></td><td>${esc(r.bang)}</td><td>${esc(r.doi_tuong)}</td><td class="hide-mobile muted small">${esc(r.chi_tiet)}</td></tr>`).join('')}
        </tbody></table>${s.rows ? (rows.length ? '' : '<div class="empty">Chưa có thao tác nào.</div>') : '<div class="empty">Đang tải nhật ký…</div>'}</div>`;
    },
    async load(force) {
      const s = App.st('nhat-ky', {});
      if (s.rows && !force) return;
      try { s.rows = await Store.getLog(); s.err = ''; } catch (e) { s.rows = []; s.err = 'Không tải được nhật ký: ' + e.message; }
      if (App.route === 'nhat-ky') App.render();
    },
    mount() { this.load(false); },
    actions: { refresh() { App.st('nhat-ky', {}).rows = null; LogPage.load(true); App.render(); } },
  };

  /* ========================================================= */
  /* DỮ LIỆU TRÙNG                                              */
  /* ========================================================= */
  const DupPage = {
    groups() {
      const g = dupGroups(D().KhachHang, KH_DUP_FIELDS).map(x => ({ ...x, tab: 'Khách hàng', name: r => `${r.ten} (${r.ma_kh || '—'})`, info: r => [r.mst && 'MST ' + r.mst, r.sdt, r.nvkd].filter(Boolean).join(' · ') }));
      dupGroups(D().SKU, [['ma_sku', 'Mã SKU', normKey, 1], ['ten_sku', 'Tên SKU', normKey, 3]]).forEach(x => g.push({ ...x, tab: 'Danh mục SKU', name: r => `${r.ma_sku} — ${r.ten_sku || ''}`, info: r => r.nhom || '' }));
      dupGroups(D().VatTu, [['ten_vt', 'Tên vật tư', normKey, 3]]).forEach(x => g.push({ ...x, tab: 'Danh mục vật tư', name: r => r.ten_vt, info: r => r.ma_vt || '' }));
      return g;
    },
    count() { return this.groups().length; },
    render() {
      const g = this.groups();
      return head('Thiết lập', 'Dữ liệu trùng', g.length ? `${g.length} nhóm dữ liệu bị trùng` : 'Không phát hiện dữ liệu trùng',
        '') +
        (g.length ? g.map(x => `<div class="card dup-card"><div class="card-body"><div class="between"><div><span class="badge b-red">${esc(x.tab)}</span> <b>${esc(x.label)}</b>: <span class="dup-val">${esc(x.value)}</span></div><span class="muted small">${x.rows.length} bản ghi</span></div>
          <ul class="dup-list">${x.rows.map(r => `<li><span class="name">${esc(x.name(r))}</span> <span class="muted small">${esc(x.info(r))}</span></li>`).join('')}</ul></div></div>`).join('')
          : '<div class="card"><div class="card-body empty">Không có khách hàng, SKU hoặc vật tư nào trùng mã / MST / SĐT / tên.</div></div>') +
        '<p class="small muted mt">Khách hàng được coi là trùng khi giống nhau mã KH, MST, SĐT hoặc tên (không phân biệt hoa thường, dấu). Khi tạo hoặc sửa khách hàng, hệ thống cũng cảnh báo ngay nếu trùng.</p>';
    },
    actions: {},
  };

  /* ---------------- Xuất CSV (mở được bằng Excel) ---------------- */
  function exportCsv(name, fields, rows) {
    const cols = fields.map(f => f.key);
    const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = '﻿' + [fields.map(f => q(f.label)).join(','), ...rows.map(r => cols.map(c => q(r[c])).join(','))].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  const VIEWS = { 'tong-quan': Dashboard, 'khach-hang': Customers, pipeline: Pipeline, telesale: Telesale, 'muc-tieu': Targets, 'thi-truong': Market, 'ke-hoach': Plan, 'nhan-vien': Staff, sku: SkuCatalog, 'vat-tu': VatTuPage, 'qua-tet': GiftPage, 'phan-quyen': PermPage, 'nhat-ky': LogPage, 'trung-lap': DupPage };
  App.isAdminUser = isAdminUser;
  window.App = App;
  App.start();
})();
