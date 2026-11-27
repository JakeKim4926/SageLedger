import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./Icon";
import { lockScroll } from "./scrollLock";

export interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** 제목 아래 작은 설명 */
  description?: string;
  children: ReactNode;
}

/** 모바일 바텀 시트 (design/mockup/src/components/BottomSheet.tsx). Esc·바깥을 누르면 닫히고, 닫히면 연 버튼으로 포커스를 돌린다 */
export function BottomSheet({ open, onClose, title, description, children }: BottomSheetProps) {
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descId = useId();
  // 닫기 함수가 매번 새로 만들어져도 열림 효과(스크롤 잠금·포커스)가 다시 돌지 않게
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    panel.current?.querySelector<HTMLElement>("button")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeRef.current();
    document.addEventListener("keydown", onKey);
    const unlock = lockScroll();
    return () => {
      document.removeEventListener("keydown", onKey);
      unlock();
      prev?.focus();
    };
  }, [open]);

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50">
      <button type="button" aria-label="닫기" onClick={onClose} tabIndex={-1} className="absolute inset-0 bg-scrim" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        className="absolute inset-x-0 bottom-0 max-h-[85dvh] animate-sheet overflow-y-auto rounded-t-lg bg-bg pb-[max(--spacing(4),env(safe-area-inset-bottom))] shadow-overlay"
      >
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-line-strong" aria-hidden="true" />
        <div className="flex items-start justify-between gap-2 px-(--sl-pad-page) pt-3 pb-2">
          <div>
            <h2 id={titleId} className="text-card">
              {title}
            </h2>
            {description && (
              <p id={descId} className="text-caption text-fg-muted">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="-mr-2 inline-flex size-11 items-center justify-center text-fg-muted hover:text-fg"
          >
            <Icon name="close" size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
