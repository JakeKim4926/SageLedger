import { useCallback, useEffect, useState, type MouseEvent, type ReactNode } from 'react'
import type { MockData } from '../fixtures/types'
import { useCopy, useTraits } from '../lib/direction'
import { md } from '../lib/format'
import { hrefFor, navigate, useParam } from '../lib/url'
import { BottomSheet } from './BottomSheet'
import { Button } from './Button'
import { Badge, Skeleton, Toast } from './Feedback'
import { Icon, type IconName } from './Icon'
import { CheckSpinner } from './Loader'
import { LogoMark } from './Logo'

export type Tab = 'home' | 'deposits' | 'ledger' | 'stats' | 'rules'

const TABS: { id: Tab; icon: IconName }[] = [
  { id: 'home', icon: 'home' },
  { id: 'deposits', icon: 'table' },
  { id: 'ledger', icon: 'arrows' },
  { id: 'stats', icon: 'chart' },
  { id: 'rules', icon: 'book' },
]

function go(e: MouseEvent, id: Tab | 'admin') {
  e.preventDefault()
  navigate(id)
}

/** PC 상단 메뉴 한 칸. forceHover 는 목록 페이지에서 마우스 올림 모양 재현용 */
export function TopNavLink({ tab, selected, forceHover = false }: { tab: Tab; selected: boolean; forceHover?: boolean }) {
  const c = useCopy()
  const { pill } = useTraits()
  const cls = pill
    ? selected
      ? 'rounded-pill bg-ink px-4 font-bold text-on-ink'
      : 'rounded-pill px-4 text-fg-muted ring-line-strong hover:text-fg hover:ring-1 ring-inset'
    : selected
      ? 'h-full border-b-2 border-ink px-3 pt-0.5 font-semibold text-fg'
      : 'h-full border-b-2 border-transparent px-3 pt-0.5 text-fg-muted hover:border-line-strong hover:text-fg'
  return (
    <a
      href={hrefFor(tab)}
      onClick={(e) => go(e, tab)}
      aria-current={selected ? 'page' : undefined}
      data-force={forceHover ? 'hover' : undefined}
      className={`inline-flex min-h-10 items-center text-body transition-colors duration-(--sl-duration) ${cls}`}
    >
      {c.nav[tab]}
    </a>
  )
}

export type ExcelState = 'idle' | 'making'

/**
 * W8 엑셀 내려받기: 누르면 그때 라이브러리를 불러와 만들어서 1~2초 걸려요.
 * 시안은 1.5초 뒤 끝나고, 주소에 excel=fail 이 있으면 실패해요.
 */
function useExcel(): { state: ExcelState; run: () => void; toast: { message: string; tone: 'success' | 'error'; at: number } | null } {
  const c = useCopy()
  const [state, setState] = useState<ExcelState>('idle')
  // at: 같은 문구를 다시 띄워도 새 토스트로 (앞서 다른 토스트에 가려졌어도 다시 보이게)
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error'; at: number } | null>(null)
  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 2600)
    return () => window.clearTimeout(t)
  }, [toast])
  const run = useCallback(() => {
    if (state === 'making') return
    setState('making')
    window.setTimeout(() => {
      setState('idle')
      const fail = new URLSearchParams(window.location.search).get('excel') === 'fail'
      setToast(fail ? { message: c.excelState.failed, tone: 'error', at: Date.now() } : { message: c.excelState.done, tone: 'success', at: Date.now() })
    }, 1500)
  }, [state, c])
  return { state, run, toast }
}

/** 엑셀 버튼 글자: 바뀌어도 폭이 그대로이게 긴 문구 자리를 겹쳐 둬요 */
function ExcelLabel({ state }: { state: ExcelState }) {
  const c = useCopy()
  return (
    <span className="grid">
      <span aria-hidden="true" className="invisible col-start-1 row-start-1">
        {c.excelState.making}
      </span>
      <span aria-hidden="true" className="invisible col-start-1 row-start-1">
        {c.excel}
      </span>
      <span className="col-start-1 row-start-1">{state === 'making' ? c.excelState.making : c.excel}</span>
    </span>
  )
}

/** 상단 영역: 로고 + 모임 이름 + 마지막 반영일 + (PC) 메뉴·엑셀·로그아웃 / (모바일) 더보기. data 가 없으면(불러오는 중·실패) 이름 자리만 비워요 */
export function TopBar({
  data,
  active,
  admin = false,
  sticky = true,
  onMenu,
  loading = false,
  excel = 'idle',
  onExcel,
}: {
  data: MockData | null
  active: Tab
  /** 처음 불러오는 중: 모임 이름·반영일 자리를 스켈레톤으로 */
  loading?: boolean
  excel?: ExcelState
  onExcel?: () => void
  /** 관리자로 보는 중이면 "관리자" 표시 */
  admin?: boolean
  sticky?: boolean
  onMenu?: () => void
}) {
  const group = data?.bundle.group
  const c = useCopy()
  return (
    <header className={`${sticky ? 'sticky top-0 z-30 pt-[env(safe-area-inset-top)]' : ''} border-b border-line bg-bg`}>
      <div className="mx-auto flex h-(--sl-topbar-h) max-w-(--sl-content-max) items-center gap-3 px-(--sl-pad-page) lg:gap-6">
        <div className="flex min-w-0 items-center gap-3">
          <LogoMark size={28} />
          <div className="min-w-0">
            {data && group ? (
              <>
                <p className="flex items-center gap-2">
                  <span className="truncate text-card leading-tight" title={group.name}>
                    {group.name}
                  </span>
                  {admin && <Badge tone="ink">{c.admin}</Badge>}
                </p>
                <p className="text-caption text-fg-muted">{c.reflected(md(data.bundle.generated_at.slice(0, 10)))}</p>
              </>
            ) : loading ? (
              <span className="flex flex-col gap-1.5">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-3 w-14" />
              </span>
            ) : (
              <p className="text-card leading-tight">SageLedger</p>
            )}
          </div>
        </div>

        <nav aria-label="주 메뉴" className="hidden h-full items-center gap-1 lg:flex">
          {TABS.map((t) => (
            <TopNavLink key={t.id} tab={t.id} selected={t.id === active} />
          ))}
        </nav>

        <div className="ml-auto hidden items-center gap-2 lg:flex">
          {admin && (
            <a href={hrefFor('admin')} onClick={(e) => go(e, 'admin')} className="inline-flex min-h-(--sl-touch) items-center gap-1 px-2 text-body font-semibold text-gold hover:underline underline-offset-4">
              {c.dash.toDashboard}
            </a>
          )}
          <Button variant="secondary" onClick={onExcel} disabled={!data} busy={excel === 'making'}>
            <span className="inline-flex size-4.5 items-center justify-center">{excel === 'making' ? <CheckSpinner size={18} /> : <Icon name="download" size={18} />}</span>
            <ExcelLabel state={excel} />
          </Button>
          <Button variant="quiet">{c.logout}</Button>
        </div>
        <button
          type="button"
          onClick={onMenu}
          aria-label={c.menu}
          className="-mr-2 ml-auto inline-flex size-11 shrink-0 items-center justify-center rounded-md text-fg lg:hidden"
        >
          <Icon name="more" />
        </button>
      </div>
    </header>
  )
}

/** 모바일 하단 탭 (홈 바 안전 영역 포함). fixed=false 면 제자리에 (목록 페이지용) */
export function BottomTabs({ active, fixed = true }: { active: Tab; fixed?: boolean }) {
  const c = useCopy()
  const { pill } = useTraits()
  return (
    <nav
      aria-label="주 메뉴"
      className={`border-t border-line bg-bg pb-[env(safe-area-inset-bottom)] ${fixed ? 'fixed inset-x-0 bottom-0 z-30 lg:hidden' : ''}`}
    >
      <ul className="mx-auto grid h-(--sl-tabbar-h) max-w-xl grid-cols-5">
        {TABS.map((t) => {
          const selected = t.id === active
          return (
            <li key={t.id} className="flex">
              <a
                href={hrefFor(t.id)}
                onClick={(e) => go(e, t.id)}
                aria-current={selected ? 'page' : undefined}
                className={`flex flex-1 flex-col items-center justify-center gap-0.5 text-caption ${
                  selected ? 'font-bold text-fg' : 'font-medium text-fg-muted'
                } ${!pill ? `-mt-px border-t-2 ${selected ? 'border-ink' : 'border-transparent'}` : ''}`}
              >
                <span className={`inline-flex h-7 items-center justify-center ${pill ? `rounded-pill px-4 ${selected ? 'bg-ink text-on-ink' : ''}` : ''}`}>
                  <Icon name={t.icon} size={22} />
                </span>
                {c.nav[t.id]}
              </a>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

/** 화면 틀: 상단 영역 + 본문 + 모바일 하단 탭 + 더보기 시트 */
export function AppShell({
  data,
  active,
  admin: adminProp = false,
  loading = false,
  children,
}: {
  data: MockData | null
  active: Tab
  admin?: boolean
  loading?: boolean
  children: ReactNode
}) {
  const c = useCopy()
  // 관리자가 대시보드에서 모임 장부로 들어오면 주소에 admin=1 이 붙어요
  const [adminParam] = useParam('admin', '')
  const admin = adminProp || adminParam === '1'
  const [menuOpen, setMenuOpen] = useState(false)
  const excel = useExcel()
  return (
    <div className="min-h-dvh pb-[calc(var(--sl-tabbar-h)+env(safe-area-inset-bottom))] lg:pb-0">
      <TopBar data={data} active={active} admin={admin} loading={loading} excel={excel.state} onExcel={excel.run} onMenu={() => setMenuOpen(true)} />
      <main>{children}</main>
      <BottomTabs active={active} />
      <BottomSheet open={menuOpen} onClose={() => setMenuOpen(false)} title={c.menu}>
        <ul className="flex flex-col px-(--sl-pad-page) pb-2">
          {admin && (
            <li className="border-b border-line">
              <a href={hrefFor('admin')} onClick={(e) => go(e, 'admin')} className="flex min-h-12 w-full items-center gap-3 text-body font-semibold text-gold">
                <Icon name="home" size={20} />
                {c.dash.toDashboard}
              </a>
            </li>
          )}
          <li>
            <button
              type="button"
              onClick={excel.run}
              disabled={!data}
              aria-disabled={excel.state === 'making' || undefined}
              aria-busy={excel.state === 'making' || undefined}
              className="flex min-h-12 w-full items-center gap-3 text-body text-fg disabled:text-fg-subtle aria-disabled:text-fg-subtle"
            >
              {excel.state === 'making' ? <CheckSpinner size={20} /> : <Icon name="download" size={20} />}
              {excel.state === 'making' ? c.excelState.making : c.excel}
            </button>
          </li>
          <li className="border-t border-line">
            <button type="button" className="flex min-h-12 w-full items-center gap-3 text-body text-fg">
              <Icon name="logout" size={20} />
              {c.logout}
            </button>
          </li>
        </ul>
      </BottomSheet>
      {excel.toast && <Toast key={excel.toast.at} message={excel.toast.message} tone={excel.toast.tone} />}
    </div>
  )
}

/**
 * 메뉴 없는 화면 틀: 로고 + (배지) + (로그아웃).
 * 관리자 화면(S7·S8)과, 모임 메뉴를 보일 수 없는 상태(장부 없음·다른 모임·없는 주소)에 써요.
 */
export function BareShell({ badge, logout = true, home = 'home', children }: { badge?: string; logout?: boolean; home?: string; children: ReactNode }) {
  const c = useCopy()
  return (
    <div className="min-h-dvh pb-[max(env(safe-area-inset-bottom),24px)]">
      <header className="sticky top-0 z-30 border-b border-line bg-bg pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-(--sl-topbar-h) max-w-(--sl-content-max) items-center gap-3 px-(--sl-pad-page)">
          <a
            href={hrefFor(home)}
            onClick={(e) => {
              e.preventDefault()
              navigate(home)
            }}
            className="flex min-h-(--sl-touch) min-w-0 items-center gap-3"
          >
            <LogoMark size={28} decorative />
            <span className="text-card leading-tight">SageLedger</span>
          </a>
          {badge && <Badge tone="ink">{badge}</Badge>}
          {logout && (
            <Button variant="quiet" className="ml-auto -mr-2 shrink-0">
              {c.logout}
            </Button>
          )}
        </div>
      </header>
      <main>{children}</main>
    </div>
  )
}

/** 관리자 화면 틀 (S7·S8) */
export function AdminShell({ children }: { children: ReactNode }) {
  const c = useCopy()
  return (
    <BareShell badge={c.admin} home="admin">
      {children}
    </BareShell>
  )
}
