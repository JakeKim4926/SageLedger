import type { ReactNode } from "react";

type Tone = "warn" | "neutral" | "gold" | "ink";

const TONE: Record<Tone, string> = {
  warn: "bg-warn-tint text-warn",
  neutral: "border border-line-strong text-fg-muted",
  gold: "border border-gold-line text-gold",
  ink: "bg-ink text-on-ink",
};

export interface BadgeProps {
  tone?: Tone;
  children: ReactNode;
}

/** 상태 배지: 글자로 의미를 말하고 색은 거들기만 (design/mockup/src/components/Feedback.tsx) */
export function Badge({ tone = "neutral", children }: BadgeProps) {
  return (
    <span className={`inline-flex h-6 items-center gap-1 rounded-sm px-2 text-caption font-semibold whitespace-nowrap ${TONE[tone]}`}>
      {children}
    </span>
  );
}
