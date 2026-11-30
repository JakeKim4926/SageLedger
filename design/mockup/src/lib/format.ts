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
/** 차트 축: 0 / 50만 / 120만 / 2.5만 (만 원 단위로 짧게) */
export const manTick = (n: number) => {
  if (n === 0) return '0'
  const v = Math.abs(n) / 10000
  return `${n < 0 ? '\u2212' : ''}${Number.isInteger(v) ? v : Number(v.toFixed(1))}만`
}
export const pct = (r: number) => `${Math.round(r * 100)}%`
/** 차트 가로축 달: 1월만 연도를 붙여요 ("26년 1월") */
export const monthTick = (ym: string) => (ym.endsWith('-01') ? `${ym.slice(2, 4)}년 1월` : `${Number(ym.slice(5, 7))}월`)
/** 서버 시각(UTC ISO) → 한국 시간 "11/30 21:04" */
export const kstMdHm = (iso: string) => {
  const k = new Date(new Date(iso).getTime() + 9 * 3600 * 1000)
  return `${k.getUTCMonth() + 1}/${k.getUTCDate()} ${String(k.getUTCHours()).padStart(2, '0')}:${String(k.getUTCMinutes()).padStart(2, '0')}`
}
/** 화면 읽기용 한국 시간 "11월 2일 21시 4분" (31번 문구) */
export const kstSpoken = (iso: string) => {
  const k = new Date(new Date(iso).getTime() + 9 * 3600 * 1000)
  return `${k.getUTCMonth() + 1}월 ${k.getUTCDate()}일 ${k.getUTCHours()}시 ${k.getUTCMinutes()}분`
}
/** PC 가 쓰는 KST 시각 문자열("2026-11-30T21:00:00") → "11/30 21:00" */
export const pcMdHm = (kst: string) => `${md(kst)} ${kst.slice(11, 16)}`
