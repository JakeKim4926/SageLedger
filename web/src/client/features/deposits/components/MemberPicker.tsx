import { useEffect, useRef, useState } from "react";
import { Avatar } from "../../../components/ui/Avatar";
import { BottomSheet } from "../../../components/ui/BottomSheet";
import { Icon } from "../../../components/ui/Icon";
import { avatarUrl } from "../../../lib/api";
import { useIsDesktop } from "../../../lib/media";
import type { BundleMember } from "../../../../shared/contract";

export interface MemberPickerProps {
  groupId: string;
  members: BundleMember[];
  value: string | null;
  onChange: (id: string | null) => void;
}

/** 내 이름 선택 (W4): PC 는 드롭다운, 폰은 바텀 시트 (design/mockup/src/components/MemberPicker.tsx) */
export function MemberPicker({ groupId, members, value, onChange }: MemberPickerProps) {
  const desktop = useIsDesktop();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const me = members.find((m) => m.id === value) ?? null;
  const src = (m: BundleMember) => (m.has_avatar ? avatarUrl(groupId, m.id) : undefined);

  useEffect(() => {
    if (!open || !desktop) return;
    const onDown = (e: PointerEvent) => !wrap.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    const list = wrap.current;
    (list?.querySelector<HTMLElement>('[aria-selected="true"]') ?? list?.querySelector<HTMLElement>('[role="option"]'))?.focus();
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, desktop]);

  const pick = (id: string | null) => {
    onChange(id);
    setOpen(false);
    if (desktop) trigger.current?.focus(); // 폰 시트는 닫히면서 연 버튼으로 돌려 준다
  };

  const options = (
    <ul role="listbox" aria-label="내 이름을 골라 주세요" className="flex flex-col">
      {members.map((m) => {
        const selected = m.id === value;
        return (
          <li key={m.id} role="none">
            <button
              type="button"
              role="option"
              aria-selected={selected}
              onClick={() => pick(m.id)}
              className={`flex min-h-12 w-full items-center gap-3 px-(--sl-pad-page) text-left text-body lg:min-h-11 lg:px-3 ${
                selected ? "font-semibold text-fg" : "text-fg underline-offset-4 hover:underline"
              }`}
            >
              <Avatar name={m.name} src={src(m)} />
              <span className="min-w-0 flex-1 break-all">{m.name}</span>
              {selected && <Icon name="check" size={18} className="text-gold" />}
            </button>
          </li>
        );
      })}
      <li role="none" className="border-t border-line">
        <button
          type="button"
          role="option"
          aria-selected={value === null}
          onClick={() => pick(null)}
          className="flex min-h-12 w-full items-center px-(--sl-pad-page) text-left text-body text-fg-muted lg:min-h-11 lg:px-3"
        >
          선택 안 함
        </button>
      </li>
    </ul>
  );

  return (
    <div ref={wrap} className="relative w-fit max-w-full">
      <button
        ref={trigger}
        type="button"
        aria-haspopup={desktop ? "listbox" : "dialog"}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`inline-flex min-h-11 max-w-full items-center gap-2 rounded-md border px-3 text-body transition-colors duration-(--sl-duration) ${
          me ? "border-gold-line text-fg" : "border-line-strong text-fg hover:border-ink"
        }`}
      >
        {me ? (
          <>
            <Avatar key={me.id} name={me.name} src={src(me)} size="var(--sl-avatar-head)" />
            <span className="text-fg-muted">내 이름</span>
            <span className="max-w-32 truncate font-semibold">{me.name}</span>
          </>
        ) : (
          <span className="font-semibold">내 이름 선택</span>
        )}
        <Icon name="chevron-down" size={18} className="text-fg-muted" />
      </button>

      {desktop && open && (
        <div className="absolute right-0 z-40 mt-2 max-h-[60vh] w-64 overflow-y-auto rounded-md border border-line-strong bg-bg py-1 shadow-overlay">
          <p className="px-3 pt-2 pb-1 text-caption text-fg-muted">고른 이름은 이 기기에만 기억해요</p>
          {options}
        </div>
      )}
      {!desktop && (
        <BottomSheet open={open} onClose={() => setOpen(false)} title="내 이름을 골라 주세요" description="고른 이름은 이 기기에만 기억해요">
          {options}
        </BottomSheet>
      )}
    </div>
  );
}
