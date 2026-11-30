/**
 * /api â€” trung gian giá»¯a giao diá»‡n vÃ  Google Apps Script (dÃ¹ng cho cáº£ Worker láº«n Pages).
 * - Giáº¥u URL Apps Script + token khá»i trÃ¬nh duyá»‡t.
 * - ÄÄƒng nháº­p báº±ng mÃ£ OTP qua email; sau khi Ä‘Äƒng nháº­p, trÃ¬nh duyá»‡t giá»¯ cookie phiÃªn Ä‘Ã£ kÃ½ sá»‘.
 *
 * Biáº¿n mÃ´i trÆ°á»ng (Settings â†’ Variables and Secrets):
 *   APPS_SCRIPT_URL  = https://script.google.com/macros/s/xxxx/exec
 *   API_TOKEN        = trÃ¹ng API_TOKEN trong Script properties cá»§a Apps Script (cÅ©ng dÃ¹ng Ä‘á»ƒ kÃ½ cookie)
 */
const DATA_ACTIONS = new Set(['all', 'list', 'create', 'update', 'delete', 'save_targets', 'save_sku_targets', 'save_perms']);
const COOKIE = 'crm_session';
const SESSION_DAYS = 7;

export async function onRequestPost({ request, env }) {
  if (!env.APPS_SCRIPT_URL || !env.API_TOKEN) {
    return json({ ok: false, error: 'ChÆ°a cáº¥u hÃ¬nh APPS_SCRIPT_URL / API_TOKEN' }, 503);
  }
  let body;
  try { body = await request.json(); } catch { return json({ ok: false, error: 'JSON khÃ´ng há»£p lá»‡' }, 400); }
  const action = body.action;

  // ---- ÄÄƒng nháº­p ----
  if (action === 'otp_request') return json(await callScript(env, { action, email: body.email }));
  if (action === 'otp_verify') {
    const res = await callScript(env, { action, email: body.email, code: body.code });
    if (!res.ok) return json(res);
    const cookie = await makeSession(env, res.data);
    return json({ ok: true, data: res.data }, 200, { 'Set-Cookie': cookie });
  }
  if (action === 'logout') return json({ ok: true }, 200, { 'Set-Cookie': clearCookie() });

  // ---- Dá»¯ liá»‡u: báº¯t buá»™c Ä‘Ã£ Ä‘Äƒng nháº­p ----
  if (!DATA_ACTIONS.has(action)) return json({ ok: false, error: 'Action khÃ´ng há»£p lá»‡' }, 400);
  const user = await readSession(env, request);
  if (!user) return json({ ok: false, needLogin: true, error: 'ChÆ°a Ä‘Äƒng nháº­p' }, 401);

  if (action === 'all') {
    // Má»—i láº§n má»Ÿ app: kiá»ƒm tra láº¡i quyá»n (phÃ²ng khi nhÃ¢n viÃªn Ä‘Ã£ bá»‹ chuyá»ƒn "Nghá»‰ viá»‡c") â€” gá»™p chung 1 láº§n gá»i vá»›i láº¥y dá»¯ liá»‡u
    const t0 = Date.now();
    const res = await callScript(env, { action: 'all', user: user.e, check: true });
    // Äo Ä‘á»™ trá»…: tá»•ng thá»i gian Cloudflare chá» Google, trong Ä‘Ã³ Apps Script tá»± xá»­ lÃ½ bao lÃ¢u
    res.timing = { google_ms: Date.now() - t0, script_ms: res.ms || null };
    if (res.needLogin) return json({ ok: false, needLogin: true, error: res.error }, 401, { 'Set-Cookie': clearCookie() });
    if (res.ok && !res.me) {   // Apps Script báº£n cÅ© chÆ°a há»— trá»£ "check" â†’ kiá»ƒm tra riÃªng nhÆ° trÆ°á»›c
      const chk = await callScript(env, { action: 'check_user', email: user.e });
      if (!chk.ok) return json({ ok: false, needLogin: true, error: chk.error }, 401, { 'Set-Cookie': clearCookie() });
      res.me = chk.data;
    }
    return json(res);
  }
  // `user` = email Ä‘Ã£ Ä‘Äƒng nháº­p (láº¥y tá»« cookie Ä‘Ã£ kÃ½, trÃ¬nh duyá»‡t khÃ´ng giáº£ máº¡o Ä‘Æ°á»£c) â†’ Apps Script dÃ¹ng Ä‘á»ƒ phÃ¢n quyá»n
  return json(await callScript(env, { action, sheet: body.sheet, id: body.id, data: body.data, rows: body.rows, user: user.e }));
}

export function onRequestGet() {
  return json({ ok: false, error: 'DÃ¹ng POST' }, 405);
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
  catch { return { ok: false, error: 'Apps Script tráº£ vá» dá»¯ liá»‡u láº¡ (kiá»ƒm tra Web app Ä‘Ã£ Ä‘á»ƒ quyá»n "Anyone" vÃ  Ä‘Ã£ Deploy báº£n má»›i)' }; }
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
