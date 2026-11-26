// 로그인 무차별 대입 차단 (docs/spec.md 4.1). IP 하나당 Durable Object 하나 — 동시 요청에도 정확히 센다.

import { DurableObject } from "cloudflare:workers";

interface GuardState {
  fails: number;
  since: number;
  blockedUntil: number;
}

export class LoginGuard extends DurableObject {
  /** 비밀번호를 확인하기 전에 실패 1회분을 먼저 잡는다 (동시 요청이 한도를 넘지 못하게). */
  async reserve(maxFails: number, windowMs: number, blockMs: number): Promise<{ ok: boolean; retryAfter?: number }> {
    const now = Date.now();
    let s = (await this.ctx.storage.get<GuardState>("s")) ?? { fails: 0, since: now, blockedUntil: 0 };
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

  /** 로그인 성공: 이번 시도분만 되돌린다 (전체 초기화하면 남의 비밀번호를 무한히 맞춰 볼 수 있다). */
  async refund(): Promise<void> {
    const s = await this.ctx.storage.get<GuardState>("s");
    if (s && s.fails > 0) {
      s.fails -= 1;
      await this.ctx.storage.put("s", s);
    }
  }

  private async save(s: GuardState, expiresAt: number): Promise<void> {
    await this.ctx.storage.put("s", s);
    await this.ctx.storage.setAlarm(expiresAt); // 더 이상 의미 없을 때 기록을 지운다
  }

  async alarm(): Promise<void> {
    await this.ctx.storage.deleteAll();
  }
}
