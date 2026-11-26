import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useCopy } from '../lib/direction'
import { lockScroll } from '../lib/scrollLock'
import { Icon } from './Icon'

interface Props {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  /** 아래쪽 버튼 줄 */
  actions?: ReactNode
  /** 목록 페이지에서 화면 위에 띄우지 않고 제자리에 그리기 */
  inline?: boolean
}

/** PC 가운데 대화 상자 (모바일에서는 같은 내용을 BottomSheet 로) */
export function Dialog({ open, onClose, title, children, actions, inline = false }: Props) {
  const c = useCopy()
  const panel = useRef<HTMLDivElement>(null)
  // 닫기 함수가 매번 새로 만들어져도 열림 효과(스크롤 잠금·포커스)가 다시 돌지 않게
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    if (!open || inline) return
    const prev = document.activeElement as HTMLElement | null
    panel.current?.querySelector<HTMLElement>('[data-autofocus], button')?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current()
    document.addEventListener('keydown', onKey)
    const unlock = lockScroll()
    return () => {
      document.removeEventListener('keydown', onKey)
      unlock()
      prev?.focus()
    }
  }, [open, inline])

  if (!open) return null
  const box = (
    <div
      ref={panel}
      role="dialog"
      aria-modal={inline ? undefined : true}
      aria-labelledby="dialog-title"
      className={`flex w-full max-w-lg flex-col gap-4 rounded-lg bg-bg p-6 shadow-overlay ${inline ? 'border border-line' : 'animate-fade'}`}
    >
      <div className="flex items-start justify-between gap-3">
        <h2 id="dialog-title" className="text-card">
          {title}
        </h2>
        <button type="button" onClick={onClose} aria-label={c.close} className="-mt-2 -mr-2 inline-flex size-11 items-center justify-center text-fg-muted hover:text-fg">
          <Icon name="close" size={20} />
        </button>
      </div>
      <div className="text-body">{children}</div>
      {actions && <div className="flex flex-wrap justify-end gap-2">{actions}</div>}
    </div>
  )
  if (inline) return box
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
      <button type="button" aria-label={c.close} onClick={onClose} className="absolute inset-0 bg-scrim" />
      <div className="relative w-full max-w-lg">{box}</div>
    </div>,
    document.body,
  )
}
