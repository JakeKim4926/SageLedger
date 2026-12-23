// 로그인 무차별 대입 차단 (docs/spec.md 4.1). IP 하나당 Durable Object 하나 — 동시 요청에도 정확히 센다.

import { DurableObject } from "cloudflare:workers";

interface GuardState {
  fails: number;
  since: number;
  blockedUntil: number;
}

const CHECK_MS = 10_000; // 비밀번호 확인이 이보다 오래 걸리면 결과를 못 받은 것으로 보고 틀린 것으로 남긴다

export class LoginGuard extends DurableObject {
  private checking = new Map<string, ReturnType<typeof setTimeout>>(); // 비밀번호를 확인하는 중인 시도
  private waiting: (() => void)[] = []; // 그 결과를 기다리는 요청

  /**
   * 비밀번호를 확인하기 전에 실패 1회분을 먼저 잡는다 (동시 요청이 한도를 넘지 못하게).
   * 확인 중인 것까지 세어 한도가 찼으면 막지 않고 그 결과를 기다린다. 같은 와이파이에서 여럿이 한꺼번에 로그인할 수 있다.
   */
  async reserve(maxFails: number, windowMs: number, blockMs: number): Promise<{ ok: true; id: string } | { ok: false; retryAfter: number }> {
    for (;;) {
      // 읽고 쓰는 사이에 다른 요청이 끼어들지 않게 동기 저장소를 쓴다
      const now = Date.now();
      let s = this.ctx.storage.kv.get<GuardState>("s") ?? { fails: 0, since: now, blockedUntil: 0 };
      if (s.blockedUntil > now) return { ok: false, retryAfter: Math.ceil((s.blockedUntil - now) / 1000) };
      if (now - s.since > windowMs) s = { fails: 0, since: now, blockedUntil: 0 };
      if (s.fails < maxFails) {
        s.fails += 1;
        const id = crypto.randomUUID();
        this.checking.set(id, setTimeout(() => this.done(id), CHECK_MS));
        await this.save(s, s.since + windowMs);
        return { ok: true, id };
      }
      if (this.checking.size === 0) {
        s = { fails: 0, since: now + blockMs, blockedUntil: now + blockMs };
        await this.save(s, s.blockedUntil + windowMs);
        return { ok: false, retryAfter: Math.ceil(blockMs / 1000) };
      }
      await new Promise<void>((wake) => this.waiting.push(wake));
    }
  }

  /** 확인이 끝남. 맞았으면 이번 시도분만 되돌린다 (전체 초기화하면 남의 비밀번호를 무한히 맞춰 볼 수 있다). */
  settle(id: string, success: boolean): void {
    const s = this.ctx.storage.kv.get<GuardState>("s");
    if (success && s && s.fails > 0) this.ctx.storage.kv.put("s", { ...s, fails: s.fails - 1 });
    this.done(id);
  }

  private done(id: string): void {
    clearTimeout(this.checking.get(id));
    this.checking.delete(id);
    for (const wake of this.waiting.splice(0)) wake();
  }

  private async save(s: GuardState, expiresAt: number): Promise<void> {
    this.ctx.storage.kv.put("s", s);
    await this.ctx.storage.setAlarm(expiresAt); // 더 이상 의미 없을 때 기록을 지운다
  }

  async alarm(): Promise<void> {
    await this.ctx.storage.deleteAll();
  }
}
