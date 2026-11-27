import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { BundleMember, MonthlyStat } from "../../../../shared/contract";
import { monthTick, yearMonthLabel } from "../../../../shared/time";
import { axisProps, CHART_H, chartColors } from "../chartKit";
import { joinsAndLeaves, monthTicks } from "../stats";
import { ChartCard } from "./ChartCard";
import { ChartTip } from "./ChartTip";

export interface MemberCountChartProps {
  members: BundleMember[];
  rows: MonthlyStat[];
  className?: string;
}

/** T9 회원 수 추이: 계단형 선 (회원 수 = PC 의 members_due). 누르면 이동하지 않고 툴팁으로 가입·탈퇴만 (design/mockup/src/screens/S5Stats.tsx MemberCountChart) */
export function MemberCountChart({ members, rows, className }: MemberCountChartProps) {
  const col = chartColors();
  const data = rows.map((r) => ({ month: r.month, n: r.members_due, ...joinsAndLeaves(members, r.month) }));
  const counts = data.map((d) => d.n);
  const lo = Math.max(0, Math.min(...counts) - 2);
  const hi = Math.max(...counts) + 1;
  return (
    <ChartCard
      className={className}
      title="회원 수 추이"
      description="달마다 회비를 내야 하는 회원"
      table={{
        cols: ["달", "회원 수", "가입", "탈퇴"],
        rows: data.map((d) => [yearMonthLabel(d.month), d.n, d.joined.join(", ") || "–", d.left.join(", ") || "–"]),
        numeric: [1],
      }}
    >
      <div aria-hidden="true">
      <ResponsiveContainer width="100%" height={CHART_H}>
        <LineChart data={data} accessibilityLayer={false} margin={{ top: 12, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke={col.grid} />
          <XAxis dataKey="month" tickFormatter={monthTick} ticks={monthTicks(rows)} {...axisProps(col)} minTickGap={12} />
          <YAxis domain={[lo, hi]} allowDecimals={false} tickFormatter={(v: number) => `${v}명`} {...axisProps(col)} axisLine={false} width={44} />
          <Tooltip
            cursor={{ stroke: col.axis }}
            content={({ active, payload }) => {
              const d = payload?.[0]?.payload as (typeof data)[number] | undefined;
              if (!active || !d) return null;
              const note = [d.joined.length ? `가입 ${d.joined.join(", ")}` : "", d.left.length ? `탈퇴 ${d.left.join(", ")}` : ""]
                .filter(Boolean)
                .join(" · ");
              return <ChartTip title={yearMonthLabel(d.month)} rows={[{ name: "회원", value: `${d.n}명` }]} note={note || undefined} />;
            }}
          />
          <Line
            type="stepAfter"
            dataKey="n"
            stroke={col.ink}
            strokeWidth={2}
            dot={(p) =>
              data[p.index]?.joined.length || data[p.index]?.left.length ? (
                <circle key={p.index} cx={p.cx} cy={p.cy} r={4} fill={col.ink} stroke={col.bg} strokeWidth={2} />
              ) : (
                <g key={p.index} />
              )
            }
            activeDot={{ r: 5, fill: col.ink, stroke: col.bg, strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}
