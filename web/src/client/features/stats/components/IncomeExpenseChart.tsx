import { useNavigate } from "react-router";
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { MonthlyStat } from "../../../../shared/contract";
import { formatManTick, formatNumber, formatWon } from "../../../../shared/money";
import { monthTick, yearMonthLabel } from "../../../../shared/time";
import { axisProps, CHART_H, chartColors, indexAt } from "../chartKit";
import { usePick } from "../hooks/usePick";
import { monthTicks, pickedOrLast, screenHref } from "../stats";
import { ChartCard } from "./ChartCard";
import { ChartLegend } from "./ChartLegend";
import { ChartTip } from "./ChartTip";
import { GoLink } from "./GoLink";
import { OutlineBar } from "./OutlineBar";
import { SelLine } from "./SelLine";

/**
 * T3 월별 수입·지출: 막대 2개 + 차이 선 (축 하나). 수입 = 흰 바탕 + 골드 테두리, 지출 = 차콜, 차이 = 회색 선.
 * 차이는 그 달 들어온 돈 − 나간 돈 (표시용) (design/mockup/src/screens/S5Stats.tsx IncomeExpenseChart)
 */
export function IncomeExpenseChart({ rows, base }: { rows: MonthlyStat[]; base: string }) {
  const col = chartColors();
  const navigate = useNavigate();
  const data = rows.map((r) => ({ ...r, net: r.income - r.expense }));
  const href = (m: string) => screenHref(base, "ledger", { month: m });
  const [picked, pick, touch] = usePick(rows.at(-1)?.month ?? "", (m) => void navigate(href(m)));
  const sel = pickedOrLast(rows, picked);
  const signedWon = (n: number) => `${n < 0 ? "−" : "+"}${formatWon(Math.abs(n))}`;
  return (
    <ChartCard
      title="월별 수입·지출"
      description="막대는 들어온 돈·나간 돈, 선은 그 차이"
      footer={<GoLink to={href(sel)}>{yearMonthLabel(sel)} 입출금 보기</GoLink>}
      table={{
        cols: ["달", "들어온 돈", "나간 돈", "차이"],
        rows: data.map((r) => [yearMonthLabel(r.month), formatNumber(r.income), formatNumber(r.expense), (r.net < 0 ? "−" : "") + formatNumber(Math.abs(r.net))]),
        numeric: [1, 2, 3],
      }}
    >
      <ChartLegend
        items={[
          { name: "들어온 돈", color: col.gold, mark: "outline" },
          { name: "나간 돈", color: col.ink, mark: "bar" },
          { name: "차이", color: col.gray, mark: "line" },
        ]}
      />
      <div aria-hidden="true" className="cursor-pointer" onClick={(e) => pick(data[indexAt(e, data.length, true) ?? -1]?.month)}>
        <ResponsiveContainer width="100%" height={CHART_H}>
          <ComposedChart data={data} accessibilityLayer={false} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barGap={2}>
            <CartesianGrid vertical={false} stroke={col.grid} />
            <SelLine x={sel} color={col.label} show={touch} />
            <XAxis dataKey="month" tickFormatter={monthTick} ticks={monthTicks(rows)} {...axisProps(col)} minTickGap={12} />
            <YAxis tickFormatter={formatManTick} {...axisProps(col)} axisLine={false} width={48} />
            <Tooltip
              cursor={{ fill: col.grid, fillOpacity: 0.5 }}
              content={({ active, payload }) => {
                const r = payload?.[0]?.payload as (typeof data)[number] | undefined;
                if (!active || !r) return null;
                return (
                  <ChartTip
                    title={yearMonthLabel(r.month)}
                    rows={[
                      { name: "들어온 돈", value: formatWon(r.income), color: col.gold, mark: "outline" },
                      { name: "나간 돈", value: formatWon(r.expense), color: col.ink, mark: "bar" },
                      { name: "차이", value: signedWon(r.net), color: col.gray },
                    ]}
                  />
                );
              }}
            />
            <Bar
              dataKey="income"
              fill={col.bg}
              stroke={col.gold}
              maxBarSize={14}
              shape={(p: unknown) => <OutlineBar {...(p as object)} sw={col.markStroke} radius={col.radius} />}
              isAnimationActive={false}
            />
            <Bar dataKey="expense" fill={col.ink} maxBarSize={14} radius={[col.radius, col.radius, 0, 0]} isAnimationActive={false} />
            <Line
              dataKey="net"
              stroke={col.gray}
              strokeWidth={2}
              dot={{ r: 4, fill: col.gray, stroke: col.bg, strokeWidth: 2 }}
              activeDot={false}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}
