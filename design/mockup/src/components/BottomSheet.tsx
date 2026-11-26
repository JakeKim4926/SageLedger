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
}

/** 모바일 바텀 시트: 아래에서 올라오고, 홈 바 안전 영역만큼 아래 여백 */
export function BottomSheet({ open, onClose, title, description, children }: Props) {
  const c = useCopy()
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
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
  }, [open, onClose])

  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-50">
      <button type="button" aria-label={c.close} onClick={onClose} className="absolute inset-0 bg-scrim" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
        className="absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-lg bg-bg pb-[max(16px,env(safe-area-inset-bottom))] shadow-overlay"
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
    </div>,
    document.body,
  )
}
