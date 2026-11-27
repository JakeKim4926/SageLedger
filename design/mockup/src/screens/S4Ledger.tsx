import { Fragment, useEffect } from 'react'
import { Amount } from '../components/Amount'
import { AppShell } from '../components/AppShell'
import { CashRowItem } from '../components/CashRow'
import { EmptyState } from '../components/Feedback'
import { FilterChip } from '../components/FilterChip'
import { Segmented } from '../components/Segmented'
import { Icon } from '../components/Icon'
import type { CashRow, MockData, MonthlyStat } from '../fixtures/types'
import { useCopy, useIsDesktop, useTraits } from '../lib/direction'
import { md, monthName, num, yearMonth } from '../lib/format'
import { amountKind, categoryOf, monthStat } from '../lib/ledger'
import { setParams, useParam } from '../lib/url'

const ALL = 'all'
type View = 'month' | 'year' | 'all'
/** 달 제목 없이 한 묶음으로 그릴 때 */
const ONE = '__one'
/** 날짜가 없는 줄 묶음 */
const UNDATED = '__undated'

/**
 * S4 입출금 내역 (W5). 보기 범위: 한 달 / 한 해 / 전체.
 * - 한 달 안은 장부 순서(오래된 것 → 최근)라 잔액이 위에서 아래로 이어져요. 한 해·전체는 달 제목으로 나누고 최근 달이 위.
 * - 날짜가 없는 줄은 어느 달인지 몰라서 전체 보기 맨 아래 "날짜 없음" 묶음에만 있어요. 한 달·한 해에서는 아래에 안내 한 줄.
 * - 구분(kind)이 빈 줄은 PC 처럼 지출로 쳐요 (−차콜, 분류 합계에도 넣음). 구분 칸은 "–". 분류가 빈 줄은 "기타" 칩으로 묶어요.
 * - 주소: month=YYYY-MM|all, year=YYYY(한 해), cat=분류, seq=순번 (통계 화면에서 눌러 들어올 때 그 거래를 표시)
 * - 금액·잔액은 묶음 값 그대로. 화면에서 더하는 건 표시용 합계(분류 합계, 한 해 요약)뿐이에요.
 */
export function S4Ledger({ data }: { data: MockData }) {
  const b = data.bundle
  const c = useCopy()
  const desktop = useIsDesktop()
  const months = b.stats.monthly.map((m) => m.month)
  const latest = months.at(-1) ?? null
  const years = [...new Set(months.map((m) => m.slice(0, 4)))]
  const [monthParam, setMonth] = useParam('month', latest ?? ALL)
  const [yearParam] = useParam('year', '')
  const [cat, setCat] = useParam('cat', '')
  const [seqParam] = useParam('seq', '')
  const view: View = years.includes(yearParam) ? 'year' : monthParam === ALL || !latest ? 'all' : 'month'
  const month = view === 'month' ? (months.includes(monthParam) ? monthParam : latest!) : ALL
  const year = view === 'year' ? yearParam : ''
  const setView = (v: View) =>
    setParams(
      v === 'month' ? { year: null, month: latest } : v === 'year' ? { month: null, year: (view === 'month' ? month : (latest ?? '')).slice(0, 4) } : { year: null, month: ALL },
      'replace',
    )

  const prefix = view === 'month' ? month : view === 'year' ? year : ''
  const inPeriod = b.cashbook.filter((r) => view === 'all' || r.date?.startsWith(prefix))
  const cats = [...new Set(inPeriod.map((r) => categoryOf(r.category)))]
  if (cat && !cats.includes(cat)) cats.push(cat)
  const rows = cat ? inPeriod.filter((r) => categoryOf(r.category) === cat) : inPeriod
  const catSum = rows.reduce((s, r) => s + (r.kind === '수입' ? 1 : -1) * (r.amount ?? 0), 0)
  const stat = view === 'month' ? monthStat(b, month) : undefined
  const yearStats = view === 'year' ? b.stats.monthly.filter((m) => m.month.startsWith(year)) : []
  // 한 달·한 해에서는 날짜 없는 줄이 빠지니까 몇 건인지 알려 줘요
  const undatedCount = view === 'all' ? 0 : b.cashbook.filter((r) => !r.date && (!cat || categoryOf(r.category) === cat)).length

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
          {months.length > 0 && (
            <Segmented
              label={c.ledger.period}
              value={view}
              onChange={setView}
              options={(['month', 'year', 'all'] as const).map((v) => ({ value: v, label: c.ledger.periods[v] }))}
            />
          )}
        </div>
        {view === 'month' && <MonthStepper months={months} value={month} onChange={setMonth} onStep={step} />}
        {view === 'year' && (
          <Segmented
            label={c.ledger.yearLabel}
            value={year}
            onChange={(v) => setParams({ year: v }, 'replace')}
            options={years.map((y) => ({ value: y, label: y }))}
            className="w-fit"
          />
        )}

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

        <PeriodSummary month={month} stat={stat} yearStats={yearStats} cat={cat} count={rows.length} catSum={catSum} />

        {rows.length === 0 ? (
          <EmptyState
            icon="inbox"
            title={cat ? c.ledger.emptyCat(cat) : view === 'all' ? c.recentEmpty : view === 'year' ? c.ledger.emptyYear(year) : c.ledger.empty}
          />
        ) : desktop ? (
          <LedgerTable rows={rows} grouped={view !== 'month'} seq={seqParam} />
        ) : (
          <LedgerList rows={rows} grouped={view !== 'month'} seq={seqParam} />
        )}
        {undatedCount > 0 && <p className="text-caption text-fg-muted">{c.ledger.undatedNote(undatedCount)}</p>}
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
      {/* 선택창이 투명해서 키보드 포커스 테두리는 보이는 겉 영역에 그려요 */}
      <label className="relative inline-flex min-h-(--sl-touch) items-center gap-1 rounded-md px-1 text-body font-semibold lg:min-h-10 has-[select:focus-visible]:outline-2 has-[select:focus-visible]:outline-offset-2 has-[select:focus-visible]:outline-gold">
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
function PeriodSummary({
  month,
  stat,
  yearStats,
  cat,
  count,
  catSum,
}: {
  month: string
  stat?: ReturnType<typeof monthStat>
  yearStats: MonthlyStat[]
  cat: string
  count: number
  catSum: number
}) {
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
      {yearStats.length > 0 && !cat && (
        <>
          <div className={item}>
            <dt className="text-fg-muted">{c.income}</dt>
            <dd className="font-semibold">
              <Amount value={yearStats.reduce((s, m) => s + m.income, 0)} kind="income" />
            </dd>
          </div>
          <div className={item}>
            <dt className="text-fg-muted">{c.expense}</dt>
            <dd className="font-semibold">
              <Amount value={yearStats.reduce((s, m) => s + m.expense, 0)} kind="expense" />
            </dd>
          </div>
          <div className={item}>
            {/* 연말이 아직 안 온 해도 있어서 그해 마지막 달 이름으로 */}
            <dt className="text-fg-muted">{c.ledger.yearEnd(monthName(yearStats.at(-1)!.month))}</dt>
            <dd className="font-semibold">
              <Amount value={yearStats.at(-1)!.balance_end} />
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
      {!stat && yearStats.length === 0 && !cat && (
        <div className={item}>
          <dt className="sr-only">{month}</dt>
          <dd className="text-fg-muted">{c.ledger.count(count)}</dd>
        </div>
      )}
    </dl>
  )
}

/** 한 해·전체: 최근 달이 위, 한 달 안에서는 장부 순서(오래된 것이 위). 날짜 없는 줄은 맨 아래 따로 */
const byMonth = (rows: CashRow[]) => {
  const out: [string, CashRow[]][] = []
  for (const r of rows.filter((x) => x.date)) {
    const m = r.date!.slice(0, 7)
    if (out.at(-1)?.[0] !== m) out.push([m, []])
    out.at(-1)![1].push(r)
  }
  out.reverse()
  const undated = rows.filter((x) => !x.date)
  if (undated.length) out.push([UNDATED, undated])
  return out
}
const groupTitle = (key: string, undatedLabel: string) => (key === UNDATED ? undatedLabel : yearMonth(key))

/** 폰: 한 줄 목록. 전체 기간이면 달 제목으로 나눠요 */
function LedgerList({ rows, grouped, seq }: { rows: CashRow[]; grouped: boolean; seq: string }) {
  const c = useCopy()
  const groups = grouped ? byMonth(rows) : [[ONE, rows] as [string, CashRow[]]]
  return (
    <div className="flex flex-col gap-(--sl-gap-section)">
      {groups.map(([m, rs]) => (
        <section key={m} aria-label={m !== ONE ? groupTitle(m, c.ledger.undated) : undefined} className="flex flex-col gap-2">
          {m !== ONE && (
            <h2 className="sticky top-(--sl-topbar-h) z-10 -mx-(--sl-pad-page) border-b border-line bg-bg px-(--sl-pad-page) py-2 text-caption font-semibold text-fg-muted">
              {groupTitle(m, c.ledger.undated)} · {c.ledger.count(rs.length)}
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
  const groups = grouped ? byMonth(rows) : [[ONE, rows] as [string, CashRow[]]]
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
          <Fragment key={m}>
            {m !== ONE && (
              <tr>
                <th scope="colgroup" colSpan={7} className="h-(--sl-row-h) border-b border-b-line-strong px-3 pt-3 text-left text-caption font-semibold text-fg-muted">
                  {groupTitle(m, c.ledger.undated)} · {c.ledger.count(rs.length)}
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
                  <td className={`${td} text-fg-muted`}>{r.date ? md(r.date) : '–'}</td>
                  <td className={`${td} text-fg-muted`}>{r.kind ?? '–'}</td>
                  <td className={td}>{r.category ?? '–'}</td>
                  <td className={`${td} truncate`} title={r.detail ?? undefined}>
                    {r.detail}
                  </td>
                  <td className={`${td} text-right font-semibold`}>
                    {r.amount !== null && <Amount value={r.amount} kind={amountKind(r.kind)} unit={false} />}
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
