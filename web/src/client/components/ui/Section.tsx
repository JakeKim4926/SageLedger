import type { ReactNode } from "react";

export interface SectionProps {
  title: string;
  /** 제목 오른쪽 링크 등 */
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** 영역 묶음: 얇은 테두리의 둥근 카드 (확정안 c, design/mockup/src/components/Section.tsx) */
export function Section({ title, action, children, className = "" }: SectionProps) {
  return (
    <section className={`flex flex-col gap-(--sl-gap-block) rounded-lg border border-line p-(--sl-pad-card) ${className}`}>
      <div className="flex min-h-6 items-center justify-between gap-3">
        <h2 className="text-card">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
