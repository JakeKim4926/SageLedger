import { useNavigate } from "react-router";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { MonthlyStat } from "../../../../shared/contract";
import { formatManTick, formatWon } from "../../../../shared/money";
import { monthTick, yearMonthLabel } from "../../../../shared/time";
import { axisProps, CHART_H, chartColors, indexAt } from "../chartKit";
import { usePick } from "../hooks/usePick";
import { monthTicks, pickedOrLast, screenHref } from "../stats";
import { ChartCard } from "./ChartCard";
import { ChartTip } from "./ChartTip";
import { GoLink } from "./GoLink";
import { SelLine } from "./SelLine";

/** T2 잔액 추이: 선 하나 (범례 없음, 끝 값만 직접 라벨). 누르면 그 달 입출금 (design/mockup/src/screens/S5Stats.tsx BalanceChart) */
export function BalanceChart({ rows, base }: { rows: MonthlyStat[]; base: string }) {
  const col = chartColors();
  const navigate = useNavigate();
  const href = (m: string) => screenHref(base, "ledger", { month: m });
  const [picked, pick, touch] = usePick(rows.at(-1)?.month ?? "", (m) => void navigate(href(m)));
  const sel = pickedOrLast(rows, picked);
  return (
    <ChartCard
      title="잔액 추이"
      description="달 끝 잔액"
      footer={<GoLink to={href(sel)}>{yearMonthLabel(sel)} 입출금 보기</GoLink>}
      table={{ cols: ["달", "잔액"], rows: rows.map((r) => [yearMonthLabel(r.month), formatWon(r.balance_end)]), numeric: [1] }}
    >
      {/* 차트 그림은 마우스·터치용. 키보드·화면 읽기는 아래 링크와 표로 보기 (web-conventions 차트 예외) */}
      <div aria-hidden="true" className="cursor-pointer" onClick={(e) => pick(rows[indexAt(e, rows.length, false) ?? -1]?.month)}>
        <ResponsiveContainer width="100%" height={CHART_H}>
          <LineChart data={rows} accessibilityLayer={false} margin={{ top: 20, right: 16, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke={col.grid} />
            <SelLine x={sel} color={col.label} show={touch} />
            <XAxis dataKey="month" tickFormatter={monthTick} ticks={monthTicks(rows)} {...axisProps(col)} minTickGap={12} />
            <YAxis tickFormatter={formatManTick} {...axisProps(col)} axisLine={false} width={48} domain={["auto", "auto"]} />
            <Tooltip
              cursor={{ stroke: col.axis }}
              content={({ active, payload }) => {
                const d = payload?.[0]?.payload as MonthlyStat | undefined;
                return active && d ? <ChartTip title={yearMonthLabel(d.month)} rows={[{ name: "잔액", value: formatWon(d.balance_end) }]} /> : null;
              }}
            />
            <Line
              type="linear"
              dataKey="balance_end"
              stroke={col.gold}
              strokeWidth={2}
              dot={(p) => {
                const last = p.index === rows.length - 1;
                const on = rows[p.index]?.month === sel;
                return last || on ? (
                  <circle key={p.index} cx={p.cx} cy={p.cy} r={4.5} fill={col.gold} stroke={col.bg} strokeWidth={2} />
                ) : (
                  <g key={p.index} />
                );
              }}
              activeDot={{ r: 5, fill: col.gold, stroke: col.bg, strokeWidth: 2 }}
              label={(p) =>
                p.index === rows.length - 1 ? (
                  <text key="end" x={Number(p.x)} y={Number(p.y) - 10} textAnchor="end" fontSize={col.fontSize} fill={col.label}>
                    {formatManTick(rows.at(-1)?.balance_end ?? 0)}
                  </text>
                ) : (
                  <g key={p.index} />
                )
              }
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}
