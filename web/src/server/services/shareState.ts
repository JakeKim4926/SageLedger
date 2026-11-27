// 공유 버튼 상태 (docs/spec.md 4.4). 화면 타이머는 표시용이고, 상태는 여기서 서버가 판단한다.

import type { ShareState, ShareStateName } from "../../shared/api";
import type { Bundle, YearMonth } from "../../shared/contract";
import { kstYearMonth, parseKst, previousYearMonth, shareOpensAt } from "../../shared/time";
import type { ShareRecord } from "../storage/ledgerStore";

// 응답 모양은 화면과 같이 쓰도록 shared/api.ts 에 둔다
export type { ShareRecord, ShareState };

export function shareState(bundle: Bundle | null, record: ShareRecord | null, now: Date): ShareState {
  const current = kstYearMonth(now);
  const summaryMonth = bundle?.summary?.month ?? null;
  const prev = previousYearMonth(current);

  // 이번 달 말일 전:
  // - 묶음이 지난달 것 → 지난달을 본다 (완료면 '완료 + 다시 보내기'를 계속 보여준다)
  // - 묶음이 지난달보다 오래됨 → 지난달을 반영하지 않은 것: 지난달 '반영 필요'
  // - 묶음이 이번 달 것이거나 아직 없음 → 이번 달 잠김
  let month = current;
  if (now < shareOpensAt(current)) {
    const stale = bundle !== null && (summaryMonth === null || summaryMonth < prev);
    // 지난달을 보는 동안은 이번 달 공유가 열리는 시각을 같이 내려준다 (그 시각에 화면이 상태를 한 번 다시 받는다)
    if (stale) return { ...at("needs_import", prev), next_opens_at: shareOpensAt(current).toISOString() };
    if (summaryMonth !== prev) return at("locked", current);
    month = prev;
  }

  const next = month === prev ? shareOpensAt(current).toISOString() : null;
  if (isDone(record, bundle, month)) return { ...at("done", month), done_at: record!.done_at, next_opens_at: next };
  const exported = bundle?.last_import?.exported_at;
  const fresh = summaryMonth === month && !!exported && parseKst(exported) >= shareOpensAt(month);
  return { ...at(fresh ? "ready" : "needs_import", month), next_opens_at: next };
}

function isDone(record: ShareRecord | null, bundle: Bundle | null, month: YearMonth): boolean {
  return !!record && record.month === month
    && record.exported_at === (bundle?.last_import?.exported_at ?? null);
}

function at(state: ShareStateName, month: YearMonth): ShareState {
  return { state, month, opens_at: shareOpensAt(month).toISOString(), done_at: null, next_opens_at: null };
}
