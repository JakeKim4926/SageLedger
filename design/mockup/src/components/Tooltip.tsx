import { useCallback, useId, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface Props {
  text: string
  children: ReactNode
  className?: string
}

/**
 * PC: 마우스 올림·키보드 포커스로 표시. 폰: 눌러서 열고 닫기.
 * 스크롤 영역에 잘리지 않게 body 에 고정 위치로 그려요.
 */
export function Tooltip({ text, children, className = '' }: Props) {
  const id = useId()
  const ref = useRef<HTMLButtonElement>(null)
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)
  const show = useCallback(() => {
    const r = ref.current?.getBoundingClientRect()
    if (r) setPos({ x: r.left + r.width / 2, y: r.bottom + 6 })
  }, [])
  const hide = useCallback(() => setPos(null), [])
  return (
    <>
      <button
        ref={ref}
        type="button"
        aria-describedby={pos ? id : undefined}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        onClick={() => (pos ? hide() : show())}
        className={className}
      >
        {children}
      </button>
      {pos &&
        createPortal(
          <span
            id={id}
            role="tooltip"
            style={{ left: pos.x, top: pos.y }}
            className="pointer-events-none fixed z-50 -translate-x-1/2 rounded-sm bg-ink px-2.5 py-1.5 text-caption font-medium whitespace-nowrap text-on-ink shadow-overlay"
          >
            {text}
          </span>,
          document.body,
        )}
    </>
  )
}
