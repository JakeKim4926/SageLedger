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

/**
 * S3 개인 입금 내역 (design/mockup/src/screens/S3Deposits/S3Deposits.tsx).
 * 주소: ?year=, ?view=table|members, 통계에서 넘어올 때 ?member=(T6) ?month=(T5)
 */
export function DepositsPage() {
  const { groupId, bundle } = useGroupBundle();
  const [params, setParams] = useSearchParams();
  const [meId, setMe] = useMe(groupId);
  const canHover = useCanHover();
  const [undo, setUndo] = useState<{ name: string; prev: string | null; at: number } | null>(null);

  useEffect(() => {
    if (!undo) return;
    const t = window.setTimeout(() => setUndo(null), UNDO_MS);
    return () => window.clearTimeout(t);
  }, [undo]);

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
  const pick = (id: string) => {
    if (id === meId) return;
    const m = bundle.members.find((x) => x.id === id);
    if (!m) return;
    setUndo({ name: m.name, prev: meId, at: Date.now() });
    setMe(id);
  };
  const me = bundle.members.find((m) => m.id === meId) ?? null;
  const meUnpaid = me ? unpaidSummary(bundle, me.id, year) : null;

  return (
    <>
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

        <DepositLegend view={view} tiers={feeTiers(bundle)} />
      </div>
      {/* 알림 영역은 flex 열 밖에 (높이 0 이어도 gap 이 하나 더 생기지 않게) */}
      <Toast
        stamp={undo?.at}
        message={undo ? `내 이름을 ${withRo(undo.name)} 바꿨어요` : null}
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
    </>
  );
}
