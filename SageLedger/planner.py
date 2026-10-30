from __future__ import annotations

import ast
import math
import operator as op
import re
from collections import defaultdict
from datetime import date, datetime
from typing import Iterable, Optional

from openpyxl import load_workbook
from openpyxl.utils import get_column_letter

from .config import GroupConfig
from .decryptor import ensure_readable_excel
from .models import (CellWrite, FormatCopy, KakaoTransaction, MergeRange, ReviewItem,
                     RowInsert, WritePlan)
from .name_matcher import match_member_deposits

_MONTH_LABEL_RE = re.compile(r"(\d{4})\s*년\s*(\d{1,2})\s*월")

_OPS = {ast.Add: op.add, ast.Sub: op.sub, ast.Mult: op.mul, ast.Div: op.truediv,
        ast.USub: op.neg, ast.UAdd: op.pos}


def _eval_formula_number(text: str) -> Optional[int]:
    """=(2+2)*10000 같은 단순 산술 수식만 안전하게 계산한다 (장부 금액 수식 형태)."""
    body = text[1:].replace(" ", "")

    def ev(node):
        if isinstance(node, ast.Expression):
            return ev(node.body)
        if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
            return node.value
        if isinstance(node, ast.BinOp) and type(node.op) in _OPS:
            return _OPS[type(node.op)](ev(node.left), ev(node.right))
        if isinstance(node, ast.UnaryOp) and type(node.op) in _OPS:
            return _OPS[type(node.op)](ev(node.operand))
        raise ValueError
    try:
        return int(round(ev(ast.parse(body, mode="eval"))))
    except Exception:
        return None


def _numeric(value) -> Optional[int]:
    if value is None or value == "":
        return None
    if isinstance(value, (int, float)):
        return int(value)
    text = str(value).strip()
    if text.startswith("="):
        return _eval_formula_number(text)
    try:
        return int(text.replace(",", ""))
    except ValueError:
        return None


def _as_date(value):
    if hasattr(value, "date"):
        return value.date()
    return value


def categorize_expense(description: str, category_rules: dict) -> str:
    default = category_rules.get("default_expense_category", "기타 지출")
    for keyword, category in (category_rules.get("expense_keywords") or {}).items():
        if keyword in (description or ""):
            return str(category)
    return default


def build_plan(
    group: GroupConfig,
    transactions: list[KakaoTransaction],
    mapping: dict,
    category_rules: dict,
) -> WritePlan:
    readable = ensure_readable_excel(group.ledger_path, password=group.read_pw,
                                     suffix=group.ledger_path.suffix)
    wb = load_workbook(readable, data_only=False,
                       keep_vba=group.ledger_path.suffix.lower() == ".xlsm")
    plan = WritePlan()

    matched, unmatched = match_member_deposits(transactions, group.members)
    for tx, reason in unmatched:
        plan.reviews.append(ReviewItem(tx.traded_at, "(미매칭)", tx.amount, reason))

    deposits_by_member: dict[str, list[KakaoTransaction]] = defaultdict(list)
    for member, tx in matched:
        deposits_by_member[member.name].append(tx)
    due_by_member = {m.name: m.monthly_due for m in group.members}

    # 회비정산용: 실제로 새로 기입한 개인입금을 입금월별로 집계.
    monthly_written: dict[str, list] = {}  # ym -> [amount_sum, max_date]

    memo_incomes: list[tuple[str, KakaoTransaction]] = []
    _plan_personal(wb, mapping, deposits_by_member, due_by_member,
                   monthly_written, plan, memo_incomes)

    # 메모 'X' 로 표시된 비회비 입금: 세부내역을 입력받아 기타 수입으로 기록.
    extra_incomes: list[tuple] = []  # (date, "수입", "기타", detail, amount)
    for member_name, tx in memo_incomes:
        print(f"\n[기타 수입] {member_name} {tx.amount:,}원 (메모 X) - 회비 아닌 입금.")
        detail = input("  세부내역 입력 (빈칸=검토로 남김): ").strip()
        if detail:
            extra_incomes.append((tx.traded_at.date(), "수입", "기타", detail, tx.amount))
        else:
            plan.reviews.append(ReviewItem(tx.traded_at, member_name, tx.amount,
                                "회비 아닌 입금 (세부내역 미입력)"))

    _plan_transactions(wb, mapping, transactions, category_rules,
                       monthly_written, plan, extra_incomes)

    plan.bank_final_balance = transactions[-1].balance if transactions else None
    wb.close()
    return plan


def _plan_personal(wb, mapping, deposits_by_member, due_by_member,
                   monthly_written, plan: WritePlan, memo_incomes: list) -> None:
    cfg = mapping["personal_deposit_sheet"]
    name = cfg["name"]
    ws = wb[name]
    header_row = int(cfg["member_header_row"])
    month_col = int(cfg["month_col"])
    start_row = int(cfg["start_month_row"])

    # 회원 -> (입금일 열, 입금액 열)
    member_cols: dict[str, tuple[int, int]] = {}
    for c in range(1, ws.max_column + 1):
        nm = ws.cell(header_row, c).value
        lab = ws.cell(header_row + 1, c).value
        lab2 = ws.cell(header_row + 1, c + 1).value if c + 1 <= ws.max_column else None
        if nm and str(nm).strip() != "합계" and lab == "입금일" and lab2 == "입금액":
            member_cols[str(nm).strip()] = (c, c + 1)

    # '총계' 경계 행 (없으면 시트 끝)
    boundary = ws.max_row + 1
    for r in range(start_row, ws.max_row + 1):
        if str(ws.cell(r, month_col).value).strip() == "총계":
            boundary = r
            break

    pending: list[tuple] = []  # (회원, 입금일 열, 입금액 열, 쓸 [(날짜,금액)], 빈 행들)
    for member_name, txs in deposits_by_member.items():
        cols = member_cols.get(member_name)
        if not cols:
            plan.reviews.append(ReviewItem(None, member_name, 0,
                                "개인 입금 내역 시트에 회원 열이 없음"))
            continue
        date_col, amt_col = cols
        due = due_by_member[member_name]

        existing: set[tuple] = set()
        empty_rows: list[int] = []
        last_filled: Optional[int] = None
        for r in range(start_row, boundary):
            dval = ws.cell(r, date_col).value
            aval = ws.cell(r, amt_col).value
            if dval is None and aval is None:
                empty_rows.append(r)
            else:
                existing.add((_as_date(dval), _numeric(aval)))
                last_filled = r

        # 합류 전/중간의 앞쪽 빈 행은 건너뛰고, 마지막 기입 행 다음부터 채운다.
        # (기입 이력이 없는 신규 회원은 시작행부터 그대로 사용.)
        if last_filled is not None:
            empty_rows = [r for r in empty_rows if r > last_filled]

        # 입금액을 월회비 단위로 등분. 배수가 아니면 검토.
        chunks: list[tuple[date, int]] = []
        for tx in sorted(txs, key=lambda t: t.traded_at):
            if tx.amount % due != 0:
                if str(tx.memo).strip().upper() == "X":
                    memo_incomes.append((member_name, tx))
                else:
                    plan.reviews.append(ReviewItem(tx.traded_at, member_name, tx.amount,
                                        f"월회비 {due:,}원의 배수가 아님 (등분 불가)"))
                continue
            for _ in range(tx.amount // due):
                chunks.append((tx.traded_at.date(), due))

        # 이미 장부에 있는 (날짜,금액) 은 건너뜀.
        to_write = [(d, a) for (d, a) in chunks if (d, a) not in existing]
        pending.append((member_name, date_col, amt_col, to_write, empty_rows))

    # 월 행이 모자라면 다음 해 1년치 행을 추가하고 그 행들을 모든 회원의 빈칸 뒤에 잇는다.
    new_rows = _plan_year_rollover(ws, name, start_row, month_col, boundary,
                                   member_cols, pending, plan)

    for member_name, date_col, amt_col, to_write, empty_rows in pending:
        empty_rows = empty_rows + new_rows
        if len(to_write) > len(empty_rows):
            plan.notes.append(
                f"{member_name}: 빈칸 부족 (필요 {len(to_write)}칸 / 남은 {len(empty_rows)}칸). "
                f"넘치는 {len(to_write) - len(empty_rows)}건은 검토로 분리.")
            for d, a in to_write[len(empty_rows):]:
                plan.reviews.append(ReviewItem(datetime(d.year, d.month, d.day),
                                    member_name, a, "개인 입금 내역 빈칸 부족"))
            to_write = to_write[:len(empty_rows)]

        for (d, a), row in zip(to_write, empty_rows):
            dt = datetime(d.year, d.month, d.day)
            plan.cells.append(CellWrite(name, row, date_col, dt))
            plan.cells.append(CellWrite(name, row, amt_col, a))
            plan.personal_written += 1
            ym = f"{d.year:04d}-{d.month:02d}"
            bucket = monthly_written.setdefault(ym, [0, dt])
            bucket[0] += a
            bucket[1] = max(bucket[1], dt)


def _plan_year_rollover(ws, name, start_row, month_col, boundary, member_cols,
                        pending, plan: WritePlan) -> list[int]:
    """월 행이 모자라면 총계 행 위에 다음 1년치(12행)씩 추가할 계획을 세우고 새 행 번호를 돌려준다.

    추가 조건: 새로 쓸 입금일이 마지막 월 행을 넘어섰거나, 어떤 회원이든 빈칸이 모자랄 때.
    서식은 직전 1년치 12행을 그대로 복사하고, 원래 마지막 행(총계 바로 위)과 중간 연도의
    마지막 행은 그 12행 위 행의 서식을 받아 연도 구분선이 이어지게 한다.
    """
    last = boundary - 1
    m = _MONTH_LABEL_RE.search(str(ws.cell(last, month_col).value or ""))
    # 총계 행·월 라벨이 없거나 서식 원본으로 쓸 13개월치 행이 없으면 손대지 않는다.
    if boundary > ws.max_row or not m or last - 12 < start_row:
        return []
    last_ym = int(m.group(1)) * 12 + int(m.group(2)) - 1

    latest = max((d for _, _, _, tw, _ in pending for d, _ in tw), default=None)
    over_months = (latest.year * 12 + latest.month - 1 - last_ym) if latest else 0
    short = max((len(tw) - len(er) for _, _, _, tw, er in pending), default=0)
    years = max(math.ceil(over_months / 12), math.ceil(short / 12), 0)
    if not years:
        return []

    new_rows = list(range(boundary, boundary + 12 * years))
    for k in range(years):
        plan.row_inserts.append(RowInsert(name, boundary + 12 * k, boundary - 12, 12))
        plan.formats.append(FormatCopy(name, last - 12, last + 12 * k, 1, ws.max_column,
                                       whole_row=True))

    # 월 라벨 + 회원 열이 아닌 열(합계 등)의 행 수식을 같은 달 원본 행에서 행 번호만 바꿔 쓴다.
    member_data_cols = {c for cols in member_cols.values() for c in cols}
    for i, r in enumerate(new_rows):
        y, m0 = divmod(last_ym + 1 + i, 12)
        plan.cells.append(CellWrite(name, r, month_col, f"{y}년 {m0 + 1}월"))
        src = boundary - 12 + i % 12
        for c in range(month_col + 1, ws.max_column + 1):
            f = ws.cell(src, c).value
            if c not in member_data_cols and isinstance(f, str) and f.startswith("="):
                plan.cells.append(CellWrite(
                    name, r, c, re.sub(rf"(\$?[A-Z]+\$?){src}(?!\d)", rf"\g<1>{r}", f),
                    formula=True))

    # 총계 행은 아래로 밀린다. 끝이 원래 마지막 월 행인 범위(SUM(D17:D97))는 엑셀이
    # 늘려주지 않으므로 새 마지막 월 행까지 확장한다.
    end = last + 12 * years
    for c in range(1, ws.max_column + 1):
        f = ws.cell(boundary, c).value
        if isinstance(f, str) and f.startswith("="):
            new_f = re.sub(rf"(\$?[A-Z]+\$?\d+:\$?[A-Z]+\$?){last}(?!\d)", rf"\g<1>{end}", f)
            if new_f != f:
                plan.cells.append(CellWrite(name, end + 1, c, new_f, formula=True))

    first_label = f"{(last_ym + 1) // 12}년 {(last_ym + 1) % 12 + 1}월"
    plan.notes.append(f"개인 입금 내역: {first_label} ~ {y}년 {m0 + 1}월 행 {len(new_rows)}개 추가 "
                      f"(총계 {boundary}행 → {end + 1}행)")
    return new_rows


def _plan_transactions(wb, mapping, transactions, category_rules,
                       monthly_written, plan: WritePlan, extra_incomes: list) -> None:
    cfg = mapping["transaction_sheet"]
    name = cfg["name"]
    ws = wb[name]
    cols = {k: int(v) for k, v in cfg["columns"].items()}
    start = int(cfg["start_row"])

    last = start - 1
    for r in range(start, ws.max_row + 1):
        if ws.cell(r, cols["date"]).value is not None:
            last = r

    existing: set[tuple] = set()
    for r in range(start, last + 1):
        existing.add((
            _as_date(ws.cell(r, cols["date"]).value),
            ws.cell(r, cols["type"]).value,
            ws.cell(r, cols["summary"]).value,
            _numeric(ws.cell(r, cols["amount"]).value),
        ))

    prev_seq = ws.cell(last, cols["seq"]).value if last >= start else 0

    new_entries: list[tuple] = []  # (date, 구분, 내역, 세부, 금액)

    # 1) 회비 정산 (이번에 새로 채운 개인입금을 입금월별로)
    for ym, (amount, maxd) in sorted(monthly_written.items()):
        y, m = ym.split("-")
        detail = f"자동화 {int(y)}년 {int(m)}월 회비 정산"
        key = (maxd.date(), "수입", "회비 정산", amount)
        if key not in existing:
            new_entries.append((maxd.date(), "수입", "회비 정산", detail, amount))

    # 2) 예금이자
    for tx in sorted(transactions, key=lambda t: t.traded_at):
        if tx.transaction_type == "예금이자" and tx.income > 0:
            key = (tx.traded_at.date(), "수입", "이자", tx.income)
            if key not in existing:
                new_entries.append((tx.traded_at.date(), "수입", "이자",
                                    f"자동화 카카오뱅크 예금이자 {tx.traded_at:%Y-%m-%d}", tx.income))

    # 3) 지출 (출금)
    for tx in sorted(transactions, key=lambda t: t.traded_at):
        if tx.expense > 0:
            summary = categorize_expense(tx.description, category_rules)
            key = (tx.traded_at.date(), "지출", summary, tx.expense)
            if key not in existing:
                detail = f"자동화 {tx.description}" if tx.description else \
                         f"자동화 출금 {tx.traded_at:%Y-%m-%d}"
                new_entries.append((tx.traded_at.date(), "지출", summary, detail, tx.expense))

    # 4) 기타 수입 (메모 'X' 로 표시된 비회비 입금)
    for d, kind, summary, detail, amount in extra_incomes:
        if (d, kind, summary, amount) not in existing:
            new_entries.append((d, kind, summary, detail, amount))

    new_entries.sort(key=lambda e: e[0])

    el = get_column_letter(cols["type"])
    sl = get_column_letter(cols["amount"])
    wl = get_column_letter(cols["balance"])

    # 필드별 병합 범위: 각 시작열 ~ (다음 필드 시작열-1), 마지막(합계)은 last_col 까지.
    # seq(B) 는 단일 칸이라 병합 대상에서 제외한다.
    last_col = int(cfg.get("last_col", cols["balance"]))
    merge_starts = sorted(c for k, c in cols.items() if k != "seq")
    merge_ranges = [
        (s, (merge_starts[i + 1] - 1) if i + 1 < len(merge_starts) else last_col)
        for i, s in enumerate(merge_starts)
    ]

    row = last
    seq = int(prev_seq) if isinstance(prev_seq, (int, float)) else last - start
    for d, kind, summary, detail, amount in new_entries:
        row += 1
        seq += 1
        dt = datetime(d.year, d.month, d.day)
        plan.cells.append(CellWrite(name, row, cols["seq"], seq))
        plan.cells.append(CellWrite(name, row, cols["date"], dt))
        plan.cells.append(CellWrite(name, row, cols["type"], kind))
        plan.cells.append(CellWrite(name, row, cols["summary"], summary))
        plan.cells.append(CellWrite(name, row, cols["detail"], detail))
        plan.cells.append(CellWrite(name, row, cols["amount"], amount))
        plan.cells.append(CellWrite(name, row, cols["balance"],
                          f'=IF({el}{row}="수입",{wl}{row-1}+{sl}{row},{wl}{row-1}-{sl}{row})',
                          formula=True))
        for c0, c1 in merge_ranges:
            plan.merges.append(MergeRange(name, row, c0, c1))
        # 줄무늬(짝수행 회색/홀수행 흰색)가 이어지도록 같은 홀짝의 기존 행에서 서식을 복사.
        src_row = last if (row - last) % 2 == 0 else last - 1
        if src_row >= start:
            plan.formats.append(FormatCopy(name, src_row, row, cols["seq"], last_col))
        plan.transaction_written += 1

    last_new_row = row

    # 수입/지출 합계 SUMIF 고정범위 확장 (범위 끝이 마지막 데이터 행보다 짧을 때만)
    def _bump_end(mm):
        end = int(mm.group(2))
        return mm.group(1) + (str(last_new_row) if end < last_new_row else mm.group(2))

    for crow in (15, 16):
        f = ws.cell(crow, 30).value  # AD열
        if isinstance(f, str) and f.startswith("="):
            new_f = re.sub(r"(\$[A-Z]+\$17:\$[A-Z]+\$)(\d+)", _bump_end, f)
            if new_f != f:
                plan.cells.append(CellWrite(name, crow, 30, new_f, formula=True))

    plan.transaction_sheet = name
    plan.last_transaction_row = last_new_row
    plan.balance_col = cols["balance"]
