import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { Icon } from "../components/ui/Icon";
import { Segmented } from "../components/ui/Segmented";
import { Toast } from "../components/ui/Toast";
import { DepositLegend } from "../features/deposits/components/DepositLegend";
import { DepositsSkeleton } from "../features/deposits/components/DepositsSkeleton";
import { DepositTable } from "../features/deposits/components/DepositTable";
import { MemberPicker } from "../features/deposits/components/MemberPicker";
import { MemberRows } from "../features/deposits/components/MemberRows";
import { feeTiers, membersOfYear, pickYear, unpaidSummary, withRo, yearsOf } from "../features/deposits/deposits";
import { useGroupBundle } from "../lib/groupContext";
import { useCanHover } from "../lib/media";
import { useMe } from "../features/deposits/hooks/useMe";
import { monthOfKst } from "../../shared/time";

/** 누르기로 내 이름을 바꾼 뒤 [되돌리기] 토스트가 떠 있는 시간 (design/mockup S3 32번: 4초) */
const UNDO_MS = 4000;

/** 내 이름을 누르는 곳(표 머리 줄·회원별 줄 목록, data-pick-area) 안인지 */
const inPickArea = (t: EventTarget | null) => t instanceof Element && t.closest("[data-pick-area]") !== null;

/**
 * S3 개인 입금 내역 (design/mockup/src/screens/S3Deposits/S3Deposits.tsx).
 * 주소: ?year=, ?view=table|members, 통계에서 넘어올 때 ?member=(T6) ?month=(T5)
 */
export function DepositsPage() {
  const { groupId, bundle } = useGroupBundle();
  const [params, setParams] = useSearchParams();
  const [meId, setMe] = useMe(groupId);
  const canHover = useCanHover();
  // kbd: 키보드로 바꿈 (포커스가 누르는 곳에 있을 때만, 화면 읽기 프로그램이 포커스 없이 누른 건 아님)
  const [undo, setUndo] = useState<{ name: string; prev: string | null; at: number; kbd: boolean } | null>(null);
  // [되돌리기] 시간 멈춤 (35번 "구현 중 질문" ②): 토스트에 마우스·포커스가 있을 때, 키보드로 바꾼 뒤 포커스가 머리 줄에 있을 때
  const [toastHeld, setToastHeld] = useState(false);
  const [focusInArea, setFocusInArea] = useState(false);
  const kbdHeld = (undo?.kbd ?? false) && focusInArea;

  // 멈춤이 풀리면 4초를 처음부터 다시 센다
  useEffect(() => {
    if (!undo || toastHeld || kbdHeld) return;
    const t = window.setTimeout(() => setUndo(null), UNDO_MS);
    return () => window.clearTimeout(t);
  }, [undo, toastHeld, kbdHeld]);

  // 키보드로 바꿨으면 포커스가 누르는 곳(data-pick-area: 표 머리 줄·회원별 줄)과 토스트를 모두 떠나 있을 때만 센다
  const kbd = undo?.kbd ?? false;
  useEffect(() => {
    if (!kbd) return;
    const onIn = (e: FocusEvent) => setFocusInArea(inPickArea(e.target));
    const onOut = (e: FocusEvent) => {
      if (e.relatedTarget === null) setFocusInArea(false);
    };
    document.addEventListener("focusin", onIn);
    document.addEventListener("focusout", onOut);
    return () => {
      document.removeEventListener("focusin", onIn);
      document.removeEventListener("focusout", onOut);
    };
  }, [kbd]);

  if (!bundle)
    return (
      <>
        <h1 className="sr-only">개인 입금 내역</h1>
        <DepositsSkeleton />
      </>
    );

  const thisMonth = monthOfKst(bundle.generated_at);
  const year = pickYear(bundle, params.get("year"), thisMonth);
  const view = params.get("view") === "members" ? "members" : "table";
  const focusMonth = params.get("month");
  const set = (key: string, value: string) =>
    setParams((p) => {
      p.set(key, value);
      return p;
    });
  /** 표의 머리·칸, 회원별 줄을 누름: 그 사람이 내 이름. 이미 내 이름이면 아무 일 없다 (풀기는 선택기에서) */
  const pick = (id: string, kbd: boolean) => {
    if (id === meId) return;
    const m = bundle.members.find((x) => x.id === id);
    if (!m) return;
    const inArea = kbd && inPickArea(document.activeElement);
    setUndo({ name: m.name, prev: meId, at: Date.now(), kbd: inArea });
    setToastHeld(false);
    setFocusInArea(inArea);
    setMe(id);
  };
  const me = bundle.members.find((m) => m.id === meId) ?? null;
  const meUnpaid = me ? unpaidSummary(bundle, me.id, year) : null;

  return (
    <div className="mx-auto flex max-w-(--sl-content-max) flex-col gap-(--sl-gap-block) px-(--sl-pad-page) pt-(--sl-gap-block) pb-(--sl-gap-section)">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-title">개인 입금 내역</h1>
        <Segmented
          label="연도"
          value={String(year)}
          onChange={(v) => set("year", v)}
          options={yearsOf(bundle).map((y) => ({ value: String(y), label: String(y) }))}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Segmented
          label="보기 방식"
          value={view}
          onChange={(v) => set("view", v)}
          options={[
            { value: "table", label: "표 보기" },
            { value: "members", label: "회원별 보기" },
          ]}
        />
        <MemberPicker
          groupId={groupId}
          members={membersOfYear(bundle, year)}
          value={meId}
          onChange={(id) => {
            setUndo(null); // 선택기로 바꾸면 앞서 누르기로 바꾼 것의 [되돌리기]는 낡은 값이라 닫는다
            setMe(id);
          }}
        />
      </div>
      {/* 폰(마우스 없음)에는 말풍선이 없어서, 내 이름의 미납 상태를 선택기 밑 한 줄로 (지금까지 전체 미납) */}
      {!canHover && me && meUnpaid && (
        <p aria-live="polite" className="flex items-center gap-1.5 text-body">
          {meUnpaid.count > 0 ? (
            <>
              <Icon name="alert" size={16} className="shrink-0 text-warn" />
              <span>
                {me.name} · <b className="font-semibold text-warn">미납 {meUnpaid.count}개월</b>
                <span className="text-fg-muted"> · {meUnpaid.months}</span>
              </span>
            </>
          ) : (
            <>
              <Icon name="check" size={16} className="shrink-0 text-gold" />
              <span className="text-fg-muted">{me.name} · 미납 없음</span>
            </>
          )}
        </p>
      )}

      {view === "table" ? (
        <DepositTable
          groupId={groupId}
          bundle={bundle}
          year={year}
          thisMonth={thisMonth}
          meId={meId}
          onPick={pick}
          focusMonth={focusMonth?.startsWith(String(year)) ? focusMonth : null}
        />
      ) : (
        <MemberRows groupId={groupId} bundle={bundle} year={year} thisMonth={thisMonth} meId={meId} onPick={pick} focusId={params.get("member")} />
      )}
      {/* 토스트는 DOM 에서 표 바로 뒤: 머리 버튼 몇 개만 지나면 [되돌리기]에 닿는다 (35번 ②). 화면에서는 아래에 고정 */}
      <Toast
        stamp={undo?.at}
        message={undo ? `내 이름을 ${withRo(undo.name)} 바꿨어요` : null}
        onHold={setToastHeld}
        action={
          undo
            ? {
                label: "되돌리기",
                onClick: () => {
                  setMe(undo.prev);
                  setUndo(null);
                },
              }
            : undefined
        }
      />

      <DepositLegend view={view} tiers={feeTiers(bundle)} />
    </div>
  );
}
