"""V3 스파이크: 장부 JSON -> '개인 입금 내역' PNG (엑셀 없이 Pillow 만 사용).

    uv run python spike/v3-capture/render.py spike/v3-capture/dummy_ledger.json \
        --orient months --out spike/v3-capture/out/deposit_months.png

orient=months  : 시트와 같은 방향 (행=월, 열=회원, 오른쪽 합계 열, 아래 총계 행)
orient=members : 전치 (행=회원, 열=월) - 회원이 많아질 때 가로폭이 늘지 않는다.
"""
from __future__ import annotations

import argparse
import json
from datetime import date
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

FONT = r"C:\Windows\Fonts\malgun.ttf"
FONT_B = r"C:\Windows\Fonts\malgunbd.ttf"

# 시트 색 (헤더 595959/흰 글씨, 줄무늬 F2F2F2, 총계 D9D9D9) + 미납 강조.
HEAD_BG, HEAD_FG = "#595959", "#FFFFFF"
ZEBRA = ("#FFFFFF", "#F2F2F2")
TOTAL_BG = "#D9D9D9"
UNPAID_BG, UNPAID_FG = "#FDE2E1", "#C62828"
MUTED = "#9E9E9E"
LINE = "#BDBDBD"
TEXT = "#212121"

PAD = 16          # 바깥 여백
CELL_PAD = 6      # 셀 좌우 최소 여백
ROW_H = 46        # 한 줄 셀 높이
ROW_H2 = 62       # 두 줄(금액 보조표시) 셀 높이


def font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(FONT_B if bold else FONT, size)


F_CELL, F_CELL_B, F_SUB = font(21), font(21, True), font(16)
F_TITLE, F_INFO = font(32, True), font(20)


def won(n: int) -> str:
    return f"{n:,}"


def cell(text="", sub=None, bg=None, fg=TEXT, bold=False):
    return {"text": text, "sub": sub, "bg": bg, "fg": fg, "bold": bold}


def member_cell(m: dict, ym: str, as_of_ym: str) -> dict:
    """회원 m 의 ym 월 칸. 입금일(월/일), 회비와 다른 금액이면 보조줄, 지난 달 빈칸은 미납."""
    dep = m["deposits"].get(ym)
    if dep:
        d = date.fromisoformat(dep["date"])
        sub = won(dep["amount"]) if dep["amount"] != m["monthly_due"] else None
        return cell(f"{d.month}/{d.day}", sub=sub)
    if m.get("joined") and ym < m["joined"]:
        return cell("–", fg=MUTED)
    if ym <= as_of_ym:
        return cell("미납", bg=UNPAID_BG, fg=UNPAID_FG, bold=True)
    return cell("")


def build_grid(doc: dict, year: int, orient: str) -> list[list[dict]]:
    months = [f"{year}-{m:02d}" for m in range(1, 13)]
    as_of_ym = doc["as_of"][:7]
    mem = doc["members"]
    paid = [[(m["deposits"].get(ym) or {}).get("amount", 0) for ym in months] for m in mem]

    head = lambda t, sub=None: cell(t, sub=sub, bg=HEAD_BG, fg=HEAD_FG, bold=True)
    tot = lambda t: cell(t, bg=TOTAL_BG, bold=True)

    if orient == "months":  # 시트 방향
        grid = [[head("월")] + [head(m["name"], won(m["monthly_due"])) for m in mem] + [head("합계")]]
        for j, ym in enumerate(months):
            grid.append([cell(f"{j + 1}월", bold=True)]
                        + [member_cell(m, ym, as_of_ym) for m in mem]
                        + [cell(won(sum(p[j] for p in paid)))])
        grid.append([tot("총계")] + [tot(won(sum(p))) for p in paid]
                    + [tot(won(sum(map(sum, paid))))])
    else:  # 전치: 행=회원
        grid = [[head("회원")] + [head(f"{j}월") for j in range(1, 13)] + [head("합계")]]
        for i, m in enumerate(mem):
            grid.append([cell(m["name"], sub=won(m["monthly_due"]), bold=True)]
                        + [member_cell(m, ym, as_of_ym) for ym in months]
                        + [cell(won(sum(paid[i])))])
        grid.append([tot("총계")] + [tot(won(sum(p[j] for p in paid))) for j in range(12)]
                    + [tot(won(sum(map(sum, paid))))])
    # 본문 줄무늬
    for r, row in enumerate(grid[1:-1]):
        for c in row:
            c["bg"] = c["bg"] or ZEBRA[r % 2]
    return grid


def text_w(draw, s, f):
    return draw.textlength(s, font=f) if s else 0


def render(doc: dict, year: int, orient: str, target_w: int) -> Image.Image:
    grid = build_grid(doc, year, orient)
    probe = ImageDraw.Draw(Image.new("RGB", (1, 1)))
    ncol = len(grid[0])

    # 열 너비: 내용 최대폭 + 여백, 남는 폭은 회원/월 열에 고르게 분배.
    widths = [0] * ncol
    for row in grid:
        for k, c in enumerate(row):
            f = F_CELL_B if c["bold"] else F_CELL
            w = max(text_w(probe, c["text"], f), text_w(probe, c["sub"], F_SUB))
            widths[k] = max(widths[k], int(w) + 2 * CELL_PAD)
    spare = target_w - 2 * PAD - sum(widths)
    if spare > 0:
        mid = range(1, ncol - 1)
        for k in mid:
            widths[k] += spare // len(mid)
        widths[-1] += spare - (spare // len(mid)) * len(mid)
    heights = [ROW_H2 if any(c["sub"] for c in row) else ROW_H for row in grid]

    table_w, table_h = sum(widths), sum(heights)
    title_h, info_h, legend_h = 48, 34, 40
    W = table_w + 2 * PAD
    H = PAD + title_h + info_h + 10 + table_h + 10 + legend_h + PAD
    img = Image.new("RGB", (W, H), "white")
    d = ImageDraw.Draw(img)

    # 제목 + 요약(시트 14행: 총수입/총지출/현재 금액)
    y = PAD
    d.text((PAD, y), f"{doc['title']}  ·  {year}년", font=F_TITLE, fill=TEXT)
    y += title_h
    s = doc["summary"]
    d.text((PAD, y), f"총수입 {won(s['total_income'])}   총지출 {won(s['total_expense'])}   "
                     f"현재 금액 {won(s['balance'])}", font=F_INFO, fill=TEXT)
    d.text((W - PAD, y), f"기준 {doc['as_of']}", font=F_INFO, fill=MUTED, anchor="ra")
    y += info_h + 10

    # 표
    for row, h in zip(grid, heights):
        x = PAD
        for c, w in zip(row, widths):
            if c["bg"]:
                d.rectangle([x, y, x + w, y + h], fill=c["bg"])
            d.rectangle([x, y, x + w, y + h], outline=LINE)
            cx, f = x + w / 2, (F_CELL_B if c["bold"] else F_CELL)
            if c["sub"]:
                d.text((cx, y + h * 0.38), c["text"], font=f, fill=c["fg"], anchor="mm")
                d.text((cx, y + h * 0.75), c["sub"], font=F_SUB,
                       fill=HEAD_FG if c["bg"] == HEAD_BG else "#616161", anchor="mm")
            elif c["text"]:
                d.text((cx, y + h / 2), c["text"], font=f, fill=c["fg"], anchor="mm")
            x += w
        y += h
    # 헤더 아래 / 총계 위 굵은 선
    d.line([PAD, PAD + title_h + info_h + 10 + heights[0], PAD + table_w,
            PAD + title_h + info_h + 10 + heights[0]], fill=TEXT, width=2)
    d.line([PAD, y - heights[-1], PAD + table_w, y - heights[-1]], fill=TEXT, width=2)

    # 범례
    y += 10
    d.rectangle([PAD, y + 8, PAD + 22, y + 30], fill=UNPAID_BG, outline=UNPAID_FG)
    d.text((PAD + 30, y + 19), "미납   칸 = 입금일(월/일), 월회비와 다른 금액만 아래에 표시   – = 가입 전",
           font=F_INFO, fill="#616161", anchor="lm")
    return img


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("json")
    p.add_argument("--orient", choices=["months", "members"], default="months")
    p.add_argument("--year", type=int, default=None, help="기본: as_of 의 연도")
    p.add_argument("--width", type=int, default=1080, help="목표 가로 px (내용이 넓으면 더 커짐)")
    p.add_argument("--out", required=True)
    a = p.parse_args()

    doc = json.loads(Path(a.json).read_text(encoding="utf-8"))
    year = a.year or int(doc["as_of"][:4])
    img = render(doc, year, a.orient, a.width)
    Path(a.out).parent.mkdir(parents=True, exist_ok=True)
    img.save(a.out, optimize=True)
    print(f"{a.out}  {img.width}x{img.height}")


if __name__ == "__main__":
    main()
