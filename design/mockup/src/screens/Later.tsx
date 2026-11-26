import { AppShell, type Tab } from '../components/AppShell'
import { Icon } from '../components/Icon'
import type { LedgerFixture } from '../fixtures/types'
import { useCopy } from '../lib/direction'

/** Phase 4에서 만들 화면(S4 입출금, S5 통계, S6 회칙) 자리 — 빈 상태 모양 */
export function Later({ fixture, tab }: { fixture: LedgerFixture; tab: Tab }) {
  const c = useCopy()
  return (
    <AppShell fixture={fixture} active={tab}>
      <div className="mx-auto flex max-w-(--sl-content-max) flex-col items-center gap-2 px-(--sl-pad-page) py-24 text-center">
        <Icon name="book" size={40} className="text-fg-subtle" />
        <h1 className="text-card">{c.nav[tab]} · {c.laterTitle}</h1>
        <p className="text-body text-fg-muted">{c.laterBody}</p>
      </div>
    </AppShell>
  )
}
