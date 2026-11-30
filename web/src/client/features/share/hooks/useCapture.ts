import { useEffect, useState } from "react";
import { getCaptureFile } from "../../../lib/api";

const TIMEOUT_MS = 10_000;

export interface Capture {
  /** undefined = 받는 중, null = 캡처 없음(404), "failed" = 받다가 실패 */
  file: File | null | "failed" | undefined;
  /** 미리보기용 blob: 주소 (받았을 때만) */
  url: string | null;
  /** 받다가 실패했을 때 [다시 불러오기] (이미지 자리만 다시 기다린다) */
  reload: () => void;
}

/**
 * 공유 캡처를 파일로 한 번 받아 미리보기·공유·저장에 같이 쓴다. 서버는 전송 가능·완료일 때만 내준다 (spec 4.4).
 * 파일로 받아야 "캡처 없음(404)"과 "받다가 실패"를 나눌 수 있다. month 는 직전 달을 보낼 때만.
 */
export function useCapture(groupId: string, name: string, enabled: boolean, month?: string): Capture {
  const [file, setFile] = useState<Capture["file"]>(undefined);
  const [url, setUrl] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    setFile(undefined);
    let alive = true;
    let objectUrl: string | null = null;
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), TIMEOUT_MS); // 응답 없이 걸려 있으면 10초에 끊고 실패로
    void getCaptureFile(groupId, name, ctrl.signal, month).then((f) => {
      window.clearTimeout(timer);
      if (!alive) return;
      setFile(f);
      if (f instanceof File) {
        objectUrl = URL.createObjectURL(f);
        setUrl(objectUrl);
      }
    });
    return () => {
      alive = false;
      window.clearTimeout(timer);
      ctrl.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [groupId, name, enabled, month, round]);
  return { file, url, reload: () => setRound((n) => n + 1) };
}
