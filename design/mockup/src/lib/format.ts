/** 표기 규칙: design/foundations/02-typography.md 3장 */
const nf = new Intl.NumberFormat('ko-KR')

export const num = (n: number) => nf.format(n)
export const won = (n: number) => `${nf.format(n)}원`
/** 수입 +, 지출 − (U+2212) */
export const signed = (n: number, kind: '수입' | '지출') => (n === 0 ? '0' : kind === '수입' ? `+${nf.format(n)}` : `\u2212${nf.format(n)}`)
export const md = (iso: string) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`
export const monthName = (ym: string) => `${Number(ym.slice(5, 7))}월`
export const yearMonth = (ym: string) => `${ym.slice(0, 4)}년 ${Number(ym.slice(5, 7))}월`
export const manwon = (n: number) => `${n / 10000}만원`
export const manShort = (n: number) => `${n / 10000}만`
export const ymOf = (year: number, month: number) => `${year}-${String(month).padStart(2, '0')}`
