import { ChartKey, type Mark } from "./ChartKey";

export interface TipRow {
  name: string;
  value: string;
  color?: string;
  mark?: Mark;
}

/** 차트 툴팁: 값이 먼저·굵게, 이름은 뒤에 작게 (design/mockup/src/components/Chart.tsx Tip) */
export function ChartTip({ title, rows, note }: { title: string; rows: TipRow[]; note?: string }) {
  return (
    <div className="pointer-events-none flex min-w-36 flex-col gap-1 rounded-md border border-line bg-bg px-3 py-2 text-caption shadow-overlay">
      <span className="font-semibold text-fg-muted">{title}</span>
      {rows.map((r) => (
        <span key={r.name} className="flex items-center gap-2">
          {r.color && <ChartKey color={r.color} mark={r.mark ?? "line"} />}
          <span className="text-body font-bold text-fg">{r.value}</span>
          <span className="text-fg-muted">{r.name}</span>
        </span>
      ))}
      {note && <span className="text-fg-muted">{note}</span>}
    </div>
  );
}
