"""장부/거래내역 엑셀 구조를 읽기 전용으로 덤프한다 (수정하지 않음).

새 모임(SCM 등) 장부가 FIT 과 같은 레이아웃인지 확인할 때 사용한다.
config/sheet_mapping.yml 이 맞는지 대조하는 것이 목적.

사용법:
    python .claude/skills/scm-ledger-test/scripts/inspect_ledger.py <엑셀경로> <비번> [시트명]

시트명을 주면 그 시트의 셀을 자세히, 안 주면 시트 목록 + 개인/입출금 시트 헤더 추정을 보여준다.
"""
import io
import sys

import msoffcrypto
from openpyxl import load_workbook
from openpyxl.utils import get_column_letter

sys.stdout.reconfigure(encoding="utf-8")


def decrypt(path, pw):
    with open(path, "rb") as f:
        off = msoffcrypto.OfficeFile(f)
        off.load_key(password=pw)
        buf = io.BytesIO()
        off.decrypt(buf)
    buf.seek(0)
    return buf


def dump_sheet(ws, max_rows=25):
    print(f"--- '{ws.title}'  dims={ws.max_row} x {ws.max_column}")
    for r in range(1, min(ws.max_row, max_rows) + 1):
        cells = []
        for c in range(1, ws.max_column + 1):
            v = ws.cell(r, c).value
            if v is not None:
                cells.append(f"{get_column_letter(c)}{r}={v!r}")
        if cells:
            print(r, " | ".join(cells))


def guess_personal(ws):
    """개인 입금 내역 시트 추정: '입금일'/'입금액' 쌍이 있는 헤더 행을 찾는다."""
    for hr in range(1, min(ws.max_row, 40)):
        pairs = []
        for c in range(1, ws.max_column):
            if ws.cell(hr, c).value == "입금일" and ws.cell(hr, c + 1).value == "입금액":
                name = ws.cell(hr - 1, c).value
                pairs.append((get_column_letter(c), name))
        if pairs:
            print(f"  [개인입금 추정] '입금일/입금액' 행={hr}, 회원헤더 행={hr-1}, "
                  f"회원수={len(pairs)}")
            print("   회원열:", pairs)
            return


def main():
    if len(sys.argv) < 3:
        print(__doc__)
        sys.exit(1)
    path, pw = sys.argv[1], sys.argv[2]
    sheet = sys.argv[3] if len(sys.argv) > 3 else None

    buf = decrypt(path, pw)
    is_xlsm = path.lower().endswith(".xlsm")
    wb = load_workbook(buf, data_only=False, keep_vba=is_xlsm)

    if sheet:
        dump_sheet(wb[sheet], max_rows=40)
    else:
        print("시트 목록:", wb.sheetnames)
        for name in wb.sheetnames:
            ws = wb[name]
            print(f"\n=== '{name}'  ({ws.max_row} x {ws.max_column})")
            guess_personal(ws)
            # 첫 몇 줄만
            for r in range(1, 18):
                cells = [f"{get_column_letter(c)}{r}={ws.cell(r,c).value!r}"
                         for c in range(1, ws.max_column + 1) if ws.cell(r, c).value is not None]
                if cells:
                    print(r, " | ".join(cells[:12]))


if __name__ == "__main__":
    main()
