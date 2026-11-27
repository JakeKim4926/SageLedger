import baseJson from './bundles/base.json'
import captureJson from './bundles/capture-1130.json'
import scmJson from './bundles/scm.json'
import stressJson from './bundles/stress.json'
import freshJson from './bundles/fresh.json'
import nodueJson from './bundles/nodue.json'
import exampleJson from './contract/bundle.example.json'
import type { Bundle, MockData } from './types'

/**
 * 시안 데이터는 모두 업로드 묶음 규격(contracts/bundle.schema.json)을 통과하는 JSON 이에요.
 * - base: 의뢰서 9장 (F. I. T, 회원1~12, 기준일 11/26)
 * - capture: 11/30 월말 정산 (회원3·12가 11/28·29에 늦게 냄)
 * - stress: 긴 모임 이름 + 큰 금액 (월회비 10만 원, 연 합계 7자리, 잔액 8자리)
 * - example: contracts/examples/bundle.example.json 그대로 (규격 확인용)
 * - scm: base 와 같은 장부에 모임 이름만 다른 것 (관리자 대시보드에 모임이 여럿 보이게)
 * - fresh: 막 시작한 모임 (입출금·통계·회칙 없음) / nodue: 그달 회비를 낼 회원이 0명
 *
 * 기준일("이번 달")은 브라우저 시각이 아니라 묶음의 generated_at 이 속한 날이에요 (spec 4.2).
 */

/** 사진 아바타 자리 — 실제 사람이 아닌 회색 실루엣 그림 (실제로는 API에서 받아요) */
function photo(bg: string, fg: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="${bg}"/><circle cx="40" cy="31" r="14" fill="${fg}"/><path d="M12 80c3-17 15-26 28-26s25 9 28 26z" fill="${fg}"/></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}
const PHOTOS = [photo('#C9C7C1', '#F4F3F0'), photo('#B9BBBF', '#EEEFF1'), photo('#D3CFC6', '#FAF9F6'), photo('#A9ABB0', '#E7E8EA')]

function avatarsOf(b: Bundle): Record<string, string> {
  const out: Record<string, string> = {}
  b.members.filter((m) => m.has_avatar).forEach((m, i) => (out[m.id] = PHOTOS[i % PHOTOS.length]))
  return out
}

function mock(id: string, json: unknown): MockData {
  const bundle = json as Bundle
  return { id, bundle, today: bundle.generated_at.slice(0, 10), avatars: avatarsOf(bundle) }
}

export const fixtures = {
  base: mock('base', baseJson),
  capture: mock('capture', captureJson),
  stress: mock('stress', stressJson),
  example: mock('example', exampleJson),
  scm: mock('scm', scmJson),
  fresh: mock('fresh', freshJson),
  nodue: mock('nodue', nodueJson),
}

export type FixtureId = keyof typeof fixtures
