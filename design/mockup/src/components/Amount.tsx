import { num } from '../lib/format'

type Kind = 'income' | 'expense' | 'plain'

/**
 * 금액 텍스트: 수입 = 골드 글자 + "+", 지출 = 차콜 + "−"(U+2212), 그 외 = 차콜.
 * 빨강·파랑을 쓰지 않고 부호로 구분해요 (01-color.md 2.4). 숫자 폭 고정은 문서 전체에 걸려 있어요.
 */
export function Amount({ value, kind = 'plain', unit = true, className = '' }: { value: number; kind?: Kind; unit?: boolean; className?: string }) {
  const sign = value === 0 || kind === 'plain' ? '' : kind === 'income' ? '+' : '−'
  return (
    <span className={`whitespace-nowrap ${kind === 'income' && value !== 0 ? 'text-gold' : ''} ${className}`}>
      {sign}
      {num(value)}
      {unit && '원'}
    </span>
  )
}

/** 큰 금액: "원"을 작게 (잔액 큰 숫자) */
export function BigAmount({ value, className = '' }: { value: number; className?: string }) {
  return (
    <span className={`whitespace-nowrap ${className}`}>
      {num(value)}
      <span className="ml-0.5 text-unit font-semibold">원</span>
    </span>
  )
}
