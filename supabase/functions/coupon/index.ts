// Edge Function "coupon": sends the coupon email and the admin's hand-sent emails through Resend.
// Deploy with "Verify JWT" OFF (mail programs call the one-click unsubscribe without a key); every
// action below does its own check. Secret to set: RESEND_API_KEY. No keys or addresses live here.
// The rules (limits, consent, no duplicates) are in the database: schema.sql section 8.
//
//   POST {a:'request', course, email, optin, vid, path, website}   anyone; a signed-in user's own
//        address is taken from their session when own:true; test:true is accepted from an admin only
//   POST {a:'preview'|'test', kind, course, subject, body}          admin
//   POST {a:'send', kind, course, emails:[up to 25]}                admin
//   POST {a:'waiting'}                                              admin: queued or failed coupons
//   POST ?u=<token>                                                 one-click unsubscribe (RFC 8058)
const SITE = 'https://topicready.com';
const FROM = 'TopicReady <no-reply@topicready.com>', REPLY = 'contact@topicready.com';
// The old address keeps working while the site moves (January 2027).
const ORIGINS = [SITE, 'https://certprep.pratechlabs.com', 'http://localhost:8765'];
const env = (k) => Deno.env.get(k) || '';
const BASE = env('SUPABASE_URL');

function serviceKey() {
  // The new secret key first: the old service_role key stays in the environment after it is switched off.
  try { const k = JSON.parse(env('SUPABASE_SECRET_KEYS')).default; if (k) return k; } catch { /* no new key yet */ }
  return env('SUPABASE_SERVICE_ROLE_KEY');
}
// Calls a database function as the service role, or as the caller when jwt is given.
async function rpc(name, args, jwt) {
  const key = serviceKey(), h = { apikey: key, 'Content-Type': 'application/json' };
  if (jwt) h.Authorization = 'Bearer ' + jwt; else if (key.startsWith('eyJ')) h.Authorization = 'Bearer ' + key;
  const r = await fetch(BASE + '/rest/v1/rpc/' + name, { method: 'POST', headers: h, body: JSON.stringify(args || {}) });
  if (!r.ok) throw new Error(name + ' ' + r.status + ' ' + (await r.text()).slice(0, 200));
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}
// The signed-in caller's confirmed address, or ''.
async function userEmail(jwt) {
  if (!jwt) return '';
  const r = await fetch(BASE + '/auth/v1/user', { headers: { apikey: serviceKey(), Authorization: 'Bearer ' + jwt } });
  if (!r.ok) return '';
  const u = await r.json();
  return u && u.email && (u.email_confirmed_at || u.confirmed_at) ? u.email : '';
}

// ---- email text -> HTML and plain text ----
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function fill(s, v) { return s.replace(/\{\{(code|name|until)\}\}/g, (_, k) => v[k] || ''); }
const day = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
function render(subject, body, v, foot) {
  const inline = (s) => esc(fill(s, v)).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');
  const html = [], text = [];
  for (const b of body.replace(/\r\n/g, '\n').trim().split(/\n\s*\n/)) {
    const btn = b.trim().match(/^\{\{button:(.+?)\}\}$/);
    if (btn) {
      html.push('<p style="margin:22px 0"><a href="' + esc(v.link) + '" style="display:inline-block;background:#1B4F8A;color:#ffffff;font-weight:700;text-decoration:none;padding:12px 22px;border-radius:8px">' + esc(btn[1]) + '</a></p>');
      text.push(btn[1] + ': ' + v.link);
    } else if (/^- /.test(b) && b.split('\n').every((l) => /^- /.test(l))) {
      html.push('<ul style="margin:0 0 16px;padding-left:22px">' + b.split('\n').map((l) => '<li style="margin-bottom:6px">' + inline(l.slice(2)) + '</li>').join('') + '</ul>');
      text.push(fill(b, v).replace(/\*\*/g, ''));
    } else { html.push('<p style="margin:0 0 16px">' + inline(b) + '</p>'); text.push(fill(b, v).replace(/\*\*/g, '')); }
  }
  const f = foot.map((l) => l.url ? { h: '<a href="' + esc(l.url) + '" style="color:#5b6472">' + esc(l.t) + '</a>', t: l.t + ': ' + l.url } : { h: esc(l.t), t: l.t });
  return {
    subject: fill(subject, v).replace(/[\r\n]+/g, ' '),
    html: '<!DOCTYPE html><html lang="en"><body style="margin:0;background:#f4f7fb"><div style="max-width:560px;margin:0 auto;padding:28px 24px;background:#ffffff;font:16px/1.55 Arial,Helvetica,sans-serif;color:#1A2E45">' +
      html.join('') + '<hr style="border:0;border-top:1px solid #dce1e8;margin:26px 0 14px"><p style="margin:0;font-size:12px;line-height:1.6;color:#5b6472">' + f.map((x) => x.h).join('<br>') + '</p></div></body></html>',
    text: text.join('\n\n') + '\n\n--\n' + f.map((x) => x.t).join('\n'),
  };
}
const COUPON_FOOT = [{ t: 'You received this because you requested a coupon at topicready.com. If that was not you, you can ignore this email.' }];
const newsFoot = (postal, unsub) => [{ t: 'You received this because you asked for study tips and course news at topicready.com (formerly CertPrep).' },
  { t: 'Unsubscribe', url: unsub }, { t: 'TopicReady, ' + postal }];

// '' when Resend accepted it, else a short reason.
async function send(to, m, key, unsub) {
  const headers = unsub ? { 'List-Unsubscribe': '<' + BASE + '/functions/v1/coupon?u=' + unsub + '>', 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } : undefined;
  try {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST',
      headers: { Authorization: 'Bearer ' + env('RESEND_API_KEY'), 'Content-Type': 'application/json', 'Idempotency-Key': key },
      body: JSON.stringify({ from: FROM, to: [to], reply_to: REPLY, subject: m.subject, html: m.html, text: m.text, headers }) });
    if (r.ok) return '';
    const e = await r.json().catch(() => ({}));
    console.error('resend', r.status, e.name || '');
    return r.status === 429 && /quota/.test(e.name || '') ? 'quota' : 'Resend ' + r.status + ' ' + (e.name || '');
  } catch { return 'network'; }
}
const pause = (ms) => new Promise((r) => setTimeout(r, ms));// Resend allows 10 requests a second

async function sendCoupon(row, tpl) {
  const m = render(tpl.subject, tpl.body, { code: row.code, name: row.name, until: day(row.until), link: SITE + '/coupon/?t=' + row.token }, COUPON_FOOT);
  const err = await send(row.email, m, 'coupon-' + row.token + '-' + Date.parse(row.tried_at));
  await rpc('coupon_result', { p_id: row.id, p_error: err });
  return err;
}

const isAdmin = async (jwt) => !!jwt && (await rpc('is_admin', {}, jwt).catch(() => false)) === true;
async function request(b, req, jwt) {
  if (b.website) return { state: 'send' };// a bot filled the hidden field
  const own = b.own === true ? await userEmail(jwt) : '';
  if (b.own === true && !own) return { state: 'signin' };
  const test = b.test === true;
  if (test && !(await isAdmin(jwt))) return { state: 'signin' };
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim();
  const hash = ip ? [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip + serviceKey())))].slice(0, 12).map((x) => x.toString(16).padStart(2, '0')).join('') : '';
  const c = await rpc('coupon_claim', { p_email: own || String(b.email || ''), p_course: String(b.course || ''), p_optin: b.optin === true, p_signed: !!own, p_vid: String(b.vid || ''), p_path: String(b.path || ''), p_ip: hash, p_test: test });
  if (c.state !== 'send') return { state: c.state === 'sent' ? 'send' : c.state };// same answer whether or not the address was known
  const err = await sendCoupon(c.row, await rpc('mail_template', { p_kind: 'coupon', p_course: c.row.course }));
  return { state: err ? 'queued' : 'send' };
}

// Email 2's button: the free coupon while it is still the course's offer and in date, else the plain page.
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });
const tipsLink = (url, o) => o && o.active && o.url === url && today() <= o.until ? url : String(url).split('?')[0];
async function admin(b, jwt) {
  if (!(await isAdmin(jwt))) return { error: 'Admin sign-in needed.' };
  if (b.a === 'waiting') {
    const rows = await rpc('coupon_claim_waiting', { p_limit: 25 });let sent = 0, last = '';
    for (const r of rows) { const e = await sendCoupon(r, await rpc('mail_template', { p_kind: 'coupon', p_course: r.course })); if (e) last = e; else sent++; await pause(150); }
    return { sent, failed: rows.length - sent, reason: last };
  }
  const kind = String(b.kind || ''), course = String(b.course || '');
  const postal = await rpc('mail_setting', { p_key: 'postal' }), courseUrl = await rpc('mail_setting', { p_key: 'course_url' });
  if (b.a === 'preview' || b.a === 'test') {
    // The button opens the real page: the saved coupon for Email 1, the same link as a real send for Email 2.
    const offer = ((await rpc('coupon_admin', {}, jwt)).offers || []).find((x) => x.code === b.code);
    const page = kind === 'course' ? courseUrl : offer ? (kind === 'coupon' ? offer.url : tipsLink(offer.url, offer)) : '';
    const v = { code: String(b.code || 'CCAR-F'), name: String(b.name || 'Certification name'), until: day('2027-01-17'), link: page || SITE };
    const m = render(String(b.subject || ''), String(b.body || ''), v, kind === 'coupon' ? COUPON_FOOT : newsFoot(postal || '[postal address: add it in Settings]', SITE + '/coupon/'));
    if (b.a === 'preview') return m;
    const to = await userEmail(jwt);
    if (!(await rpc('mail_log_test'))) return { error: 'The daily email limit is reached.' };
    const err = await send(to, { ...m, subject: '[Test] ' + m.subject }, 'test-' + crypto.randomUUID());
    return err ? { error: 'Not sent: ' + err } : { sent: 1, to };
  }
  if (b.a === 'send') {
    const tpl = await rpc('mail_template', { p_kind: kind, p_course: course });
    if (!tpl) return { error: 'No text saved for this email.' };
    const c = await rpc('mail_claim', { p_kind: kind, p_course: course, p_emails: (Array.isArray(b.emails) ? b.emails : []).slice(0, 25).map(String) });
    if (c.error) return c;
    const offer = kind === 'tips' ? ((await rpc('coupon_admin', {}, jwt)).offers || []).find((x) => x.course === course) : null;
    let sent = 0, last = '';
    for (const r of c.rows) {
      const link = kind === 'course' ? courseUrl : tipsLink(r.url, offer);
      const m = render(tpl.subject, tpl.body, { code: r.code || '', name: r.name || '', until: '', link }, newsFoot(postal, SITE + '/coupon/?u=' + r.token));
      // After a quota error the rest would fail too: release them for another day.
      const err = last === 'quota' ? 'quota' : await send(r.email, m, kind + '-' + course + '-' + r.token, r.token);
      await rpc('mail_result', { p_kind: kind, p_course: course, p_email: r.email, p_ok: !err });
      if (err) last = err; else { sent++; await pause(150); }
    }
    return { sent, failed: c.rows.length - sent, skipped: (b.emails || []).length - c.rows.length, reason: last };
  }
  return { error: 'Unknown action.' };
}

Deno.serve(async (req) => {
  const o = req.headers.get('origin') || '';
  const cors = { 'Access-Control-Allow-Origin': ORIGINS.includes(o) ? o : SITE, 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', Vary: 'Origin' };
  const json = (d, s) => new Response(JSON.stringify(d), { status: s || 200, headers: { ...cors, 'Content-Type': 'application/json' } });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  try {
    const u = new URL(req.url).searchParams.get('u');
    if (u) { if (/^[0-9a-f-]{36}$/i.test(u)) await rpc('mail_unsub', { p_token: u }); return json({ ok: true }); }
    const raw = await req.text();
    if (raw.length > 20000) return json({ error: 'Too large' }, 413);
    const b = JSON.parse(raw), jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    return json(b.a === 'request' ? await request(b, req, jwt) : await admin(b, jwt));
  } catch (e) { console.error(String(e && e.message || e)); return json({ state: 'error', error: 'Something went wrong.' }, 500); }
});
