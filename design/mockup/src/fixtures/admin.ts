import { fixtures, type FixtureId } from './index'

/**
 * 관리자 대시보드 가짜 응답 — develop 의 GET /api/admin/dashboard (web/src/server/services/dashboard.ts DashboardRow)
 * 와 같은 모양이에요. 공유 상태(share)는 서버(shareState.ts)가 판단해 내려주는 값이라, 시안에서는 네 가지 상태가
 * 한 화면에 다 보이도록 모임마다 정해 뒀어요 (실제로는 같은 시각에 '잠김'과 '전송 가능(11월)'이 함께 나올 수 없어요).
 */
export type ShareStateName = 'locked' | 'needs_import' | 'ready' | 'done'

export interface ShareStateDto {
  state: ShareStateName
  /** 정산 대상 월 */
  month: string
  /** 그 달 말일 00:00 KST (ISO, UTC) */
  opens_at: string
  done_at: string | null
  /** 지난달 완료로 보일 때 이번 달 공유가 열리는 시각 */
  next_opens_at: string | null
}

/** 직전 달 다시 보내기 (spec 4.4, 시안 29~31). 보낼 수 없으면 null → 줄을 숨겨요 */
export interface PrevShareDto {
  /** 보는 달(share.month)의 바로 전 달 */
  month: string
  /** null = 아직 안 보냄 (처음 보내기) */
  done_at: string | null
}

export interface DashboardRow {
  id: string
  /** 묶음이 아직 없으면 null */
  name: string | null
  last_import: { exported_at: string | null; last_tx: string } | null
  balance: number | null
  unpaid_members: number
  review_count: number
  share: ShareStateDto
  prev: PrevShareDto | null
}

/** 잠김 카운트다운이 늘 살아 있게, 열리는 시각을 "지금부터 3일 4시간 12분 55초 뒤"로 둬요 */
const soon = () => new Date(Date.now() + ((3 * 24 + 4) * 3600 + 12 * 60 + 55) * 1000).toISOString()
/** 지난달 완료 뒤 이번 달 공유가 열리는 시각 (next_opens_at) — "지금부터 30일 남짓" */
const nextMonthOpens = () => new Date(Date.now() + ((30 * 24 + 4) * 3600 + 12 * 60 + 55) * 1000).toISOString()

/** 모임 → 그 모임 화면에 쓰는 시안 데이터 */
export const groupFixture: Record<string, FixtureId> = { fit: 'capture', badminton: 'stress', test: 'example', scm: 'scm' }

function row(fx: FixtureId, share: ShareStateDto, prev: PrevShareDto | null): DashboardRow {
  const b = fixtures[fx].bundle
  return {
    id: b.group.id,
    name: b.group.name,
    last_import: b.last_import ? { exported_at: b.last_import.exported_at, last_tx: b.last_import.last_tx } : null,
    balance: b.cashbook.at(-1)?.balance ?? null,
    unpaid_members: b.unpaid.length,
    review_count: b.review_count,
    share,
    prev,
  }
}

/** 직전 달(10월): 보낸 적 있음 / 한 번도 안 보냄 (시안 29번이 두 경우를 다 보여요) */
const prevSent = (doneAt: string): PrevShareDto => ({ month: '2026-10', done_at: doneAt })
const prevFirst: PrevShareDto = { month: '2026-10', done_at: null }

export function dashboardRows(): DashboardRow[] {
  return [
    row('capture', { state: 'ready', month: '2026-11', opens_at: '2026-11-29T15:00:00.000Z', done_at: null, next_opens_at: null }, prevSent('2026-11-02T12:04:00.000Z')),
    row('stress', { state: 'done', month: '2026-11', opens_at: '2026-11-29T15:00:00.000Z', done_at: '2026-11-30T12:04:00.000Z', next_opens_at: nextMonthOpens() }, prevSent('2026-10-31T23:31:00.000Z')),
    row('example', { state: 'needs_import', month: '2026-11', opens_at: '2026-11-29T15:00:00.000Z', done_at: null, next_opens_at: null }, prevFirst),
    row('scm', { state: 'locked', month: '2026-11', opens_at: soon(), done_at: null, next_opens_at: null }, prevFirst),
    {
      id: 'hiking',
      name: null,
      last_import: null,
      balance: null,
      unpaid_members: 0,
      review_count: 0,
      share: { state: 'locked', month: '2026-11', opens_at: soon(), done_at: null, next_opens_at: null },
      prev: null, // 장부가 없으면 직전 달 줄도 숨겨요
    },
  ]
}
