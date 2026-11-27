// 금액 표시 형식. 계산은 하지 않는다 (PC 가 한 값을 그대로 보여 준다).

const nf = new Intl.NumberFormat("ko-KR");

/** 1234567 → "1,234,567" */
export function formatNumber(n: number): string {
  return nf.format(n);
}

/** 20000 → "2만원" (회비 표시) */
export function formatManwon(n: number): string {
  return `${n / 10000}만원`;
}

/** 60000 → "6만" (회원별 보기 칸처럼 좁은 자리) */
export function formatManShort(n: number): string {
  return `${n / 10000}만`;
}

/** 차트 축: 0 / 50만 / 120만 / 2.5만 (만 원 단위로 짧게, 음수는 U+2212) */
export function formatManTick(n: number): string {
  if (n === 0) return "0";
  const v = Math.abs(n) / 10000;
  return `${n < 0 ? "\u2212" : ""}${Number.isInteger(v) ? v : Number(v.toFixed(1))}만`;
}

/** 0.873 → "87%" */
export function formatPercent(r: number): string {
  return `${Math.round(r * 100)}%`;
}

/** 1234567 → "1,234,567원" */
export function formatWon(n: number): string {
  return `${nf.format(n)}원`;
}
