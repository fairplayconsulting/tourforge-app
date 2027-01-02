// The only file that talks to the server. Access is decided there, for every request: this page hides nothing by itself.
import { URL_, KEY, AREAS } from './config.js?v=137ff15c9d';
export { AREAS };
const STORE = 'tfcoach';
let ses = null;
try { ses = JSON.parse(localStorage.getItem(STORE)); } catch { /* not signed in */ }
const keep = (s) => { ses = s && { access: s.access_token, refresh: s.refresh_token, until: Date.now() + (s.expires_in - 60) * 1000, id: s.user?.id ?? JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub };
  try { ses ? localStorage.setItem(STORE, JSON.stringify(ses)) : localStorage.removeItem(STORE); } catch { /* this visit only */ } };
export class Fail extends Error { constructor(code) { super(code); this.code = code; } }

async function call(path, { body, method = body ? 'POST' : 'GET', token, prefer } = {}) {
  let r; try { r = await fetch(URL_ + path, { method, headers: { apikey: KEY, 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }), ...(prefer && { prefer }) }, body: body && JSON.stringify(body) }); } catch { throw new Fail('offline'); }
  const text = await r.text(); let j = null; try { j = text ? JSON.parse(text) : null; } catch { /* not ours */ }
  if (!r.ok) throw Object.assign(new Fail(j?.code ?? j?.error_code ?? 'server'), { status: r.status });
  return j;
}
/** Takes the session out of the address a mail link opens, and out of the browser's history. */
export function fromLink() {
  const h = new URLSearchParams(location.hash.slice(1)); if (!h.has('access_token') && !h.has('error')) return null;
  history.replaceState(null, '', location.pathname);
  if (h.has('error')) return 'bad'; keep({ access_token: h.get('access_token'), refresh_token: h.get('refresh_token'), expires_in: +h.get('expires_in') || 3600 }); return 'in';
}
export const me = () => ses?.id ?? null;
export const mailLink = (email) => call(`/auth/v1/otp?redirect_to=${encodeURIComponent(location.origin + location.pathname)}`, { body: { email, create_user: false } });
export const password = async (email, pass) => keep(await call('/auth/v1/token?grant_type=password', { body: { email, password: pass } }));
export async function signOut() { const t = ses?.access; keep(null); if (t) await call('/auth/v1/logout?scope=local', { method: 'POST', token: t }).catch(() => {}); }
let fresh = null;
const renew = () => (fresh ??= call('/auth/v1/token?grant_type=refresh_token', { body: { refresh_token: ses.refresh } }).then(keep, (e) => { if (e.code !== 'offline') { keep(null); throw new Fail('signin'); } throw e; }).finally(() => { fresh = null; })); // one at a time: a refresh token works once
async function token() {
  if (!ses) throw new Fail('signin');
  if (Date.now() >= ses.until) await renew();
  return ses.access;
}
/** A server clock a second behind refuses a token it has just been given, so a refusal is tried once more with a new one. */
async function rest(path, o = {}, again = true) {
  try { return await call('/rest/v1/' + path, { ...o, token: await token() }); } catch (e) {
    if (e.status !== 401 || e.code === '42501') throw e;
    if (!again || !ses) { keep(null); throw new Fail('signin'); }
    await new Promise((r) => setTimeout(r, 1200)); await renew(); return rest(path, o, false);
  }
}
export const rows = (path) => rest(path);
export const rpc = (fn, args = {}) => rest('rpc/' + fn, { body: args });
export const add = (table, row) => rest(table, { body: row, prefer: 'return=minimal' });
export const close = (path, row) => rest(path, { method: 'PATCH', body: row, prefer: 'return=minimal' });
