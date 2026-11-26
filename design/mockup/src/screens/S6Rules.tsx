import DOMPurify from 'dompurify'
import { marked } from 'marked'
import { useMemo } from 'react'
import { AppShell } from '../components/AppShell'
import { EmptyState } from '../components/Feedback'
import type { MockData } from '../fixtures/types'
import { useCopy } from '../lib/direction'
import { useParam } from '../lib/url'

/**
 * S6 회칙·공지 (W7): rules 마크다운을 marked 로 바꾸고 DOMPurify 로 위험한 HTML 을 지워요 (spec 7.1).
 * 수정 날짜 필드는 규격에 없어서, 필요하면 회칙 글 안에 적어요. ?state=empty 로 빈 상태를 볼 수 있어요.
 */
export function S6Rules({ data }: { data: MockData }) {
  const c = useCopy()
  const [state] = useParam('state', '')
  const source = state === 'empty' ? '' : data.bundle.rules
  const html = useMemo(() => DOMPurify.sanitize(marked.parse(source, { async: false })), [source])

  return (
    <AppShell data={data} active="rules">
      <div className="mx-auto max-w-(--sl-content-max) px-(--sl-pad-page) pt-(--sl-gap-block) pb-(--sl-gap-section) lg:pt-(--sl-gap-section)">
        {source.trim() ? (
          <article className="sl-prose mx-auto" dangerouslySetInnerHTML={{ __html: html }} />
        ) : (
          <>
            <h1 className="sr-only">{c.rules.title}</h1>
            <EmptyState icon="book" title={c.rules.empty} body={c.rules.emptyBody} />
          </>
        )}
      </div>
    </AppShell>
  )
}
