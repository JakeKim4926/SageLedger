// W8 엑셀 내려받기 (spec 4.2): 브라우저에서 묶음 값으로 엑셀 파일을 만든다. ExcelJS 는 누를 때만 따로 받는다.
// 시트에 넣을 값은 각 기능의 순수 함수(depositSheet·cashbookSheet)가 정하고, 여기는 서식과 파일 만들기만 한다.

/** 칸 하나: 숫자는 금액 서식, 글자는 그대로. tone 이 있으면 미납(빨강)·해당 없음(회색) */
export type SheetCell = string | number | null | { text: string; tone: "warn" | "muted" };

export interface SheetColumn {
  header: string;
  /** 열 너비 (글자 수) */
  width: number;
  align?: "left" | "center" | "right";
  /** 숫자 서식: 금액(천 단위 쉼표, 기본) 또는 정수(순번) */
  number?: "money" | "int";
}

export interface SheetData {
  name: string;
  columns: SheetColumn[];
  rows: SheetCell[][];
  /** 마지막 굵은 줄 (총계) */
  total?: SheetCell[];
  /** 왼쪽에서 고정할 열 수 (머리 줄은 늘 고정) */
  freezeCols?: number;
}

// 엑셀 파일 안의 색이라 CSS 변수를 쓸 수 없다. 글자·선·미납 색은 화면 토큰(styles/tokens.css)과 같고, 머리 바탕(head)만 엑셀용 연한 회색
const COLOR = { fg: "FF1D1E20", muted: "FF5E6066", line: "FFE5E5E2", head: "FFF4F4F2", warn: "FFB3261E", warnTint: "FFFDF1EF" };
const MONEY = "#,##0";

/** 파일 이름: "{모임 이름}_장부_{반영일}.xlsx". 파일 이름에 못 쓰는 글자는 _ 로 */
export function excelFileName(groupName: string, generatedAt: string): string {
  return `${groupName.replace(/[\\/:*?"<>|]/g, "_").trim()}_장부_${generatedAt.slice(0, 10)}.xlsx`;
}

/** 시트들로 .xlsx 파일을 만든다 */
export async function makeWorkbook(sheets: SheetData[]): Promise<Blob> {
  const { default: ExcelJS } = await import("exceljs");
  const wb = new ExcelJS.Workbook();
  const thin = { style: "thin" as const, color: { argb: COLOR.line } };
  for (const s of sheets) {
    const ws = wb.addWorksheet(s.name, { views: [{ state: "frozen", xSplit: s.freezeCols ?? 0, ySplit: 1 }] });
    ws.columns = s.columns.map((c) => ({ width: c.width }));
    const put = (values: SheetCell[], kind: "head" | "body" | "total") => {
      const row = ws.addRow(values.map((v) => (v !== null && typeof v === "object" ? v.text : v)));
      row.height = 20;
      values.forEach((v, i) => {
        const cell = row.getCell(i + 1);
        const col = s.columns[i];
        cell.font = { name: "맑은 고딕", size: 10, bold: kind !== "body", color: { argb: COLOR.fg } };
        cell.border = { bottom: kind === "head" ? { style: "medium", color: { argb: COLOR.fg } } : thin, top: kind === "total" ? { style: "double", color: { argb: COLOR.fg } } : undefined };
        cell.alignment = { vertical: "middle", horizontal: kind === "head" ? "center" : typeof v === "number" && col?.number !== "int" ? "right" : (col?.align ?? "left") };
        if (kind === "head") cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLOR.head } };
        if (typeof v === "number") cell.numFmt = col?.number === "int" ? "0" : MONEY;
        if (v !== null && typeof v === "object") {
          cell.font = { ...cell.font, color: { argb: v.tone === "warn" ? COLOR.warn : COLOR.muted }, bold: v.tone === "warn" || kind !== "body" };
          cell.alignment = { ...cell.alignment, horizontal: "center" };
          if (v.tone === "warn") cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLOR.warnTint } };
        }
      });
    };
    put(s.columns.map((c) => c.header), "head");
    for (const r of s.rows) put(r, "body");
    if (s.total) put(s.total, "total");
  }
  const buf = await wb.xlsx.writeBuffer();
  return new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
