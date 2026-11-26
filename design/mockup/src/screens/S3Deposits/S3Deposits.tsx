import { AppShell } from '../../components/AppShell'
import { Legend } from '../../components/Legend'
import { MemberPicker } from '../../components/MemberPicker'
import { Segmented } from '../../components/Segmented'
import type { LedgerFixture } from '../../fixtures/types'
import { useCopy } from '../../lib/direction'
import { membersOfYear } from '../../lib/ledger'
import { useMe } from '../../lib/me'
import { useParam } from '../../lib/url'
import { DepositTable } from './DepositTable'
import { MemberRows } from './MemberRows'

type View = 'table' | 'members'

/** S3 개인 입금 내역 (가장 중요한 화면) */
export function S3Deposits({ fixture }: { fixture: LedgerFixture }) {
  const c = useCopy()
  const [yearParam, setYear] = useParam('year', fixture.today.slice(0, 4))
  const [viewParam, setView] = useParam('view', 'table')
  const [meId, setMe] = useMe(fixture.group.id)
  const year = Number(yearParam)
  const view: View = viewParam === 'members' ? 'members' : 'table'

  return (
    <AppShell fixture={fixture} active="deposits">
      <div className="mx-auto flex max-w-(--sl-content-max) flex-col gap-(--sl-gap-block) px-(--sl-pad-page) pt-(--sl-gap-block) pb-(--sl-gap-section)">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-title">{c.depositsTitle}</h1>
          <Segmented
            label={c.year}
            value={String(year)}
            onChange={(v) => setYear(v)}
            options={[
              { value: '2025', label: '2025' },
              { value: '2026', label: '2026' },
            ]}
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
          <MemberPicker members={membersOfYear(fixture, year)} value={meId} onChange={setMe} />
        </div>

        {view === 'table' ? (
          <DepositTable fixture={fixture} year={year} meId={meId} />
        ) : (
          <MemberRows fixture={fixture} year={year} meId={meId} />
        )}

        <Legend view={view} />
      </div>
    </AppShell>
  )
}
