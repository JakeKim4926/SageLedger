import { useEffect, useRef, useState } from "react";
import { fitTogether } from "../components/ui/fitTogether";
import { Wordmark } from "../components/ui/Logo";
import { CaptureDepositTable } from "../features/deposits/components/CaptureDepositTable";
import { CaptureLegend } from "../features/deposits/components/CaptureLegend";
import { CaptureSummary } from "../features/share/components/CaptureSummary";
import { readCapturePayload } from "../lib/capture";
import { monthOfKst, shortDate } from "../../shared/time";

/**
 * S9 캡처 전용 화면 (/capture, spec 6장·7.2, design/mockup/src/screens/S9Capture.tsx). 이 화면을 찍은 PNG 가 단톡방에 올라간다.
 * - 인증·API 없음. PC 의 Playwright 가 열기 전에 넣은 window.__SAGE_CAPTURE__ 만 그린다
 * - 1200px 고정, 높이 1440px 이하, 메뉴·버튼 없음
 * - 글꼴·아바타 그림을 다 불러오고 큰 금액 글자를 맞춘 뒤 data-capture-ready="true" (Playwright 가 이 표시를 기다린다)
 */
export function CapturePage() {
  const [payload] = useState(() => readCapturePayload(window.__SAGE_CAPTURE__));
  const [ready, setReady] = useState(false);
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!payload) return;
    let alive = true;
    const imgs = [...(root.current?.querySelectorAll("img") ?? [])];
    // 그림 하나가 깨져도 Avatar 가 이름 첫 글자로 바꾸므로 기다림만 끝낸다
    void Promise.all([document.fonts.ready, ...imgs.map((i) => i.decode().catch(() => {}))]).then(() => {
      const el = root.current;
      if (!alive || !el) return;
      fitTogether([...el.querySelectorAll<HTMLElement>('[data-fit="summary"]')], 24, 2);
      fitTogether([...el.querySelectorAll<HTMLElement>('[data-fit="total"]')], 12, 1);
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [payload]);

  // 넣은 데이터가 없거나 규격이 다르면 찍지 않는다 (Playwright 가 준비 표시를 못 받아 실패로 끝난다)
  if (!payload) return <main data-capture-ready="false" data-capture-error="no-data" />;
  const { bundle, avatars } = payload;
  const s = bundle.summary;
  return (
    <main
      ref={root}
      data-capture-ready={ready ? "true" : "false"}
      data-capture-month={s.month}
      className="flex max-h-(--sl-capture-max-h) w-(--sl-capture-w) flex-col gap-(--sl-cap-gap) bg-bg p-(--sl-cap-pad) text-fg"
    >
      <CaptureSummary groupName={bundle.group.name} summary={s} />
      <CaptureDepositTable bundle={bundle} target={s.month} rule={{ thisMonth: monthOfKst(bundle.generated_at), unpaid: s.unpaid }} avatars={avatars} />
      <footer className="flex items-center justify-between gap-6 text-cap-cell text-fg-muted">
        <CaptureLegend target={s.month} />
        <span className="flex items-center gap-3 whitespace-nowrap">
          {shortDate(bundle.generated_at)} 기준
          <Wordmark className="text-fg" />
        </span>
      </footer>
    </main>
  );
}
