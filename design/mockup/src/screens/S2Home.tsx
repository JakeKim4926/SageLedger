import type { MouseEvent } from 'react'
import { AppShell } from '../components/AppShell'
import { Icon } from '../components/Icon'
import { Section } from '../components/Section'
import type { LedgerFixture } from '../fixtures/types'
import { useCopy, useTraits } from '../lib/direction'
import { md, monthName, num, signed } from '../lib/format'
import { cashRows, currentMonth, monthCash, monthProgress, unpaidList } from '../lib/ledger'
import { hrefFor, navigate } from '../lib/url'

function Won({ value, className = '' }: { value: string; className?: string }) {
  return (
    <span className={className}>
      {value}
      <span className="ml-0.5 text-unit font-semibold">원</span>
    </span>
  )
}

function go(e: MouseEvent, screen: string) {
  e.preventDefault()
  navigate(screen)
}

/** S2 홈: 핵심 숫자 → 상태 → 상세 → 보조 설명 순서 */
export function S2Home({ fixture }: { fixture: LedgerFixture }) {
  const c = useCopy()
  const { cards } = useTraits()
  const month = currentMonth(fixture)
  const cash = monthCash(fixture, month)
  const unpaid = unpaidList(fixture)
  const progress = monthProgress(fixture)
  const recent = cashRows(fixture).slice(-3).reverse()
  const linkCls = 'inline-flex min-h-11 items-center gap-1 text-caption font-semibold text-gold hover:underline underline-offset-4 lg:min-h-8'

  return (
    <AppShell fixture={fixture} active="home">
      <div className="mx-auto grid max-w-(--sl-content-max) grid-cols-1 gap-(--sl-gap-section) px-(--sl-pad-page) pt-(--sl-gap-block) pb-(--sl-gap-section) lg:grid-cols-12 lg:pt-(--sl-gap-section)">
        {/* W1 잔액 */}
        <section aria-labelledby="balance-label" className="flex flex-col gap-3 lg:col-span-7">
          <p id="balance-label" className={cards ? 'text-body font-semibold text-fg-muted' : 'text-caption font-semibold tracking-[0.06em] text-fg-muted'}>
            {c.balance}
          </p>
          <p className="text-display">
            <Won value={num(cash.balance)} />
          </p>
          <dl className="flex flex-wrap gap-x-6 gap-y-1 text-body">
            <div className="flex items-baseline gap-2">
              <dt className="text-fg-muted">
                {c.thisMonth(monthName(month))} {c.income}
              </dt>
              <dd className="text-amount text-gold">{signed(cash.income, '수입')}원</dd>
            </div>
            <div className="flex items-baseline gap-2">
              <dt className="text-fg-muted">{c.expense}</dt>
              <dd className="text-amount">{signed(cash.expense, '지출')}원</dd>
            </div>
          </dl>
        </section>

        {/* W2 미납 + 이번 달 납부 진행 */}
        <div className="flex flex-col gap-(--sl-gap-block) lg:col-span-5">
          <a
            href={hrefFor('deposits')}
            onClick={(e) => go(e, 'deposits')}
            className={`group flex items-start gap-3 rounded-lg border p-4 ${
              unpaid.length ? 'border-warn-line' : 'border-line'
            } hover:border-ink`}
          >
            <Icon name={unpaid.length ? 'alert' : 'check'} className={unpaid.length ? 'mt-0.5 text-warn' : 'mt-0.5 text-gold'} />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className={`text-card ${unpaid.length ? 'text-warn' : ''}`}>
                {unpaid.length ? c.unpaidTitle(unpaid.length) : c.unpaidNoneTitle}
              </span>
              <span className="text-body">
                {unpaid.length ? unpaid.map((u) => `${u.member.name} ${u.months}개월`).join(', ') : c.unpaidNoneBody}
              </span>
            </span>
            <Icon name="chevron-right" size={20} className="mt-0.5 text-fg-muted group-hover:text-fg" />
            <span className="sr-only">{c.unpaidMore}</span>
          </a>

          <Section title={c.progressTitle}>
            <div className="flex flex-col gap-2">
              <p className="text-amount">{c.progressText(progress.paid, progress.total)}</p>
              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={progress.total}
                aria-valuenow={progress.paid}
                aria-label={c.progressTitle}
                className="h-1.5 overflow-hidden rounded-full bg-line"
              >
                <div className="h-full rounded-full bg-ink" style={{ width: `${(progress.paid / progress.total) * 100}%` }} />
              </div>
            </div>
          </Section>
        </div>

        {/* 최근 입출금 3건 */}
        <Section
          title={c.recentTitle}
          className="lg:col-span-7"
          action={
            <a href={hrefFor('ledger')} onClick={(e) => go(e, 'ledger')} className={linkCls}>
              {c.seeAll}
              <Icon name="chevron-right" size={16} />
            </a>
          }
        >
          <ul className="flex flex-col">
            {recent.map((r) => (
              <li key={r.seq} className="grid grid-cols-[auto_1fr_auto] items-baseline gap-x-3 border-t border-t-line py-3 first:border-t-0 first:pt-0">
                <span className="w-10 text-table text-fg-muted">{md(r.date)}</span>
                <span className="min-w-0">
                  <span className="block truncate text-body">{r.detail}</span>
                  <span className="text-caption text-fg-muted">{r.category}</span>
                </span>
                <span className="text-right">
                  <span className={`block text-body font-semibold ${r.kind === '수입' ? 'text-gold' : ''}`}>{signed(r.amount, r.kind)}</span>
                  <span className="text-caption text-fg-muted">{num(r.balance)}</span>
                </span>
              </li>
            ))}
          </ul>
        </Section>

        {/* 회칙 한 줄 미리보기 */}
        <Section
          title={c.rulesTitle}
          className="lg:col-span-5"
          action={
            <a href={hrefFor('rules')} onClick={(e) => go(e, 'rules')} className={linkCls}>
              {c.rulesMore}
              <Icon name="chevron-right" size={16} />
            </a>
          }
        >
          <p className="line-clamp-2 text-body">{fixture.rules.preview}</p>
          <p className="text-caption text-fg-muted">{c.rulesUpdated(md(fixture.rules.updatedAt))}</p>
        </Section>
      </div>
    </AppShell>
  )
}
