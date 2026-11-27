import { ChartKey, type Mark } from "./ChartKey";

/** 범례 한 줄 (계열이 2개 이상일 때) (design/mockup/src/components/Chart.tsx ChartLegend) */
export function ChartLegend({ items }: { items: { name: string; color: string; mark: Mark }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-caption text-fg-muted">
      {items.map((i) => (
        <li key={i.name} className="flex items-center gap-1.5">
          <ChartKey color={i.color} mark={i.mark} />
          {i.name}
        </li>
      ))}
    </ul>
  );
}
