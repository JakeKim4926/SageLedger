import { useEffect, useState } from "react";
import { BusyLabel } from "../components/ui/BusyLabel";
import { Button } from "../components/ui/Button";
import { Toast } from "../components/ui/Toast";
import { StateMessage } from "./StateMessage";

const TOAST_MS = 2_600;

export interface RetryStateProps {
  /** 끊김이 아닐 때 제목 (예: "대시보드를 불러오지 못했어요") */
  title: string;
  /** 다시 받기. 성공하면 true (화면이 바뀐다), 또 실패하면 false */
  onRetry: () => Promise<boolean>;
}

/**
 * 불러오기 실패·인터넷 끊김 + [다시 시도] (design/states.md 2·16번, 관리자 화면 22·26번).
 * 누르면 실패 화면은 그대로 버튼만 기다림, 또 실패하면 토스트, 연결이 없으면 요청 없이 토스트.
 */
export function RetryState({ title, onRetry }: RetryStateProps) {
  const [retrying, setRetrying] = useState(false);
  const [failedAt, setFailedAt] = useState<number | null>(null);
  useEffect(() => {
    if (!failedAt) return;
    const t = window.setTimeout(() => setFailedAt(null), TOAST_MS);
    return () => window.clearTimeout(t);
  }, [failedAt]);
  const offline = !navigator.onLine;
  const retry = async () => {
    if (retrying) return;
    if (!navigator.onLine) return setFailedAt(Date.now());
    setRetrying(true);
    const ok = await onRetry();
    setRetrying(false);
    if (!ok) setFailedAt(Date.now());
  };
  return (
    <>
      <StateMessage
        icon="alert"
        title={offline ? "인터넷에 연결되어 있지 않아요" : title}
        body={offline ? "연결되면 다시 시도해 주세요." : "잠시 뒤 다시 시도해 주세요."}
        action={
          <Button variant="primary" onClick={() => void retry()} busy={retrying}>
            <BusyLabel idle="다시 시도" busy="다시 불러오고 있어요" isBusy={retrying} />
          </Button>
        }
      />
      <Toast tone="error" stamp={failedAt ?? undefined} message={failedAt ? "아직 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요." : null} />
    </>
  );
}
