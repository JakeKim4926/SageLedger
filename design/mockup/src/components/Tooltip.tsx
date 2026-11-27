import { useCallback, useId, useRef, useState, type FocusEvent, type PointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface Props {
  text: string
  children: ReactNode
  className?: string
}

/** 말풍선 모양 (목록 페이지에서 제자리에 그릴 때도 써요) */
export function TooltipBubble({ id, text, style, className = '' }: { id?: string; text: string; style?: React.CSSProperties; className?: string }) {
  return (
    <span id={id} role="tooltip" style={style} className={`rounded-sm bg-ink px-2.5 py-1.5 text-caption font-medium whitespace-nowrap text-on-ink shadow-overlay ${className}`}>
      {text}
    </span>
  )
}

/**
 * 마우스: 올리면 열리고 떼면 닫혀요. 키보드: 포커스로 열려요(:focus-visible 일 때만). 터치: 누를 때마다 열고 닫아요.
 * 폰에서 누르면 브라우저가 mouseenter·focus·click 을 연달아 보내서, 입력 방식(pointerType)으로 나눠요.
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
  /** 마지막으로 누른 입력 방식 (click 에는 pointerType 이 없어서 pointerdown 에서 기억) */
  const lastPointer = useRef<string>('')
  return (
    <>
      <button
        ref={ref}
        type="button"
        aria-describedby={pos ? id : undefined}
        onPointerEnter={(e: PointerEvent) => e.pointerType === 'mouse' && show()}
        onPointerLeave={(e: PointerEvent) => e.pointerType === 'mouse' && hide()}
        onPointerDown={(e: PointerEvent) => (lastPointer.current = e.pointerType)}
        onFocus={(e: FocusEvent<HTMLButtonElement>) => e.currentTarget.matches(':focus-visible') && show()}
        onBlur={hide}
        onClick={() => {
          // 마우스는 올림으로 이미 열려 있어요. 터치·펜·키보드(Enter)는 누를 때마다 열고 닫기
          if (lastPointer.current !== 'mouse') {
            if (pos) hide()
            else show()
          }
          lastPointer.current = ''
        }}
        className={className}
      >
        {children}
      </button>
      {pos &&
        createPortal(
          <TooltipBubble id={id} text={text} style={{ left: pos.x, top: pos.y }} className="pointer-events-none fixed z-50 -translate-x-1/2" />,
          document.body,
        )}
    </>
  )
}
