// 그룹 데이터 읽기·쓰기 규칙 (routes 는 storage 를 직접 건드리지 않는다).

import type { ShareReply } from "../../shared/api";
import type { Env } from "../env";
import { type Blob, ledgerStore } from "../storage/ledgerStore";
import { hashPassword, MAX_PASSWORD_LENGTH } from "./auth";
import { type ShareState, shareState } from "./shareState";

export const MIN_GROUP_PASSWORD_LENGTH = 6; // 기존 장부 read 비밀번호를 그대로 쓴다 (명세 5장, 2026-11-28)

export const groupData = {
  bundleText: (env: Env, id: string) => ledgerStore.bundleText(env.LEDGER, id),
  avatar: (env: Env, id: string, memberId: string) => ledgerStore.avatar(env.LEDGER, id, memberId),
  putBundle: (env: Env, id: string, text: string) => ledgerStore.putBundle(env.LEDGER, id, text),
  putCapture: (env: Env, id: string, blob: Blob) => ledgerStore.putCapture(env.LEDGER, id, blob),
  putAvatar: (env: Env, id: string, memberId: string, blob: Blob) =>
    ledgerStore.putAvatar(env.LEDGER, id, memberId, blob),

  /** 그룹 추가·비밀번호 변경. 다른 그룹·관리자와 같은 비밀번호는 거부 (로그인 대상이 모호해짐). */
  async setPassword(env: Env, id: string, password: unknown): Promise<string | null> {
    if (typeof password !== "string" || password.length < MIN_GROUP_PASSWORD_LENGTH
      || password.length > MAX_PASSWORD_LENGTH) {
      return `password must be ${MIN_GROUP_PASSWORD_LENGTH}-${MAX_PASSWORD_LENGTH} characters`;
    }
    const hash = await hashPassword(password, env);
    const others = Object.entries(await ledgerStore.groupHashes(env.LEDGER)).filter(([g]) => g !== id);
    if (hash === env.ADMIN_HASH || others.some(([, h]) => h === hash)) return "password already used";
    await ledgerStore.putGroupHash(env.LEDGER, id, hash);
    return null;
  },
};

export const share = {
  async state(env: Env, id: string, now: Date): Promise<ShareReply> {
    const [bundle, record] = await Promise.all([ledgerStore.bundle(env.LEDGER, id), ledgerStore.share(env.LEDGER, id)]);
    const s = shareState(bundle, record, now);
    const open = s.state === "ready" || s.state === "done";
    return { name: bundle?.group.name ?? null, share: s, summary: open ? (bundle?.summary?.text ?? null) : null };
  },

  /** 전송 가능·완료 상태에서만 캡처를 내준다 (말일 전에는 관리자에게도 안 보임). */
  async capture(env: Env, id: string, now: Date): Promise<Blob | null> {
    const { share: s } = await share.state(env, id, now);
    return s.state === "ready" || s.state === "done" ? ledgerStore.capture(env.LEDGER, id) : null;
  },

  /** [보냈어요] 확인. 전송 가능이거나 다시 보내기(완료)일 때만. */
  async markDone(env: Env, id: string, now: Date): Promise<ShareState | null> {
    const bundle = await ledgerStore.bundle(env.LEDGER, id);
    const s = shareState(bundle, await ledgerStore.share(env.LEDGER, id), now);
    if (s.state !== "ready" && s.state !== "done") return null;
    const record = { month: s.month, exported_at: bundle?.last_import?.exported_at ?? null, done_at: now.toISOString() };
    await ledgerStore.putShare(env.LEDGER, id, record);
    return shareState(bundle, record, now);
  },
};
