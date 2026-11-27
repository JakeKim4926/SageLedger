import { useEffect, useRef, useState } from "react";
import { cashbookSheet } from "../features/cashbook/cashbook";
import { depositSheet } from "../features/deposits/deposits";
import { excelFileName, makeWorkbook } from "../lib/excel";
import type { Bundle } from "../../shared/contract";
import { monthOfKst } from "../../shared/time";

const TOAST_MS = 2_600;

export interface ExcelToast {
  message: string;
  tone: "success" | "error";
  at: number;
}

/**
 * W8 엑셀 내려받기 (design/states.md 12번): 누르면 ExcelJS 를 받아 묶음으로 파일을 만들고 내려받는다.
 * 만드는 동안 making (버튼은 aria-disabled·포커스 유지), 끝나면 토스트. 실패하면 다시 누를 수 있다.
 */
export function useExcel(bundle: Bundle | null): { making: boolean; run: () => void; toast: ExcelToast | null } {
  const [making, setMaking] = useState(false);
  const [toast, setToast] = useState<ExcelToast | null>(null);
  const busy = useRef(false);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), TOAST_MS);
    return () => window.clearTimeout(t);
  }, [toast]);

  const run = () => {
    if (!bundle || busy.current) return;
    busy.current = true;
    setMaking(true);
    const rule = { thisMonth: monthOfKst(bundle.generated_at) };
    makeWorkbook([depositSheet(bundle, rule), cashbookSheet(bundle)])
      .then((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = excelFileName(bundle.group.name, bundle.generated_at);
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
        setToast({ message: "엑셀 파일을 받았어요", tone: "success", at: Date.now() });
      })
      .catch(() => setToast({ message: "엑셀을 만들지 못했어요. 다시 눌러 주세요.", tone: "error", at: Date.now() }))
      .finally(() => {
        busy.current = false;
        setMaking(false);
      });
  };
  return { making, run, toast };
}
