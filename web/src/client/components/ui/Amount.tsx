import { formatNumber } from "../../../shared/money";

type Kind = "income" | "expense" | "plain";

export interface AmountProps {
  value: number;
  kind?: Kind;
  unit?: boolean;
  className?: string;
}

/**
 * 금액 글자: 수입 = 골드 + "+", 지출 = 차콜 + "−"(U+2212), 그 외 = 차콜.
 * 빨강·파랑 대신 부호로 구분한다 (design/foundations/01-color.md 2.4).
 */
export function Amount({ value, kind = "plain", unit = true, className = "" }: AmountProps) {
  const sign = value === 0 || kind === "plain" ? "" : kind === "income" ? "+" : "−";
  return (
    <span className={`whitespace-nowrap ${kind === "income" && value !== 0 ? "text-gold" : ""} ${className}`}>
      {sign}
      {formatNumber(value)}
      {unit && "원"}
    </span>
  );
}

/** 큰 금액: "원" 을 작게 (잔액 큰 숫자) */
export function BigAmount({ value, className = "" }: { value: number; className?: string }) {
  return (
    <span className={`whitespace-nowrap ${className}`}>
      {formatNumber(value)}
      <span className="ml-0.5 text-unit font-semibold">원</span>
    </span>
  );
}
