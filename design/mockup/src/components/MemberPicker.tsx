import { useEffect, useRef, useState } from 'react'
import type { Member } from '../fixtures/types'
import { useCopy, useIsDesktop } from '../lib/direction'
import { Avatar } from './Avatar'
import { BottomSheet } from './BottomSheet'
import { Icon } from './Icon'

interface Props {
  members: Member[]
  avatars: Record<string, string>
  value: string | null
  onChange: (id: string | null) => void
  /** 목록 페이지용: 열린 상태로 시작 */
  defaultOpen?: boolean
}

/** 내 이름 선택 — PC는 드롭다운, 모바일은 바텀 시트 */
export function MemberPicker({ members, avatars, value, onChange, defaultOpen = false }: Props) {
  const c = useCopy()
  const desktop = useIsDesktop()
  const [open, setOpen] = useState(defaultOpen)
  const wrap = useRef<HTMLDivElement>(null)
  const me = members.find((m) => m.id === value) ?? null

  useEffect(() => {
    if (!open || !desktop) return
    const onDown = (e: PointerEvent) => !wrap.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    wrap.current?.querySelector<HTMLElement>('[aria-selected="true"], [role="option"]')?.focus()
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, desktop])

  const pick = (id: string | null) => {
    onChange(id)
    setOpen(false)
  }

  const options = (
    <ul role="listbox" aria-label={c.sheetTitle} className="flex flex-col">
      {members.map((m) => {
        const selected = m.id === value
        return (
          <li key={m.id} role="none">
            <button
              type="button"
              role="option"
              aria-selected={selected}
              onClick={() => pick(m.id)}
              className={`flex min-h-12 w-full items-center gap-3 px-(--sl-pad-page) text-left text-body lg:min-h-11 lg:px-3 ${
                selected ? 'font-semibold text-fg' : 'text-fg hover:underline underline-offset-4'
              }`}
            >
              <Avatar member={m} src={avatars[m.id]} />
              <span className="min-w-0 flex-1 break-all">{m.name}</span>
              {selected && <Icon name="check" size={18} className="text-gold" />}
            </button>
          </li>
        )
      })}
      <li role="none" className="border-t border-line">
        <button
          type="button"
          role="option"
          aria-selected={value === null}
          onClick={() => pick(null)}
          className="flex min-h-12 w-full items-center px-(--sl-pad-page) text-left text-body text-fg-muted lg:min-h-11 lg:px-3"
        >
          {c.clearMe}
        </button>
      </li>
    </ul>
  )

  return (
    <div ref={wrap} className="relative w-fit max-w-full">
      <button
        type="button"
        aria-haspopup={desktop ? 'listbox' : 'dialog'}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`inline-flex min-h-11 max-w-full items-center gap-2 rounded-md border px-3 text-body transition-colors duration-(--sl-duration) ${
          me ? 'border-gold-line text-fg' : 'border-line-strong text-fg hover:border-ink'
        }`}
      >
        {me ? (
          <>
            <Avatar member={me} src={avatars[me.id]} size="24px" />
            <span className="text-fg-muted">{c.mePrefix}</span>
            <span className="max-w-32 truncate font-semibold">{me.name}</span>
          </>
        ) : (
          <span className="font-semibold">{c.pickMe}</span>
        )}
        <Icon name="chevron-down" size={18} className="text-fg-muted" />
      </button>

      {desktop && open && (
        <div className="absolute right-0 z-40 mt-2 max-h-[60vh] w-64 overflow-y-auto rounded-md border border-line-strong bg-bg py-1 shadow-overlay">
          <p className="px-3 pt-2 pb-1 text-caption text-fg-muted">{c.sheetHint}</p>
          {options}
        </div>
      )}
      {!desktop && (
        <BottomSheet open={open} onClose={() => setOpen(false)} title={c.sheetTitle} description={c.sheetHint}>
          {options}
        </BottomSheet>
      )}
    </div>
  )
}
