import { Fragment, useEffect } from 'react'
import { Amount } from '../components/Amount'
import { AppShell } from '../components/AppShell'
import { CashRowItem } from '../components/CashRow'
import { EmptyState } from '../components/Feedback'
import { FilterChip } from '../components/FilterChip'
import { Icon } from '../components/Icon'
import type { CashRow, MockData } from '../fixtures/types'
import { useCopy, useIsDesktop, useTraits } from '../lib/direction'
import { md, num, yearMonth } from '../lib/format'
import { monthStat } from '../lib/ledger'
import { useParam } from '../lib/url'

const ALL = 'all'

/**
 * S4 입출금 내역 (W5). 한 달 안은 장부 순서(오래된 것 → 최근)라 잔액이 위에서 아래로 이어져요. 전체 기간은 최근 달이 위.
 * - 주소: month=YYYY-MM|all, cat=분류, seq=순번 (통계 화면에서 눌러 들어올 때 그 거래를 표시)
 * - 금액·잔액은 묶음 값 그대로. 화면에서 더하는 건 분류를 골랐을 때의 표시용 합계뿐이에요.
 */
export function S4Ledger({ data }: { data: MockData }) {
  const b = data.bundle
  const c = useCopy()
  const desktop = useIsDesktop()
  const months = b.stats.monthly.map((m) => m.month)
  const latest = months.at(-1) ?? ALL
  const [monthParam, setMonth] = useParam('month', latest)
  const [cat, setCat] = useParam('cat', '')
  const [seqParam] = useParam('seq', '')
  const month = monthParam === ALL || months.includes(monthParam) ? monthParam : latest

  const inPeriod = b.cashbook.filter((r) => month === ALL || r.date?.startsWith(month))
  const cats = [...new Set(inPeriod.map((r) => r.category).filter((x): x is string => !!x))]
  if (cat && !cats.includes(cat)) cats.push(cat)
  const rows = cat ? inPeriod.filter((r) => r.category === cat) : inPeriod
  const catSum = rows.reduce((s, r) => s + (r.kind === '수입' ? 1 : -1) * (r.amount ?? 0), 0)
  const stat = month === ALL ? undefined : monthStat(b, month)

  // 통계에서 특정 거래로 들어오면 그 줄을 화면 가운데로
  useEffect(() => {
    if (!seqParam) return
    document.querySelector(`[data-seq="${CSS.escape(seqParam)}"]`)?.scrollIntoView({ block: 'center' })
  }, [seqParam, desktop])

  const idx = months.indexOf(month)
  const step = (d: number) => setMonth(months[idx + d] ?? month)

  return (
    <AppShell data={data} active="ledger">
      <div className="mx-auto flex max-w-(--sl-content-max) flex-col gap-(--sl-gap-block) px-(--sl-pad-page) pt-(--sl-gap-block) pb-(--sl-gap-section)">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-title">{c.ledger.title}</h1>
          <div className="flex flex-wrap items-center gap-2">
            {month !== ALL && <MonthStepper months={months} value={month} onChange={setMonth} onStep={step} />}
            <FilterChip selected={month === ALL} onClick={() => setMonth(month === ALL ? latest : ALL)}>
              {c.ledger.all}
            </FilterChip>
          </div>
        </div>

        <div role="group" aria-label={c.ledger.category} className="-mx-(--sl-pad-page) flex gap-2 overflow-x-auto px-(--sl-pad-page) pb-1 lg:flex-wrap">
          <FilterChip selected={!cat} onClick={() => setCat(null)} className="shrink-0">
            {c.ledger.allCategories}
          </FilterChip>
          {cats.map((x) => (
            <FilterChip key={x} selected={cat === x} onClick={() => setCat(cat === x ? null : x)} className="shrink-0">
              {x}
            </FilterChip>
          ))}
        </div>

        <PeriodSummary month={month} stat={stat} cat={cat} count={rows.length} catSum={catSum} />

        {rows.length === 0 ? (
          <EmptyState icon="inbox" title={cat ? c.ledger.emptyCat(cat) : month === ALL ? c.recentEmpty : c.ledger.empty} />
        ) : desktop ? (
          <LedgerTable rows={rows} grouped={month === ALL} seq={seqParam} />
        ) : (
          <LedgerList rows={rows} grouped={month === ALL} seq={seqParam} />
        )}
      </div>
    </AppShell>
  )
}

/** 달 고르기: ‹ 2026년 11월 › — 가운데 글자를 누르면 기기 기본 목록(폰은 휠)이 떠요. 전체 기간일 때는 숨겨요 */
function MonthStepper({ months, value, onChange, onStep }: { months: string[]; value: string; onChange: (v: string) => void; onStep: (d: number) => void }) {
  const c = useCopy()
  const idx = months.indexOf(value)
  const btn = 'inline-flex size-(--sl-touch) shrink-0 items-center justify-center rounded-md text-fg hover:bg-transparent hover:text-ink-hover disabled:text-fg-subtle lg:size-10'
  return (
    <div className="flex items-center rounded-pill border border-line-strong">
      <button type="button" className={btn} aria-label={c.ledger.prev} disabled={idx === 0} onClick={() => onStep(-1)}>
        <Icon name="chevron-left" size={20} />
      </button>
      <label className="relative inline-flex min-h-(--sl-touch) items-center gap-1 px-1 text-body font-semibold lg:min-h-10">
        <span aria-hidden="true">{yearMonth(value)}</span>
        <Icon name="chevron-down" size={16} className="text-fg-muted" />
        {/* 보이는 글자 위에 투명한 기본 선택창을 겹쳐요 (글자 16px: iOS 확대 방지) */}
        <select
          aria-label={c.ledger.month}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="absolute inset-0 cursor-pointer appearance-none opacity-0 text-input"
        >
          {[...months].reverse().map((m) => (
            <option key={m} value={m}>
              {yearMonth(m)}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        className={btn}
        aria-label={c.ledger.next}
        disabled={idx === months.length - 1}
        onClick={() => onStep(1)}
      >
        <Icon name="chevron-right" size={20} />
      </button>
    </div>
  )
}

/** 고른 달의 수입·지출·달 끝 잔액 (stats.monthly 값 그대로). 분류를 고르면 그 분류 합계를 덧붙여요 */
function PeriodSummary({ month, stat, cat, count, catSum }: { month: string; stat?: ReturnType<typeof monthStat>; cat: string; count: number; catSum: number }) {
  const c = useCopy()
  const item = 'flex items-baseline gap-2'
  return (
    <dl className="flex flex-wrap gap-x-6 gap-y-1 text-body">
      {stat && !cat && (
        <>
          <div className={item}>
            <dt className="text-fg-muted">{c.income}</dt>
            <dd className="font-semibold">
              <Amount value={stat.income} kind="income" />
            </dd>
          </div>
          <div className={item}>
            <dt className="text-fg-muted">{c.expense}</dt>
            <dd className="font-semibold">
              <Amount value={stat.expense} kind="expense" />
            </dd>
          </div>
          <div className={item}>
            <dt className="text-fg-muted">{c.ledger.monthEnd}</dt>
            <dd className="font-semibold">
              <Amount value={stat.balance_end} />
            </dd>
          </div>
        </>
      )}
      {cat && (
        <div className={item}>
          <dt className="text-fg-muted">{c.ledger.catTotal(cat, count)}</dt>
          <dd className="font-semibold">
            <Amount value={Math.abs(catSum)} kind={catSum >= 0 ? 'income' : 'expense'} />
          </dd>
        </div>
      )}
      {!stat && !cat && (
        <div className={item}>
          <dt className="sr-only">{month}</dt>
          <dd className="text-fg-muted">{c.ledger.count(count)}</dd>
        </div>
      )}
    </dl>
  )
}

/** 전체 기간: 최근 달이 위, 한 달 안에서는 장부 순서(오래된 것이 위) */
const byMonth = (rows: CashRow[]) => {
  const out: [string, CashRow[]][] = []
  for (const r of rows) {
    const m = r.date?.slice(0, 7) ?? ''
    if (out.at(-1)?.[0] !== m) out.push([m, []])
    out.at(-1)![1].push(r)
  }
  return out.reverse()
}

/** 폰: 한 줄 목록. 전체 기간이면 달 제목으로 나눠요 */
function LedgerList({ rows, grouped, seq }: { rows: CashRow[]; grouped: boolean; seq: string }) {
  const c = useCopy()
  const groups = grouped ? byMonth(rows) : [['', rows] as [string, CashRow[]]]
  return (
    <div className="flex flex-col gap-(--sl-gap-section)">
      {groups.map(([m, rs]) => (
        <section key={m || 'one'} aria-label={m ? yearMonth(m) : undefined} className="flex flex-col gap-2">
          {m && (
            <h2 className="sticky top-(--sl-topbar-h) z-10 -mx-(--sl-pad-page) border-b border-line bg-bg px-(--sl-pad-page) py-2 text-caption font-semibold text-fg-muted">
              {yearMonth(m)} · {c.ledger.count(rs.length)}
            </h2>
          )}
          <ul className="flex flex-col">
            {rs.map((r, i) => (
              <CashRowItem key={`${r.seq}-${i}`} row={r} note={r.seq !== null ? `#${r.seq}` : undefined} current={seq !== '' && String(r.seq) === seq} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

/** PC: 장부 표. 행 40px, 숫자 오른쪽 정렬, 열 구분선은 방향 설정(colLines)을 따라요 */
function LedgerTable({ rows, grouped, seq }: { rows: CashRow[]; grouped: boolean; seq: string }) {
  const c = useCopy()
  const t = useTraits()
  const line = t.colLines ? 'border-r border-r-line last:border-r-0' : ''
  const th = `sticky top-(--sl-topbar-h) z-10 h-(--sl-row-h) border-b border-b-ink bg-bg px-3 text-left text-caption font-semibold text-fg-muted ${line}`
  const td = `h-(--sl-row-h) border-b border-b-line px-3 ${line}`
  const groups = grouped ? byMonth(rows) : [['', rows] as [string, CashRow[]]]
  return (
    <table className="w-full table-fixed border-separate border-spacing-0 text-table">
      <caption className="sr-only">{c.ledger.title}</caption>
      <colgroup>
        <col className="w-16" />
        <col className="w-20" />
        <col className="w-16" />
        <col className="w-28" />
        <col />
        <col className="w-36" />
        <col className="w-36" />
      </colgroup>
      <thead>
        <tr>
          <th scope="col" className={`${th} text-right`}>{c.ledger.cols.seq}</th>
          <th scope="col" className={th}>{c.ledger.cols.date}</th>
          <th scope="col" className={th}>{c.ledger.cols.kind}</th>
          <th scope="col" className={th}>{c.ledger.cols.category}</th>
          <th scope="col" className={th}>{c.ledger.cols.detail}</th>
          <th scope="col" className={`${th} text-right`}>{c.ledger.cols.amount}</th>
          <th scope="col" className={`${th} text-right`}>{c.ledger.cols.balance}</th>
        </tr>
      </thead>
      <tbody>
        {groups.map(([m, rs]) => (
          <Fragment key={m || 'one'}>
            {m && (
              <tr>
                <th scope="colgroup" colSpan={7} className="h-(--sl-row-h) border-b border-b-line-strong px-3 pt-3 text-left text-caption font-semibold text-fg-muted">
                  {yearMonth(m)} · {c.ledger.count(rs.length)}
                </th>
              </tr>
            )}
            {rs.map((r, i) => {
              const current = seq !== '' && String(r.seq) === seq
              return (
                <tr
                  key={`${r.seq}-${i}`}
                  data-seq={r.seq ?? undefined}
                  aria-current={current || undefined}
                  className={current ? '[&>td]:shadow-[inset_0_1px_0_var(--color-gold-line),inset_0_-1px_0_var(--color-gold-line)]' : undefined}
                >
                  <td className={`${td} text-right text-fg-muted`}>{r.seq}</td>
                  <td className={`${td} text-fg-muted`}>{r.date ? md(r.date) : ''}</td>
                  <td className={`${td} text-fg-muted`}>{r.kind}</td>
                  <td className={td}>{r.category}</td>
                  <td className={`${td} truncate`} title={r.detail ?? undefined}>
                    {r.detail}
                  </td>
                  <td className={`${td} text-right font-semibold`}>
                    {r.amount !== null && <Amount value={r.amount} kind={r.kind === '수입' ? 'income' : 'expense'} unit={false} />}
                  </td>
                  <td className={`${td} text-right`}>{num(r.balance)}</td>
                </tr>
              )
            })}
          </Fragment>
        ))}
      </tbody>
    </table>
  )
}
