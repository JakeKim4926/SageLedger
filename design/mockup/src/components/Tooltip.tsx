import { useCallback, useEffect, useId, useRef, useState, type FocusEvent, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface Props {
  text: string
  /** 둘째 줄 (예: 미납 달 "9월, 10월") */
  detail?: string
  /** 없으면 글자 없는 버튼 (겹쳐 놓는 누르는 영역, label 필수) */
  children?: ReactNode
  className?: string
  /**
   * 있으면 누르기 = 고르기 (S3 회원 머리: 누르면 내 이름). 말풍선은 마우스 올림·키보드 포커스로만 열리고,
   * 터치는 고르기만 해요 (한 번 누르기에 두 뜻을 겹치지 않게, 32번 시안). 키보드(Enter·Space)로 누르면 e.detail 이 0
   */
  onSelect?: (e: MouseEvent<HTMLButtonElement>) => void
  /** 버튼 읽기 이름 (예: "회원3, 월 2만원, 내 이름"). 없으면 안의 글자를 읽어요 */
  label?: string
}

/** 말풍선 모양 (목록 페이지에서 제자리에 그릴 때도 써요) */
export function TooltipBubble({ id, text, detail, style, className = '' }: { id?: string; text: string; detail?: string; style?: React.CSSProperties; className?: string }) {
  return (
    <span id={id} role="tooltip" style={style} className={`flex flex-col rounded-sm bg-ink px-2.5 py-1.5 text-caption font-medium whitespace-nowrap text-on-ink shadow-overlay ${className}`}>
      <span className={detail ? 'font-bold' : ''}>{text}</span>
      {detail && <span>{detail}</span>}
    </span>
  )
}

/**
 * 마우스: 올리면 열리고 떼면 닫혀요. 키보드: 포커스로 열려요(:focus-visible 일 때만). 터치: 누를 때마다 열고 닫아요.
 * 폰에서 누르면 브라우저가 mouseenter·focus·click 을 연달아 보내서, 입력 방식(pointerType)으로 나눠요.
 * 스크롤 영역에 잘리지 않게 body 에 고정 위치로 그려요.
 * 한 번에 하나만 열려요. 바깥을 누르거나, 스크롤하거나, Esc 를 누르면 닫혀요 (iOS 는 탭해도 포커스가 안 옮겨져서 blur 로는 안 닫혀요).
 * 키보드 포커스로 연 것만 스크롤하면 따라가요 (Tab 이 화면을 스크롤해서).
 */
let closeOpen: (() => void) | null = null

export function Tooltip({ text, detail, children, className = '', onSelect, label }: Props) {
  const id = useId()
  const ref = useRef<HTMLButtonElement>(null)
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)
  const hide = useCallback(() => setPos(null), [])
  const show = useCallback(() => {
    const r = ref.current?.getBoundingClientRect()
    if (!r) return
    if (closeOpen !== hide) closeOpen?.()
    closeOpen = hide
    setPos({ x: r.left + r.width / 2, y: r.bottom + 6 })
  }, [hide])
  const open = pos !== null
  useEffect(() => {
    if (!open) return
    const outside = (e: Event) => !ref.current?.contains(e.target as Node) && hide()
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && hide()
    // 키보드로 연 건 Tab 이 화면을 스크롤해도 따라가요. 손가락·마우스로 연 건 스크롤하면 닫혀요
    const scroll = () => (ref.current?.matches(':focus-visible') ? show() : hide())
    document.addEventListener('pointerdown', outside, true)
    window.addEventListener('scroll', scroll, true)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      window.removeEventListener('scroll', scroll, true)
      document.removeEventListener('keydown', esc)
      if (closeOpen === hide) closeOpen = null
    }
  }, [open, hide, show])
  /** 마지막으로 누른 입력 방식 (click 에는 pointerType 이 없어서 pointerdown 에서 기억) */
  const lastPointer = useRef<string>('')
  return (
    <>
      <button
        ref={ref}
        type="button"
        aria-describedby={pos ? id : undefined}
        aria-label={label}
        onPointerEnter={(e: PointerEvent) => e.pointerType === 'mouse' && show()}
        onPointerLeave={(e: PointerEvent) => e.pointerType === 'mouse' && hide()}
        onPointerDown={(e: PointerEvent) => (lastPointer.current = e.pointerType)}
        onFocus={(e: FocusEvent<HTMLButtonElement>) => e.currentTarget.matches(':focus-visible') && show()}
        onBlur={hide}
        onClick={(e) => {
          if (onSelect) onSelect(e)
          // 마우스는 올림으로 이미 열려 있어요. 터치·펜·키보드(Enter)는 누를 때마다 열고 닫기 (고르기 버튼이면 열지 않아요)
          else if (lastPointer.current !== 'mouse') {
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
          <TooltipBubble id={id} text={text} detail={detail} style={{ left: pos.x, top: pos.y }} className="pointer-events-none fixed z-50 -translate-x-1/2" />,
          document.body,
        )}
    </>
  )
}
