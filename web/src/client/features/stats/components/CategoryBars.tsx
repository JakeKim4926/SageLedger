import { EmptyState } from "../../../components/ui/EmptyState";
import type { MonthlyStat } from "../../../../shared/contract";
import { formatNumber, formatPercent } from "../../../../shared/money";
import { categoryTotals, screenHref } from "../stats";
import { BarRow } from "./BarRow";
import { ChartCard } from "./ChartCard";

/**
 * T4 지출 분류: 가로 막대 (많으면 상위 6개 + 그 밖). 누르면 입출금 그 분류 — 올해·작년을 보고 있었으면 그해 보기, 아니면 전체 기간
 * (design/mockup/src/screens/S5Stats.tsx CategoryBars)
 */
export function CategoryBars({ rows, base, year }: { rows: MonthlyStat[]; base: string; year: number | null }) {
  const range: Record<string, string> = year !== null ? { year: String(year) } : { month: "all" };
  const cats = categoryTotals(rows);
  const max = Math.max(...cats.map((x) => x.amount), 1);
  const label = (x: (typeof cats)[number]) => x.name || `그 밖 ${x.folded?.length ?? 0}개`;
  return (
    <ChartCard
      title="지출 분류"
      description="분류별 합계와 비중"
      table={{ cols: ["분류", "나간 돈", "비중"], rows: cats.map((x) => [label(x), formatNumber(x.amount), formatPercent(x.share)]), numeric: [1, 2] }}
    >
      {cats.length === 0 ? (
        <EmptyState icon="chart" title="이 기간에는 지출이 없어요" />
      ) : (
        <ul className="flex flex-col">
          {cats.map((x) => (
            <BarRow
              key={x.name || "folded"}
              to={screenHref(base, "ledger", x.name ? { ...range, cat: x.name } : range)}
              name={label(x)}
              ratio={x.amount / max}
              value={
                <>
                  {formatNumber(x.amount)} <span className="font-normal text-fg-muted">{formatPercent(x.share)}</span>
                </>
              }
            />
          ))}
        </ul>
      )}
    </ChartCard>
  );
}
