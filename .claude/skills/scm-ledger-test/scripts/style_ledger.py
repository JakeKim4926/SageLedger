"""장부 '개인 입금 내역'·'입출금 내역' 두 시트에 실버/화이트 사무용 서식을 입힌다.

FIT 에서 검증한 디자인 작업을 그대로 재현:
  - 헤더 진회색(#595959)+흰 글씨, 본문 흰/연회색 줄무늬, 연회색 격자 테두리
  - 맑은 고딕 통일, 정렬(날짜 가운데 / 금액 오른쪽 / 내역 왼쪽)
  - 노란 로고 타이틀(G3) → 진회색, 부제목(B9) → 실버
  - ActiveX 버튼(도형) 전부 삭제 (자동 색칠은 멈춰서 삭제로 통일)
  - **표시형식(날짜 연도숨김 m/d, 금액 ₩)은 원본 그대로 보존** — 절대 덮어쓰지 않음
  - 병합/셀위치/수식 무손상 → 매핑룰 안전

원본은 안 건드리고 output/<GROUP>_장부_디자인_<시각>.xlsm 로 저장한다.

사용법 (repo 루트에서):
    python .claude/skills/scm-ledger-test/scripts/style_ledger.py <group>   # 예: fit, scm

!!! SCM 레이아웃이 FIT 과 다르면 아래 LAYOUT 상수를 먼저 맞춰라.
    (inspect_ledger.py 로 시트명·헤더행·데이터행·총계행·열 위치 확인)
"""
import shutil
import sys
from datetime import datetime
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")

import os

from dotenv import load_dotenv
from SageLedger.config import _resolve_one
from SageLedger.config_loader import load_yaml
import xlwings as xw


def load_ledger_only(group_name, groups_path="config/groups.yml", env_path=".env"):
    """디자인 작업용: 장부 경로와 읽기/쓰기 비번만 해석한다 (거래내역 불필요)."""
    if Path(env_path).exists():
        load_dotenv(env_path)
    groups = (load_yaml(groups_path).get("groups") or {})
    if group_name not in groups:
        raise KeyError(f"'{group_name}' 모임이 {groups_path} 에 없습니다. 사용 가능: {list(groups)}")
    g = groups[group_name]
    ledger_path = _resolve_one(g["ledger_glob"], f"{group_name} 장부")
    read_pw = os.environ.get(g["read_pw_env"]) or None
    write_pw = os.environ.get(g["write_pw_env"]) or None
    return ledger_path, read_pw, write_pw

# ─── LAYOUT (그룹별. 시트명·헤더행·열위치가 다르면 해당 그룹 dict 만 수정) ──
# 공통 (FIT·SCM 동일): 시트명, 헤더블록, 데이터시작행, 월라벨열, 타이틀칸,
#                       입출금 열정렬(B/C/E/G/K/S/W 배치)
PERSONAL_SHEET = "개인 입금 내역"
TX_SHEET = "입출금 내역"
HEADER_ROWS = (15, 16)        # 헤더 블록 (시작, 끝)
FIRST_DATA_ROW = 17
COL_FIRST = 2
PP_MONTH_COL = 2             # 월 라벨 열(B)
TX_ALIGN = [                  # (열범위, 정렬)  — 표시형식은 건드리지 않음
    ((2, 2), "center"), ((3, 4), "center"), ((5, 6), "center"),
    ((7, 10), "left"), ((11, 18), "left"),
    ((19, 22), "right"), ((23, 27), "right"),
]
TITLE_LOGO = "G3"            # 큰 로고 타이틀(노랑이던 칸)
TITLE_SUB = "B9"            # 부제목 밴드

# 그룹별 (행/열 범위가 모임마다 다름) — inspect_ledger.py 로 확인 후 추가
LAYOUTS = {
    "fit": {
        "COL_LAST": 27,          # 표 우측 끝 (B..AA). 합계헬퍼 AC/AD 제외
        "TX_LAST_ROW": 215,      # 입출금 템플릿 마지막 행
        "PP_DATA_LAST": 97,      # 개인입금 데이터 마지막 행
        "PP_TOTAL_ROW": 98,      # '총계' 행
        "PP_MEMBER_COLS": (3, 26),  # 회원 입금일/입금액 열 범위 (홀수=입금일)
        "PP_SUM_COL": 27,        # 합계 열(AA)
    },
    "scm": {
        "COL_LAST": 25,          # 표 우측 끝 = 합계 Y열
        "TX_LAST_ROW": 140,      # 입출금 SUMIF 경계 $17:$140
        "PP_DATA_LAST": 65,      # 마지막 월라벨 B65
        "PP_TOTAL_ROW": 66,      # B66='총계'
        "PP_MEMBER_COLS": (3, 24),  # 회원 C~V(10명)+빈슬롯 W/X
        "PP_SUM_COL": 25,        # 합계 Y열
    },
}
# ───────────────────────────────────────────────────────────────────────

H = {"center": -4108, "left": -4131, "right": -4152}
V_CENTER = -4108
EDGE_TOP = 8

FONT = "맑은 고딕"
HEADER_FILL = (89, 89, 89)
HEADER_FONT = (255, 255, 255)
SUBTITLE_FILL = (217, 217, 217)
ZEBRA = (242, 242, 242)
WHITE = (255, 255, 255)
TOTAL_FILL = (217, 217, 217)


def _bgr(r, g, b):
    return b * 65536 + g * 256 + r


BORDER_BGR = _bgr(191, 191, 191)
TOTAL_TOP_BGR = _bgr(89, 89, 89)


def _grid(rng):
    b = rng.api.Borders
    b.LineStyle = 1
    b.Weight = 2
    b.Color = BORDER_BGR


def _base(ws, top, bottom):
    full = ws.range((top, COL_FIRST), (bottom, COL_LAST))
    full.font.name = FONT
    full.font.size = 10
    full.font.color = (0, 0, 0)
    full.api.VerticalAlignment = V_CENTER
    _grid(full)


def _header(ws):
    hdr = ws.range((HEADER_ROWS[0], COL_FIRST), (HEADER_ROWS[1], COL_LAST))
    hdr.color = HEADER_FILL
    hdr.font.color = HEADER_FONT
    hdr.font.bold = True
    hdr.api.HorizontalAlignment = H["center"]


def _zebra(ws, first, last):
    for r in range(first, last + 1):
        ws.range((r, COL_FIRST), (r, COL_LAST)).color = ZEBRA if r % 2 == 0 else WHITE


def _titles(ws):
    logo = ws.range(TITLE_LOGO)
    logo.color = HEADER_FILL
    logo.font.color = HEADER_FONT
    logo.font.bold = True
    sub = ws.range(TITLE_SUB)
    sub.color = SUBTITLE_FILL
    sub.font.color = (0, 0, 0)
    sub.font.bold = True


def _delete_shapes(ws):
    shp = ws.api.Shapes
    for i in range(shp.Count, 0, -1):
        shp.Item(i).Delete()


def style_transaction(ws):
    _base(ws, HEADER_ROWS[0], TX_LAST_ROW)
    _header(ws)
    _zebra(ws, FIRST_DATA_ROW, TX_LAST_ROW)
    _titles(ws)
    _delete_shapes(ws)
    for (c1, c2), align in TX_ALIGN:
        ws.range((FIRST_DATA_ROW, c1), (TX_LAST_ROW, c2)).api.HorizontalAlignment = H[align]


def style_personal(ws):
    _base(ws, HEADER_ROWS[0], PP_TOTAL_ROW)
    _header(ws)
    _zebra(ws, FIRST_DATA_ROW, PP_DATA_LAST)
    _titles(ws)
    _delete_shapes(ws)

    ws.range((FIRST_DATA_ROW, PP_MONTH_COL), (PP_DATA_LAST, PP_MONTH_COL)).api.HorizontalAlignment = H["center"]
    for c in range(PP_MEMBER_COLS[0], PP_MEMBER_COLS[1] + 1):
        align = "center" if c % 2 == 1 else "right"   # 홀수=입금일, 짝수=입금액
        ws.range((FIRST_DATA_ROW, c), (PP_DATA_LAST, c)).api.HorizontalAlignment = H[align]
    ws.range((FIRST_DATA_ROW, PP_SUM_COL), (PP_DATA_LAST, PP_SUM_COL)).api.HorizontalAlignment = H["right"]

    tot = ws.range((PP_TOTAL_ROW, COL_FIRST), (PP_TOTAL_ROW, COL_LAST))
    tot.color = TOTAL_FILL
    tot.font.bold = True
    ws.range((PP_TOTAL_ROW, PP_MONTH_COL), (PP_TOTAL_ROW, PP_MONTH_COL)).api.HorizontalAlignment = H["center"]
    ws.range((PP_TOTAL_ROW, 3), (PP_TOTAL_ROW, COL_LAST)).api.HorizontalAlignment = H["right"]
    top = tot.api.Borders(EDGE_TOP)
    top.LineStyle = 1
    top.Weight = 4
    top.Color = TOTAL_TOP_BGR


def _freeze(app, ws, split_row, split_col):
    ws.activate()
    win = app.api.ActiveWindow
    win.FreezePanes = False
    win.SplitColumn = split_col
    win.SplitRow = split_row
    win.FreezePanes = True


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)
    group_name = sys.argv[1]
    if group_name not in LAYOUTS:
        print(f"LAYOUT 미정의 그룹: {group_name}. inspect_ledger.py 로 확인 후 LAYOUTS 에 추가하라.")
        sys.exit(1)
    globals().update(LAYOUTS[group_name])
    ledger_path, read_pw, write_pw = load_ledger_only(group_name)
    out = Path("output") / f"{group_name.upper()}_장부_디자인_{datetime.now():%Y%m%d_%H%M}.xlsm"
    out.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(ledger_path, out)

    app = xw.App(visible=False, add_book=False)
    app.display_alerts = False
    app.screen_updating = False
    try:
        bk = app.books.open(
            str(out.resolve()),
            password=read_pw,
            write_res_password=write_pw or read_pw,
            ignore_read_only_recommended=True,
            update_links=False,
        )
        style_transaction(bk.sheets[TX_SHEET])
        style_personal(bk.sheets[PERSONAL_SHEET])
        _freeze(app, bk.sheets[TX_SHEET], HEADER_ROWS[1], 0)
        _freeze(app, bk.sheets[PERSONAL_SHEET], HEADER_ROWS[1], PP_MONTH_COL)
        bk.app.calculate()
        bk.save()
        bk.close()
    finally:
        app.quit()
    print("저장됨:", out)


if __name__ == "__main__":
    main()
