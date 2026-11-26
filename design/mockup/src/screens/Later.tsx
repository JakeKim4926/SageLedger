import { AppShell, type Tab } from '../components/AppShell'
import { EmptyState } from '../components/Feedback'
import type { MockData } from '../fixtures/types'
import { useCopy } from '../lib/direction'

/** Phase 4에서 만들 화면(S4 입출금, S5 통계, S6 회칙) 자리 — 빈 상태 모양 */
export function Later({ data, tab }: { data: MockData; tab: Tab }) {
  const c = useCopy()
  return (
    <AppShell data={data} active={tab}>
      <div className="mx-auto max-w-(--sl-content-max) px-(--sl-pad-page) py-12">
        <h1 className="sr-only">{c.nav[tab]}</h1>
        <EmptyState icon="book" title={`${c.nav[tab]} · ${c.laterTitle}`} body={c.laterBody} />
      </div>
    </AppShell>
  )
}
