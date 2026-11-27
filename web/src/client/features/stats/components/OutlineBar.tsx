/**
 * 수입 막대: 흰 바탕 + 골드 테두리만 ("막대 계열의 골드는 테두리만").
 * 선이 막대 안쪽에 들어오게 반 굵기만큼 줄여서, 위 모서리만 둥글게 그린다 (design/mockup/src/components/Chart.tsx OutlineBar).
 */
export function OutlineBar(props: { sw?: number; radius?: number } & Record<string, unknown>) {
  const { x, y, width, height, stroke, fill, sw = 1.5, radius = 4 } = props as unknown as {
    x: number;
    y: number;
    width: number;
    height: number;
    stroke: string;
    fill: string;
    sw?: number;
    radius?: number;
  };
  if (!height || height <= 0 || !width) return <g />;
  const l = x + sw / 2;
  const t = y + sw / 2;
  const w = Math.max(width - sw, 0);
  const h = Math.max(height - sw / 2, 0);
  const r = Math.min(radius, w / 2, h); // --radius-mark
  const d = `M${l},${t + h} L${l},${t + r} Q${l},${t} ${l + r},${t} L${l + w - r},${t} Q${l + w},${t} ${l + w},${t + r} L${l + w},${t + h} Z`;
  return <path d={d} fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />;
}
