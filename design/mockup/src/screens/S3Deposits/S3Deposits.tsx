import { AppShell } from '../../components/AppShell'
import { Legend } from '../../components/Legend'
import { MemberPicker } from '../../components/MemberPicker'
import { Segmented } from '../../components/Segmented'
import type { MockData } from '../../fixtures/types'
import { useCopy } from '../../lib/direction'
import { membersOfYear, yearsOf } from '../../lib/ledger'
import { useMe } from '../../lib/me'
import { useParam } from '../../lib/url'
import { DepositTable } from './DepositTable'
import { MemberRows } from './MemberRows'

type View = 'table' | 'members'

/** S3 개인 입금 내역 (가장 중요한 화면) */
export function S3Deposits({ data }: { data: MockData }) {
  const b = data.bundle
  const c = useCopy()
  const years = yearsOf(b)
  const [yearParam, setYear] = useParam('year', data.today.slice(0, 4))
  const [viewParam, setView] = useParam('view', 'table')
  const [meId, setMe] = useMe(b.group.id)
  const [focusId] = useParam('member', '')
  const [focusMonth] = useParam('month', '')
  const year = years.includes(Number(yearParam)) ? Number(yearParam) : years[years.length - 1]
  const view: View = viewParam === 'members' ? 'members' : 'table'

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
          <MemberPicker members={membersOfYear(b, year)} avatars={data.avatars} value={meId} onChange={setMe} />
        </div>

        {view === 'table' ? (
          <DepositTable data={data} year={year} meId={meId} focusMonth={focusMonth.startsWith(String(year)) ? focusMonth : null} />
        ) : (
          <MemberRows data={data} year={year} meId={meId} focusId={focusId || null} />
        )}

        <Legend view={view} />
      </div>
    </AppShell>
  )
}
