import { useState, type MouseEvent, type ReactNode } from 'react'
import type { MockData } from '../fixtures/types'
import { useCopy, useTraits } from '../lib/direction'
import { md } from '../lib/format'
import { hrefFor, navigate } from '../lib/url'
import { BottomSheet } from './BottomSheet'
import { Button } from './Button'
import { Badge } from './Feedback'
import { Icon, type IconName } from './Icon'
import { LogoMark } from './Logo'

export type Tab = 'home' | 'deposits' | 'ledger' | 'stats' | 'rules'

const TABS: { id: Tab; icon: IconName }[] = [
  { id: 'home', icon: 'home' },
  { id: 'deposits', icon: 'table' },
  { id: 'ledger', icon: 'arrows' },
  { id: 'stats', icon: 'chart' },
  { id: 'rules', icon: 'book' },
]

function go(e: MouseEvent, id: Tab) {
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

/** 상단 영역: 로고 + 모임 이름 + 마지막 반영일 + (PC) 메뉴·엑셀·로그아웃 / (모바일) 더보기 */
export function TopBar({
  data,
  active,
  admin = false,
  sticky = true,
  onMenu,
}: {
  data: MockData
  active: Tab
  /** 관리자로 보는 중이면 "관리자" 표시 */
  admin?: boolean
  sticky?: boolean
  onMenu?: () => void
}) {
  const group = data.bundle.group
  const c = useCopy()
  return (
    <header className={`${sticky ? 'sticky top-0 z-30 pt-[env(safe-area-inset-top)]' : ''} border-b border-line bg-bg`}>
      <div className="mx-auto flex h-(--sl-topbar-h) max-w-(--sl-content-max) items-center gap-3 px-(--sl-pad-page) lg:gap-6">
        <div className="flex min-w-0 items-center gap-3">
          <LogoMark size={28} />
          <div className="min-w-0">
            <p className="flex items-center gap-2">
              <span className="truncate text-card leading-tight" title={group.name}>
                {group.name}
              </span>
              {admin && <Badge tone="ink">{c.admin}</Badge>}
            </p>
            <p className="text-caption text-fg-muted">{c.reflected(md(data.bundle.generated_at.slice(0, 10)))}</p>
          </div>
        </div>

        <nav aria-label="주 메뉴" className="hidden h-full items-center gap-1 lg:flex">
          {TABS.map((t) => (
            <TopNavLink key={t.id} tab={t.id} selected={t.id === active} />
          ))}
        </nav>

        <div className="ml-auto hidden items-center gap-2 lg:flex">
          <Button variant="secondary" icon="download">
            {c.excel}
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
export function AppShell({ data, active, admin = false, children }: { data: MockData; active: Tab; admin?: boolean; children: ReactNode }) {
  const c = useCopy()
  const [menuOpen, setMenuOpen] = useState(false)
  return (
    <div className="min-h-dvh pb-[calc(var(--sl-tabbar-h)+env(safe-area-inset-bottom))] lg:pb-0">
      <TopBar data={data} active={active} admin={admin} onMenu={() => setMenuOpen(true)} />
      <main>{children}</main>
      <BottomTabs active={active} />
      <BottomSheet open={menuOpen} onClose={() => setMenuOpen(false)} title={c.menu}>
        <ul className="flex flex-col px-(--sl-pad-page) pb-2">
          <li>
            <button type="button" className="flex min-h-12 w-full items-center gap-3 text-body text-fg">
              <Icon name="download" size={20} />
              {c.excel}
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
    </div>
  )
}
