/** 직전 달 공유 표시 규칙 (시안 30·31번) */

/** 그 달 말일 "10/31" (안내 한 줄의 기준일) */
export function lastDayLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number)
  return `${m}/${new Date(Date.UTC(y, m, 0)).getUTCDate()}`
}

/** 저장 파일 이름 "F.I.T_2026-10_정산.png" (모임 이름의 빈칸은 뺌) */
export function saveName(groupName: string, ym: string): string {
  return `${groupName.replace(/\s+/g, '')}_${ym}_정산.png`
}
