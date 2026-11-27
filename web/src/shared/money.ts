// 금액 표시 형식. 계산은 하지 않는다 (PC 가 한 값을 그대로 보여 준다).

const nf = new Intl.NumberFormat("ko-KR");

/** 1234567 → "1,234,567" */
export function formatNumber(n: number): string {
  return nf.format(n);
}
