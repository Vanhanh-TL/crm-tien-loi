/**
 * /api Ã¢â‚¬â€ trung gian giÃ¡Â»Â¯a giao diÃ¡Â»â€¡n vÃƒÂ  Google Apps Script (dÃƒÂ¹ng cho cÃ¡ÂºÂ£ Worker lÃ¡ÂºÂ«n Pages).
 * - GiÃ¡ÂºÂ¥u URL Apps Script + token khÃ¡Â»Âi trÃƒÂ¬nh duyÃ¡Â»â€¡t.
 * - Ã„ÂÃ„Æ’ng nhÃ¡ÂºÂ­p bÃ¡ÂºÂ±ng mÃƒÂ£ OTP qua email; sau khi Ã„â€˜Ã„Æ’ng nhÃ¡ÂºÂ­p, trÃƒÂ¬nh duyÃ¡Â»â€¡t giÃ¡Â»Â¯ cookie phiÃƒÂªn Ã„â€˜ÃƒÂ£ kÃƒÂ½ sÃ¡Â»â€˜.
 *
 * BiÃ¡ÂºÂ¿n mÃƒÂ´i trÃ†Â°Ã¡Â»Âng (Settings Ã¢â€ â€™ Variables and Secrets):
 *   APPS_SCRIPT_URL  = https://script.google.com/macros/s/xxxx/exec
 *   API_TOKEN        = trÃƒÂ¹ng API_TOKEN trong Script properties cÃ¡Â»Â§a Apps Script (cÃ…Â©ng dÃƒÂ¹ng Ã„â€˜Ã¡Â»Æ’ kÃƒÂ½ cookie)
 */
const DATA_ACTIONS = new Set(['all', 'list', 'create', 'update', 'delete', 'save_targets', 'save_sku_targets', 'save_perms', 'save_deal_items', 'save_gifts', 'get_log']);
const COOKIE = 'crm_session';
const SESSION_DAYS = 7;

export async function onRequestPost({ request, env }) {
  if (!env.APPS_SCRIPT_URL || !env.API_TOKEN) {
    return json({ ok: false, error: 'ChÃ†Â°a cÃ¡ÂºÂ¥u hÃƒÂ¬nh APPS_SCRIPT_URL / API_TOKEN' }, 503);
  }
  let body;
  try { body = await request.json(); } catch { return json({ ok: false, error: 'JSON khÃƒÂ´ng hÃ¡Â»Â£p lÃ¡Â»â€¡' }, 400); }
  const action = body.action;

  // ---- Ã„ÂÃ„Æ’ng nhÃ¡ÂºÂ­p ----
  if (action === 'otp_request') return json(await callScript(env, { action, email: body.email }));
  if (action === 'otp_verify') {
    const res = await callScript(env, { action, email: body.email, code: body.code });
    if (!res.ok) return json(res);
    const cookie = await makeSession(env, res.data);
    return json({ ok: true, data: res.data }, 200, { 'Set-Cookie': cookie });
  }
  if (action === 'logout') return json({ ok: true }, 200, { 'Set-Cookie': clearCookie() });

  // ---- DÃ¡Â»Â¯ liÃ¡Â»â€¡u: bÃ¡ÂºÂ¯t buÃ¡Â»â„¢c Ã„â€˜ÃƒÂ£ Ã„â€˜Ã„Æ’ng nhÃ¡ÂºÂ­p ----
  if (!DATA_ACTIONS.has(action)) return json({ ok: false, error: 'Action khÃƒÂ´ng hÃ¡Â»Â£p lÃ¡Â»â€¡' }, 400);
  const user = await readSession(env, request);
  if (!user) return json({ ok: false, needLogin: true, error: 'ChÃ†Â°a Ã„â€˜Ã„Æ’ng nhÃ¡ÂºÂ­p' }, 401);

  if (action === 'all') {
    // MÃ¡Â»â€”i lÃ¡ÂºÂ§n mÃ¡Â»Å¸ app: kiÃ¡Â»Æ’m tra lÃ¡ÂºÂ¡i quyÃ¡Â»Ân (phÃƒÂ²ng khi nhÃƒÂ¢n viÃƒÂªn Ã„â€˜ÃƒÂ£ bÃ¡Â»â€¹ chuyÃ¡Â»Æ’n "NghÃ¡Â»â€° viÃ¡Â»â€¡c") Ã¢â‚¬â€ gÃ¡Â»â„¢p chung 1 lÃ¡ÂºÂ§n gÃ¡Â»Âi vÃ¡Â»â€ºi lÃ¡ÂºÂ¥y dÃ¡Â»Â¯ liÃ¡Â»â€¡u
    const t0 = Date.now();
    const res = await callScript(env, { action: 'all', user: user.e, check: true });
    // Ã„Âo Ã„â€˜Ã¡Â»â„¢ trÃ¡Â»â€¦: tÃ¡Â»â€¢ng thÃ¡Â»Âi gian Cloudflare chÃ¡Â»Â Google, trong Ã„â€˜ÃƒÂ³ Apps Script tÃ¡Â»Â± xÃ¡Â»Â­ lÃƒÂ½ bao lÃƒÂ¢u
    res.timing = { google_ms: Date.now() - t0, script_ms: res.ms || null };
    if (res.needLogin) return json({ ok: false, needLogin: true, error: res.error }, 401, { 'Set-Cookie': clearCookie() });
    if (res.ok && !res.me) {   // Apps Script bÃ¡ÂºÂ£n cÃ…Â© chÃ†Â°a hÃ¡Â»â€” trÃ¡Â»Â£ "check" Ã¢â€ â€™ kiÃ¡Â»Æ’m tra riÃƒÂªng nhÃ†Â° trÃ†Â°Ã¡Â»â€ºc
      const chk = await callScript(env, { action: 'check_user', email: user.e });
      if (!chk.ok) return json({ ok: false, needLogin: true, error: chk.error }, 401, { 'Set-Cookie': clearCookie() });
      res.me = chk.data;
    }
    return json(res);
  }
  // `user` = email Ã„â€˜ÃƒÂ£ Ã„â€˜Ã„Æ’ng nhÃ¡ÂºÂ­p (lÃ¡ÂºÂ¥y tÃ¡Â»Â« cookie Ã„â€˜ÃƒÂ£ kÃƒÂ½, trÃƒÂ¬nh duyÃ¡Â»â€¡t khÃƒÂ´ng giÃ¡ÂºÂ£ mÃ¡ÂºÂ¡o Ã„â€˜Ã†Â°Ã¡Â»Â£c) Ã¢â€ â€™ Apps Script dÃƒÂ¹ng Ã„â€˜Ã¡Â»Æ’ phÃƒÂ¢n quyÃ¡Â»Ân
  return json(await callScript(env, { action, sheet: body.sheet, id: body.id, data: body.data, rows: body.rows, dealId: body.dealId, items: body.items, nam: body.nam, khId: body.khId, limit: body.limit, force_dup: body.force_dup, user: user.e }));
}

export function onRequestGet() {
  return json({ ok: false, error: 'DÃƒÂ¹ng POST' }, 405);
}

/* ---------------- helpers ---------------- */

function json(obj, status = 200, headers = {}) {
  return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers } });
}

async function callScript(env, payload) {
  const res = await fetch(env.APPS_SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ ...payload, token: env.API_TOKEN }),
    redirect: 'follow',
  });
  const text = await res.text();
  try { return JSON.parse(text); }
  catch { return { ok: false, error: 'Apps Script trÃ¡ÂºÂ£ vÃ¡Â»Â dÃ¡Â»Â¯ liÃ¡Â»â€¡u lÃ¡ÂºÂ¡ (kiÃ¡Â»Æ’m tra Web app Ã„â€˜ÃƒÂ£ Ã„â€˜Ã¡Â»Æ’ quyÃ¡Â»Ân "Anyone" vÃƒÂ  Ã„â€˜ÃƒÂ£ Deploy bÃ¡ÂºÂ£n mÃ¡Â»â€ºi)' }; }
}

const enc = new TextEncoder();
const b64url = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = s => atob(s.replace(/-/g, '+').replace(/_/g, '/'));

async function hmac(env, data) {
  const key = await crypto.subtle.importKey('raw', enc.encode('crm-session:' + env.API_TOKEN), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(await crypto.subtle.sign('HMAC', key, enc.encode(data)));
}

async function makeSession(env, user) {
  const payload = b64url(enc.encode(JSON.stringify({ e: user.email, n: user.ten || '', x: Date.now() + SESSION_DAYS * 864e5 })));
  const sig = await hmac(env, payload);
  return `${COOKIE}=${payload}.${sig}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}`;
}

function clearCookie() {
  return `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

async function readSession(env, request) {
  const m = (request.headers.get('Cookie') || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  if (!m) return null;
  const [payload, sig] = m[1].split('.');
  if (!payload || !sig || sig !== await hmac(env, payload)) return null;
  try {
    const s = JSON.parse(decodeURIComponent(escape(fromB64url(payload))));
    return s.x > Date.now() ? s : null;
  } catch { return null; }
}
