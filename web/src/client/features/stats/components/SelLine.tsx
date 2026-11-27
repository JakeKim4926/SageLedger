import { ReferenceLine } from "recharts";

/** 터치 기기에서 고른 칸 표시 (마우스 기기는 누르면 바로 이동해서 필요 없다) */
export function SelLine({ x, color, show }: { x: string | number; color: string; show: boolean }) {
  return show ? <ReferenceLine x={x} stroke={color} strokeWidth={1} ifOverflow="hidden" /> : null;
}
