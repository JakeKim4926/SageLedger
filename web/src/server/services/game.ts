// 게임 출입증과 게임 회원의 개인 비밀번호 (docs/spec.md 3.5, 4.1).
// 게임(/game)은 다른 Worker 이고 공개키로 출입증을 확인만 한다. 회원 이름은 서버에 두지 않는다.

import { MEMBER_ID } from "../../shared/contract";
import type { Env } from "../env";
import { ledgerStore } from "../storage/ledgerStore";
import { b64url, hashPassword, MAX_PASSWORD_LENGTH, ownerOf } from "./auth";
import { MIN_GROUP_PASSWORD_LENGTH } from "./ledger";

export const TICKET_COOKIE = "sage_pass";
const enc = new TextEncoder();

/** 게임이 받는 출입증: ES256 JWT, sub = 게임 회원 ID. */
export async function signTicket(playerId: string, maxAge: number, env: Env, now: Date): Promise<string> {
  const key = await crypto.subtle.importKey(
    "jwk", JSON.parse(env.GAME_SIGN_KEY) as JsonWebKey, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const part = (value: unknown) => b64url(enc.encode(JSON.stringify(value)));
  const body = `${part({ alg: "ES256", typ: "JWT" })}.${part({ sub: playerId, exp: Math.floor(now.getTime() / 1000) + maxAge })}`;
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(body));
  return `${body}.${b64url(new Uint8Array(sig))}`;
}

export const players = {
  /** 게임 회원 추가·비밀번호 변경. 장부 비밀번호나 다른 게임 회원과 같으면 거부 (로그인 대상이 모호해짐). */
  async setPassword(env: Env, id: string, password: unknown): Promise<string | null> {
    if (!MEMBER_ID.test(id)) return "bad player id";
    if (typeof password !== "string" || password.length < MIN_GROUP_PASSWORD_LENGTH
      || password.length > MAX_PASSWORD_LENGTH) {
      return `password must be ${MIN_GROUP_PASSWORD_LENGTH}-${MAX_PASSWORD_LENGTH} characters`;
    }
    const hash = await hashPassword(password, env);
    const owner = await ownerOf(hash, env);
    if (owner && !(owner.kind === "game" && owner.playerId === id)) return "password already used";
    if (!owner) await ledgerStore.putPlayer(env.LEDGER, id, hash);
    return null;
  },

  /** 이미 받은 출입증은 기한까지 통한다 (게임 명세 Q-69). */
  async remove(env: Env, id: string): Promise<string | null> {
    if (!MEMBER_ID.test(id)) return "bad player id";
    await ledgerStore.deletePlayer(env.LEDGER, id);
    return null;
  },
};
