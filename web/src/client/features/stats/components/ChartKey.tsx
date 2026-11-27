export type Mark = "line" | "bar" | "outline";

/** 범례·툴팁의 작은 색 표시. outline = 골드 테두리만 있는 빈 막대 (design/mockup/src/components/Chart.tsx Key) */
export function ChartKey({ color, mark }: { color: string; mark: Mark }) {
  if (mark === "outline")
    return (
      <span
        aria-hidden="true"
        className="inline-block size-2.5 shrink-0 rounded-key border-(length:--sl-mark-stroke) bg-bg"
        style={{ borderColor: color }}
      />
    );
  return mark === "line" ? (
    <span aria-hidden="true" className="inline-block h-0.5 w-3 shrink-0 rounded-full" style={{ background: color }} />
  ) : (
    <span aria-hidden="true" className="inline-block size-2.5 shrink-0 rounded-key" style={{ background: color }} />
  );
}
