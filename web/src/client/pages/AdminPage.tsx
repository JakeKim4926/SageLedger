import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Navigate, useNavigate } from "react-router";
import { AdminForbidden } from "../app/AdminForbidden";
import { BareShell } from "../app/BareShell";
import { RetryState } from "../app/RetryState";
import { EmptyState } from "../components/ui/EmptyState";
import { LoadingCard } from "../components/ui/LoadingCard";
import { useLoadStage } from "../components/ui/useLoadStage";
import { DashboardSkeleton } from "../features/admin/components/DashboardSkeleton";
import { GroupCard } from "../features/admin/components/GroupCard";
import { NextCountdown } from "../features/share/components/NextCountdown";
import { PrevRow } from "../features/share/components/PrevRow";
import { ShareButton } from "../features/share/components/ShareButton";
import { useShareRefetch } from "../features/share/hooks/useShareRefetch";
import { getDashboard, type AdminReply } from "../lib/api";
import { EXPIRED_STATE } from "../lib/session";
import type { DashboardReply } from "../../shared/api";
import { kstMdHm, monthName, nextYearMonth } from "../../shared/time";

const LOAD_TIMEOUT_MS = 10_000;

/**
 * S7 관리자 대시보드 (A1, design/mockup/src/screens/S7Admin.tsx). 공유 상태는 서버가 판단한 값을 그대로 그린다.
 * 상태: 불러오는 중(21번) → 끊김·5xx(22번, 다시 시도) / 401 → S1 / 403(24번) / 모임 없음(23번).
 * 열리는 시각이 되면 상태를 한 번 다시 받는다 (spec 4.4). 다시 받기가 실패해도 보이던 카드는 둔다.
 */
export function AdminPage() {
  const navigate = useNavigate();
  const [reply, setReply] = useState<AdminReply<DashboardReply> | null>(null);
  const [last, setLast] = useState<DashboardReply | null>(null); // 마지막으로 받은 대시보드
  const loading = useRef<AbortController | null>(null);

  /** 받기 (10초 넘으면 끊는다). 성공하면 true */
  const load = useCallback(async () => {
    loading.current?.abort();
    const ctrl = new AbortController();
    loading.current = ctrl;
    const timer = window.setTimeout(() => ctrl.abort(), LOAD_TIMEOUT_MS);
    const r = await getDashboard(ctrl.signal);
    window.clearTimeout(timer);
    if (loading.current !== ctrl) return false; // 그새 다시 받기 시작함
    setReply(r);
    if (r.status === 200) setLast(r.body);
    return r.status === 200;
  }, []);
  useEffect(() => {
    void load();
    return () => loading.current?.abort();
  }, [load]);

  const groups = last?.groups ?? null;
  const shares = useMemo(() => groups?.map((g) => g.share) ?? null, [groups]);
  useShareRefetch(shares, () => void load());
  const stage = useLoadStage(reply === null && !last, () => loading.current?.abort());

  if (reply?.status === 401) return <Navigate to="/" replace state={EXPIRED_STATE} />;
  if (reply?.status === 403) return <AdminForbidden />;
  const shell = (children: ReactNode) => (
    <BareShell badge="관리자" home="/admin">
      {children}
    </BareShell>
  );
  if (!groups) {
    if (reply === null)
      return shell(
        <>
          <h1 className="sr-only">대시보드를 불러오고 있어요</h1>
          <DashboardSkeleton />
          <LoadingCard stage={stage} title="대시보드를 불러오고 있어요" slowTitle="조금 더 걸리고 있어요" slowBody="인터넷이 느리면 시간이 더 걸려요." />
        </>,
      );
    return shell(<RetryState title="대시보드를 불러오지 못했어요" onRetry={load} />);
  }

  const share = (id: string) => () => void navigate(`/admin/share/${encodeURIComponent(id)}`);
  return shell(
    <div className="mx-auto flex max-w-(--sl-content-max) flex-col gap-(--sl-gap-block) px-(--sl-pad-page) pt-(--sl-gap-block) pb-(--sl-gap-section) lg:pt-(--sl-gap-section)">
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="text-title">관리자 대시보드</h1>
        {groups.length > 0 && <p className="text-body text-fg-muted">모임 {groups.length}곳</p>}
      </div>
      {groups.length === 0 ? (
        <EmptyState icon="inbox" title="아직 등록된 모임이 없어요" body="PC 프로그램에서 모임을 추가하면 여기에 보여요." />
      ) : (
        <ul className="grid grid-cols-1 gap-(--sl-gap-block) md:grid-cols-2 xl:grid-cols-3">
          {groups.map((g) => (
            <GroupCard
              key={g.id}
              row={g}
              nameId={`group-name-${g.id}`}
              share={
                <>
                  <ShareButton
                    state={g.share.state}
                    month={monthName(g.share.month)}
                    unlockAt={g.share.opens_at}
                    sentAt={g.share.done_at ? kstMdHm(g.share.done_at) : undefined}
                    onShare={share(g.id)}
                    onResend={share(g.id)}
                    describedBy={g.name !== null ? `group-name-${g.id}` : undefined}
                  />
                  {g.share.state === "done" && g.share.next_opens_at && (
                    <NextCountdown month={monthName(nextYearMonth(g.share.month))} at={g.share.next_opens_at} />
                  )}
                  {g.prev && <PrevRow groupId={g.id} prev={g.prev} describedBy={g.name !== null ? `group-name-${g.id}` : undefined} />}
                </>
              }
            />
          ))}
        </ul>
      )}
    </div>,
  );
}
