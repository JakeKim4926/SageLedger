// 공유 버튼 상태 (docs/spec.md 4.4). 화면 타이머는 표시용이고, 상태는 여기서 서버가 판단한다.

import type { ShareState, ShareStateName } from "../../shared/api";
import type { Bundle, YearMonth } from "../../shared/contract";
import { kstYearMonth, parseKst, previousYearMonth, shareOpensAt } from "../../shared/time";
import type { PrevRecord, ShareRecord } from "../storage/ledgerStore";

// 응답 모양은 화면과 같이 쓰도록 shared/api.ts 에 둔다
export type { PrevRecord, ShareRecord, ShareState };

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
  const fresh = summaryMonth === month && complete(month, bundle!.last_import?.exported_at ?? null, trusted(bundle!));
  return { ...at(fresh ? "ready" : "needs_import", month), next_opens_at: next };
}

/** 직전 달 (보는 달의 바로 전 달). 지금 묶음의 요약이 그 달이면 묶음에서, 아니면 옮겨 둔 요약에서 찾는다. */
export interface PrevSource {
  month: YearMonth;
  done_at: string | null;
  text: string;
  from: "bundle" | "stored";
}

/** 보낼 수 있는 직전 달. 이미 보냈거나, 처음이면 그 달이 완성된 요약일 때만 (아니면 null → 화면은 줄을 숨긴다). */
export function prevShare(
  target: YearMonth, bundle: Bundle | null, record: ShareRecord | null, stored: PrevRecord | null,
): PrevSource | null {
  const month = previousYearMonth(target);
  let src: Omit<PrevRecord, "month"> & { from: PrevSource["from"] };
  if (bundle?.summary?.month === month) {
    const exported = bundle.last_import?.exported_at ?? null;
    // 되돌리기로 묶음이 옮겨 둔 달로 돌아왔으면 완료 표시는 옮겨 둔 쪽에 있을 수 있다
    const keptDone = stored?.month === month && stored.exported_at === exported ? stored.done_at : null;
    const done = isDone(record, bundle, month) ? record!.done_at : keptDone;
    src = { text: bundle.summary.text, exported_at: exported, trusted: trusted(bundle), done_at: done, from: "bundle" };
  } else if (stored?.month === month) {
    src = { ...stored, from: "stored" };
  } else {
    return null;
  }
  if (src.done_at === null && !complete(month, src.exported_at, src.trusted)) return null;
  return { month, done_at: src.done_at, text: src.text, from: src.from };
}

/** 그 달 요약이 완성됐는가: 말일 이후 내보낸 거래내역으로 반영했거나, PC 가 달을 지정해 만든 요약 (엑셀 이전 장부). */
function complete(month: YearMonth, exportedAt: string | null, isTrusted: boolean): boolean {
  return exportedAt ? parseKst(exportedAt) >= shareOpensAt(month) : isTrusted;
}

/** 반영 기록 없이 요약이 있으면 PC 가 달을 지정해 만든 것 (sage.py upload --summary-month). */
export function trusted(bundle: Bundle): boolean {
  return bundle.last_import === null && bundle.summary !== null;
}

function isDone(record: ShareRecord | null, bundle: Bundle | null, month: YearMonth): boolean {
  return !!record && record.month === month
    && record.exported_at === (bundle?.last_import?.exported_at ?? null);
}

function at(state: ShareStateName, month: YearMonth): ShareState {
  return { state, month, opens_at: shareOpensAt(month).toISOString(), done_at: null, next_opens_at: null };
}
