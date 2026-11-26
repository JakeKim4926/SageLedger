import { useEffect, useState, type ReactNode } from 'react'
import { LogoMark, Wordmark } from '../components/Logo'
import { Segmented } from '../components/Segmented'
import { useDirection } from '../lib/direction'
import { setParams } from '../lib/url'

const PAGES = [
  { id: 'preview', label: '화면 프리뷰' },
  { id: 'foundations', label: '기초' },
  { id: 'components', label: '컴포넌트' },
] as const

/** 디자인 확인용 페이지(기초·컴포넌트)의 틀. 서비스 화면이 아니에요. */
export function CatalogLayout({ page, title, intro, toc, children }: { page: string; title: string; intro: string; toc: { id: string; label: string }[]; children: ReactNode }) {
  const dir = useDirection()
  return (
    <div className="min-h-dvh" data-catalog>
      <header className="sticky top-0 z-30 flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line bg-bg px-(--sl-pad-page) py-2">
        <div className="flex items-center gap-2">
          <LogoMark size={28} />
          <Wordmark className="text-card" />
          <span className="text-caption text-fg-muted">디자인 시안</span>
        </div>
        <nav aria-label="디자인 페이지" className="flex flex-wrap gap-1">
          {PAGES.map((p) => (
            <a
              key={p.id}
              href={`?screen=${p.id}&dir=${dir}`}
              aria-current={p.id === page ? 'page' : undefined}
              className={`inline-flex min-h-10 items-center rounded-pill px-3 text-body ${p.id === page ? 'bg-ink font-semibold text-on-ink' : 'text-fg-muted hover:text-fg'}`}
            >
              {p.label}
            </a>
          ))}
        </nav>
        <Segmented
          className="ml-auto"
          label="방향"
          value={dir}
          onChange={(v) => setParams({ dir: v }, 'replace')}
          options={[
            { value: 'c', label: '확정안' },
            { value: 'a', label: 'A' },
            { value: 'b', label: 'B' },
          ]}
        />
      </header>
      <div className="mx-auto flex max-w-(--sl-content-max) flex-col gap-10 px-(--sl-pad-page) py-8 lg:flex-row lg:items-start">
        <nav aria-label="목차" className="hidden w-44 shrink-0 lg:sticky lg:top-24 lg:block">
          <ul className="flex flex-col gap-1 text-body">
            {toc.map((t) => (
              <li key={t.id}>
                <a href={`#${t.id}`} className="inline-flex min-h-8 items-center text-fg-muted hover:text-fg">
                  {t.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <main className="flex min-w-0 flex-1 flex-col gap-14">
          <div className="flex flex-col gap-2">
            <h1 className="text-title">{title}</h1>
            <p className="max-w-(--sl-prose-max) text-body text-fg-muted">{intro}</p>
          </div>
          {children}
        </main>
      </div>
    </div>
  )
}

export function Group({ id, title, note, children }: { id: string; title: string; note?: string; children: ReactNode }) {
  return (
    <section id={id} className="flex scroll-mt-24 flex-col gap-5">
      <div className="flex flex-col gap-1 border-b border-ink pb-2">
        <h2 className="text-title">{title}</h2>
        {note && <p className="text-caption text-fg-muted">{note}</p>}
      </div>
      {children}
    </section>
  )
}

/** 견본 하나: 위에 이름, 아래에 실제 컴포넌트 */
export function Specimen({ label, note, children, className = '' }: { label: string; note?: string; children: ReactNode; className?: string }) {
  return (
    <div className={`flex min-w-0 flex-col gap-2 ${className}`}>
      <p className="text-caption font-semibold text-fg-muted">
        {label}
        {note && <span className="ml-1.5 font-normal">· {note}</span>}
      </p>
      {children}
    </div>
  )
}

/** CSS 변수의 실제 값 (토큰 파일이 기준이라 여기서 값을 다시 적지 않아요) */
export function useCssVar(name: string): string {
  const [v, setV] = useState('')
  const dir = useDirection()
  useEffect(() => {
    const read = () => setV(getComputedStyle(document.documentElement).getPropertyValue(name).trim())
    // 방향을 바꾸면 최상위 data-direction 이 이 효과보다 늦게 바뀌어서 한 프레임 뒤에 읽어요
    const raf = requestAnimationFrame(read)
    window.addEventListener('resize', read)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', read)
    }
  }, [name, dir])
  return v
}
