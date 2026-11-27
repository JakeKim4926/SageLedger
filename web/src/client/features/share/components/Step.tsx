import type { ReactNode } from "react";
import { Icon } from "../../../components/ui/Icon";

/** 보내는 순서 한 단계: 번호(했으면 골드 체크) + 내용 (design/mockup/src/screens/S8Share.tsx Step) */
export function Step({ n, done = false, children }: { n: number; done?: boolean; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[1.75rem_1fr] items-start gap-3">
      <span
        aria-hidden="true"
        className={`mt-2.5 inline-flex size-7 items-center justify-center rounded-full border text-caption font-bold ${
          done ? "border-gold-line text-gold" : "border-line-strong text-fg-muted"
        }`}
      >
        {done ? <Icon name="check" size={16} /> : n}
      </span>
      <div className="min-w-0 py-1">{children}</div>
    </li>
  );
}
