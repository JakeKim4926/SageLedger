import type { ReactNode } from "react";
import { CheckSpinner } from "./CheckSpinner";

export interface BusyLabelProps {
  idle: ReactNode;
  busy: string;
  isBusy: boolean;
}

/**
 * 버튼 글자: 기다리는 동안 CheckSpinner + 다른 문구로 바뀌어도 버튼 폭이 그대로이게,
 * 두 모양을 같은 칸에 겹쳐 두고(안 보이게) 지금 모양만 보여요 (design/mockup/src/components/Loader.tsx).
 */
export function BusyLabel({ idle, busy, isBusy }: BusyLabelProps) {
  const busyContent = (
    <>
      <CheckSpinner />
      {busy}
    </>
  );
  const cell = "col-start-1 row-start-1 inline-flex items-center justify-center gap-2";
  return (
    <span className="grid">
      <span aria-hidden="true" className={`invisible ${cell}`}>
        {busyContent}
      </span>
      <span aria-hidden="true" className={`invisible ${cell}`}>
        {idle}
      </span>
      <span className={cell}>{isBusy ? busyContent : idle}</span>
    </span>
  );
}
