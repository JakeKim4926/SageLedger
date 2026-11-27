import { useEffect, useState } from "react";
import { Button } from "../components/ui/Button";
import { Toast } from "../components/ui/Toast";
import { StateMessage } from "./StateMessage";

const TOAST_MS = 2_600;

/**
 * 따로 불러오는 화면(통계·회칙)의 코드를 못 받았을 때: 장부 불러오기 실패와 같은 안내 (design/states.md 2번).
 * 다시 시도는 페이지를 새로 불러온다 (못 받은 코드 조각은 다시 요청하지 않으므로).
 * 인터넷이 끊겨 있으면 새로 불러오지 않고 토스트만 (states.md 16번과 같이, 브라우저 오프라인 화면으로 나가지 않게).
 */
export function ScreenLoadFailed() {
  const offline = !navigator.onLine;
  const [failedAt, setFailedAt] = useState<number | null>(null);
  useEffect(() => {
    if (!failedAt) return;
    const t = window.setTimeout(() => setFailedAt(null), TOAST_MS);
    return () => window.clearTimeout(t);
  }, [failedAt]);
  const retry = () => {
    if (!navigator.onLine) setFailedAt(Date.now());
    else window.location.reload();
  };
  return (
    <>
      <StateMessage
        icon="alert"
        title={offline ? "인터넷에 연결되어 있지 않아요" : "장부를 불러오지 못했어요"}
        body={offline ? "연결되면 다시 시도해 주세요." : "잠시 뒤 다시 시도해 주세요."}
        action={
          <Button variant="primary" onClick={retry}>
            다시 시도
          </Button>
        }
      />
      <Toast tone="error" stamp={failedAt ?? undefined} message={failedAt ? "아직 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요." : null} />
    </>
  );
}
