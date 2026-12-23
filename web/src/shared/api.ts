// API 응답 모양 (server 가 보내고 client 가 읽는다). 경로: docs/spec.md 7.3.

import type { YearMonth } from "./contract";

/** POST /api/login 200 */
export interface LoginOk {
  ok: true;
  admin: boolean;
  group: string | null;
  game: boolean; // 개인 비밀번호: 게임(/game)으로 간다
}

/** POST /api/login 429 */
export interface LoginBlocked {
  error: string;
  retry_after: number;
}

/** 공유 버튼 상태 (docs/spec.md 4.4). 서버(services/shareState.ts)가 판단하고 화면은 그리기만 한다 */
export type ShareStateName = "locked" | "needs_import" | "ready" | "done";

export interface ShareState {
  state: ShareStateName;
  month: YearMonth; // 정산 대상 월
  opens_at: string; // 그 달 말일 00:00 KST (ISO, UTC)
  done_at: string | null;
  next_opens_at: string | null; // 지난달을 보는 동안(모든 상태), 이번 달 공유가 열리는 시각. 완료면 카운트다운, 그 밖에는 다시 받는 시각
}

/** 직전 달 다시 보내기 (docs/spec.md 4.4). 보낼 수 있을 때만 내려주고, 아니면 null (화면은 줄을 숨긴다) */
export interface PrevShare {
  month: YearMonth; // 보는 달(ShareState.month)의 바로 전 달
  done_at: string | null; // null = 아직 안 보냄 (처음 보내기)
}

/** GET /api/admin/dashboard 의 그룹 한 줄 (A1) */
export interface DashboardRow {
  id: string;
  name: string | null; // 묶음이 아직 없으면 null
  last_import: { exported_at: string | null; last_tx: string } | null;
  balance: number | null;
  unpaid_members: number;
  review_count: number;
  share: ShareState;
  prev: PrevShare | null;
}

/** GET /api/admin/dashboard 200 */
export interface DashboardReply {
  groups: DashboardRow[];
}

/** GET /api/admin/groups/:id/share 200 — 전송 가능·완료일 때만 summary */
export interface ShareReply {
  /** 모임 이름 (장부가 아직 없으면 null) */
  name: string | null;
  share: ShareState;
  summary: string | null;
  /** 직전 달 (보낼 수 있을 때만, 그 달 요약 문구 포함) */
  prev: (PrevShare & { summary: string }) | null;
}

/** POST /api/admin/groups/:id/share/done(?month=직전 달) 200 */
export interface ShareDoneReply {
  share: ShareState;
  prev: PrevShare | null;
}
