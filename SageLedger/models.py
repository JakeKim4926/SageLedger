from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Optional


@dataclass(frozen=True)
class Member:
    name: str
    monthly_due: int
    aliases: tuple[str, ...] = field(default_factory=tuple)

    def match_names(self) -> set[str]:
        return {self.name, *self.aliases}


@dataclass(frozen=True)
class KakaoTransaction:
    row_no: int
    traded_at: datetime
    direction: str       # 입금 / 출금
    amount: int          # 입금 양수, 출금 음수
    balance: int
    transaction_type: str  # 일반입금 / 예금이자 / 일반이체 ...
    description: str
    memo: str = ""

    @property
    def income(self) -> int:
        return self.amount if self.amount > 0 else 0

    @property
    def expense(self) -> int:
        return -self.amount if self.amount < 0 else 0

    @property
    def year_month_key(self) -> str:
        return f"{self.traded_at.year:04d}-{self.traded_at.month:02d}"


@dataclass(frozen=True)
class CellWrite:
    """한 셀에 쓸 값. formula=True 면 value 를 수식으로 기록한다."""
    sheet: str
    row: int
    col: int
    value: Any
    formula: bool = False


@dataclass(frozen=True)
class MergeRange:
    """입출금 새 행에 적용할 셀 병합 범위 (한 행의 col_start..col_end)."""
    sheet: str
    row: int
    col_start: int
    col_end: int


@dataclass(frozen=True)
class FormatCopy:
    """새 행에 입힐 서식. src_row 의 col_start..col_end 서식을 dst_row 에 복사한다.

    whole_row=True 면 열 범위 대신 행 전체 서식을 행 높이까지 그대로 복사한다.
    """
    sheet: str
    src_row: int
    dst_row: int
    col_start: int
    col_end: int
    whole_row: bool = False


@dataclass(frozen=True)
class RowInsert:
    """at_row 위에 count 개 행을 끼워 넣고, src_row 부터 count 개 행의 서식(행 높이 포함)을 입힌다."""
    sheet: str
    at_row: int
    src_row: int
    count: int


@dataclass
class ReviewItem:
    when: Optional[datetime]
    name: str
    amount: int
    reason: str


@dataclass
class WritePlan:
    cells: list[CellWrite] = field(default_factory=list)
    row_inserts: list[RowInsert] = field(default_factory=list)
    merges: list[MergeRange] = field(default_factory=list)
    formats: list[FormatCopy] = field(default_factory=list)
    reviews: list[ReviewItem] = field(default_factory=list)
    personal_written: int = 0
    transaction_written: int = 0
    notes: list[str] = field(default_factory=list)
    # 검증용: 입출금 내역의 시트명·마지막 데이터 행과 합계 열(계산은 xlwings 가 수행).
    transaction_sheet: Optional[str] = None
    last_transaction_row: Optional[int] = None
    balance_col: Optional[int] = None
    bank_final_balance: Optional[int] = None
