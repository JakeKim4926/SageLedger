import type { MouseEvent } from 'react'
import { Amount, BigAmount } from '../components/Amount'
import { AppShell } from '../components/AppShell'
import { CashRowItem } from '../components/CashRow'
import { Notice } from '../components/Feedback'
import { Icon } from '../components/Icon'
import { Section } from '../components/Section'
import type { MockData } from '../fixtures/types'
import { useCopy, useTraits } from '../lib/direction'
import { monthName } from '../lib/format'
import { currentBalance, currentMonth, monthStat, rulesPreview } from '../lib/ledger'
import { hrefFor, navigate } from '../lib/url'


function go(e: MouseEvent, screen: string) {
  e.preventDefault()
  navigate(screen)
}

/** S2 홈: 핵심 숫자 → 상태 → 상세 → 보조 설명 순서 */
export function S2Home({ data }: { data: MockData }) {
  const b = data.bundle
  const c = useCopy()
  const { cards } = useTraits()
  // 모두 묶음 값을 그대로 써요 (PC 계산). 이번 달 = generated_at 이 속한 달 (spec 4.2, PC 가 stats 를 늘 그 달까지 만들어요)
  const month = currentMonth(data.today)
  const stat = monthStat(b, month)
  const balance = currentBalance(b)
  const unpaid = b.unpaid
  const progress = { paid: stat?.members_paid ?? 0, total: stat?.members_due ?? 0 }
  const recent = b.cashbook.slice(-3).reverse()
  const linkCls = 'inline-flex min-h-11 items-center gap-1 text-caption font-semibold text-gold hover:underline underline-offset-4 lg:min-h-8'

  return (
    <AppShell data={data} active="home">
      <h1 className="sr-only">{c.nav.home}</h1>
      <div className="mx-auto grid max-w-(--sl-content-max) grid-cols-1 gap-(--sl-gap-section) px-(--sl-pad-page) pt-(--sl-gap-block) pb-(--sl-gap-section) lg:grid-cols-12 lg:pt-(--sl-gap-section)">
        {/* W1 잔액 */}
        <section aria-labelledby="balance-label" className="flex flex-col gap-3 lg:col-span-7">
          <p id="balance-label" className={cards ? 'text-body font-semibold text-fg-muted' : 'text-caption font-semibold tracking-label text-fg-muted'}>
            {c.balance}
          </p>
          <p className="text-display">
            <BigAmount value={balance} />
          </p>
          <dl className="flex flex-wrap gap-x-6 gap-y-1 text-body">
            <div className="flex items-baseline gap-2">
              <dt className="text-fg-muted">
                {c.thisMonth(monthName(month))} {c.income}
              </dt>
              <dd className="text-amount">
                <Amount value={stat?.income ?? 0} kind="income" />
              </dd>
            </div>
            <div className="flex items-baseline gap-2">
              <dt className="text-fg-muted">{c.expense}</dt>
              <dd className="text-amount">
                <Amount value={stat?.expense ?? 0} kind="expense" />
              </dd>
            </div>
          </dl>
        </section>

        {/* W2 미납 + 이번 달 납부 진행 */}
        <div className="flex flex-col gap-(--sl-gap-block) lg:col-span-5">
          <Notice
            tone={unpaid.length ? 'warn' : 'ok'}
            title={unpaid.length ? c.unpaidTitle(unpaid.length) : c.unpaidNoneTitle}
            href={hrefFor('deposits')}
            onClick={(e) => go(e, 'deposits')}
            trailing={<span className="sr-only">{c.unpaidMore}</span>}
          >
            {unpaid.length ? unpaid.map((u) => `${u.name} ${u.months.length}개월`).join(', ') : c.unpaidNoneBody}
          </Notice>

          {/* 제목은 그 달 이름: 반영한 달과 오늘이 다른 달일 수 있어서 */}
          <Section title={c.progressTitle(monthName(month))}>
            {!stat ? (
              <p className="text-body text-fg-muted">{c.progressEmpty}</p>
            ) : progress.total === 0 ? (
              <p className="text-body text-fg-muted">{c.progressNoDue}</p>
            ) : (
              <div className="flex flex-col gap-2">
                <p className="text-amount">{c.progressText(progress.paid, progress.total)}</p>
                <div
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={progress.total}
                  aria-valuenow={progress.paid}
                  aria-label={c.progressTitle(monthName(month))}
                  className="h-1.5 overflow-hidden rounded-full bg-line"
                >
                  <div className="h-full rounded-full bg-ink" style={{ width: `${(progress.paid / progress.total) * 100}%` }} />
                </div>
              </div>
            )}
          </Section>
        </div>

        {/* 최근 입출금 3건 */}
        <Section
          title={c.recentTitle}
          className="lg:col-span-7"
          action={
            recent.length > 0 && (
              <a href={hrefFor('ledger')} onClick={(e) => go(e, 'ledger')} className={linkCls}>
                {c.seeAll}
                <Icon name="chevron-right" size={16} />
              </a>
            )
          }
        >
          {recent.length === 0 ? (
            <p className="flex items-center gap-2 text-body text-fg-muted">
              <Icon name="inbox" size={20} className="shrink-0 text-fg-subtle" />
              {c.recentEmpty}
            </p>
          ) : (
            <ul className="flex flex-col">
              {recent.map((r, i) => (
                <CashRowItem key={`${r.seq}-${i}`} row={r} />
              ))}
            </ul>
          )}
        </Section>

        {/* 회칙 한 줄 미리보기 */}
        <Section
          title={c.rulesTitle}
          className="lg:col-span-5"
          action={
            b.rules.trim() && (
              <a href={hrefFor('rules')} onClick={(e) => go(e, 'rules')} className={linkCls}>
                {c.rulesMore}
                <Icon name="chevron-right" size={16} />
              </a>
            )
          }
        >
          {b.rules.trim() ? <p className="line-clamp-2 text-body">{rulesPreview(b.rules)}</p> : <p className="text-body text-fg-muted">{c.rules.empty}</p>}
        </Section>
      </div>
    </AppShell>
  )
}
