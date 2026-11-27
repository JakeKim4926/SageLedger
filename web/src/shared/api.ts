// API 응답 모양 (server 가 보내고 client 가 읽는다). 경로: docs/spec.md 7.3.

import type { YearMonth } from "./contract";

/** POST /api/login 200 */
export interface LoginOk {
  ok: true;
  admin: boolean;
  group: string | null;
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

/** GET /api/admin/dashboard 의 그룹 한 줄 (A1) */
export interface DashboardRow {
  id: string;
  name: string | null; // 묶음이 아직 없으면 null
  last_import: { exported_at: string | null; last_tx: string } | null;
  balance: number | null;
  unpaid_members: number;
  review_count: number;
  share: ShareState;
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
}

/** POST /api/admin/groups/:id/share/done 200 */
export interface ShareDoneReply {
  share: ShareState;
}
