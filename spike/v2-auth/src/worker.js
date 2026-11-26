// SageLedger V2 auth spike: password -> signed cookie -> one group's ledger JSON from KV.
// Secrets (see scripts/make-dev-vars.mjs): AUTH_SALT, AUTH_ITERATIONS, ADMIN_HASH, GROUP_HASHES, SESSION_KEY.
import { DurableObject } from "cloudflare:workers";

const COOKIE = "sl_session";
const ADMIN = "*";
const enc = new TextEncoder();

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/login" && request.method === "POST") return login(request, env);
    if (url.pathname === "/api/logout" && request.method === "POST") return logout();
    if (url.pathname === "/api/ledger" && request.method === "GET") return ledger(request, env, url);
    return json({ error: "not found" }, 404);
  },
};

async function login(request, env) {
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  const guard = env.LOGIN_GUARD.get(env.LOGIN_GUARD.idFromName(ip));
  const slot = await guard.reserve(+env.MAX_FAILS, +env.FAIL_WINDOW_SEC * 1000, +env.BLOCK_SEC * 1000);
  if (!slot.ok) {
    return json({ error: "too many attempts" }, 429, { "Retry-After": String(slot.retryAfter) });
  }

  const body = await request.json().catch(() => ({}));
  const password = typeof body.password === "string" ? body.password : "";
  const who = password && password.length <= 256 ? await identify(password, env) : null;
  if (!who) return json({ error: "wrong password" }, 401);

  await guard.refund(); // only this attempt's slot; earlier failures still count
  const exp = Math.floor(Date.now() / 1000) + +env.SESSION_TTL_SEC;
  const token = await sign({ g: who, exp }, env);
  return json({ ok: true, admin: who === ADMIN, groups: who === ADMIN ? groupIds(env) : [who] }, 200, {
    "Set-Cookie": `${COOKIE}=${token}; HttpOnly; Secure; SameSite=Strict; Path=/api; Max-Age=${env.SESSION_TTL_SEC}`,
  });
}

function logout() {
  return json({ ok: true }, 200, {
    "Set-Cookie": `${COOKIE}=; HttpOnly; Secure; SameSite=Strict; Path=/api; Max-Age=0`,
  });
}

async function ledger(request, env, url) {
  const session = await readSession(request, env);
  if (!session) return json({ error: "unauthorized" }, 401);

  const asked = url.searchParams.get("group");
  let group;
  if (session.g === ADMIN) {
    if (!asked) return json({ groups: groupIds(env) });
    if (!groupIds(env).includes(asked)) return json({ error: "no such group" }, 404);
    group = asked;
  } else {
    if (asked && asked !== session.g) return json({ error: "forbidden" }, 403);
    group = session.g;
  }

  const data = await env.LEDGER.get(`ledger:${group}`);
  if (data === null) return json({ error: "no data yet" }, 404);
  return new Response(data, { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}

// --- password check: one PBKDF2 derivation, compared against every stored hash ---

function parseGroupHashes(env) {
  // "groupA:hex,groupB:hex"
  return env.GROUP_HASHES.split(",").map((p) => p.split(":")).filter(([id, h]) => id && h);
}

function groupIds(env) {
  return parseGroupHashes(env).map(([id]) => id);
}

async function identify(password, env) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: hexToBytes(env.AUTH_SALT), iterations: +env.AUTH_ITERATIONS },
    key,
    256,
  );
  const derived = new Uint8Array(bits);
  let match = null;
  for (const [id, hex] of [[ADMIN, env.ADMIN_HASH], ...parseGroupHashes(env)]) {
    const stored = hexToBytes(hex);
    if (stored.length === derived.length && crypto.subtle.timingSafeEqual(stored, derived) && !match) match = id;
  }
  return match;
}

// --- signed session cookie: base64url(json).base64url(hmac) ---

async function hmacKey(env) {
  return crypto.subtle.importKey("raw", hexToBytes(env.SESSION_KEY), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

async function sign(payload, env) {
  const body = b64url(enc.encode(JSON.stringify(payload)));
  const sig = await crypto.subtle.sign("HMAC", await hmacKey(env), enc.encode(body));
  return `${body}.${b64url(new Uint8Array(sig))}`;
}

async function readSession(request, env) {
  const cookie = request.headers.get("Cookie") ?? "";
  const token = cookie.split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  let ok = false;
  try {
    ok = await crypto.subtle.verify("HMAC", await hmacKey(env), fromB64url(sig), enc.encode(body));
  } catch {
    return null;
  }
  if (!ok) return null;
  const payload = JSON.parse(new TextDecoder().decode(fromB64url(body)));
  if (typeof payload.exp !== "number" || payload.exp < Date.now() / 1000) return null;
  return payload;
}

// --- brute-force guard: one Durable Object per client IP (strongly consistent, free plan = SQLite DO) ---

export class LoginGuard extends DurableObject {
  // Reserve one failure slot before checking the password (so parallel requests cannot all slip
  // through). A successful login refunds its own slot via refund().
  async reserve(maxFails, windowMs, blockMs) {
    const now = Date.now();
    let s = (await this.ctx.storage.get("s")) ?? { fails: 0, since: now, blockedUntil: 0 };
    if (s.blockedUntil > now) return { ok: false, retryAfter: Math.ceil((s.blockedUntil - now) / 1000) };
    if (now - s.since > windowMs) s = { fails: 0, since: now, blockedUntil: 0 };
    s.fails += 1;
    if (s.fails > maxFails) {
      s = { fails: 0, since: now + blockMs, blockedUntil: now + blockMs };
      await this.save(s, s.blockedUntil + windowMs);
      return { ok: false, retryAfter: Math.ceil(blockMs / 1000) };
    }
    await this.save(s, s.since + windowMs);
    return { ok: true };
  }

  async refund() {
    const s = await this.ctx.storage.get("s");
    if (s && s.fails > 0) {
      s.fails -= 1;
      await this.ctx.storage.put("s", s);
    }
  }

  async save(s, expiresAt) {
    await this.ctx.storage.put("s", s);
    await this.ctx.storage.setAlarm(expiresAt); // wipe the record once it can no longer matter
  }

  async alarm() {
    await this.ctx.storage.deleteAll();
  }
}

// --- helpers ---

function json(obj, status = 200, headers = {}) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });
}

function hexToBytes(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
  return out;
}

function b64url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(s) {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}
