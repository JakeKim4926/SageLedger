import { useEffect, useState } from "react";
import { getCaptureFile } from "../../../lib/api";

export interface Capture {
  /** undefined = 받는 중, null = 캡처 없음(404), "failed" = 받다가 실패 */
  file: File | null | "failed" | undefined;
  /** 미리보기용 blob: 주소 (받았을 때만) */
  url: string | null;
}

/**
 * 공유 캡처를 파일로 한 번 받아 미리보기·공유·저장에 같이 쓴다. 서버는 전송 가능·완료일 때만 내준다 (spec 4.4).
 * 파일로 받아야 "캡처 없음(404)"과 "받다가 실패"를 나눌 수 있다.
 */
export function useCapture(groupId: string, name: string, enabled: boolean): Capture {
  const [file, setFile] = useState<Capture["file"]>(undefined);
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    let objectUrl: string | null = null;
    void getCaptureFile(groupId, name).then((f) => {
      if (!alive) return;
      setFile(f);
      if (f instanceof File) {
        objectUrl = URL.createObjectURL(f);
        setUrl(objectUrl);
      }
    });
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [groupId, name, enabled]);
  return { file, url };
}
