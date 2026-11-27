import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router";
import { BareShell } from "../app/BareShell";
import { GroupCard } from "../features/admin/components/GroupCard";
import { NextCountdown } from "../features/share/components/NextCountdown";
import { ShareButton } from "../features/share/components/ShareButton";
import { nextRefetchAt } from "../features/share/share";
import { getDashboard, type AdminReply } from "../lib/api";
import { EXPIRED_STATE } from "../lib/session";
import type { DashboardReply } from "../../shared/api";
import { kstMdHm, monthName, nextYearMonth } from "../../shared/time";

/**
 * S7 관리자 대시보드 (A1, design/mockup/src/screens/S7Admin.tsx). 공유 상태는 서버가 판단한 값을 그대로 그린다.
 * 카운트다운이 다 되면 상태를 한 번 다시 받아온다 (매초 서버에 묻지 않는다, spec 4.4).
 */
export function AdminPage() {
  const navigate = useNavigate();
  const [reply, setReply] = useState<AdminReply<DashboardReply> | null>(null);
  const [last, setLast] = useState<DashboardReply | null>(null); // 마지막으로 받은 대시보드 (다시 받기가 실패해도 보이던 카드를 둔다)
  const [tick, setTick] = useState(0); // 다시 받아오기

  useEffect(() => {
    const ctrl = new AbortController();
    void getDashboard(ctrl.signal).then((r) => {
      if (ctrl.signal.aborted) return;
      setReply(r);
      if (r.status === 200) setLast(r.body);
    });
    return () => ctrl.abort();
  }, [tick]);

  const groups = last?.groups ?? null;
  useEffect(() => {
    if (!groups) return;
    const at = nextRefetchAt(
      groups.map((g) => g.share),
      Date.now(),
    );
    if (at === null) return;
    // 시각이 되면 한 번 (서버 시각과 조금 어긋나도 열린 뒤에 묻도록 1초 뒤)
    const t = window.setTimeout(() => setTick((n) => n + 1), Math.min(at - Date.now() + 1000, 2 ** 31 - 1));
    return () => window.clearTimeout(t);
  }, [groups]);

  if (reply?.status === 401) return <Navigate to="/" replace state={EXPIRED_STATE} />;

  // TODO(시안 대기, 디자이너 승인 완료): 불러오는 중·실패·인터넷 끊김·모임 없음·403 은 디자이너 커밋(states.md 21~24)이 오면 넣는다
  if (!groups)
    return (
      <BareShell badge="관리자" home="/admin">
        <h1 className="sr-only">관리자 대시보드</h1>
      </BareShell>
    );

  const share = (id: string) => () => void navigate(`/admin/share/${encodeURIComponent(id)}`);
  return (
    <BareShell badge="관리자" home="/admin">
      <div className="mx-auto flex max-w-(--sl-content-max) flex-col gap-(--sl-gap-block) px-(--sl-pad-page) pt-(--sl-gap-block) pb-(--sl-gap-section) lg:pt-(--sl-gap-section)">
        <div className="flex items-baseline justify-between gap-3">
          <h1 className="text-title">관리자 대시보드</h1>
          <p className="text-body text-fg-muted">모임 {groups.length}곳</p>
        </div>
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
                </>
              }
            />
          ))}
        </ul>
      </div>
    </BareShell>
  );
}
