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
