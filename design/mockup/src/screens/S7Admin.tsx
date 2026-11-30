import { AdminShell } from '../components/AppShell'
import { Badge, EmptyState } from '../components/Feedback'
import { Icon } from '../components/Icon'
import { ShareButton, useCountdown, type ShareState } from '../components/ShareButton'
import { dashboardRows, groupFixture, type DashboardRow } from '../fixtures/admin'
import { useCopy, useTraits } from '../lib/direction'
import { kstMdHm, kstSpoken, md, monthName, num, pcMdHm } from '../lib/format'
import { hrefFor, navigate, useParam } from '../lib/url'

/** 서버 상태 이름 → 공유 버튼 상태 */
export const toButtonState = (s: DashboardRow['share']['state']): ShareState => (s === 'needs_import' ? 'needs-import' : s)

/**
 * S7 관리자 대시보드 (A1): 모임 카드 목록. 공유 상태는 서버가 판단한 값(share)을 그대로 그려요.
 * 응답 모양: develop 의 GET /api/admin/dashboard → { groups: DashboardRow[] }
 * 모임이 하나도 없으면(처음 설치 직후) 빈 상태. 시안: state=empty. 불러오는 중·실패·403 은 States.tsx 의 AdminStateScreen
 */
export function S7Admin() {
  const c = useCopy()
  const [stateParam] = useParam('state', '')
  const rows = stateParam === 'empty' ? [] : dashboardRows()
  return (
    <AdminShell>
      <div className="mx-auto flex max-w-(--sl-content-max) flex-col gap-(--sl-gap-block) px-(--sl-pad-page) pt-(--sl-gap-block) pb-(--sl-gap-section) lg:pt-(--sl-gap-section)">
        <div className="flex items-baseline justify-between gap-3">
          <h1 className="text-title">{c.dash.title}</h1>
          {rows.length > 0 && <p className="text-body text-fg-muted">{c.dash.count(rows.length)}</p>}
        </div>
        {rows.length === 0 ? (
          <EmptyState icon="inbox" title={c.dash.emptyTitle} body={c.dash.emptyBody} />
        ) : (
          <ul className="grid grid-cols-1 gap-(--sl-gap-block) md:grid-cols-2 xl:grid-cols-3">
            {rows.map((r) => (
              <GroupCard key={r.id} row={r} />
            ))}
          </ul>
        )}
      </div>
    </AdminShell>
  )
}

function GroupCard({ row }: { row: DashboardRow }) {
  const c = useCopy()
  const { cards } = useTraits()
  const fx = groupFixture[row.id]
  const s = row.share
  const month = monthName(s.month)
  const openShare = () => navigate('share', { group: row.id })
  const box = cards ? 'rounded-lg border border-line p-(--sl-pad-card)' : 'border-t border-line-strong pt-3'

  if (row.name === null) {
    return (
      <li className={`flex flex-col gap-3 ${box}`}>
        <div className="flex flex-col gap-0.5">
          <p className="text-card text-fg-muted">{row.id}</p>
          <p className="text-body">{c.dash.noBundle}</p>
          <p className="text-caption text-fg-muted">{c.dash.noBundleBody}</p>
        </div>
      </li>
    )
  }

  const extra = { fixture: fx, admin: '1' }
  return (
    <li className={`flex flex-col gap-4 ${box}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <a
            href={hrefFor('home', extra)}
            onClick={(e) => {
              e.preventDefault()
              navigate('home', extra)
            }}
            className="group inline-flex min-h-(--sl-touch) max-w-full items-center gap-1 text-card lg:min-h-8"
          >
            <span className="truncate group-hover:underline group-hover:underline-offset-4" title={row.name}>
              {row.name}
            </span>
            <Icon name="chevron-right" size={18} className="shrink-0 text-fg-muted group-hover:text-fg" />
          </a>
          {row.last_import && (
            <p className="text-caption text-fg-muted">
              {row.last_import.exported_at ? c.dash.reflected(pcMdHm(row.last_import.exported_at)) : ''}
              {row.last_import.exported_at ? ' · ' : ''}
              {c.dash.lastTx(md(row.last_import.last_tx))}
            </p>
          )}
        </div>
        {row.review_count > 0 && (
          <Badge tone="warn">
            {c.dash.review} {c.dash.reviewCount(row.review_count)}
          </Badge>
        )}
      </div>

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-body">
        <dt className="text-fg-muted">{c.dash.balance}</dt>
        <dd className="text-right font-semibold">{row.balance === null ? '–' : `${num(row.balance)}원`}</dd>
        <dt className="text-fg-muted">{c.dash.unpaid}</dt>
        <dd className={`text-right font-semibold ${row.unpaid_members ? 'text-warn' : ''}`}>{c.dash.people(row.unpaid_members)}</dd>
      </dl>

      <div className="mt-auto flex flex-col gap-1.5">
        <ShareButton
          state={toButtonState(s.state)}
          month={month}
          unlockAt={s.opens_at}
          sentAt={s.done_at ? kstMdHm(s.done_at) : undefined}
          onShare={openShare}
          onResend={openShare}
        />
        {s.state === 'done' && s.next_opens_at && <NextCountdown month={nextMonth(s.month)} at={s.next_opens_at} />}
        {row.prev && <PrevRow groupId={row.id} prev={row.prev} />}
      </div>
    </li>
  )
}

/**
 * 직전 달 줄 (시안 29번, spec 4.4). 윗줄 버튼(면·테두리 상자·점선)과 "상자 vs 줄"로 구분돼요.
 * 줄 전체가 S8(?month=직전 달)로 가는 링크 하나. 보낼 수 없는 직전 달은 서버가 null 을 줘서 줄이 없어요.
 */
function PrevRow({ groupId, prev }: { groupId: string; prev: { month: string; done_at: string | null } }) {
  const p = useCopy().dash.prev
  const m = monthName(prev.month)
  const sent = prev.done_at
  const params = { group: groupId, month: prev.month }
  return (
    <a
      href={hrefFor('share', params)}
      onClick={(e) => {
        e.preventDefault()
        navigate('share', params)
      }}
      aria-label={sent ? p.ariaResend(m, kstSpoken(sent)) : p.ariaFirst(m)}
      className="group mt-1 flex min-h-11 items-center justify-between gap-2 border-t border-line pl-0.5 text-fg"
    >
      <span className="flex min-w-0 items-center gap-2">
        <span className="text-table font-semibold">{p.label(m)}</span>
        {sent ? (
          <span className="text-table text-fg-muted">{p.sent(kstMdHm(sent))}</span>
        ) : (
          <span className="flex items-center gap-1.5 text-table text-fg-muted">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-gold" />
            {p.notSent}
          </span>
        )}
      </span>
      <span className="flex shrink-0 items-center gap-0.5 text-table font-bold text-gold group-hover:underline group-hover:underline-offset-4">
        {sent ? p.resend : p.send}
        <Icon name="chevron-right" size={16} />
      </span>
    </a>
  )
}

/** 지난달을 보낸 뒤 이번 달 공유가 열리기까지 (spec 4.4 next_opens_at). 시각이 되면 실제로는 상태를 한 번 다시 받아와요 */
function NextCountdown({ month, at }: { month: string; at: string }) {
  const c = useCopy()
  const left = useCountdown(at)
  return (
    <p className="flex items-center gap-1.5 text-caption text-fg-muted">
      <Icon name="lock" size={16} />
      {c.share.lockedUntil(monthName(month))} <span className="font-semibold text-fg">{left}</span>
    </p>
  )
}

const nextMonth = (ym: string) => {
  const [y, m] = ym.split('-').map(Number)
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`
}
