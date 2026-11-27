import { useNavigate } from "react-router";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { MonthlyStat, YearMonth } from "../../../../shared/contract";
import { formatPercent } from "../../../../shared/money";
import { monthTick, yearMonthLabel } from "../../../../shared/time";
import { axisProps, CHART_H, chartColors, indexAt } from "../chartKit";
import { usePick } from "../hooks/usePick";
import { monthTicks, payRate, pickedOrLast, screenHref } from "../stats";
import { ChartCard } from "./ChartCard";
import { ChartTip } from "./ChartTip";
import { GoLink } from "./GoLink";
import { SelLine } from "./SelLine";

/** T5 납부율 추이: 0~100% 선. 이번 달은 아직 내는 중이라 빈 점. 누르면 입금 표 그 달 (design/mockup/src/screens/S5Stats.tsx PayRateChart) */
export function PayRateChart({ rows, thisMonth, base }: { rows: MonthlyStat[]; thisMonth: YearMonth; base: string }) {
  const col = chartColors();
  const navigate = useNavigate();
  const data = rows.map((r) => {
    const rate = payRate(r);
    return { month: r.month, rate: rate === null ? null : Math.round(rate * 100), r };
  });
  const href = (m: string) => screenHref(base, "deposits", { year: m.slice(0, 4), view: "table", month: m });
  const [picked, pick, touch] = usePick(rows.at(-1)?.month ?? "", (m) => void navigate(href(m)));
  const sel = pickedOrLast(rows, picked);
  return (
    <ChartCard
      title="납부율 추이"
      description="낸 회원 ÷ 내야 할 회원"
      footer={<GoLink to={href(sel)}>{yearMonthLabel(sel)} 입금 표 보기</GoLink>}
      table={{
        cols: ["달", "낸 회원", "내야 할 회원", "납부율"],
        rows: rows.map((r) => {
          const rate = payRate(r);
          return [yearMonthLabel(r.month) + (r.month === thisMonth ? " *" : ""), r.members_paid, r.members_due, rate === null ? "–" : formatPercent(rate)];
        }),
        numeric: [1, 2, 3],
      }}
    >
      <div aria-hidden="true" className="cursor-pointer" onClick={(e) => pick(data[indexAt(e, data.length, false) ?? -1]?.month)}>
        <ResponsiveContainer width="100%" height={CHART_H}>
          <LineChart data={data} accessibilityLayer={false} margin={{ top: 12, right: 16, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke={col.grid} />
            <SelLine x={sel} color={col.label} show={touch} />
            <XAxis dataKey="month" tickFormatter={monthTick} ticks={monthTicks(rows)} {...axisProps(col)} minTickGap={12} />
            <YAxis domain={[0, 100]} ticks={[0, 50, 100]} tickFormatter={(v: number) => `${v}%`} {...axisProps(col)} axisLine={false} width={44} />
            <Tooltip
              cursor={{ stroke: col.axis }}
              content={({ active, payload }) => {
                const d = payload?.[0]?.payload as (typeof data)[number] | undefined;
                if (!active || !d) return null;
                return (
                  <ChartTip
                    title={yearMonthLabel(d.month)}
                    rows={[{ name: `${d.r.members_paid} / ${d.r.members_due}명`, value: d.rate === null ? "–" : `${d.rate}%` }]}
                    note={d.month === thisMonth ? "이번 달, 아직 내는 중" : undefined}
                  />
                );
              }}
            />
            <Line
              dataKey="rate"
              stroke={col.gold}
              strokeWidth={2}
              dot={(p) =>
                data[p.index]?.month === thisMonth ? (
                  <circle key={p.index} cx={p.cx} cy={p.cy} r={4} fill={col.bg} stroke={col.gold} strokeWidth={2} />
                ) : (
                  <circle key={p.index} cx={p.cx} cy={p.cy} r={3.5} fill={col.gold} stroke={col.bg} strokeWidth={2} />
                )
              }
              activeDot={{ r: 5, fill: col.gold, stroke: col.bg, strokeWidth: 2 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      {rows.some((r) => r.month === thisMonth) && <p className="text-caption text-fg-muted">○ 이번 달, 아직 내는 중</p>}
    </ChartCard>
  );
}
