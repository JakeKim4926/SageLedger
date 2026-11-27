import { useCallback, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

export interface TooltipProps {
  text: string;
  children: ReactNode;
  className?: string;
}

/**
 * 말풍선 (design/mockup/src/components/Tooltip.tsx). 마우스: 올리면 열림, 키보드: 포커스로 열림, 터치: 눌러서 열고 닫기.
 * 터치는 누를 때 mouseenter·focus 도 같이 와서 click 이 바로 닫아 버리므로, 마우스·키보드 경로에서만 올림·포커스로 연다.
 * 스크롤 영역에 잘리지 않게 body 에 고정 위치로 그린다.
 */
export function Tooltip({ text, children, className = "" }: TooltipProps) {
  const id = useId();
  const ref = useRef<HTMLButtonElement>(null);
  const pointerDown = useRef(false); // 누르기로 생긴 포커스는 click 이 처리한다
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const show = useCallback(() => {
    const r = ref.current?.getBoundingClientRect();
    if (r) setPos({ x: r.left + r.width / 2, y: r.bottom + 6 });
  }, []);
  const hide = useCallback(() => setPos(null), []);
  return (
    <>
      <button
        ref={ref}
        type="button"
        aria-describedby={pos ? id : undefined}
        onPointerEnter={(e) => e.pointerType === "mouse" && show()}
        onPointerLeave={(e) => e.pointerType === "mouse" && hide()}
        onPointerDown={() => (pointerDown.current = true)}
        onFocus={() => !pointerDown.current && show()}
        onBlur={() => {
          pointerDown.current = false;
          hide();
        }}
        onClick={() => {
          pointerDown.current = false;
          if (pos) hide();
          else show();
        }}
        onKeyDown={(e) => e.key === "Escape" && hide()}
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
  );
}
