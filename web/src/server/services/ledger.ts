// 그룹 데이터 읽기·쓰기 규칙 (routes 는 storage 를 직접 건드리지 않는다).

import type { PrevShare, ShareDoneReply, ShareReply } from "../../shared/api";
import type { Bundle } from "../../shared/contract";
import type { Env } from "../env";
import { type Blob, ledgerStore } from "../storage/ledgerStore";
import { hashPassword, MAX_PASSWORD_LENGTH } from "./auth";
import { type PrevSource, prevShare, type ShareState, shareState, trusted } from "./shareState";

export const MIN_GROUP_PASSWORD_LENGTH = 6; // 기존 장부 read 비밀번호를 그대로 쓴다 (명세 5장, 2026-11-28)

export const groupData = {
  bundleText: (env: Env, id: string) => ledgerStore.bundleText(env.LEDGER, id),
  avatar: (env: Env, id: string, memberId: string) => ledgerStore.avatar(env.LEDGER, id, memberId),
  /**
   * 묶음 업로드. 새 묶음의 요약 달이 옛 것보다 뒤거나 요약이 빠지면 옛 요약·완료 표시·캡처를 직전 달로 옮겨 둔다
   * (docs/spec.md 4.4). 되돌리기로 요약 달이 앞으로 가면 옮기지 않는다 (옮겨 둔 직전 달의 완료 표시를 지키려고).
   * text 는 checkBundle 을 통과한 것.
   */
  async putBundle(env: Env, id: string, text: string): Promise<void> {
    const kv = env.LEDGER;
    const next = JSON.parse(text) as Bundle;
    const [old, record, staged] = await Promise.all([
      ledgerStore.bundle(kv, id), ledgerStore.share(kv, id), ledgerStore.stagedCapture(kv, id),
    ]);
    const oldSummary = old?.summary ?? null;
    const nextMonth = next.summary?.month ?? null;
    if (old && oldSummary && (nextMonth === null || nextMonth > oldSummary.month)) {
      const exported = old.last_import?.exported_at ?? null;
      const done = record && record.month === oldSummary.month && record.exported_at === exported ? record.done_at : null;
      // 이번 업로드에서 캡처가 바뀌었으면 덮어쓰기 전 것, 아니면 지금 캡처가 옛 묶음 것
      const capture = staged?.month === oldSummary.month ? staged : await ledgerStore.capture(kv, id);
      await ledgerStore.putPrevCapture(kv, id, capture && { body: capture.body, contentType: capture.contentType });
      await ledgerStore.putPrev(kv, id, {
        month: oldSummary.month, text: oldSummary.text, exported_at: exported, trusted: trusted(old), done_at: done,
      });
    }
    await ledgerStore.putBundle(kv, id, text);
    if (staged) await ledgerStore.deleteStagedCapture(kv, id);
  },

  /** 캡처 업로드 (묶음보다 먼저). 옛 캡처는 묶음 업로드 때 직전 달로 옮길 수 있게 붙잡아 둔다 (처음 덮어쓴 것만). */
  async putCapture(env: Env, id: string, blob: Blob): Promise<void> {
    const kv = env.LEDGER;
    const [bundle, staged] = await Promise.all([ledgerStore.bundle(kv, id), ledgerStore.stagedCapture(kv, id)]);
    const month = bundle?.summary?.month;
    if (!staged && month) {
      const old = await ledgerStore.capture(kv, id);
      if (old) await ledgerStore.putStagedCapture(kv, id, old, month);
    }
    await ledgerStore.putCapture(kv, id, blob);
  },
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
    if (hash === env.ADMIN_HASH || others.some(([, h]) => h === hash)
      || (await ledgerStore.playerByHash(env.LEDGER, hash))) return "password already used";
    await ledgerStore.putGroupHash(env.LEDGER, id, hash);
    return null;
  },
};

async function loadShare(env: Env, id: string, now: Date) {
  const [bundle, record, stored] = await Promise.all([
    ledgerStore.bundle(env.LEDGER, id), ledgerStore.share(env.LEDGER, id), ledgerStore.prev(env.LEDGER, id),
  ]);
  const s = shareState(bundle, record, now);
  return { bundle, record, stored, s, prev: bundle ? prevShare(s.month, bundle, record, stored) : null };
}

const isOpen = (s: ShareState) => s.state === "ready" || s.state === "done";

/**
 * 묶음의 요약 달(month) 캡처. 캡처는 올라갔는데 묶음 업로드가 실패했으면 지금 캡처는 다음 묶음 것이라,
 * 그 달로 붙잡아 둔 옛 캡처를 내준다.
 */
async function bundleCapture(env: Env, id: string, month: string): Promise<Blob | null> {
  const staged = await ledgerStore.stagedCapture(env.LEDGER, id);
  if (staged?.month === month) return { body: staged.body, contentType: staged.contentType };
  return ledgerStore.capture(env.LEDGER, id);
}
const prevReply = (p: PrevSource | null): PrevShare | null => p && { month: p.month, done_at: p.done_at };

export const share = {
  async state(env: Env, id: string, now: Date): Promise<ShareReply> {
    const { bundle, s, prev } = await loadShare(env, id, now);
    return {
      name: bundle?.group.name ?? null,
      share: s,
      summary: isOpen(s) ? (bundle?.summary?.text ?? null) : null,
      prev: prev && { ...prevReply(prev)!, summary: prev.text },
    };
  },

  /** 대시보드 한 줄용 (A1). */
  async row(env: Env, id: string, now: Date) {
    const { bundle, s, prev } = await loadShare(env, id, now);
    return { bundle, share: s, prev: prevReply(prev) };
  },

  /**
   * 캡처. 보는 달은 전송 가능·완료 상태에서만 (말일 전에는 관리자에게도 안 보임).
   * month 가 보낼 수 있는 직전 달이면 그 달 캡처.
   */
  async capture(env: Env, id: string, now: Date, month?: string): Promise<Blob | null> {
    const { s, prev } = await loadShare(env, id, now);
    if (month === undefined) return isOpen(s) ? bundleCapture(env, id, s.month) : null;
    if (!prev || prev.month !== month) return null;
    return prev.from === "bundle" ? bundleCapture(env, id, month) : ledgerStore.prevCapture(env.LEDGER, id);
  },

  /** [보냈어요] 확인. 보는 달은 전송 가능이거나 다시 보내기(완료)일 때만. month 가 직전 달이면 그 달만 완료로 바꾼다. */
  async markDone(env: Env, id: string, now: Date, month?: string): Promise<ShareDoneReply | null> {
    const { bundle, record, stored, s, prev } = await loadShare(env, id, now);
    const doneAt = now.toISOString();
    const exported = bundle?.last_import?.exported_at ?? null;
    if (month === undefined) {
      if (!isOpen(s)) return null;
      const next = { month: s.month, exported_at: exported, done_at: doneAt };
      await ledgerStore.putShare(env.LEDGER, id, next);
      return { share: shareState(bundle, next, now), prev: prevReply(prevShare(s.month, bundle, next, stored)) };
    }
    if (!prev || prev.month !== month) return null;
    if (prev.from === "bundle") {
      // 묶음의 요약이 직전 달이면 보는 달 묶음은 아직 없어 보는 달 완료 표시도 없다. 그 자리를 직전 달이 쓴다
      const next = { month, exported_at: exported, done_at: doneAt };
      await ledgerStore.putShare(env.LEDGER, id, next);
      return { share: shareState(bundle, next, now), prev: prevReply(prevShare(s.month, bundle, next, stored)) };
    }
    const nextStored = { ...stored!, done_at: doneAt };
    await ledgerStore.putPrev(env.LEDGER, id, nextStored);
    return { share: s, prev: prevReply(prevShare(s.month, bundle, record, nextStored)) };
  },
};
