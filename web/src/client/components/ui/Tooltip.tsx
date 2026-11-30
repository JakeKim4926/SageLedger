import { useCallback, useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";

export interface TooltipProps {
  text: string;
  /** 둘째 줄 (예: 미납 달 "9월, 10월") */
  detail?: string;
  /** 없으면 글자 없는 버튼 (겹쳐 놓는 누르는 영역, label 필수) */
  children?: ReactNode;
  className?: string;
  /**
   * 있으면 누르기 = 고르기 (S3 회원 머리: 누르면 내 이름). 말풍선은 마우스 올림·키보드 포커스로만 열리고,
   * 터치는 고르기만 한다 (한 번 누르기에 두 뜻을 겹치지 않게, design/mockup/src/components/Tooltip.tsx).
   * 키보드(Enter·Space)로 누르면 e.detail 이 0
   */
  onSelect?: (e: MouseEvent<HTMLButtonElement>) => void;
  /** 버튼 읽기 이름 (예: "회원3, 월 2만원, 내 이름"). 없으면 안의 글자를 읽는다 */
  label?: string;
}

/** 지금 열린 말풍선을 닫는 함수 (한 번에 하나만 열리게) */
let closeOpen: (() => void) | null = null;

/**
 * 말풍선 (design/mockup/src/components/Tooltip.tsx). 마우스: 올리면 열리고 떼면 닫힘(클릭해도 그대로),
 * 키보드: 포커스로 열림, 터치·펜·Enter: 누를 때마다 열고 닫기.
 * 폰에서 누르면 브라우저가 mouseenter·focus·click 을 연달아 보내서, 입력 방식(pointerType)으로 나눈다.
 * 한 번에 하나만 열리고, 바깥을 누르거나·스크롤하거나·Esc 를 누르면 닫힌다 (iOS 는 탭해도 포커스가 안 옮겨져서 blur 로는 안 닫힌다).
 * 키보드로 연 것만 스크롤하면 따라간다 (Tab 이 화면을 스크롤해서). 스크롤 영역에 잘리지 않게 body 에 고정 위치로 그린다.
 */
export function Tooltip({ text, detail, children, className = "", onSelect, label }: TooltipProps) {
  const id = useId();
  const ref = useRef<HTMLButtonElement>(null);
  const lastPointer = useRef(""); // 마지막으로 누른 입력 방식 (click 에는 pointerType 이 없어서 pointerdown 에서 기억)
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const hide = useCallback(() => setPos(null), []);
  const show = useCallback(() => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    if (closeOpen !== hide) closeOpen?.();
    closeOpen = hide;
    setPos({ x: r.left + r.width / 2, y: r.bottom + 6 });
  }, [hide]);
  const open = pos !== null;

  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => !ref.current?.contains(e.target as Node) && hide();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && hide();
    // 키보드로 연 건 Tab 이 화면을 스크롤해도 따라가고, 손가락·마우스로 연 건 스크롤하면 닫는다
    const scroll = () => (ref.current?.matches(":focus-visible") ? show() : hide());
    document.addEventListener("pointerdown", outside, true);
    window.addEventListener("scroll", scroll, true);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("scroll", scroll, true);
      document.removeEventListener("keydown", esc);
      if (closeOpen === hide) closeOpen = null;
    };
  }, [open, hide, show]);

  return (
    <>
      <button
        ref={ref}
        type="button"
        aria-describedby={pos ? id : undefined}
        aria-label={label}
        onPointerEnter={(e) => e.pointerType === "mouse" && show()}
        onPointerLeave={(e) => e.pointerType === "mouse" && hide()}
        onPointerDown={(e) => (lastPointer.current = e.pointerType)}
        onFocus={(e) => e.currentTarget.matches(":focus-visible") && show()}
        onBlur={hide}
        onClick={(e) => {
          if (onSelect) onSelect(e);
          // 마우스는 올림으로 이미 열려 있다. 터치·펜·키보드(Enter)는 누를 때마다 열고 닫기 (고르기 버튼이면 열지 않는다)
          else if (lastPointer.current !== "mouse") {
            if (pos) hide();
            else show();
          }
          lastPointer.current = "";
        }}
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
            className="pointer-events-none fixed z-50 flex -translate-x-1/2 flex-col rounded-sm bg-ink px-2.5 py-1.5 text-caption font-medium whitespace-nowrap text-on-ink shadow-overlay"
          >
            <span className={detail ? "font-bold" : ""}>{text}</span>
            {detail && <span>{detail}</span>}
          </span>,
          document.body,
        )}
    </>
  );
}
