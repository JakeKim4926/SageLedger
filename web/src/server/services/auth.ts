// 비밀번호 확인(PBKDF2)과 서명된 세션 쿠키 (docs/spec.md 4.1). V2 스파이크에서 검증한 방식.

import { ADMIN, type Env, type Session } from "../env";
import { ledgerStore } from "../storage/ledgerStore";

const enc = new TextEncoder();
export const COOKIE = "sl_session";
export const MAX_PASSWORD_LENGTH = 256;

/** 배포 단위 소금 하나로 한 번만 유도하고 모든 해시와 비교한다 (그룹 수만큼 PBKDF2 를 돌리지 않으려고). */
export async function hashPassword(password: string, env: Env): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: hexToBytes(env.AUTH_SALT), iterations: Number(env.AUTH_ITERATIONS) },
    key,
    256,
  );
  return bytesToHex(new Uint8Array(bits));
}

/** 비밀번호의 주인: 장부(그룹 ID 또는 관리자) 또는 게임 회원. */
export type Owner = { kind: "ledger"; who: string; hash: string } | { kind: "game"; playerId: string };

/** 비밀번호의 주인을 찾는다. 없으면 null. */
export async function identify(password: string, env: Env): Promise<Owner | null> {
  return ownerOf(await hashPassword(password, env), env);
}

export async function ownerOf(derivedHex: string, env: Env): Promise<Owner | null> {
  const derived = hexToBytes(derivedHex);
  const candidates: [string, string][] = [[ADMIN, env.ADMIN_HASH], ...Object.entries(await ledgerStore.groupHashes(env.LEDGER))];
  let found: Owner | null = null;
  for (const [who, hex] of candidates) {
    if (sameBytes(hexToBytes(hex), derived) && !found) found = { kind: "ledger", who, hash: hex }; // 끝까지 다 비교 (시간 차이 줄이기)
  }
  if (found) return found;
  const playerId = await ledgerStore.playerByHash(env.LEDGER, derivedHex);
  return playerId ? { kind: "game", playerId } : null;
}

export function fingerprint(hashHex: string): string {
  return hashHex.slice(0, 16);
}

/** 세션의 비밀번호가 아직 유효한지: 지금 저장된 해시의 지문과 같아야 한다. */
export async function sessionStillValid(session: Session, env: Env): Promise<boolean> {
  const current = session.g === ADMIN ? env.ADMIN_HASH : (await ledgerStore.groupHashes(env.LEDGER))[session.g];
  return !!current && fingerprint(current) === session.fp;
}

export async function signSession(session: Session, env: Env): Promise<string> {
  const body = b64url(enc.encode(JSON.stringify(session)));
  const sig = await crypto.subtle.sign("HMAC", await hmacKey(env), enc.encode(body));
  return `${body}.${b64url(new Uint8Array(sig))}`;
}

export async function verifySession(token: string | undefined, env: Env, now: Date): Promise<Session | null> {
  const [body, sig] = (token ?? "").split(".");
  if (!body || !sig) return null;
  try {
    if (!(await crypto.subtle.verify("HMAC", await hmacKey(env), fromB64url(sig), enc.encode(body)))) return null;
    const s = JSON.parse(new TextDecoder().decode(fromB64url(body))) as Session;
    if (typeof s.g !== "string" || typeof s.fp !== "string" || typeof s.exp !== "number") return null;
    return s.exp > now.getTime() / 1000 ? s : null;
  } catch {
    return null;
  }
}

/** 업로드 토큰 확인: SHA-256(토큰) == UPLOAD_TOKEN_HASH. */
export async function uploadTokenOk(token: string, env: Env): Promise<boolean> {
  if (!token || !env.UPLOAD_TOKEN_HASH) return false;
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(token)));
  return sameBytes(digest, hexToBytes(env.UPLOAD_TOKEN_HASH));
}

async function hmacKey(env: Env): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", hexToBytes(env.SESSION_KEY), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);
}

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && crypto.subtle.timingSafeEqual(a, b);
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(Math.floor(hex.length / 2));
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function b64url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(s: string): Uint8Array {
  return Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
}
