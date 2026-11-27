import { Avatar } from "../../../components/ui/Avatar";
import { avatarUrl } from "../../../lib/api";
import type { Bundle } from "../../../../shared/contract";
import { formatNumber, formatWon } from "../../../../shared/money";
import { screenHref } from "../stats";
import { BarRow } from "./BarRow";
import { ChartCard } from "./ChartCard";

export interface MemberBarsProps {
  groupId: string;
  base: string;
  bundle: Bundle;
  thisYear: number;
  className?: string;
}

/** T6 회원별 납부: 가로 막대 + 아바타. 처음부터 지금까지 값(stats.members)이라 기간과 상관없다 (design/mockup/src/screens/S5Stats.tsx MemberBars) */
export function MemberBars({ groupId, base, bundle, thisYear, className }: MemberBarsProps) {
  const byId = new Map(bundle.members.map((m) => [m.id, m]));
  const list = bundle.stats.members.filter((s) => byId.has(s.member_id));
  const max = Math.max(...list.map((s) => s.paid_months), 1);
  return (
    <ChartCard
      className={className}
      title="회원별 납부"
      description="처음부터 지금까지 · 낸 달 수"
      table={{
        cols: ["회원", "낸 달", "낸 금액", "미납"],
        rows: list.map((s) => [byId.get(s.member_id)?.name ?? "", `${s.paid_months}개월`, formatNumber(s.total_paid), s.unpaid_months ? `${s.unpaid_months}개월` : "–"]),
        numeric: [1, 2, 3],
      }}
    >
      <ul className="flex flex-col">
        {list.map((s) => {
          const m = byId.get(s.member_id);
          if (!m) return null;
          return (
            <BarRow
              key={m.id}
              to={screenHref(base, "deposits", { view: "members", year: String(thisYear), member: m.id })}
              lead={<Avatar name={m.name} src={m.has_avatar ? avatarUrl(groupId, m.id) : undefined} size="var(--sl-avatar-head)" />}
              name={m.name}
              ratio={s.paid_months / max}
              value={`${s.paid_months}개월`}
              sub={
                <>
                  {formatWon(s.total_paid)}
                  {s.unpaid_months > 0 && <span className="font-semibold text-warn"> · 미납 {s.unpaid_months}개월</span>}
                </>
              }
            />
          );
        })}
      </ul>
    </ChartCard>
  );
}
