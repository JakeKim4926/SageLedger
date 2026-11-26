"""가짜 데이터로 장부·거래를 만드는 도우미. 실제 회원 데이터는 쓰지 않는다."""
from __future__ import annotations

from datetime import datetime

from SageLedger.models import KakaoTransaction

TIERS = {"취직": 20000, "미취직": 10000}


def member(mid: str, name: str, joined: str = "2026-01", left: str | None = None,
           status: str = "취직", history: list[dict] | None = None) -> dict:
    return {"id": mid, "name": name, "joined": joined, "left": left,
            "status_history": history or [{"from": joined, "status": status}]}


def make_ledger(members: list[dict], deposits: dict | None = None, entries: list[dict] | None = None,
                first: str = "2026-01", last: str = "2026-12", opening: int = 0) -> dict:
    return {
        "schema_version": 1,
        "group": {"id": "test", "name": "테스트 모임", "kakao_pw_env": "TEST_KAKAO_PW",
                  "dues_tiers": [{"from": first, "tiers": dict(TIERS)}],
                  "category_overrides": {}},
        "members": members,
        "dues": {"months": {"first": first, "last": last}, "deposits": deposits or {}},
        "cashbook": {"opening_balance": opening, "entries": entries or []},
        "reviews": [],
        "imports": [],
    }


def deposit(when: str, name: str, amount: int, balance: int = 0, memo: str = "") -> KakaoTransaction:
    return KakaoTransaction(0, datetime.fromisoformat(when), "입금", amount, balance, "일반입금",
                            name, memo)


def tx(when: str, amount: int, kind: str, description: str = "", balance: int = 0) -> KakaoTransaction:
    """kind: 예금이자 / 캐시백 / 일반이체(출금이면 amount 음수)."""
    return KakaoTransaction(0, datetime.fromisoformat(when), "입금" if amount > 0 else "출금",
                            amount, balance, kind, description)


RULES = {"default_expense_category": "기타 지출",
         "expense_keywords": {"식당": "식비", "펜션": "여행비"}}
