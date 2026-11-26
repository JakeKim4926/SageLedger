"""V5 스파이크: 장부 JSON -> 엑셀 내보내기 (openpyxl 만 사용, 서식은 최소).

기존 장부와 같은 좌표(config/sheet_mapping.yml)에 써서 excel_to_json.py 로 다시 읽을 수 있다.

    uv run python spike/v5-json/json_to_excel.py <ledger.json> <out.xlsx>
"""
from __future__ import annotations

import argparse
import json
import sys
from datetime import date, datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from openpyxl import Workbook  # noqa: E402
from openpyxl.styles import Font  # noqa: E402
from openpyxl.utils import get_column_letter as L  # noqa: E402

from SageLedger.config_loader import load_yaml  # noqa: E402
from SageLedger.excel_writer import REVIEW_SHEET  # noqa: E402


def _cell_date(rec: dict):
    if rec.get("date"):
        v = rec["date"]
        return datetime.fromisoformat(v) if len(v) > 10 else datetime.combine(
            date.fromisoformat(v), datetime.min.time())
    return rec.get("date_raw")


def _cell_amount(rec: dict):
    return rec.get("amount_raw") or rec.get("amount")


def export(ledger: dict, out: Path, mapping: dict) -> None:
    wb = Workbook()
    pcfg = mapping["personal_deposit_sheet"]
    ws = wb.active
    ws.title = pcfg["name"]
    hr, mc, sr = int(pcfg["member_header_row"]), int(pcfg["month_col"]), int(pcfg["start_month_row"])

    fy, fm = (int(x) for x in ledger["dues"]["months"]["first"].split("-"))
    ly, lm = (int(x) for x in ledger["dues"]["months"]["last"].split("-"))
    months = [f"{i // 12:04d}-{i % 12 + 1:02d}" for i in range(fy * 12 + fm - 1, ly * 12 + lm)]

    deposits = ledger["dues"]["deposits"]
    names = [m["name"] for m in ledger["members"] if m["name"] in deposits]
    ws.cell(hr, mc, "월")
    for k, name in enumerate(names):
        c = mc + 1 + 2 * k
        ws.cell(hr, c, name)
        ws.cell(hr + 1, c, "입금일")
        ws.cell(hr + 1, c + 1, "입금액")
        for i, ym in enumerate(months):
            rec = deposits[name].get(ym)
            if rec:
                ws.cell(sr + i, c, _cell_date(rec)).number_format = "yyyy-mm-dd"
                ws.cell(sr + i, c + 1, _cell_amount(rec)).number_format = "#,##0"
    total_col = mc + 1 + 2 * len(names)
    ws.cell(hr, total_col, "합계")
    for i, ym in enumerate(months):
        r = sr + i
        y, m = ym.split("-")
        ws.cell(r, mc, f"{int(y)}년 {int(m)}월")
        ws.cell(r, total_col, "=SUM(" + ",".join(
            f"{L(mc + 2 + 2 * k)}{r}" for k in range(len(names))) + ")")
    tr = sr + len(months)
    ws.cell(tr, mc, "총계")
    for k in range(len(names)):
        col = L(mc + 2 + 2 * k)
        ws.cell(tr, mc + 2 + 2 * k, f"=SUM({col}{sr}:{col}{tr - 1})")

    tcfg = mapping["transaction_sheet"]
    cols = {k: int(v) for k, v in tcfg["columns"].items()}
    start = int(tcfg["start_row"])
    wt = wb.create_sheet(tcfg["name"])
    for key, label in [("seq", "순번"), ("date", "일자"), ("type", "구분"), ("summary", "내 역"),
                       ("detail", "세 부 내 역"), ("amount", "금 액"), ("balance", "합계")]:
        wt.cell(start - 2, cols[key], label).font = Font(bold=True)
    el, sl, wl = L(cols["type"]), L(cols["amount"]), L(cols["balance"])
    bal = ledger["cashbook"]["opening_balance"]
    for i, e in enumerate(ledger["cashbook"]["entries"]):
        r = start + i
        wt.cell(r, cols["seq"], e["seq"])
        wt.cell(r, cols["date"], _cell_date(e)).number_format = "yyyy-mm-dd"
        wt.cell(r, cols["type"], e["kind"])
        wt.cell(r, cols["summary"], e["category"])
        wt.cell(r, cols["detail"], e["detail"])
        wt.cell(r, cols["amount"], _cell_amount(e)).number_format = "#,##0"
        signed = (e.get("amount") or 0) * (1 if e.get("kind") == "수입" else -1)
        if i == 0:
            bal_cell = bal + signed  # 첫 행은 엑셀 장부처럼 상수
        elif "balance_fixed" in e:
            bal_cell = e["balance_fixed"]
        else:
            bal_cell = f'=IF({el}{r}="수입",{wl}{r - 1}+{sl}{r},{wl}{r - 1}-{sl}{r})'
        wt.cell(r, cols["balance"], bal_cell).number_format = "#,##0"

    wr = wb.create_sheet(REVIEW_SHEET)
    wr["A1"] = "장부 자동화 검토 결과"
    for c, h in enumerate(["거래일시", "회원/구분", "금액", "사유"], start=1):
        wr.cell(4, c, h)
    for i, rv in enumerate(ledger.get("reviews", [])):
        for c, k in enumerate(["when", "name", "amount", "reason"], start=1):
            wr.cell(5 + i, c, rv[k])

    out.parent.mkdir(parents=True, exist_ok=True)
    wb.save(out)


def main() -> None:
    p = argparse.ArgumentParser(description="장부 JSON -> 엑셀")
    p.add_argument("ledger")
    p.add_argument("out")
    p.add_argument("--mapping", default="config/sheet_mapping.yml")
    a = p.parse_args()
    export(json.loads(Path(a.ledger).read_text(encoding="utf-8")), Path(a.out), load_yaml(a.mapping))
    print(f"저장: {a.out}")


if __name__ == "__main__":
    main()
