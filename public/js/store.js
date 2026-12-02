/* Lớp dữ liệu: chế độ LIVE gọi /api (Cloudflare → Apps Script → Google Sheet),
   chế độ DEMO lưu trong trình duyệt (localStorage) để xem thử khi chưa nối Sheet. */
(function () {
  const TABLES = ['KhachHang', 'CoHoi', 'ThiTruong', 'KeHoach', 'Telesale', 'HoatDong', 'NhanVien', 'MucTieu', 'SKU', 'MucTieuSKU', 'PhanQuyen', 'CoHoiSP', 'VatTu', 'TangQua'];
  const LS_KEY = 'crm-demo-v1';
  const CACHE_KEY = 'crm-live-cache-v1';   // dữ liệu lần tải trước (chế độ Google Sheet) để mở app hiện ngay

  const Store = {
    mode: 'demo',   // demo | live | login
    me: null,       // { email, ten } khi đã đăng nhập
    missing: [],    // bảng mà Apps Script không trả về (đang chạy Code.gs cũ)
    loginError: '',
    syncing: false,   // đang tải dữ liệu mới từ Google Sheet (đang hiện dữ liệu lần trước)
    pending: null,    // Promise tải ngầm; App vẽ lại khi xong
    data: Object.fromEntries(TABLES.map(t => [t, []])),

    async init() {
      // Có dữ liệu lần trước → hiện ngay, tải dữ liệu mới ở nền
      const cached = readCache();
      if (cached && location.protocol !== 'file:') {
        this.mode = 'live'; this.me = cached.me || null; this.missing = cached.missing || [];
        this.data = normalize({ ...this.data, ...cached.data });
        this.syncing = true;
        this.pending = this.fetchLive().finally(() => { this.syncing = false; });
        return;
      }
      try {
        const res = await call({ action: 'all' });
        if (res.ok) { this.applyLive(res); return; }
        if (res.needLogin) { this.mode = 'login'; this.loginError = res.error === 'Chưa đăng nhập' ? '' : res.error; return; }
        if (!res._noApi) { this.mode = 'error'; this.loginError = res.error || 'Lỗi không xác định'; return; }
        console.warn('API chưa sẵn sàng → chạy DEMO:', res.error);
      } catch (e) { this.mode = 'error'; this.loginError = String(e && e.message || e); return; }
      this.mode = 'demo';
      let saved = null;
      try { saved = JSON.parse(localStorage.getItem(LS_KEY)); } catch (e) { }
      this.data = saved || seed();
      if (!this.data.MucTieu || (this.data.MucTieu[0] && !('sl_ma_mau' in this.data.MucTieu[0]))) this.data.MucTieu = seedTargets(this.data.KhachHang);   // dữ liệu demo cũ
      if (!this.data.SKU) { this.data.SKU = seedSku(); this.data.MucTieuSKU = seedSkuTargets(this.data.MucTieu); }
      if (!this.data.PhanQuyen) this.data.PhanQuyen = [];
      if (!this.data.VatTu) { this.data.VatTu = seedVatTu(); this.data.TangQua = seedGifts(this.data.KhachHang, this.data.VatTu); }
      delete this.data.SanPham;   // Danh mục sản phẩm đã bỏ: chi tiết cơ hội lấy theo danh mục SKU
      if (!this.data.CoHoiSP || this.data.CoHoiSP.some(x => !x.ma_sku)) this.data.CoHoiSP = seedDealItems(this.data.CoHoi, this.data.SKU);
      this.persist();
    },

    applyLive(res) {
      this.timing = res.timing || null;
      if (this.timing) console.info('CRM tải dữ liệu:', this.timing.google_ms + ' ms chờ Google (Apps Script xử lý ' + this.timing.script_ms + ' ms)');
      this.mode = 'live'; this.me = res.me || this.me || null;
      this.missing = TABLES.filter(t => !Array.isArray(res.data[t]));
      this.data = normalize({ ...Object.fromEntries(TABLES.map(t => [t, []])), ...res.data });
      this.persist();
    },

    /* Tải dữ liệu mới khi đang hiện dữ liệu lần trước. Trả về 'ok' | 'login' | 'offline' */
    async fetchLive() {
      try {
        const res = await call({ action: 'all' });
        if (res.ok) { this.applyLive(res); return 'ok'; }
        if (res.needLogin) { clearCache(); this.mode = 'login'; this.loginError = res.error === 'Chưa đăng nhập' ? '' : res.error; return 'login'; }
        return 'offline';
      } catch (e) { return 'offline'; }
    },

    persist() {
      if (this.mode === 'live') { writeCache({ data: this.data, me: this.me, missing: this.missing, t: Date.now() }); return; }
      if (this.mode !== 'demo') return;
      try { localStorage.setItem(LS_KEY, JSON.stringify(this.data)); } catch (e) { }
    },

    resetDemo() { try { localStorage.removeItem(LS_KEY); } catch (e) { } location.reload(); },

    async reload() {
      if (this.mode !== 'live') return;
      const res = await call({ action: 'all' });
      if (res.ok) this.applyLive(res);
    },

    requestOtp(email) { return call({ action: 'otp_request', email }); },
    verifyOtp(email, code) { return call({ action: 'otp_verify', email, code }); },
    async logout() { clearCache(); await call({ action: 'logout' }); location.reload(); },

    get(table, id) { return this.data[table].find(r => String(r.id) === String(id)); },

    /* Chế độ xem thử vai trò (Admin): chỉ xem giao diện theo quyền, không ghi dữ liệu */
    guard() { if (this.preview) throw new Error('Đang ở chế độ xem thử vai trò — hãy thoát xem thử để lưu dữ liệu.'); },

    /* Khách hàng đã có dữ liệu ở bảng khác (cơ hội, cuộc gọi, mục tiêu, quà tết) → thông báo, không cho xóa */
    customerLinksMsg(k) {
      if (!k) return '';
      const mine = r => String(r.khach_hang_id) === String(k.id) || (r.ma_kh && String(r.ma_kh).trim().toLowerCase() === String(k.ma_kh || '').trim().toLowerCase());
      const pos = (r, fs) => fs.some(f => Number(r[f]) > 0);
      const D = this.data, parts = [];
      let n = (D.CoHoi || []).filter(mine).length; if (n) parts.push(n + ' cơ hội');
      n = (D.Telesale || []).filter(mine).length; if (n) parts.push(n + ' cuộc gọi Telesale');
      n = (D.MucTieu || []).filter(r => mine(r) && pos(r, ['sl_ma_mau', 'sl_kem_lanh', 'mt_ma_mau', 'mt_kem_lanh', 'sl_can_nong', 'mt_can_nong'])).length; if (n) parts.push('mục tiêu sản lượng');
      n = (D.MucTieuSKU || []).filter(r => mine(r) && pos(r, ['sl_nam_truoc', 'mt', 'mt_dat'])).length; if (n) parts.push(n + ' dòng mục tiêu SKU');
      n = (D.TangQua || []).filter(mine).length; if (n) parts.push(n + ' dòng đề xuất quà tết');
      return parts.length ? `Khách hàng "${k.ten}" đã có số liệu (${parts.join(', ')}) nên không thể xóa. Hãy xóa hoặc chuyển các dữ liệu đó trước.` : '';
    },

    /* Tải tệp đính kèm: Google Sheet → lưu vào Drive qua Apps Script; demo → giữ ngay trong trình duyệt (tối đa 400 KB) */
    async uploadFile(file) {
      if (file.size > 8 * 1024 * 1024) throw new Error(`"${file.name}" lớn hơn 8 MB`);
      const dataUrl = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(new Error('Không đọc được tệp')); r.readAsDataURL(file); });
      if (this.mode === 'live') {
        const res = await call({ action: 'upload_file', name: file.name, mime: file.type, b64: String(dataUrl).split(',')[1] || '' }, 120000);
        if (!res.ok) throw new Error(res.error);
        return res.data;
      }
      if (file.size > 400 * 1024) throw new Error('Bản demo chỉ nhận tệp tối đa 400 KB (bản thật lưu lên Google Drive, tối đa 8 MB)');
      return { name: file.name.replace(/[;|]/g, '-'), url: dataUrl };
    },

    /* Tạo SKU (Danh mục SKU) cho các SKU có trong Mục tiêu SKU nhưng chưa có trong danh mục */
    async createMissingSkus() {
      this.guard();
      if (this.mode === 'live') {
        const res = await call({ action: 'create_missing_skus' });
        if (!res.ok) throw new Error(res.error);
        this.data.SKU = res.data.skus;
        this.persist();
        return res.data.added;
      }
      const key = v => String(v || '').trim().toLowerCase(), seen = {}, added = [], now = new Date().toISOString();
      this.data.SKU.forEach(s => { seen[key(s.ma_sku)] = seen[key(s.ten_sku)] = true; });
      (this.data.MucTieuSKU || []).forEach(r => {
        const ma = String(r.ma_sku || '').trim(), ten = String(r.ten_sku || '').trim();
        if ((!ma && !ten) || seen[key(ma)] || seen[key(ten)]) return;
        this.data.SKU.push({ id: uid(), ma_sku: ma || ten, ten_sku: ten || ma, nhom: r.nhom_sp || '', trang_thai: 'Đang bán', ghi_chu: '', hang_ton: '', ngay_tao: now, ngay_cap_nhat: now, nguoi_tao: App.currentUser(), nguoi_cap_nhat: App.currentUser() });
        seen[key(ma)] = seen[key(ten)] = true; added.push(ma || ten);
      });
      if (added.length) { this.audit('Thêm', 'SKU', { ten_sku: added.length + ' SKU còn thiếu' }); this.persist(); }
      return added;
    },

    /* Nhật ký làm việc (chế độ demo ghi tại máy; chế độ Google Sheet do máy chủ ghi) */
    audit(act, table, rec, detail) {
      if (this.mode !== 'demo' || this.preview || table === 'HoatDong' || table === 'CoHoiSP') return;
      const NAME = { KhachHang: 'Khách hàng', CoHoi: 'Pipeline', Telesale: 'Telesale', ThiTruong: 'Thu thập thị trường', KeHoach: 'Kế hoạch thị trường', NhanVien: 'Nhân viên', SKU: 'Danh mục SKU', VatTu: 'Danh mục vật tư', MucTieu: 'Mục tiêu sản lượng', MucTieuSKU: 'Mục tiêu SKU', TangQua: 'Đề xuất tặng quà tết', PhanQuyen: 'Phân quyền' };
      const label = rec ? String(rec.ten || rec.ten_kh || rec.ten_sku || rec.ten_vt || rec.ma_kh || rec.ma_sku || (table === 'KeHoach' ? 'Kế hoạch ' + rec.thang : '') || (table === 'ThiTruong' ? rec.loai_thong_tin : '') || rec.id || '') : '';
      const who = App.currentUser(), st = this.data.NhanVien.find(n => n.ten === who) || {};
      (this.data.NhatKy = this.data.NhatKy || []).push({ id: uid(), thoi_gian: new Date().toISOString(), nguoi: who, email: '', vai_tro: st.vai_tro || '', nhom_kd: st.nhom_kd || '',
        hanh_dong: act, bang: NAME[table] || table, doi_tuong: label, chi_tiet: detail || '' });
    },

    /* Tải nhật ký làm việc (mới nhất trước). Chế độ Google Sheet: máy chủ đã lọc theo vai trò. */
    async getLog() {
      if (this.mode === 'live') {
        const res = await call({ action: 'get_log', limit: 500 });
        if (!res.ok) throw new Error(res.error);
        return res.data;
      }
      return (this.data.NhatKy || []).slice().sort((a, b) => String(b.thoi_gian).localeCompare(String(a.thoi_gian)));
    },

    async create(table, rec) {
      this.guard();
      const now = new Date().toISOString();
      const row = { ...rec, id: rec.id || uid(), ngay_tao: now, ngay_cap_nhat: now, nguoi_tao: App.currentUser(), nguoi_cap_nhat: App.currentUser() };
      if (this.mode === 'live') {
        let res = await call({ action: 'create', sheet: table, data: row });
        if (!res.ok && res.dup) {
          if (!confirm('⚠ ' + res.error + '\n\nVẫn lưu khách hàng này?')) throw new Error('Đã hủy vì trùng dữ liệu.');
          res = await call({ action: 'create', sheet: table, data: row, force_dup: true });
        }
        if (!res.ok) throw new Error(res.error);
        Object.assign(row, res.data);
      }
      this.data[table].push(row);
      this.audit('Thêm', table, row);
      this.persist();
      return row;
    },

    async update(table, id, patch) {
      const row = this.get(table, id);
      if (!row) throw new Error('Không tìm thấy bản ghi');
      this.guard();
      const next = { ...row, ...patch, ngay_cap_nhat: new Date().toISOString(), nguoi_cap_nhat: App.currentUser() };
      if (this.mode === 'live') {
        let res = await call({ action: 'update', sheet: table, id, data: patch });
        if (!res.ok && res.dup) {
          if (!confirm('⚠ ' + res.error + '\n\nVẫn lưu thay đổi này?')) throw new Error('Đã hủy vì trùng dữ liệu.');
          res = await call({ action: 'update', sheet: table, id, data: patch, force_dup: true });
        }
        if (!res.ok) throw new Error(res.error);
      }
      this.audit('Sửa', table, next, 'Sửa: ' + Object.keys(patch).filter(k => !/^(id|ngay_|nguoi_)/.test(k)).join(', '));
      Object.assign(row, next);
      this.persist();
      return row;
    },

    async remove(table, id) {
      this.guard();
      if (table === 'KhachHang' && this.mode !== 'live') {   // chế độ demo: giống máy chủ, khách đã có số liệu thì không cho xóa
        const msg = this.customerLinksMsg(this.get(table, id));
        if (msg) throw new Error(msg);
      }
      if (this.mode === 'live') {
        const res = await call({ action: 'delete', sheet: table, id });
        if (!res.ok) throw new Error(res.error);
      }
      this.audit('Xóa', table, this.get(table, id));
      this.data[table] = this.data[table].filter(r => String(r.id) !== String(id));
      if (table === 'CoHoi') this.data.CoHoiSP = (this.data.CoHoiSP || []).filter(x => String(x.co_hoi_id) !== String(id));
      this.persist();
    },

    /* Lưu nhiều mục tiêu sản lượng một lần (mỗi KH × năm 1 dòng). Trả về { saved, errors } */
    async saveTargets(rows) {
      this.guard();
      this.audit('Lưu mục tiêu', 'MucTieu', null, rows.length + ' khách hàng');
      let result;
      if (this.mode === 'live') {
        const res = await call({ action: 'save_targets', rows });
        if (!res.ok) throw new Error(res.error);
        result = res.data;
      } else {
        const now = new Date().toISOString();
        result = { saved: [], errors: [] };
        rows.forEach(r => {
          const kh = this.get('KhachHang', r.khach_hang_id);
          if (!kh) return result.errors.push({ khach_hang_id: r.khach_hang_id, error: 'Không tìm thấy khách hàng' });
          const cur = this.data.MucTieu.find(t => String(t.nam) === String(r.nam) && t.khach_hang_id === kh.id);
          result.saved.push({ ...(cur || { id: uid(), ngay_tao: now }), ...r, ma_kh: kh.ma_kh, ten_kh: kh.ten, nvkd: kh.nvkd, nhom_kd: kh.nhom_kd, nguoi_cap_nhat: App.currentUser(), ngay_cap_nhat: now });
        });
      }
      result.saved.forEach(row => {
        const i = this.data.MucTieu.findIndex(t => String(t.id) === String(row.id));
        if (i >= 0) this.data.MucTieu[i] = { ...this.data.MucTieu[i], ...row }; else this.data.MucTieu.push(row);
      });
      this.persist();
      return result;
    },

    /**
     * Lưu mục tiêu theo SKU của khách hàng: rows [{ nam, khach_hang_id, ma_sku, mt, sl_nam_truoc?, xoa? }].
     * Máy chủ tự cộng mục tiêu SKU lên mục tiêu nhóm (Mạ màu / Mạ kẽm + Mạ lạnh). Trả về { saved, deleted, errors, targets }
     */
    async saveSkuTargets(rows) {
      this.guard();
      this.audit('Lưu mục tiêu SKU', 'MucTieuSKU', null, rows.length + ' dòng SKU');
      let result;
      if (this.mode === 'live') {
        const res = await call({ action: 'save_sku_targets', rows });
        if (!res.ok) throw new Error(res.error);
        result = res.data;
      } else result = demoSaveSku(this, rows);
      const T = this.data.MucTieuSKU;
      this.data.MucTieuSKU = T.filter(x => !result.deleted.includes(x.id));
      result.saved.forEach(row => {
        const i = this.data.MucTieuSKU.findIndex(t => String(t.id) === String(row.id));
        if (i >= 0) this.data.MucTieuSKU[i] = { ...this.data.MucTieuSKU[i], ...row }; else this.data.MucTieuSKU.push(row);
      });
      result.targets.forEach(row => {
        const i = this.data.MucTieu.findIndex(t => String(t.id) === String(row.id));
        if (i >= 0) this.data.MucTieu[i] = { ...this.data.MucTieu[i], ...row }; else this.data.MucTieu.push(row);
      });
      this.persist();
      return result;
    },

    /* Lưu ma trận phân quyền: rows [{ vai_tro, bang, xem, them, sua, xoa }] */
    async savePerms(rows) {
      this.guard();
      this.audit('Lưu phân quyền', 'PhanQuyen', null, rows.length + ' dòng');
      let saved;
      if (this.mode === 'live') {
        const res = await call({ action: 'save_perms', rows });
        if (!res.ok) throw new Error(res.error);
        saved = res.data;
      } else {
        const now = new Date().toISOString();
        saved = rows.map(r => {
          const cur = this.data.PhanQuyen.find(x => x.vai_tro === r.vai_tro && x.bang === r.bang);
          const d = { vai_tro: r.vai_tro, bang: r.bang, ...Object.fromEntries(['xem', 'them', 'sua', 'xoa'].map(k => [k, r[k] ? 'x' : ''])), ngay_cap_nhat: now };
          return { ...(cur || { id: uid(), ngay_tao: now }), ...d };
        });
      }
      saved.forEach(row => {
        const i = this.data.PhanQuyen.findIndex(x => String(x.id) === String(row.id));
        if (i >= 0) this.data.PhanQuyen[i] = row; else this.data.PhanQuyen.push(row);
      });
      this.persist();
      return saved;
    },

    /* Lưu quà tặng của 1 khách hàng trong 1 năm (thêm / sửa / bớt dòng). Trả về { items, total } */
    async saveGifts(nam, khId, items) {
      this.guard();
      this.audit('Lưu quà tết', 'TangQua', this.get('KhachHang', khId), 'Năm ' + nam + ': ' + items.length + ' vật tư');
      let result;
      if (this.mode === 'live') {
        const res = await call({ action: 'save_gifts', nam, khId, items });
        if (!res.ok) throw new Error(res.error);
        result = res.data;
      } else {
        const kh = this.get('KhachHang', khId);
        if (!kh) throw new Error('Không tìm thấy khách hàng');
        const rows = items.filter(i => i.ten_vt || i.vat_tu_id).map(i => {
          const v = this.data.VatTu.find(x => x.id === i.vat_tu_id || x.ten_vt === i.ten_vt);
          const so_luong = Number(i.so_luong) || 0, don_gia = i.don_gia === '' || i.don_gia == null ? Number(v && v.don_gia) || 0 : Number(i.don_gia) || 0;
          return { id: i.id || uid(), nam: String(nam), khach_hang_id: kh.id, ma_kh: kh.ma_kh, ten_kh: kh.ten, nvkd: kh.nvkd, nhom_kd: kh.nhom_kd, vat_tu_id: v ? v.id : '',
            ten_vt: v ? v.ten_vt : i.ten_vt, don_vi: i.don_vi || (v && v.don_vi) || '', don_gia, so_luong, thanh_tien: Math.round(so_luong * don_gia), ghi_chu: i.ghi_chu || '', nguoi_cap_nhat: App.currentUser() };
        });
        result = { items: rows, total: rows.reduce((a, r) => a + r.thanh_tien, 0) };
      }
      this.data.TangQua = (this.data.TangQua || []).filter(x => !(String(x.nam) === String(nam) && String(x.khach_hang_id) === String(khId))).concat(result.items);
      this.persist();
      return result;
    },

    /* Lưu chi tiết sản phẩm của 1 cơ hội (thêm / sửa / bớt dòng). Giá trị cơ hội = tổng thành tiền. */
    async saveDealItems(dealId, items) {
      this.guard();
      this.audit('Lưu chi tiết cơ hội', 'CoHoi', this.get('CoHoi', dealId), items.length + ' SKU');
      let result;
      if (this.mode === 'live') {
        const res = await call({ action: 'save_deal_items', dealId, items });
        if (!res.ok) throw new Error(res.error);
        result = res.data;
      } else {
        const seen = new Set(), rows = [];
        items.forEach(i => {
          const k = this.data.SKU.find(s => s.id === i.sku_id || s.ma_sku === i.ma_sku);
          if (!k) { if (i.ma_sku || i.ten_sku) throw new Error('SKU "' + (i.ma_sku || i.ten_sku) + '" chưa có trong danh mục SKU.'); return; }
          if (seen.has(k.id)) return; seen.add(k.id);
          const so_luong = Number(i.so_luong) || 0, don_gia = Number(i.don_gia) || 0;
          rows.push({ id: i.id || uid(), co_hoi_id: dealId, sku_id: k.id, ma_sku: k.ma_sku, ten_sku: k.ten_sku, so_luong, don_vi: i.don_vi || 'tấn', don_gia, thanh_tien: Math.round(so_luong * don_gia), ghi_chu: i.ghi_chu || '' });
        });
        result = { items: rows, total: rows.reduce((a, r) => a + r.thanh_tien, 0) };
      }
      this.data.CoHoiSP = (this.data.CoHoiSP || []).filter(x => String(x.co_hoi_id) !== String(dealId)).concat(result.items);
      const deal = this.get('CoHoi', dealId);
      if (deal && result.items.length) deal.gia_tri = result.total;
      this.persist();
      return result;
    },

    /* Ghi nhật ký hoạt động (không chặn giao diện nếu lỗi) */
    log(loai, doi_tuong, doi_tuong_id, noi_dung, nguoi) {
      return this.create('HoatDong', {
        thoi_gian: new Date().toISOString(), loai, doi_tuong, doi_tuong_id, noi_dung,
        nguoi_thuc_hien: nguoi || App.currentUser(),
      }).catch(e => console.warn('log lỗi', e));
    },
  };

  const TIMEOUT_MS = 45000;   // Google Sheet chậm quá 45 giây → báo lỗi, không treo mãi
  async function call(body, timeoutMs) {
    if (location.protocol === 'file:') return { ok: false, error: 'file://', _noApi: true };
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeoutMs || TIMEOUT_MS);
    let r;
    try { r = await fetch('/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal }); }
    catch (e) { return { ok: false, error: e.name === 'AbortError' ? 'Google Sheet phản hồi quá chậm (quá ' + TIMEOUT_MS / 1000 + ' giây).' : 'Không kết nối được máy chủ. Kiểm tra mạng.' }; }
    finally { clearTimeout(timer); }
    const ct = r.headers.get('content-type') || '';
    if (!ct.includes('json')) return { ok: false, error: 'HTTP ' + r.status, _noApi: r.status === 404 };
    const res = await r.json();
    // Máy chủ chưa nối Google Sheet (chưa đặt APPS_SCRIPT_URL / API_TOKEN, hoặc chạy thử trên máy) → chế độ demo
    if (r.status === 503) res._noApi = true;
    // Phiên hết hạn giữa chừng → về màn hình đăng nhập
    if (res.needLogin) clearCache();
    if (res.needLogin && body.action !== 'all' && Store.mode === 'live') { alert('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.'); location.reload(); }
    return res;
  }

  /* Bản demo (không có máy chủ) của save_sku_targets — cùng quy tắc với Apps Script */
  const mtOf = x => (Number(x.mt) || 0) + (Number(x.mt_dat) || 0);   // mục tiêu SKU = hàng tồn + hàng đặt

  function demoSaveSku(store, rows) {
    const now = new Date().toISOString(), who = App.currentUser();
    const res = { saved: [], deleted: [], errors: [], targets: [] };
    let list = store.data.MucTieuSKU.map(x => ({ ...x }));
    const touched = new Set();
    rows.forEach(r => {
      const kh = store.get('KhachHang', r.khach_hang_id);
      const sku = store.data.SKU.find(s => s.ma_sku === r.ma_sku);
      const isSku = x => x.ma_sku === r.ma_sku || (!x.ma_sku && sku && x.ten_sku === sku.ten_sku);
      const cur = list.find(x => String(x.nam) === String(r.nam) && x.khach_hang_id === r.khach_hang_id && isSku(x))
        || list.find(x => String(x.nam) === String(Number(r.nam) - 1) && x.khach_hang_id === r.khach_hang_id && isSku(x) && !(mtOf(x) > 0));
      if (!kh || (!sku && !cur)) return res.errors.push({ ...r, error: !kh ? 'Không tìm thấy khách hàng' : 'Mã SKU không có trong danh mục' });
      touched.add(kh.id);
      if (r.xoa) {
        if (!cur) return;
        list = list.filter(x => x.id !== cur.id); res.deleted.push(cur.id);
        return;
      }
      // Chỉ SKU có hàng tồn (hang_ton = 1) mới nhập được mục tiêu hàng tồn; hàng đặt thì SKU nào cũng nhập được
      const stockOk = sku ? String(sku.hang_ton || '').trim() === '1' : true;
      if (!stockOk && r.mt !== undefined && r.mt !== null && r.mt !== '' && Number(r.mt) !== 0 && Number(r.mt) !== Number((cur && cur.mt) || 0)) {
        return res.errors.push({ ...r, error: 'SKU ' + sku.ma_sku + ' không có hàng tồn nên chỉ nhập được mục tiêu hàng đặt.' });
      }
      const row = { ...(cur || { id: uid(), ngay_tao: now }), nam: String(r.nam), khach_hang_id: kh.id, ma_kh: kh.ma_kh, ten_kh: kh.ten, nvkd: kh.nvkd, nhom_kd: kh.nhom_kd,
        ma_sku: r.ma_sku, sku_id: sku ? sku.id : (cur.sku_id || ''), ten_sku: sku ? sku.ten_sku : cur.ten_sku, nhom_sp: sku ? sku.nhom : cur.nhom_sp, nguoi_cap_nhat: who, ngay_cap_nhat: now };
      ['mt', 'mt_dat', 'sl_nam_truoc', 'ghi_chu'].forEach(k => { if (r[k] !== undefined) row[k] = r[k]; });
      if (r.sl_nam_truoc === undefined && !(cur && Number(cur.sl_nam_truoc) > 0)) {
        const pv = list.find(x => x.khach_hang_id === kh.id && String(x.nam) === String(Number(r.nam) - 1) && x.ma_sku === r.ma_sku && !(mtOf(x) > 0));
        if (pv) row.sl_nam_truoc = pv.sl_nam_truoc;
      }
      if (cur) Object.assign(cur, row); else list.push(row);
      res.saved.push(row);
    });
    touched.forEach(khId => {
      const nam = String(rows[0].nam), sums = {};
      list.filter(x => x.khach_hang_id === khId && String(x.nam) === nam && mtOf(x) > 0).forEach(x => {
        const g = /màu/i.test(x.nhom_sp) ? 'mt_ma_mau' : /nóng/i.test(x.nhom_sp) ? 'mt_can_nong' : 'mt_kem_lanh'; sums[g] = (sums[g] || 0) + mtOf(x);
      });
      if (!Object.keys(sums).length) return;
      const kh = store.get('KhachHang', khId);
      const cur = store.data.MucTieu.find(t => String(t.nam) === nam && t.khach_hang_id === khId);
      Object.keys(sums).forEach(g => { sums[g] = Math.round(sums[g] * 1000) / 1000; });
      res.targets.push({ ...(cur || { id: uid(), ngay_tao: now, nam, khach_hang_id: khId, ma_kh: kh.ma_kh, ten_kh: kh.ten, nvkd: kh.nvkd, nhom_kd: kh.nhom_kd }), ...sums, ngay_cap_nhat: now });
    });
    return res;
  }

  function readCache() { try { const c = JSON.parse(localStorage.getItem(CACHE_KEY)); return c && c.data ? c : null; } catch (e) { return null; } }
  function writeCache(c) { try { localStorage.setItem(CACHE_KEY, JSON.stringify(c)); } catch (e) { clearCache(); } }
  function clearCache() { try { localStorage.removeItem(CACHE_KEY); } catch (e) { } }

  /* SKU dán tay thiếu mã → lấy tên làm mã (máy chủ cũng tự ghi lại vào Sheet) */
  function normalize(d) {
    (d.SKU || []).forEach(s => { if (!String(s.ma_sku ?? '').trim() && String(s.ten_sku ?? '').trim()) s.ma_sku = String(s.ten_sku).trim(); });
    return d;
  }

  function uid() { return Math.random().toString(36).slice(2, 10); }

  /* ---------------- Dữ liệu mẫu cho chế độ DEMO ---------------- */
  function seed() {
    const d = Object.fromEntries(TABLES.map(t => [t, []]));
    const now = new Date();
    const iso = (offsetDays, h = 9) => { const x = new Date(now); x.setDate(x.getDate() + offsetDays); x.setHours(h, (offsetDays * 7 + 13) % 60, 0, 0); return x.toISOString(); };
    const day = off => iso(off).slice(0, 10);
    const month = now.toISOString().slice(0, 7);
    const pick = (arr, i) => arr[i % arr.length];

    const staff = [['Thu Hà', 'Nhóm KD1', 'Trưởng nhóm'], ['Hoàng Nam', 'Nhóm KD1', 'NVKD'], ['Khánh Duy', 'Nhóm KD2', 'NVKD'],
      ['Quỳnh Anh', 'Nhóm KD3', 'NVKD'], ['Mai Lan', 'Telesale', 'Telesale'], ['Đức Minh', 'Nhóm KD2', 'Admin'], ['Hồng Sa', '', 'SA']];
    staff.forEach(([ten, nhom_kd, vai_tro], i) => d.NhanVien.push({ id: 'nv' + i, ten, nhom_kd, vai_tro, nvkd_phu_trach: vai_tro === 'SA' ? 'Hoàng Nam; Khánh Duy' : '', trang_thai: 'Đang làm', tinh: ['Hà Nội', 'Hải Phòng', 'TP Hồ Chí Minh', 'Đà Nẵng', 'Bắc Ninh', 'Nghệ An'][i % 6], sdt: '09120000' + (10 + i), email: '', ngay_tao: iso(-90) }));
    const sales = staff.filter(s => s[2] !== 'Telesale').map(s => s[0]);

    const companies = ['Công ty TNHH An Phát', 'Công ty CP Sao Bắc Đẩu', 'Bắc Việt Media', 'Cảng Biển Logistics', 'Hải Đăng Group',
      'Tiến Phong Thương mại', 'Phương Đông Pharma', 'Á Châu Foods', 'Minh Long Xây dựng', 'Hoàng Gia Nội thất', 'Kim Ngân Trading',
      'Đại Việt Steel', 'Thành Công Plastic', 'Nam Sơn Agri', 'Hưng Thịnh Retail', 'Sông Hồng Dệt may', 'Bình Minh Electric',
      'Tân Á Packaging', 'Việt Nhật Auto', 'Gia Phú Hóa chất', 'Lộc Phát Nông sản', 'Trường Sơn Vận tải'];
    const contacts = ['Thu Trang', 'Mỹ Linh', 'Hồng Hạnh', 'Đăng Khoa', 'Bảo Long', 'Khánh Duy', 'Ngọc Mai', 'Quỳnh Anh', 'Đức Minh', 'Văn Hùng', 'Thanh Tâm'];
    const provinces = ['Hà Nội', 'Hưng Yên', 'Hải Phòng', 'Bắc Ninh', 'TP Hồ Chí Minh', 'Nghệ An', 'Ninh Bình', 'Đà Nẵng', 'Đồng Nai', 'Thanh Hóa'];
    companies.forEach((ten, i) => {
      const nv = pick(sales, i);
      const nhom = staff.find(s => s[0] === nv)[1];
      d.KhachHang.push({
        id: 'kh' + i, ma_kh: 'KH-' + String(i + 1).padStart(4, '0'), ten, loai: i % 6 === 5 ? 'Cá nhân' : 'Pháp nhân',
        mst: i % 4 === 3 ? '' : '010' + (7000000 + i * 1373), nguoi_lien_he: pick(contacts, i), chuc_vu: pick(['Giám đốc', 'Trưởng phòng mua hàng', 'Kế toán trưởng', 'Chủ cửa hàng'], i),
        sdt: '09' + String(10000000 + i * 734521).slice(0, 8), email: '', dia_chi: '', tinh: i % 7 === 6 ? '' : pick(provinces, i),
        nhom_kd: i % 9 === 8 ? '' : nhom, nvkd: nv, nguon: pick(OPT.nguon, i), trang_thai: pick(['Tiềm năng', 'Đang giao dịch', 'Tiềm năng', 'Đang giao dịch', 'Tạm dừng'], i),
        diem: pick(['A', 'B', 'C', 'B'], i), ghi_chu: '', ngay_tao: iso(-60 + i * 2), ngay_cap_nhat: iso(-i),
      });
    });

    const dealNames = ['Gói cung cấp vật tư Q1', 'Hợp đồng nguyên tắc 2027', 'Đơn hàng thử nghiệm', 'Mở rộng chi nhánh', 'Gói dịch vụ năm', 'Đơn bổ sung tháng'];
    for (let i = 0; i < 16; i++) {
      const kh = d.KhachHang[(i * 3) % d.KhachHang.length];
      const gd = pick(OPT.giaiDoan, i);
      d.CoHoi.push({
        id: 'ch' + i, ten: pick(dealNames, i), khach_hang_id: kh.id, ten_kh: kh.ten, gia_tri: (i % 5 + 1) * 35000000 + i * 4000000,
        giai_doan: gd, xac_suat: Stage.prob(gd),
        ngay_du_kien: day(i * 3 - 10), nvkd: kh.nvkd, ghi_chu: '', ngay_tao: iso(-30 + i), ngay_cap_nhat: iso(-i % 5),
      });
    }

    for (let i = 0; i < 24; i++) {
      const kh = d.KhachHang[(i * 5) % d.KhachHang.length];
      const kq = pick(['Không nghe máy', 'Quan tâm', 'Gọi lại sau', 'Hẹn gặp', 'Từ chối', 'Chốt đơn', 'Không nghe máy', 'Quan tâm'], i);
      d.Telesale.push({
        id: 'ts' + i, ngay: iso(-Math.floor(i / 6), 9 + (i % 8)), nhan_vien: i % 3 ? 'Mai Lan' : pick(sales, i), khach_hang_id: kh.id, ten_kh: kh.ten, sdt: kh.sdt,
        ket_qua: kq, thoi_luong_phut: kq === 'Không nghe máy' ? 0 : 2 + (i % 7), hen_goi_lai: kq === 'Gọi lại sau' || kq === 'Quan tâm' ? iso(i % 3 - 1, 14) : '',
        ghi_chu: kq === 'Quan tâm' ? 'Muốn nhận báo giá qua Zalo' : '', ngay_tao: iso(-Math.floor(i / 6)),
      });
    }

    const tt = [
      ['Đối thủ', 'Công ty X', 'Sản phẩm A', 185000, 'Đối thủ đang giảm giá 8% cho đơn trên 50 thùng, áp dụng đến cuối tháng.', 'Cao'],
      ['Giá bán', '', 'Sản phẩm B', 92000, 'Giá bán lẻ tại chợ đầu mối ổn định, đại lý phản ánh hàng về chậm.', 'Trung bình'],
      ['Khách hàng mới', '', '', '', 'Khu công nghiệp mới có 3 nhà máy đang tuyển nhà cung cấp, cần liên hệ phòng mua hàng.', 'Cao'],
      ['Nhu cầu thị trường', '', 'Sản phẩm C', '', 'Nhu cầu tăng mạnh dịp cuối năm, đại lý muốn nhập sớm.', 'Trung bình'],
      ['Đại lý / NPP', 'Công ty Y', '', '', 'NPP khu vực đang tìm nguồn hàng thay thế, có thể chuyển sang ta.', 'Cao'],
      ['Đối thủ', 'Công ty Z', 'Sản phẩm A', 179000, 'Đối thủ mở thêm kho tại khu vực, giao trong ngày.', 'Thấp'],
    ];
    for (let i = 0; i < 10; i++) {
      const [loai, doi_thu, san_pham, gia, noi_dung, muc_do] = pick(tt, i);
      d.ThiTruong.push({ id: 'tt' + i, ngay: day(-i * 2), nvkd: pick(sales, i + 1), tinh: pick(provinces, i * 2), khu_vuc: '', loai_thong_tin: loai, doi_thu, san_pham, gia, noi_dung, muc_do, link_anh: '', ngay_tao: iso(-i * 2) });
    }

    sales.forEach((nv, i) => {
      const ds = (3 + i) * 200000000;
      d.KeHoach.push({
        id: 'kp' + i, thang: month, tu_ngay: month + '-0' + (2 + i), den_ngay: month + '-0' + (4 + i), so_ngay: 3, tieu_de: 'Tuần ' + (49 + 0) + '/2026 · ' + pick(provinces, i) + ' · ' + nv, khach_hang_du_kien: '', nguoi_tham_gia: '', muc_tieu_chuyen_di: 'Tìm mới; Khảo sát', nvkd: nv, tinh: pick(provinces, i) + '; ' + pick(provinces, i + 1), khu_vuc: pick(['Tuyến phía Bắc', 'Tuyến trung tâm', 'KCN', 'Tuyến ven biển'], i),
        muc_tieu_doanh_so: ds, thuc_hien_doanh_so: Math.round(ds * (0.35 + i * 0.15)), muc_tieu_kh_moi: 10 + i * 2, thuc_hien_kh_moi: 4 + i * 2,
        so_luot_tham: 20 + i * 6, hoat_dong: 'Viếng thăm đại lý cấp 1, giới thiệu chính sách mới, thu thập giá đối thủ.', trang_thai: 'Đang thực hiện', ghi_chu: '', ngay_tao: iso(-20),
      });
    });

    d.CoHoi.slice(0, 6).forEach((c, i) => d.HoatDong.push({ id: 'hd' + i, thoi_gian: iso(-i), loai: 'Cơ hội', doi_tuong: 'KhachHang', doi_tuong_id: c.khach_hang_id, noi_dung: `Chuyển cơ hội "${c.ten}" sang ${c.giai_doan}`, nguoi_thuc_hien: c.nvkd }));
    d.Telesale.slice(0, 6).forEach((t, i) => d.HoatDong.push({ id: 'hdt' + i, thoi_gian: t.ngay, loai: 'Cuộc gọi', doi_tuong: 'KhachHang', doi_tuong_id: t.khach_hang_id, noi_dung: `Gọi điện: ${t.ket_qua}`, nguoi_thuc_hien: t.nhan_vien }));
    d.MucTieu = seedTargets(d.KhachHang);
    d.SKU = seedSku();
    d.MucTieuSKU = seedSkuTargets(d.MucTieu);
    d.VatTu = seedVatTu();
    d.TangQua = seedGifts(d.KhachHang, d.VatTu);
    d.CoHoiSP = seedDealItems(d.CoHoi, d.SKU);
    d.NhatKy = seedLog(d);
    return d;
  }

  /* Năm tặng quà Tết mặc định: từ tháng 6 trở đi là Tết năm sau */
  const giftYear = () => { const n = new Date(); return n.getMonth() >= 5 ? n.getFullYear() + 1 : n.getFullYear(); };

  function seedVatTu() {
    return [
      ['Giỏ quà Tết cao cấp', 'hộp', 850000], ['Hộp bánh kẹo Tết', 'hộp', 320000], ['Rượu vang đỏ', 'chai', 450000], ['Trà cao cấp', 'hộp', 380000],
      ['Túi quà Tết', 'túi', 120000], ['Lịch treo tường', 'cuốn', 65000], ['Phong bao lì xì', 'xấp', 30000], ['Khăn lụa', 'chiếc', 250000],
    ].map(([ten_vt, don_vi, don_gia], i) => ({ id: 'vt' + i, ten_vt, don_vi, don_gia, ghi_chu: '', nguoi_tao: 'Đức Minh' }));
  }

  /* Demo: một nửa số khách hàng đã có đề xuất quà Tết */
  function seedGifts(khList, vts) {
    const out = [], nam = String(giftYear());
    (khList || []).forEach((k, i) => {
      if (i % 2 === 1) return;
      [vts[i % vts.length], vts[(i + 3) % vts.length]].forEach((v, j) => {
        const so_luong = 1 + ((i + j) % 4);
        out.push({ id: `tq${i}_${j}`, nam, khach_hang_id: k.id, ma_kh: k.ma_kh, ten_kh: k.ten, nvkd: k.nvkd, nhom_kd: k.nhom_kd, vat_tu_id: v.id, ten_vt: v.ten_vt, don_vi: v.don_vi,
          don_gia: v.don_gia, so_luong, thanh_tien: so_luong * v.don_gia, ghi_chu: '', nguoi_cap_nhat: k.nvkd });
      });
    });
    return out;
  }

  /* Demo: 6 cơ hội đầu có chi tiết theo SKU; giá trị cơ hội = tổng thành tiền */
  function seedDealItems(deals, skus) {
    const out = [];
    (deals || []).slice(0, 6).forEach((c, i) => {
      [skus[(i * 2) % skus.length], skus[(i * 2 + 3) % skus.length]].forEach((k, j) => {
        const so_luong = 5 + i * 3 + j * 4, don_gia = 19000000 + ((i + j) % 4) * 1500000;
        out.push({ id: `ci${i}_${j}`, co_hoi_id: c.id, sku_id: k.id, ma_sku: k.ma_sku, ten_sku: k.ten_sku, so_luong, don_vi: 'tấn', don_gia, thanh_tien: so_luong * don_gia, ghi_chu: '' });
      });
      c.gia_tri = out.filter(x => x.co_hoi_id === c.id).reduce((a, x) => a + x.thanh_tien, 0);
    });
    return out;
  }

  /* Demo: vài dòng nhật ký làm việc mẫu */
  function seedLog(d) {
    const out = [], now = Date.now();
    const acts = [['Đăng nhập', '', '', ''], ['Thêm', 'Khách hàng', 'k', ''], ['Sửa', 'Pipeline', 'c', 'Sửa: giai_doan, xac_suat'], ['Lưu mục tiêu', 'Mục tiêu sản lượng', '', '3 khách hàng'], ['Thêm', 'Telesale', 't', '']];
    d.NhanVien.forEach((n, i) => {
      for (let j = 0; j < 3; j++) {
        const a = acts[(i + j) % acts.length];
        const obj = a[2] === 'k' ? (d.KhachHang[(i * 3 + j) % d.KhachHang.length] || {}).ten : a[2] === 'c' ? (d.CoHoi[(i + j) % d.CoHoi.length] || {}).ten : a[2] === 't' ? (d.Telesale[i % d.Telesale.length] || {}).ten_kh : '';
        out.push({ id: 'nk' + i + '_' + j, thoi_gian: new Date(now - (i * 5 + j * 3 + 1) * 3600e3).toISOString(), nguoi: n.ten, email: '', vai_tro: n.vai_tro, nhom_kd: n.nhom_kd, hanh_dong: a[0], bang: a[1], doi_tuong: obj || '', chi_tiet: a[3] });
      }
    });
    return out;
  }

  function seedSku() {
    return [
      ['MM-035-1070', 'Tôn mạ màu 0.35mm khổ 1070', 'Mạ màu', 'AZ50 · 0.35 x 1070'],
      ['MM-040-1200', 'Tôn mạ màu 0.40mm khổ 1200', 'Mạ màu', 'AZ70 · 0.40 x 1200'],
      ['MM-045-1200', 'Tôn mạ màu 0.45mm khổ 1200', 'Mạ màu', 'AZ70 · 0.45 x 1200'],
      ['MK-050-1200', 'Tôn mạ kẽm 0.50mm khổ 1200', 'Mạ kẽm', 'Z80 · 0.50 x 1200'],
      ['MK-100-1219', 'Tôn mạ kẽm 1.00mm khổ 1219', 'Mạ kẽm', 'Z120 · 1.00 x 1219'],
      ['ML-040-1200', 'Tôn mạ lạnh 0.40mm khổ 1200', 'Mạ lạnh', 'AZ100 · 0.40 x 1200'],
      ['ML-045-1200', 'Tôn mạ lạnh 0.45mm khổ 1200', 'Mạ lạnh', 'AZ100 · 0.45 x 1200'],
      ['ML-050-1219', 'Tôn mạ lạnh 0.50mm khổ 1219', 'Mạ lạnh', 'AZ150 · 0.50 x 1219'],
    ].map(([ma_sku, ten_sku, nhom, quy_cach], i) => ({ id: 'sku' + i, ma_sku, ten_sku, nhom, quy_cach, trang_thai: 'Đang bán', ghi_chu: '', hang_ton: ['MM-045-1200', 'MK-050-1200', 'ML-045-1200'].includes(ma_sku) ? '1' : '' }));
  }

  /* Demo: tách SL năm trước của mỗi KH ra 2 SKU mạ màu + 2 SKU kẽm/lạnh; KH đầu tiên đã đặt mục tiêu theo SKU */
  function seedSkuTargets(targets) {
    const out = [];
    const r1 = v => Math.round(v * 10) / 10;
    targets.slice(0, 12).forEach((t, i) => {
      const parts = [['MM-045-1200', 'Tôn mạ màu 0.45mm khổ 1200', 'Mạ màu', r1(t.sl_ma_mau * 0.6)], ['MM-040-1200', 'Tôn mạ màu 0.40mm khổ 1200', 'Mạ màu', r1(t.sl_ma_mau * 0.4)],
        ['MK-050-1200', 'Tôn mạ kẽm 0.50mm khổ 1200', 'Mạ kẽm', r1(t.sl_kem_lanh * 0.5)], ['ML-045-1200', 'Tôn mạ lạnh 0.45mm khổ 1200', 'Mạ lạnh', r1(t.sl_kem_lanh * 0.5)]];
      parts.forEach(([ma_sku, ten_sku, nhom_sp, sl], j) => out.push({
        id: `mts${i}_${j}`, nam: t.nam, khach_hang_id: t.khach_hang_id, ma_kh: t.ma_kh, ten_kh: t.ten_kh, nvkd: t.nvkd, nhom_kd: t.nhom_kd,
        ma_sku, ten_sku, nhom_sp, sl_nam_truoc: sl, mt: i === 0 ? Math.round(sl * 1.12) : '', mt_dat: i === 1 ? Math.round(sl * 1.05) : '', ghi_chu: '', nguoi_cap_nhat: t.nvkd,
      }));
      if (i === 0) {
        const sum = g => out.filter(x => x.khach_hang_id === t.khach_hang_id && (g === 'mau') === /màu/i.test(x.nhom_sp)).reduce((a, x) => a + (Number(x.mt) || 0), 0);
        t.mt_ma_mau = sum('mau'); t.mt_kem_lanh = sum('kem');
      }
    });
    return out;
  }

  /* Demo: sản lượng (tấn) năm nay theo KH (năm mục tiêu = năm sau), vài KH đã nhập mục tiêu */
  function seedTargets(khList) {
    const nam = String(new Date().getFullYear() + 1);
    return (khList || []).filter((k, i) => i % 5 !== 4).map((k, i) => {
      const mau = (i % 4 + 1) * 120 + i * 7.5, kem = (i % 3 + 1) * 180 + i * 11;
      return {
        id: 'mt' + i, nam, khach_hang_id: k.id, ma_kh: k.ma_kh, ten_kh: k.ten, nvkd: k.nvkd, nhom_kd: k.nhom_kd,
        sl_can_nong: i % 4 === 0 ? 600 + i * 17 : '', mt_can_nong: i % 8 === 0 ? 700 + i * 19 : '',
        sl_ma_mau: mau, sl_kem_lanh: kem, mt_ma_mau: i % 3 === 0 ? Math.round(mau * 1.15) : '',
        mt_kem_lanh: i % 3 === 0 ? Math.round(kem * 1.1) : '', ghi_chu: '', nguoi_cap_nhat: k.nvkd,
      };
    });
  }

  window.Store = Store;
})();
