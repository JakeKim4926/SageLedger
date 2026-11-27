import { useNavigate } from "react-router";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { EmptyState } from "../../../components/ui/EmptyState";
import type { Bundle } from "../../../../shared/contract";
import { formatManTick, formatNumber, formatWon } from "../../../../shared/money";
import { yearMonthLabel } from "../../../../shared/time";
import { axisProps, CHART_H, chartColors, indexAt } from "../chartKit";
import { usePick } from "../hooks/usePick";
import { screenHref, yearCompare, type YearCompareRow } from "../stats";
import { ChartCard } from "./ChartCard";
import { ChartLegend } from "./ChartLegend";
import { ChartTip } from "./ChartTip";
import { GoLink } from "./GoLink";
import { SelLine } from "./SelLine";

const ym = (m: number, y: number) => `${y}-${String(m).padStart(2, "0")}`;

/** T7 연도 비교: 올해·작년 월별 지출 겹친 선 (올해 = 차콜, 작년 = 회색). 기간 선택과 상관없다 (design/mockup/src/screens/S5Stats.tsx YearCompareChart) */
export function YearCompareChart({ bundle, thisYear, base }: { bundle: Bundle; thisYear: number; base: string }) {
  const col = chartColors();
  const navigate = useNavigate();
  const data = yearCompare(bundle, thisYear);
  // 올해 기록이 없는 달은 작년 그 달로
  const target = (m: number) => ym(m, data[m - 1]?.thisYear === null ? thisYear - 1 : thisYear);
  const href = (m: number) => screenHref(base, "ledger", { month: target(m) });
  const lastThis = [...data].reverse().find((d) => d.thisYear !== null)?.m ?? 12;
  const [picked, pick, touch] = usePick(lastThis, (m) => void navigate(href(m)));
  const any = data.some((d) => d.thisYear !== null || d.lastYear !== null);
  return (
    <ChartCard
      title="연도 비교"
      description="올해와 작년의 월별 지출 · 기간 선택과 상관없어요"
      footer={any ? <GoLink to={href(picked)}>{yearMonthLabel(target(picked))} 입출금 보기</GoLink> : undefined}
      table={{
        cols: ["월", `${thisYear}년`, `${thisYear - 1}년`],
        rows: data.map((d) => [`${d.m}월`, d.thisYear === null ? "–" : formatNumber(d.thisYear), d.lastYear === null ? "–" : formatNumber(d.lastYear)]),
        numeric: [1, 2],
      }}
    >
      {!any ? (
        <EmptyState icon="chart" title="이 기간에는 기록이 없어요" />
      ) : (
        <>
          <ChartLegend
            items={[
              { name: `올해 (${thisYear})`, color: col.ink, mark: "line" },
              { name: `작년 (${thisYear - 1})`, color: col.gray, mark: "line" },
            ]}
          />
          <div aria-hidden="true" className="cursor-pointer" onClick={(e) => pick(data[indexAt(e, data.length, false) ?? -1]?.m)}>
            <ResponsiveContainer width="100%" height={CHART_H}>
              <LineChart data={data} accessibilityLayer={false} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke={col.grid} />
                <SelLine x={picked} color={col.label} show={touch} />
                <XAxis dataKey="m" tickFormatter={(m: number) => `${m}월`} {...axisProps(col)} interval="preserveStartEnd" minTickGap={8} />
                <YAxis tickFormatter={formatManTick} {...axisProps(col)} axisLine={false} width={48} />
                <Tooltip
                  cursor={{ stroke: col.axis }}
                  content={({ active, payload }) => {
                    const d = payload?.[0]?.payload as YearCompareRow | undefined;
                    if (!active || !d) return null;
                    return (
                      <ChartTip
                        title={`${d.m}월 지출`}
                        rows={[
                          { name: String(thisYear), value: d.thisYear === null ? "–" : formatWon(d.thisYear), color: col.ink },
                          { name: String(thisYear - 1), value: d.lastYear === null ? "–" : formatWon(d.lastYear), color: col.gray },
                        ]}
                      />
                    );
                  }}
                />
                <Line
                  dataKey="lastYear"
                  stroke={col.gray}
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4.5, fill: col.gray, stroke: col.bg, strokeWidth: 2 }}
                  connectNulls={false}
                  isAnimationActive={false}
                />
                <Line
                  dataKey="thisYear"
                  stroke={col.ink}
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4.5, fill: col.ink, stroke: col.bg, strokeWidth: 2 }}
                  connectNulls={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </ChartCard>
  );
}
