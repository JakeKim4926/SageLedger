import type { MouseEvent, ReactNode } from 'react'
import { Bar, CartesianGrid, ComposedChart, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Amount } from '../components/Amount'
import { AppShell } from '../components/AppShell'
import { Avatar } from '../components/Avatar'
import { ChartCard } from '../components/ChartCard'
import { axisProps, CHART_H, ChartLegend, chartColors, indexAt, OutlineBar, SelLine, Tip, usePick } from '../components/Chart'
import { EmptyState } from '../components/Feedback'
import { Icon } from '../components/Icon'
import { Segmented } from '../components/Segmented'
import type { Bundle, MockData, MonthlyStat } from '../fixtures/types'
import { useCopy } from '../lib/direction'
import { md, monthTick, manTick, num, pct, won, yearMonth } from '../lib/format'
import { categoryTotals, joinsAndLeaves, periodMonths, rate, summarize, topExpenses, yearCompare, type Period } from '../lib/stats'
import { hrefFor, navigate, useParam } from '../lib/url'

const linkCls = 'inline-flex min-h-11 items-center gap-1 text-caption font-semibold text-gold hover:underline underline-offset-4 lg:min-h-8'

function GoLink({ screen, extra, children }: { screen: string; extra: Record<string, string>; children: ReactNode }) {
  return (
    <a
      href={hrefFor(screen, extra)}
      onClick={(e: MouseEvent) => {
        e.preventDefault()
        navigate(screen, extra)
      }}
      className={linkCls}
    >
      {children}
      <Icon name="chevron-right" size={16} />
    </a>
  )
}

/**
 * S5 통계 (spec 4.5). 기간 선택 → T1 요약 → T2~T9.
 * 값은 stats 를 기간으로 자르고 더한 것, T8 만 cashbook 지출을 금액순으로 골라요.
 * 주소: period=this|last|all|custom, from·to=YYYY-MM
 */
export function S5Stats({ data }: { data: MockData }) {
  const b = data.bundle
  const c = useCopy()
  const [periodParam, setPeriod] = useParam('period', 'this')
  const months = b.stats.monthly.map((s) => s.month)
  const [from, setFrom] = useParam('from', months[0] ?? '')
  const [to, setTo] = useParam('to', months.at(-1) ?? '')
  const period: Period = (['this', 'last', 'all', 'custom'] as const).find((p) => p === periodParam) ?? 'this'
  const rows = periodMonths(b, data.today, period, from, to)
  const sum = summarize(rows, data.today)

  return (
    <AppShell data={data} active="stats">
      <div className="mx-auto flex max-w-(--sl-content-max) flex-col gap-(--sl-gap-block) px-(--sl-pad-page) pt-(--sl-gap-block) pb-(--sl-gap-section)">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-title">{c.stats.title}</h1>
          <div className="flex flex-wrap items-center gap-2">
            <Segmented
              label={c.stats.period}
              value={period}
              onChange={(v) => setPeriod(v)}
              options={(['this', 'last', 'all', 'custom'] as const).map((p) => ({ value: p, label: c.stats.periods[p] }))}
            />
            {period === 'custom' && (
              <span className="flex items-center gap-1.5">
                <MonthSelect label={c.stats.from} months={months} value={from} onChange={(v) => (v > to ? (setFrom(v), setTo(v)) : setFrom(v))} />
                <span aria-hidden="true" className="text-fg-muted">
                  ~
                </span>
                <MonthSelect label={c.stats.to} months={months} value={to} onChange={(v) => (v < from ? (setTo(v), setFrom(v)) : setTo(v))} />
              </span>
            )}
          </div>
        </div>

        {rows.length > 0 && <Tiles sum={sum} />}

        {rows.length === 0 ? (
          <EmptyState icon="chart" title={c.stats.empty} />
        ) : (
          <div className="grid grid-cols-1 gap-(--sl-gap-block) lg:grid-cols-2">
            <BalanceChart rows={rows} />
            <IncomeExpenseChart rows={rows} />
            <CategoryBars rows={rows} year={period === 'this' ? data.today.slice(0, 4) : period === 'last' ? String(Number(data.today.slice(0, 4)) - 1) : null} />
            <PayRateChart rows={rows} today={data.today} />
            {/* 회원별 납부는 줄이 많아 PC 에서 두 칸 높이, 회원 수 추이는 마지막 줄 전체 */}
            <MemberBars data={data} className="lg:row-span-2" />
            <YearCompareChart b={b} today={data.today} />
            <TopExpenses b={b} months={rows.map((r) => r.month)} />
            <MemberCountChart b={b} rows={rows} className="lg:col-span-2" />
          </div>
        )}
      </div>
    </AppShell>
  )
}

function MonthSelect({ label, months, value, onChange }: { label: string; months: string[]; value: string; onChange: (v: string) => void }) {
  return (
    // 선택창이 투명해서 키보드 포커스 테두리는 보이는 겉 영역에 그려요
    <label className="relative inline-flex min-h-(--sl-touch) items-center gap-1 rounded-pill border border-line-strong px-3 text-body font-semibold lg:min-h-10 has-[select:focus-visible]:outline-2 has-[select:focus-visible]:outline-offset-2 has-[select:focus-visible]:outline-gold">
      <span className="sr-only">{label}</span>
      <span aria-hidden="true">{value ? yearMonth(value) : '–'}</span>
      <Icon name="chevron-down" size={16} className="text-fg-muted" />
      <select value={value} onChange={(e) => onChange(e.target.value)} className="absolute -inset-px cursor-pointer appearance-none text-input opacity-0">
        {months.map((m) => (
          <option key={m} value={m}>
            {yearMonth(m)}
          </option>
        ))}
      </select>
    </label>
  )
}

/** T1 요약: 숫자 카드 5개 */
function Tiles({ sum }: { sum: ReturnType<typeof summarize> }) {
  const c = useCopy()
  const t = c.stats.tiles
  const tile = 'flex min-w-0 flex-col gap-1 rounded-md border border-line px-4 py-3'
  return (
    <dl className="grid grid-cols-2 gap-2 lg:grid-cols-5 lg:gap-3">
      <div className={tile}>
        <dt className="text-caption text-fg-muted">{t.income}</dt>
        <dd className="text-amount">
          <Amount value={sum.income} kind="income" />
        </dd>
      </div>
      <div className={tile}>
        <dt className="text-caption text-fg-muted">{t.expense}</dt>
        <dd className="text-amount">
          <Amount value={sum.expense} kind="expense" />
        </dd>
      </div>
      <div className={tile}>
        <dt className="text-caption text-fg-muted">{sum.net >= 0 ? t.net : t.netDown}</dt>
        <dd className="text-amount">
          <Amount value={Math.abs(sum.net)} kind={sum.net >= 0 ? 'income' : 'expense'} />
        </dd>
      </div>
      <div className={tile}>
        <dt className="text-caption text-fg-muted">
          {t.avgExpense} <span className="whitespace-nowrap">· {c.stats.monthsCount(sum.months)}</span>
        </dt>
        <dd className="text-amount">
          <Amount value={sum.avgExpense} />
        </dd>
      </div>
      <div className={`${tile} col-span-2 lg:col-span-1`}>
        <dt className="text-caption text-fg-muted">
          {t.payRate} · {c.stats.payRateNote}
        </dt>
        <dd className="text-amount">{sum.payRate === null ? '–' : pct(sum.payRate)}</dd>
      </div>
    </dl>
  )
}

/** 12개월이 넘으면 1·4·7·10월만 눈금 (1월은 연도까지), 아니면 자동 */
const monthTicks = (rows: { month: string }[]) => (rows.length > 12 ? rows.map((r) => r.month).filter((m) => /-(01|04|07|10)$/.test(m)) : undefined)

const lastOr = (rows: MonthlyStat[], v: string) => (rows.some((r) => r.month === v) ? v : (rows.at(-1)?.month ?? v))

/** T2 잔액 추이: 선 하나 (단일 계열이라 범례 없음, 끝 값만 직접 라벨) */
function BalanceChart({ rows }: { rows: MonthlyStat[] }) {
  const c = useCopy()
  const col = chartColors()
  const go = (m: string) => navigate('ledger', { month: m })
  const [picked, pick, touch] = usePick(rows.at(-1)!.month, go)
  const sel = lastOr(rows, picked)
  return (
    <ChartCard
      title={c.stats.t2[0]}
      description={c.stats.t2[1]}
      footer={<GoLink screen="ledger" extra={{ month: sel }}>{c.stats.seeMonth(yearMonth(sel))}</GoLink>}
      table={{ cols: [c.stats.cols.month, c.stats.balance], rows: rows.map((r) => [yearMonth(r.month), won(r.balance_end)]), numeric: [1] }}
    >
      <div aria-hidden="true" className="cursor-pointer" onClick={(e) => pick(rows[indexAt(e, rows.length, false) ?? -1]?.month)}>
        <ResponsiveContainer width="100%" height={CHART_H}>
        <LineChart accessibilityLayer={false} data={rows} margin={{ top: 20, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke={col.grid} />
          <SelLine x={sel} color={col.label} show={touch} />
          <XAxis dataKey="month" tickFormatter={monthTick} ticks={monthTicks(rows)} {...axisProps(col)} minTickGap={12} />
          <YAxis tickFormatter={manTick} {...axisProps(col)} axisLine={false} width={48} domain={['auto', 'auto']} />
          <Tooltip
            cursor={{ stroke: col.axis }}
            content={({ active, payload }) =>
              active && payload?.length ? <Tip title={yearMonth(payload[0].payload.month)} rows={[{ name: c.stats.balance, value: won(payload[0].payload.balance_end) }]} /> : null
            }
          />
          <Line
            type="linear"
            dataKey="balance_end"
            stroke={col.gold}
            strokeWidth={2}
            dot={(p) => {
              const last = p.index === rows.length - 1
              const on = rows[p.index]?.month === sel
              return last || on ? <circle key={p.index} cx={p.cx} cy={p.cy} r={4.5} fill={col.gold} stroke={col.bg} strokeWidth={2} /> : <g key={p.index} />
            }}
            activeDot={{ r: 5, fill: col.gold, stroke: col.bg, strokeWidth: 2 }}
            label={(p) =>
              p.index === rows.length - 1 ? (
                <text key="end" x={Number(p.x)} y={Number(p.y) - 10} textAnchor="end" fontSize={12} fill={col.label}>
                  {manTick(rows.at(-1)!.balance_end)}
                </text>
              ) : (
                <g key={p.index} />
              )
            }
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
      </div>
    </ChartCard>
  )
}

/** T3 월별 수입·지출: 막대 2개 + 차이 선 (축 하나, 같은 단위). 골드는 막대를 채우지 않아요: 수입 = 흰 바탕 + 골드 테두리 빈 막대, 지출 = 차콜 막대(앱 전체의 − 색), 차이 = 회색 선 */
function IncomeExpenseChart({ rows }: { rows: MonthlyStat[] }) {
  const c = useCopy()
  const col = chartColors()
  const data = rows.map((r) => ({ ...r, net: r.income - r.expense }))
  const go = (m: string) => navigate('ledger', { month: m })
  const [picked, pick, touch] = usePick(rows.at(-1)!.month, go)
  const sel = lastOr(rows, picked)
  return (
    <ChartCard
      title={c.stats.t3[0]}
      description={c.stats.t3[1]}
      footer={<GoLink screen="ledger" extra={{ month: sel }}>{c.stats.seeMonth(yearMonth(sel))}</GoLink>}
      table={{
        cols: [c.stats.cols.month, c.income, c.expense, c.stats.net],
        rows: data.map((r) => [yearMonth(r.month), num(r.income), num(r.expense), (r.net < 0 ? '−' : '') + num(Math.abs(r.net))]),
        numeric: [1, 2, 3],
      }}
    >
      <ChartLegend
        items={[
          { name: c.income, color: col.gold, mark: 'outline' },
          { name: c.expense, color: col.ink, mark: 'bar' },
          { name: c.stats.net, color: col.gray, mark: 'line' },
        ]}
      />
      <div aria-hidden="true" className="cursor-pointer" onClick={(e) => pick(data[indexAt(e, data.length, true) ?? -1]?.month)}>
        <ResponsiveContainer width="100%" height={CHART_H}>
        <ComposedChart accessibilityLayer={false} data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barGap={2}>
          <CartesianGrid vertical={false} stroke={col.grid} />
          <SelLine x={sel} color={col.label} show={touch} />
          <XAxis dataKey="month" tickFormatter={monthTick} ticks={monthTicks(rows)} {...axisProps(col)} minTickGap={12} />
          <YAxis tickFormatter={manTick} {...axisProps(col)} axisLine={false} width={48} />
          <Tooltip
            cursor={{ fill: col.grid, fillOpacity: 0.5 }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null
              const r = payload[0].payload as (typeof data)[number]
              return (
                <Tip
                  title={yearMonth(r.month)}
                  rows={[
                    { name: c.income, value: won(r.income), color: col.gold, mark: 'outline' },
                    { name: c.expense, value: won(r.expense), color: col.ink, mark: 'bar' },
                    { name: c.stats.net, value: `${r.net < 0 ? '−' : '+'}${won(Math.abs(r.net))}`, color: col.gray },
                  ]}
                />
              )
            }}
          />
          <Bar dataKey="income" fill={col.bg} stroke={col.gold} maxBarSize={14} shape={(p: unknown) => <OutlineBar {...(p as object)} sw={col.markStroke} />} isAnimationActive={false} />
          <Bar dataKey="expense" fill={col.ink} maxBarSize={14} radius={[4, 4, 0, 0]} isAnimationActive={false} />
          <Line dataKey="net" stroke={col.gray} strokeWidth={2} dot={{ r: 4, fill: col.gray, stroke: col.bg, strokeWidth: 2 }} activeDot={false} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
      </div>
    </ChartCard>
  )
}

/** 가로 막대 한 줄 (T4·T6 공통): 이름 · 막대 · 값. 줄 전체가 링크 */
function BarRow({ href, onGo, lead, name, ratio, value, sub }: { href: string; onGo: () => void; lead?: ReactNode; name: string; ratio: number; value: ReactNode; sub?: ReactNode }) {
  return (
    <li>
      <a
        href={href}
        onClick={(e) => {
          e.preventDefault()
          onGo()
        }}
        className="group grid min-h-11 grid-cols-[minmax(0,7rem)_1fr] items-center gap-x-3 gap-y-0.5 rounded-sm py-1 lg:min-h-9 lg:grid-cols-[minmax(0,8rem)_1fr_auto]"
      >
        <span className="flex min-w-0 items-center gap-2 text-body">
          {lead}
          <span className="truncate group-hover:underline group-hover:underline-offset-4">{name}</span>
        </span>
        <span className="flex items-center gap-2">
          <span className="h-3 flex-1">
            <span className="block h-full rounded-r-mark bg-ink group-hover:bg-ink-hover" style={{ width: `${Math.max(ratio * 100, 1)}%` }} />
          </span>
          <span className="shrink-0 text-right text-table font-semibold lg:hidden">{value}</span>
        </span>
        <span className="hidden text-right text-table font-semibold lg:block">{value}</span>
        {sub && <span className="col-start-2 text-caption text-fg-muted lg:col-span-2">{sub}</span>}
      </a>
    </li>
  )
}

/** T4 지출 분류: 가로 막대 (많으면 상위 6개 + 그 밖). 누르면 입출금 그 분류 — 올해·작년을 보고 있었으면 그해 보기, 아니면 전체 기간 */
function CategoryBars({ rows, year }: { rows: MonthlyStat[]; year: string | null }) {
  const c = useCopy()
  const cats = categoryTotals(rows)
  const max = Math.max(...cats.map((x) => x.amount), 1)
  return (
    <ChartCard
      title={c.stats.t4[0]}
      description={c.stats.t4[1]}
      table={{ cols: [c.stats.cols.category, c.expense, c.stats.share], rows: cats.map((x) => [x.name || c.stats.folded(x.folded!.length), num(x.amount), pct(x.share)]), numeric: [1, 2] }}
    >
      {cats.length === 0 ? (
        <EmptyState icon="chart" title={c.stats.emptyExpense} />
      ) : (
        <ul className="flex flex-col">
          {cats.map((x) => {
            const range: Record<string, string> = year ? { year } : { month: 'all' }
            const extra: Record<string, string> = x.name ? { ...range, cat: x.name } : range
            return (
              <BarRow
                key={x.name || 'folded'}
                href={hrefFor('ledger', extra)}
                onGo={() => navigate('ledger', extra)}
                name={x.name || c.stats.folded(x.folded!.length)}
                ratio={x.amount / max}
                value={
                  <>
                    {num(x.amount)} <span className="font-normal text-fg-muted">{pct(x.share)}</span>
                  </>
                }
              />
            )
          })}
        </ul>
      )}
    </ChartCard>
  )
}

/** T5 납부율 추이: 0~100% 선. 이번 달은 아직 내는 중이라 빈 점 */
function PayRateChart({ rows, today }: { rows: MonthlyStat[]; today: string }) {
  const c = useCopy()
  const col = chartColors()
  const cur = today.slice(0, 7)
  const data = rows.map((r) => ({ month: r.month, rate: rate(r) === null ? null : Math.round(rate(r)! * 100), r }))
  const go = (m: string) => navigate('deposits', { year: m.slice(0, 4), view: 'table', month: m })
  const [picked, pick, touch] = usePick(rows.at(-1)!.month, go)
  const sel = lastOr(rows, picked)
  return (
    <ChartCard
      title={c.stats.t5[0]}
      description={c.stats.t5[1]}
      footer={<GoLink screen="deposits" extra={{ year: sel.slice(0, 4), view: 'table', month: sel }}>{c.stats.seeDeposits(yearMonth(sel))}</GoLink>}
      table={{
        cols: [c.stats.cols.month, c.stats.cols.paid, c.stats.cols.due, c.stats.cols.rate],
        rows: rows.map((r) => [yearMonth(r.month) + (r.month === cur ? ' *' : ''), r.members_paid, r.members_due, rate(r) === null ? '–' : pct(rate(r)!)]),
        numeric: [1, 2, 3],
      }}
    >
      <div aria-hidden="true" className="cursor-pointer" onClick={(e) => pick(data[indexAt(e, data.length, false) ?? -1]?.month)}>
        <ResponsiveContainer width="100%" height={CHART_H}>
        <LineChart accessibilityLayer={false} data={data} margin={{ top: 12, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke={col.grid} />
          <SelLine x={sel} color={col.label} show={touch} />
          <XAxis dataKey="month" tickFormatter={monthTick} ticks={monthTicks(rows)} {...axisProps(col)} minTickGap={12} />
          <YAxis domain={[0, 100]} ticks={[0, 50, 100]} tickFormatter={(v) => `${v}%`} {...axisProps(col)} axisLine={false} width={44} />
          <Tooltip
            cursor={{ stroke: col.axis }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null
              const d = payload[0].payload as (typeof data)[number]
              return (
                <Tip
                  title={yearMonth(d.month)}
                  rows={[{ name: `${d.r.members_paid} / ${d.r.members_due}명`, value: d.rate === null ? '–' : `${d.rate}%` }]}
                  note={d.month === cur ? c.stats.inProgress : undefined}
                />
              )
            }}
          />
          <Line
            dataKey="rate"
            stroke={col.gold}
            strokeWidth={2}
            dot={(p) =>
              data[p.index]?.month === cur ? (
                <circle key={p.index} cx={p.cx} cy={p.cy} r={4} fill={col.bg} stroke={col.gold} strokeWidth={2} />
              ) : (
                <circle key={p.index} cx={p.cx} cy={p.cy} r={3.5} fill={col.gold} stroke={col.bg} strokeWidth={2} />
              )
            }
            activeDot={{ r: 5, fill: col.gold, stroke: col.bg, strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
      </div>
      {rows.some((r) => r.month === cur) && <p className="text-caption text-fg-muted">○ {c.stats.inProgress}</p>}
    </ChartCard>
  )
}

/** T6 회원별 납부: 가로 막대 + 아바타. 처음부터 지금까지 값(stats.members)이라 기간과 상관없어요 */
function MemberBars({ data, className }: { data: MockData; className?: string }) {
  const c = useCopy()
  const b = data.bundle
  const year = data.today.slice(0, 4)
  const byId = new Map(b.members.map((m) => [m.id, m]))
  const list = b.stats.members.filter((s) => byId.has(s.member_id))
  const max = Math.max(...list.map((s) => s.paid_months), 1)
  return (
    <ChartCard
      className={className}
      title={c.stats.t6[0]}
      description={c.stats.t6[1]}
      table={{
        cols: [c.stats.members, c.stats.paidMonths, c.stats.totalPaid, c.stats.unpaidMonths],
        rows: list.map((s) => [byId.get(s.member_id)!.name, `${s.paid_months}개월`, num(s.total_paid), s.unpaid_months ? `${s.unpaid_months}개월` : '–']),
        numeric: [1, 2, 3],
      }}
    >
      <ul className="flex flex-col">
        {list.map((s) => {
          const m = byId.get(s.member_id)!
          const extra = { view: 'members', year, member: m.id }
          return (
            <BarRow
              key={m.id}
              href={hrefFor('deposits', extra)}
              onGo={() => navigate('deposits', extra)}
              lead={<Avatar member={m} src={data.avatars[m.id]} size="var(--sl-avatar-head)" />}
              name={m.name}
              ratio={s.paid_months / max}
              value={`${s.paid_months}개월`}
              sub={
                <>
                  {won(s.total_paid)}
                  {s.unpaid_months > 0 && <span className="font-semibold text-warn"> · {c.unpaidMonths(s.unpaid_months)}</span>}
                </>
              }
            />
          )
        })}
      </ul>
    </ChartCard>
  )
}

/** T7 연도 비교: 올해·작년 월별 지출 겹친 선. 지출이라 올해 = 차콜, 작년 = 회색 */
function YearCompareChart({ b, today }: { b: Bundle; today: string }) {
  const c = useCopy()
  const col = chartColors()
  const year = Number(today.slice(0, 4))
  const data = yearCompare(b, today)
  const ym = (m: number, y: number) => `${y}-${String(m).padStart(2, '0')}`
  const go = (m: number) => navigate('ledger', { month: ym(m, data[m - 1].thisYear === null ? year - 1 : year) })
  const lastThis = [...data].reverse().find((d) => d.thisYear !== null)?.m ?? 12
  const [picked, pick, touch] = usePick(lastThis, go)
  const target = ym(picked, data[picked - 1]?.thisYear === null ? year - 1 : year)
  const any = data.some((d) => d.thisYear !== null || d.lastYear !== null)
  return (
    <ChartCard
      title={c.stats.t7[0]}
      description={c.stats.t7[1]}
      footer={any ? <GoLink screen="ledger" extra={{ month: target }}>{c.stats.seeMonth(yearMonth(target))}</GoLink> : undefined}
      table={{
        cols: [c.stats.cols.monthNum, `${year}년`, `${year - 1}년`],
        rows: data.map((d) => [`${d.m}월`, d.thisYear === null ? '–' : num(d.thisYear), d.lastYear === null ? '–' : num(d.lastYear)]),
        numeric: [1, 2],
      }}
    >
      {!any ? (
        <EmptyState icon="chart" title={c.stats.empty} />
      ) : (
        <>
          <ChartLegend
            items={[
              { name: `${c.stats.thisYear} (${year})`, color: col.ink, mark: 'line' },
              { name: `${c.stats.lastYear} (${year - 1})`, color: col.gray, mark: 'line' },
            ]}
          />
          <div aria-hidden="true" className="cursor-pointer" onClick={(e) => pick(data[indexAt(e, data.length, false) ?? -1]?.m)}>
        <ResponsiveContainer width="100%" height={CHART_H}>
            <LineChart accessibilityLayer={false} data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} stroke={col.grid} />
          <SelLine x={picked} color={col.label} show={touch} />
              <XAxis dataKey="m" tickFormatter={(m) => `${m}월`} {...axisProps(col)} interval="preserveStartEnd" minTickGap={8} />
              <YAxis tickFormatter={manTick} {...axisProps(col)} axisLine={false} width={48} />
              <Tooltip
                cursor={{ stroke: col.axis }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null
                  const d = payload[0].payload as (typeof data)[number]
                  return (
                    <Tip
                      title={c.stats.monthExpense(d.m)}
                      rows={[
                        { name: String(year), value: d.thisYear === null ? '–' : won(d.thisYear), color: col.ink },
                        { name: String(year - 1), value: d.lastYear === null ? '–' : won(d.lastYear), color: col.gray },
                      ]}
                    />
                  )
                }}
              />
              <Line dataKey="lastYear" stroke={col.gray} strokeWidth={2} dot={false} activeDot={{ r: 4.5, fill: col.gray, stroke: col.bg, strokeWidth: 2 }} connectNulls={false} isAnimationActive={false} />
              <Line dataKey="thisYear" stroke={col.ink} strokeWidth={2} dot={false} activeDot={{ r: 4.5, fill: col.ink, stroke: col.bg, strokeWidth: 2 }} connectNulls={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
      </div>
        </>
      )}
    </ChartCard>
  )
}

/** T8 큰 지출 TOP 5: cashbook 지출을 기간으로 걸러 금액순 (spec 4.5) */
function TopExpenses({ b, months }: { b: Bundle; months: string[] }) {
  const c = useCopy()
  const top = topExpenses(b.cashbook, months)
  return (
    <ChartCard title={c.stats.t8[0]} description={c.stats.t8[1]}>
      {top.length === 0 ? (
        <EmptyState icon="inbox" title={c.stats.emptyExpense} />
      ) : (
        <ol className="flex flex-col">
          {top.map((r, i) => {
            const extra = { month: r.date!.slice(0, 7), seq: String(r.seq) }
            return (
              <li key={`${r.seq}-${i}`} className="border-t border-t-line first:border-t-0">
                <a
                  href={hrefFor('ledger', extra)}
                  onClick={(e) => {
                    e.preventDefault()
                    navigate('ledger', extra)
                  }}
                  className="group grid min-h-12 grid-cols-[1.5rem_1fr_auto] items-center gap-x-3 py-2"
                >
                  <span className="text-table font-bold text-fg-muted">{i + 1}</span>
                  <span className="min-w-0">
                    <span className="block truncate text-body group-hover:underline group-hover:underline-offset-4">{r.detail}</span>
                    <span className="text-caption text-fg-muted">
                      {r.date!.slice(0, 4)}. {md(r.date!)} · {r.category ?? '–'}
                    </span>
                  </span>
                  <Amount value={r.amount!} kind="expense" unit={false} className="text-body font-semibold" />
                </a>
              </li>
            )
          })}
        </ol>
      )}
    </ChartCard>
  )
}

/** T9 회원 수 추이: 계단형 선. 누르면 이동하지 않고 툴팁으로 가입·탈퇴만 */
function MemberCountChart({ b, rows, className }: { b: Bundle; rows: MonthlyStat[]; className?: string }) {
  const c = useCopy()
  const col = chartColors()
  const data = rows.map((r) => ({ month: r.month, n: r.members_due, ...joinsAndLeaves(b.members, r.month) }))
  const counts = data.map((d) => d.n)
  const lo = Math.max(0, Math.min(...counts) - 2)
  const hi = Math.max(...counts) + 1
  return (
    <ChartCard
      className={className}
      title={c.stats.t9[0]}
      description={c.stats.t9[1]}
      table={{
        cols: [c.stats.cols.month, c.stats.cols.count, c.stats.joined, c.stats.left],
        rows: data.map((d) => [yearMonth(d.month), d.n, d.joined.join(', ') || '–', d.left.join(', ') || '–']),
        numeric: [1],
      }}
    >
      <div aria-hidden="true">
        <ResponsiveContainer width="100%" height={CHART_H}>
          <LineChart accessibilityLayer={false} data={data} margin={{ top: 12, right: 16, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke={col.grid} />
            <XAxis dataKey="month" tickFormatter={monthTick} ticks={monthTicks(rows)} {...axisProps(col)} minTickGap={12} />
            <YAxis domain={[lo, hi]} allowDecimals={false} tickFormatter={(v) => `${v}명`} {...axisProps(col)} axisLine={false} width={44} />
            <Tooltip
              cursor={{ stroke: col.axis }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null
                const d = payload[0].payload as (typeof data)[number]
                const note = [d.joined.length ? `${c.stats.joined} ${d.joined.join(', ')}` : '', d.left.length ? `${c.stats.left} ${d.left.join(', ')}` : ''].filter(Boolean).join(' · ')
                return <Tip title={yearMonth(d.month)} rows={[{ name: c.stats.members, value: `${d.n}명` }]} note={note || undefined} />
              }}
            />
            <Line
              type="stepAfter"
              dataKey="n"
              stroke={col.ink}
              strokeWidth={2}
              dot={(p) =>
                data[p.index]?.joined.length || data[p.index]?.left.length ? (
                  <circle key={p.index} cx={p.cx} cy={p.cy} r={4} fill={col.ink} stroke={col.bg} strokeWidth={2} />
                ) : (
                  <g key={p.index} />
                )
              }
              activeDot={{ r: 5, fill: col.ink, stroke: col.bg, strokeWidth: 2 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  )
}
