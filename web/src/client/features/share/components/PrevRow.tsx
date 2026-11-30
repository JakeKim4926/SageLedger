import { Link } from "react-router";
import { Icon } from "../../../components/ui/Icon";
import type { PrevShare } from "../../../../shared/api";
import { kstMdHm, kstSpoken, monthName } from "../../../../shared/time";

/**
 * 직전 달 줄 (S7, 시안 29번, design/mockup/src/screens/S7Admin.tsx PrevRow). 윗줄 버튼(면·테두리 상자·점선)과 "상자 vs 줄"로 구분된다.
 * 줄 전체가 S8(?month=직전 달)로 가는 링크 하나. 보낼 수 없는 직전 달은 서버가 null 을 줘서 이 줄을 그리지 않는다.
 */
export function PrevRow({ groupId, prev, describedBy }: { groupId: string; prev: PrevShare; describedBy?: string }) {
  const m = monthName(prev.month);
  const sent = prev.done_at;
  return (
    <Link
      to={`/admin/share/${encodeURIComponent(groupId)}?month=${prev.month}`}
      aria-describedby={describedBy}
      aria-label={sent ? `${m} 정산 다시 보내기. ${kstSpoken(sent)} 보냄` : `${m} 정산 보내기. 아직 안 보냈어요`}
      className="group mt-1 flex min-h-11 items-center justify-between gap-2 border-t border-line pl-0.5 text-fg"
    >
      <span className="flex min-w-0 items-center gap-2">
        <span className="text-table font-semibold">{m} 정산</span>
        {sent ? (
          <span className="text-table text-fg-muted">{kstMdHm(sent)} 보냄</span>
        ) : (
          <span className="flex items-center gap-1.5 text-table text-fg-muted">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-gold" />
            아직 안 보냈어요
          </span>
        )}
      </span>
      <span className="flex shrink-0 items-center gap-0.5 text-table font-bold text-gold group-hover:underline group-hover:underline-offset-4">
        {sent ? "다시 보내기" : "보내기"}
        <Icon name="chevron-right" size={16} />
      </span>
    </Link>
  );
}
