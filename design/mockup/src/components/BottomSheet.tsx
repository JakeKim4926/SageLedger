import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useCopy } from '../lib/direction'
import { Icon } from './Icon'

interface Props {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  /** 목록 페이지에서 화면 위에 띄우지 않고 제자리에 그리기 */
  inline?: boolean
}

/** 모바일 바텀 시트: 아래에서 올라오고, 홈 바 안전 영역만큼 아래 여백 */
export function BottomSheet({ open, onClose, title, description, children, inline = false }: Props) {
  const c = useCopy()
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open || inline) return
    const prev = document.activeElement as HTMLElement | null
    panel.current?.querySelector<HTMLElement>('[data-autofocus], button')?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      prev?.focus()
    }
  }, [open, inline, onClose])

  if (!open) return null
  const sheet = (
      <div
        ref={panel}
        role="dialog"
        aria-modal={inline ? undefined : true}
        aria-labelledby="sheet-title"
        className={`overflow-y-auto rounded-t-lg bg-bg pb-[max(16px,env(safe-area-inset-bottom))] shadow-overlay ${
          inline ? 'border border-b-0 border-line' : 'absolute inset-x-0 bottom-0 max-h-[85dvh] animate-sheet'
        }`}
      >
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-line-strong" aria-hidden="true" />
        <div className="flex items-start justify-between gap-2 px-(--sl-pad-page) pt-3 pb-2">
          <div>
            <h2 id="sheet-title" className="text-card">
              {title}
            </h2>
            {description && <p className="text-caption text-fg-muted">{description}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label={c.close} className="-mr-2 inline-flex size-11 items-center justify-center text-fg-muted hover:text-fg">
            <Icon name="close" size={20} />
          </button>
        </div>
        {children}
      </div>
  )
  if (inline) return sheet
  return createPortal(
    <div className="fixed inset-0 z-50">
      <button type="button" aria-label={c.close} onClick={onClose} className="absolute inset-0 bg-scrim" />
      {sheet}
    </div>,
    document.body,
  )
}
