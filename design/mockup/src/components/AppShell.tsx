import { useState, type MouseEvent, type ReactNode } from 'react'
import type { MockData } from '../fixtures/types'
import { useCopy, useTraits } from '../lib/direction'
import { md } from '../lib/format'
import { hrefFor, navigate } from '../lib/url'
import { BottomSheet } from './BottomSheet'
import { Button } from './Button'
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

/** 상단 영역(모임 이름, 마지막 반영일, 메뉴) + PC 상단 메뉴 + 모바일 하단 탭 */
export function AppShell({ data, active, children }: { data: MockData; active: Tab; children: ReactNode }) {
  const group = data.bundle.group
  const c = useCopy()
  const { pill } = useTraits()
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <div className="min-h-dvh pb-[calc(var(--sl-tabbar-h)+env(safe-area-inset-bottom))] lg:pb-0">
      <header className="sticky top-0 z-30 border-b border-line bg-bg pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-(--sl-topbar-h) max-w-(--sl-content-max) items-center gap-3 px-(--sl-pad-page) lg:gap-6">
          <div className="flex min-w-0 items-center gap-3">
            <LogoMark size={28} />
            <div className="min-w-0">
              <p className="truncate text-card leading-tight" title={group.name}>{group.name}</p>
              <p className="text-caption text-fg-muted">{c.reflected(md(data.bundle.generated_at.slice(0, 10)))}</p>
            </div>
          </div>

          <nav aria-label="주 메뉴" className="hidden h-full items-center gap-1 lg:flex">
            {TABS.map((t) => {
              const selected = t.id === active
              const cls =
                pill
                  ? selected
                    ? 'rounded-pill bg-ink px-4 font-bold text-on-ink'
                    : 'rounded-pill px-4 text-fg-muted ring-line-strong hover:text-fg hover:ring-1 ring-inset'
                  : selected
                    ? 'h-full border-b-2 border-ink px-3 pt-0.5 font-semibold text-fg'
                    : 'h-full border-b-2 border-transparent px-3 pt-0.5 text-fg-muted hover:border-line-strong hover:text-fg'
              return (
                <a
                  key={t.id}
                  href={hrefFor(t.id)}
                  onClick={(e) => go(e, t.id)}
                  aria-current={selected ? 'page' : undefined}
                  className={`inline-flex min-h-10 items-center text-body transition-colors duration-(--sl-duration) ${cls}`}
                >
                  {c.nav[t.id]}
                </a>
              )
            })}
          </nav>

          <div className="ml-auto hidden items-center gap-2 lg:flex">
            <Button variant="secondary" icon="download">
              {c.excel}
            </Button>
            <Button variant="quiet">
              {c.logout}
            </Button>
          </div>
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label={c.menu}
            className="-mr-2 ml-auto inline-flex size-11 items-center justify-center rounded-md text-fg lg:hidden"
          >
            <Icon name="more" />
          </button>
        </div>
      </header>

      <main>{children}</main>

      <nav
        aria-label="주 메뉴"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg pb-[env(safe-area-inset-bottom)] lg:hidden"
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
                  <span
                    className={`inline-flex h-7 items-center justify-center ${
                      pill ? `rounded-pill px-4 ${selected ? 'bg-ink text-on-ink' : ''}` : ''
                    }`}
                  >
                    <Icon name={t.icon} size={22} />
                  </span>
                  {c.nav[t.id]}
                </a>
              </li>
            )
          })}
        </ul>
      </nav>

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
