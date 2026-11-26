import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Avatar } from '../components/Avatar'
import { Icon } from '../components/Icon'
import { LogoMark, Wordmark } from '../components/Logo'
import type { MockData } from '../fixtures/types'
import { useCopy, useTraits } from '../lib/direction'
import { manwon, md, monthName, num, yearMonth } from '../lib/format'
import { feeAt, yearGrid } from '../lib/ledger'
import { DepositCellContent, cellTone } from './S3Deposits/DepositCell'

/** 묶음 안의 요소가 칸을 넘으면 step px씩 줄이고, 묶음 전체를 가장 작은 크기로 맞춰요 */
function fitTogether(els: HTMLElement[], minPx: number, step: number) {
  if (!els.length) return
  let min = Infinity
  for (const el of els) {
    el.style.fontSize = ''
    let size = parseFloat(getComputedStyle(el).fontSize)
    while (el.scrollWidth > el.clientWidth && size > minPx) {
      size -= step
      el.style.fontSize = `${size}px`
    }
    min = Math.min(min, size)
  }
  for (const el of els) el.style.fontSize = `${min}px`
}

/**
 * S9 캡처 전용 화면 — 이 화면을 찍은 PNG가 단톡방에 올라가요.
 * 1200px 고정, 높이 ≤ 1440px, 메뉴·버튼 없음.
 * 폰 카톡에서 약 1/3 크기로 보이므로: 상단 요약·미납은 확대 없이, 상세 표는 확대해서 보는 용도.
 * 글꼴까지 다 불러오면 data-capture-ready="true" (spec 7.2: Playwright가 이 표시를 기다려요).
 */
export function S9Capture({ data }: { data: MockData }) {
  const b = data.bundle
  const c = useCopy()
  const t = useTraits()
  const [fontsReady, setFontsReady] = useState(false)
  const [ready, setReady] = useState(false)
  const root = useRef<HTMLElement>(null)
  useEffect(() => {
    let alive = true
    document.fonts.ready.then(() => alive && setFontsReady(true))
    return () => {
      alive = false
    }
  }, [])
  /** 큰 금액이 칸을 넘으면 글자를 줄여 맞춰요 (잘린 내용 없이 찍히도록). 맞춘 뒤에 "준비 완료" */
  useLayoutEffect(() => {
    if (!fontsReady || !root.current) return
    fitTogether([...root.current.querySelectorAll<HTMLElement>('[data-fit="summary"]')], 24, 2)
    fitTogether([...root.current.querySelectorAll<HTMLElement>('[data-fit="total"]')], 12, 1)
    setReady(true)
  }, [fontsReady])

  // 요약·미납은 묶음의 summary 그대로 (월말 정산, 대상 월 포함)
  const s = b.summary
  const target = s?.month ?? data.today.slice(0, 7)
  const year = Number(target.slice(0, 4))
  const unpaid = s?.unpaid ?? []
  const g = yearGrid(b, year, { today: data.today, unpaidThrough: target })
  const feeOf = (m: (typeof g.members)[number]) => {
    const f = feeAt(m, target)
    return f === null ? '–' : manwon(f)
  }
  const line = t.colLines ? 'border-r border-r-line' : ''
  const totalTop = t.doubleTotal ? 'border-t-(length:--sl-line-double) border-double border-t-ink' : 'border-t-2 border-t-ink'

  const summary = [
    { label: c.income, value: `+${num(s?.income ?? 0)}`, tone: 'text-gold' },
    { label: c.expense, value: `−${num(s?.expense ?? 0)}`, tone: '' },
    { label: c.balance, value: num(s?.balance ?? 0), tone: '' },
  ]

  return (
    <main
      ref={root}
      data-capture-ready={ready ? 'true' : 'false'}
      data-capture-month={target}
      className="flex max-h-(--sl-capture-max-h) w-(--sl-capture-w) flex-col gap-(--sl-cap-gap) bg-bg p-(--sl-cap-pad) text-fg"
    >
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <div className="flex items-center gap-4">
          <LogoMark size={56} />
          <div>
            <h1 className="text-cap-title font-bold">{b.group.name}</h1>
          </div>
        </div>
        <p className="text-cap-title font-semibold">{c.capture.settle(yearMonth(target))}</p>
      </header>

      <dl className={`grid grid-cols-3 gap-6 ${t.cards ? '' : 'border-y border-y-line-strong py-6'}`}>
        {summary.map((s) => (
          <div key={s.label} className={`flex min-w-0 flex-col gap-1 ${t.cards ? 'rounded-lg border border-line p-6' : ''}`}>
            <dt className="text-cap-label text-fg-muted">{s.label}</dt>
            <dd data-fit="summary" className={`overflow-hidden text-cap-num whitespace-nowrap ${t.numWeight} ${s.tone}`}>
              {s.value}
              <span className="ml-1 text-unit font-semibold">원</span>
            </dd>
          </div>
        ))}
      </dl>

      <section
        aria-label="미납 현황"
        className={`flex items-center gap-5 rounded-lg border px-8 py-6 ${unpaid.length ? 'border-warn-line' : 'border-line'}`}
      >
        <Icon name={unpaid.length ? 'alert' : 'check'} size={48} className={unpaid.length ? 'shrink-0 text-warn' : 'shrink-0 text-gold'} />
        <p className="text-cap-unpaid">
          <span className={`font-bold ${unpaid.length ? 'text-warn' : ''}`}>{unpaid.length ? c.capture.unpaidTitle(unpaid.length) : c.capture.none}</span>
          {unpaid.length > 0 && <span className="font-semibold"> · {unpaid.map((u) => `${u.name} ${u.months}개월`).join(', ')}</span>}
        </p>
      </section>

      <section aria-label={c.capture.table(String(year))} className="flex flex-col gap-3">
        <table className="w-full table-fixed border-separate border-spacing-0 text-cap-cell">
          <colgroup>
            <col className="w-(--sl-cap-col-month)" />
            {g.members.map((m) => (
              <col key={m.id} className="w-(--sl-cap-col-member)" />
            ))}
            <col className="w-(--sl-cap-col-total)" />
          </colgroup>
          <thead>
            <tr>
              <th className="border-b-2 border-b-ink pb-2 text-left align-bottom font-semibold">{c.month}</th>
              {g.members.map((m) => (
                <th key={m.id} className={`border-b-2 border-b-ink px-1 pb-2 align-top font-normal ${line}`}>
                  <div className="flex flex-col items-center gap-1">
                    <Avatar member={m} src={data.avatars[m.id]} size="var(--sl-cap-avatar)" />
                    <span className="leading-tight font-semibold break-all">{m.name}</span>
                    <span className="text-fg-muted">{feeOf(m)}</span>
                  </div>
                </th>
              ))}
              <th className="border-b-2 border-l border-b-ink border-l-ink pr-2 pb-2 text-right align-bottom font-bold">{c.total}</th>
            </tr>
          </thead>
          <tbody>
            {g.months.map((mo, r) => {
              const isTarget = mo === target
              const isFuture = mo > target
              return (
                <tr key={mo}>
                  <th
                    scope="row"
                    style={isTarget ? { boxShadow: 'inset 0 1px 0 var(--color-gold-line), inset 0 -1px 0 var(--color-gold-line)' } : undefined}
                    className={`h-(--sl-cap-row-h) border-b border-b-line text-left ${isFuture ? 'font-normal text-fg-muted' : 'font-semibold'}`}
                  >
                    {monthName(mo)}
                  </th>
                  {g.cells[r].map((cell, ci) => (
                    <td
                      key={g.members[ci].id}
                      style={isTarget ? { boxShadow: 'inset 0 1px 0 var(--color-gold-line), inset 0 -1px 0 var(--color-gold-line)' } : undefined}
                      className={`h-(--sl-cap-row-h) border-b border-b-line px-1 text-center ${cellTone(cell, false)} ${line}`}
                    >
                      <DepositCellContent cell={cell} />
                    </td>
                  ))}
                  <td
                    style={isTarget ? { boxShadow: 'inset 0 1px 0 var(--color-gold-line), inset 0 -1px 0 var(--color-gold-line)' } : undefined}
                    className="h-(--sl-cap-row-h) border-b border-l border-b-line border-l-ink pr-2 text-right font-semibold"
                  >
                    {isFuture ? '' : num(g.monthTotals[r])}
                  </td>
                </tr>
              )
            })}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" className={`h-(--sl-cap-row-h) text-left font-bold ${totalTop}`}>
                {c.grandTotal}
              </th>
              {g.memberTotals.map((t, ci) => (
                <td
                  key={g.members[ci].id}
                  data-fit="total"
                  className={`h-(--sl-cap-row-h) overflow-hidden px-1 text-right text-cap-total font-bold whitespace-nowrap ${totalTop} ${line}`}
                >
                  {num(t)}
                </td>
              ))}
              <td className={`h-(--sl-cap-row-h) border-l border-l-ink pr-2 text-right font-extrabold ${totalTop}`}>{num(g.grand)}</td>
            </tr>
          </tfoot>
        </table>
      </section>

      <footer className="flex items-center justify-between gap-6 text-cap-cell text-fg-muted">
        <ul className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <li className="flex items-center gap-2">
            <span className="rounded-sm bg-warn-tint px-2 font-semibold text-warn">{c.cell.unpaid}</span>
            {c.legend.unpaid}
          </li>
          <li>– {c.legend.na}</li>
          <li className="flex items-center gap-2">
            <span className="font-semibold text-gold">60,000</span>
            {c.legend.diff}
          </li>
          <li className="flex items-center gap-2">
            <span className="inline-block h-4 w-8 border-y border-y-gold-line" aria-hidden="true" />
            {c.capture.targetMark(monthName(target))}
          </li>
        </ul>
        <span className="flex items-center gap-3 whitespace-nowrap">
          {c.capture.footer(md(data.today))}
          <Wordmark className="text-fg" />
        </span>
      </footer>
    </main>
  )
}
