import { useEffect, useState } from 'react'
import { AppShell } from '../../components/AppShell'
import { Toast } from '../../components/Feedback'
import { Icon } from '../../components/Icon'
import { Legend } from '../../components/Legend'
import { MemberPicker } from '../../components/MemberPicker'
import { Segmented } from '../../components/Segmented'
import type { MockData } from '../../fixtures/types'
import { useCanHover, useCopy } from '../../lib/direction'
import { feeTiers, membersOfYear, unpaidSummary, yearsOf } from '../../lib/ledger'
import { useMe } from '../../lib/me'
import { useParam } from '../../lib/url'
import { DepositTable } from './DepositTable'
import { MemberRows } from './MemberRows'

type View = 'table' | 'members'

/** 내 이름을 누르기로 바꾼 뒤 [되돌리기] 토스트 (32번 시안: 4초) */
const UNDO_MS = 4000

/** 내 이름을 누르는 곳(표 머리 줄·회원별 줄 목록, data-pick-area) 안인지 */
const inPickArea = (t: EventTarget | null) => t instanceof Element && t.closest('[data-pick-area]') !== null

/** S3 개인 입금 내역 (가장 중요한 화면) */
export function S3Deposits({ data }: { data: MockData }) {
  const b = data.bundle
  const c = useCopy()
  const canHover = useCanHover()
  const years = yearsOf(b)
  const [yearParam, setYear] = useParam('year', data.today.slice(0, 4))
  const [viewParam, setView] = useParam('view', 'table')
  const [meId, setMe] = useMe(b.group.id)
  const [focusId] = useParam('member', '')
  const [focusMonth] = useParam('month', '')
  // kbd: 키보드로 바꿈 (포커스가 누르는 곳에 있을 때만, 화면 읽기 프로그램이 포커스 없이 누른 건 아님)
  const [undo, setUndo] = useState<{ name: string; prev: string | null; at: number; kbd: boolean } | null>(null)
  // [되돌리기] 시간 멈춤 (35번 "구현 중 질문" ②): 토스트에 마우스·포커스가 있을 때, 키보드로 바꾼 뒤 포커스가 머리 줄에 있을 때
  const [toastHeld, setToastHeld] = useState(false)
  const [focusInArea, setFocusInArea] = useState(false)
  const kbdHeld = (undo?.kbd ?? false) && focusInArea
  const year = years.includes(Number(yearParam)) ? Number(yearParam) : years[years.length - 1]
  const view: View = viewParam === 'members' ? 'members' : 'table'

  // 멈춤이 풀리면 4초를 처음부터 다시 세요
  useEffect(() => {
    if (!undo || toastHeld || kbdHeld) return
    const t = window.setTimeout(() => setUndo(null), UNDO_MS)
    return () => window.clearTimeout(t)
  }, [undo, toastHeld, kbdHeld])

  // 키보드로 바꿨으면 포커스가 누르는 곳(data-pick-area: 표 머리 줄·회원별 줄)과 토스트를 모두 떠나 있을 때만 세요
  const kbd = undo?.kbd ?? false
  useEffect(() => {
    if (!kbd) return
    const onIn = (e: FocusEvent) => setFocusInArea(inPickArea(e.target))
    const onOut = (e: FocusEvent) => e.relatedTarget === null && setFocusInArea(false)
    document.addEventListener('focusin', onIn)
    document.addEventListener('focusout', onOut)
    return () => {
      document.removeEventListener('focusin', onIn)
      document.removeEventListener('focusout', onOut)
    }
  }, [kbd])

  /** 표의 머리·칸, 회원별 줄을 누름: 그 사람이 내 이름. 이미 내 이름이면 아무 일 없어요 (풀기는 선택기에서) */
  const pick = (id: string, kbd: boolean) => {
    if (id === meId) return
    const m = b.members.find((x) => x.id === id)
    if (!m) return
    const inArea = kbd && inPickArea(document.activeElement)
    setUndo({ name: m.name, prev: meId, at: Date.now(), kbd: inArea })
    setToastHeld(false)
    setFocusInArea(inArea)
    setMe(id)
  }
  const me = b.members.find((m) => m.id === meId) ?? null
  const meUnpaid = me ? unpaidSummary(b, me.id, year) : null

  return (
    <AppShell data={data} active="deposits">
      <div className="mx-auto flex max-w-(--sl-content-max) flex-col gap-(--sl-gap-block) px-(--sl-pad-page) pt-(--sl-gap-block) pb-(--sl-gap-section)">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-title">{c.depositsTitle}</h1>
          <Segmented
            label={c.year}
            value={String(year)}
            onChange={(v) => setYear(v)}
            options={years.map((y) => ({ value: String(y), label: String(y) }))}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Segmented
            label={c.view}
            value={view}
            onChange={(v) => setView(v)}
            options={[
              { value: 'table', label: c.tableView },
              { value: 'members', label: c.memberView },
            ]}
          />
          <MemberPicker
            members={membersOfYear(b, year)}
            avatars={data.avatars}
            value={meId}
            onChange={(id) => {
              setUndo(null) // 선택기로 바꾸면 앞서 누르기로 바꾼 것의 [되돌리기]는 낡은 값이라 닫아요
              setMe(id)
            }}
          />
        </div>
        {/* 폰(마우스 없음)에는 말풍선이 없어서, 내 이름의 미납 상태를 선택기 밑 한 줄로 (34번 시안) */}
        {!canHover && me && meUnpaid && (
          <p aria-live="polite" className="flex items-center gap-1.5 text-body">
            {meUnpaid.count > 0 ? (
              <>
                <Icon name="alert" size={16} className="shrink-0 text-warn" />
                <span>
                  {me.name} · <b className="font-semibold text-warn">{c.unpaidMonths(meUnpaid.count)}</b>
                  <span className="text-fg-muted"> · {meUnpaid.months}</span>
                </span>
              </>
            ) : (
              <>
                <Icon name="check" size={16} className="shrink-0 text-gold" />
                <span className="text-fg-muted">
                  {me.name} · {c.s3.unpaidNone}
                </span>
              </>
            )}
          </p>
        )}

        {view === 'table' ? (
          <DepositTable data={data} year={year} meId={meId} onPick={pick} focusMonth={focusMonth.startsWith(String(year)) ? focusMonth : null} />
        ) : (
          <MemberRows data={data} year={year} meId={meId} onPick={pick} focusId={focusId || null} />
        )}
        {/* 토스트는 DOM 에서 표 바로 뒤: 머리 버튼 몇 개만 지나면 [되돌리기]에 닿아요 (35번 ②). 화면에서는 아래에 고정 */}
        {undo && (
          <Toast
            key={undo.at}
            message={c.s3.meChanged(undo.name)}
            onHold={setToastHeld}
            action={{
              label: c.s3.undo,
              onClick: () => {
                setMe(undo.prev)
                setUndo(null)
              },
            }}
          />
        )}

        <Legend view={view} tiers={feeTiers(b)} />
      </div>
    </AppShell>
  )
}
