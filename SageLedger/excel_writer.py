from __future__ import annotations

import shutil
from datetime import datetime
from numbers import Number
from pathlib import Path
from typing import Optional

from .config import GroupConfig
from .models import WritePlan

REVIEW_SHEET = "자동화_검토결과"


def apply_plan(group: GroupConfig, plan: WritePlan, output_path: str | Path) -> dict:
    """xlwings 로 원본 장부 사본을 열어 계획을 적용하고, 수식 재계산 후 저장한다.

    원본을 그대로 복사한 뒤 같은 파일에 저장하므로 읽기/쓰기 비밀번호가 보존된다.
    반환: {'output': Path, 'ledger_balance': int|None, 'bank_balance': int|None}
    """
    import xlwings as xw

    output = Path(output_path)
    output.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(group.ledger_path, output)

    app = xw.App(visible=False, add_book=False)
    app.display_alerts = False
    app.screen_updating = False
    ledger_balance: Optional[int] = None
    try:
        book = app.books.open(
            str(output.resolve()),
            password=group.read_pw,
            write_res_password=group.write_pw or group.read_pw,
            ignore_read_only_recommended=True,
            update_links=False,
        )

        # 행 삽입이 먼저다: 이후 서식/셀 계획의 행 번호는 삽입 후 기준.
        # 행 전체를 서식 붙여넣기 하면 행 높이까지 원본과 같아진다.
        for ri in plan.row_inserts:
            sheet = book.sheets[ri.sheet]
            sheet.api.Rows(f"{ri.at_row}:{ri.at_row + ri.count - 1}").Insert()
            sheet.api.Rows(f"{ri.src_row}:{ri.src_row + ri.count - 1}").Copy()
            sheet.api.Rows(f"{ri.at_row}:{ri.at_row + ri.count - 1}").PasteSpecial(
                Paste=-4122)  # xlPasteFormats
        if plan.row_inserts:
            app.api.CutCopyMode = False

        # 새 행에 기존 행의 서식(배경·테두리·글꼴·정렬·표시형식)을 입힌다.
        for fc in plan.formats:
            sheet = book.sheets[fc.sheet]
            if fc.whole_row:
                sheet.api.Rows(fc.src_row).Copy()
                sheet.api.Rows(fc.dst_row).PasteSpecial(Paste=-4122)  # xlPasteFormats
                continue
            height = sheet.api.Rows(fc.dst_row).RowHeight  # 서식 붙여넣기가 행 높이까지 바꾼다
            sheet.range((fc.src_row, fc.col_start), (fc.src_row, fc.col_end)).api.Copy()
            sheet.range((fc.dst_row, fc.col_start),
                        (fc.dst_row, fc.col_end)).api.PasteSpecial(Paste=-4122)  # xlPasteFormats
            sheet.api.Rows(fc.dst_row).RowHeight = height
        if plan.formats:
            app.api.CutCopyMode = False

        # 새 행은 기존 행과 같은 셀 병합을 입힌다. 이미 병합돼 있으면 건너뛴다
        # (값을 좌상단 셀에 쓰기 전에 병합해야 한다).
        for mg in plan.merges:
            rng = book.sheets[mg.sheet].range((mg.row, mg.col_start),
                                              (mg.row, mg.col_end))
            if rng.api.MergeCells is not True:
                rng.merge()

        for cw in plan.cells:
            cell = book.sheets[cw.sheet].range((cw.row, cw.col))
            if cw.formula:
                cell.formula = cw.value
            else:
                cell.value = cw.value

        _write_review_sheet(xw, book, plan)

        book.app.calculate()

        if plan.transaction_sheet and plan.last_transaction_row and plan.balance_col:
            val = book.sheets[plan.transaction_sheet].range(
                (plan.last_transaction_row, plan.balance_col)).value
            ledger_balance = (int(round(val))
                              if isinstance(val, Number) and not isinstance(val, bool)
                              else None)

        book.save()
        book.close()
    finally:
        app.quit()

    return {"output": output, "ledger_balance": ledger_balance,
            "bank_balance": plan.bank_final_balance}


def _write_review_sheet(xw, book, plan: WritePlan) -> None:
    if REVIEW_SHEET in [s.name for s in book.sheets]:
        book.sheets[REVIEW_SHEET].delete()
    ws = book.sheets.add(REVIEW_SHEET, after=book.sheets[len(book.sheets) - 1])

    ws.range("A1").value = "장부 자동화 검토 결과"
    ws.range("A1").font.bold = True
    ws.range("A2").value = f"생성시각: {datetime.now():%Y-%m-%d %H:%M:%S}"

    headers = ["거래일시", "회원/구분", "금액", "사유"]
    ws.range("A4").value = headers
    ws.range("A4:D4").font.bold = True

    r = 5
    for item in plan.reviews:
        ws.range((r, 1)).value = item.when.strftime("%Y-%m-%d %H:%M") if item.when else ""
        ws.range((r, 2)).value = item.name
        ws.range((r, 3)).value = item.amount
        ws.range((r, 4)).value = item.reason
        r += 1

    r += 1
    ws.range((r, 1)).value = "처리 요약"
    ws.range((r, 1)).font.bold = True
    for label, value in [
        ("개인 입금 내역 반영(칸)", plan.personal_written),
        ("입출금 내역 반영(행)", plan.transaction_written),
        ("검토 필요", len(plan.reviews)),
    ]:
        r += 1
        ws.range((r, 1)).value = label
        ws.range((r, 2)).value = value

    if plan.notes:
        r += 2
        ws.range((r, 1)).value = "참고"
        ws.range((r, 1)).font.bold = True
        for note in plan.notes:
            r += 1
            ws.range((r, 1)).value = note

    ws.range("A:A").column_width = 18
    ws.range("D:D").column_width = 50
