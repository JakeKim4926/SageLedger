"""거래내역 반영 규칙 (docs/spec.md 2.2, 3.1). 규칙 하나당 테스트 하나, 가짜 데이터만."""
from __future__ import annotations

import pytest
from factories import RULES, deposit, make_ledger, member, tx

from SageLedger.ledger_compute import apply_transactions, exported_at_from_filename


def slots(ledger, mid):
    return {ym: s["amount"] for ym, s in ledger["dues"]["deposits"].get(mid, {}).items()}


def apply(ledger, txs, **kw):
    return apply_transactions(ledger, txs, RULES, **kw)


@pytest.mark.parametrize("amount, expected", [
    (20000, {"2026-02": 20000}),
    (60000, {"2026-02": 20000, "2026-03": 20000, "2026-04": 20000}),
])
def test_lump_payment_fills_from_month_after_last_filled(amount, expected):
    ledger = make_ledger([member("m01", "회원일")],
                         deposits={"m01": {"2026-01": {"date": "2026-01-05", "amount": 20000}}})
    new, res = apply(ledger, [deposit("2026-03-10T10:00", "회원일", amount)])
    assert slots(new, "m01") == {"2026-01": 20000, **expected}
    assert res.personal_written == len(expected)
    assert ledger["dues"]["deposits"]["m01"].keys() == {"2026-01"}  # 입력은 그대로


def test_status_change_uses_that_months_due():
    m = member("m01", "회원일", history=[{"from": "2026-01", "status": "취직"},
                                       {"from": "2026-03", "status": "미취직"}])
    ledger = make_ledger([m], deposits={"m01": {"2026-01": {"date": "2026-01-05", "amount": 20000}}})
    new, _ = apply(ledger, [deposit("2026-02-10T10:00", "회원일", 40000)])
    assert slots(new, "m01") == {"2026-01": 20000, "2026-02": 20000, "2026-03": 10000,
                                 "2026-04": 10000}


def test_new_member_fills_from_joined_month():
    ledger = make_ledger([member("m01", "회원일", joined="2026-05")])
    new, _ = apply(ledger, [deposit("2026-05-02T10:00", "회원일", 20000)])
    assert slots(new, "m01") == {"2026-05": 20000}


def test_indivisible_deposit_goes_to_review():
    ledger = make_ledger([member("m01", "회원일")])
    new, res = apply(ledger, [deposit("2026-01-10T10:00", "회원일", 25000)])
    assert slots(new, "m01") == {}
    assert [r["reason"] for r in res.reviews] == ["월회비 20,000원 단위로 나눠지지 않음"]


@pytest.mark.parametrize("answer, income_rows, reviews", [("행사 찬조", 1, 0), ("", 0, 1)])
def test_memo_x_deposit_is_other_income(answer, income_rows, reviews):
    ledger = make_ledger([member("m01", "회원일")])
    new, res = apply(ledger, [deposit("2026-01-10T10:00", "회원일", 15000, memo="X")],
                     resolve_memo=lambda name, t: answer)
    other = [e for e in new["cashbook"]["entries"] if e["category"] == "기타"]
    assert len(other) == income_rows and len(res.reviews) == reviews


def test_rerun_does_not_duplicate():
    ledger = make_ledger([member("m01", "회원일")])
    txs = [deposit("2026-01-10T10:00", "회원일", 40000), tx("2026-01-31T00:00", 120, "예금이자")]
    once, _ = apply(ledger, txs, source_file="a_20260131120000.xlsx")
    twice, res = apply(once, txs, source_file="b_20260201120000.xlsx")  # 기간이 겹친 다른 파일
    assert (res.personal_written, res.transaction_written) == (0, 0)
    assert twice["cashbook"]["entries"] == once["cashbook"]["entries"]


@pytest.mark.parametrize("before, after, amount", [("취직", "미취직", 40000), ("미취직", "취직", 30000)])
def test_rerun_after_status_change_does_not_refill(before, after, amount):
    ledger = make_ledger([member("m01", "회원일", status=before)])
    txs = [deposit("2026-02-10T10:00", "회원일", amount)]
    once, _ = apply(ledger, txs, source_file="a.xlsx")
    once["members"][0]["status_history"].append({"from": "2026-04", "status": after})
    twice, res = apply(once, txs, source_file="b.xlsx")  # 같은 입금이 든 겹친 파일
    assert (res.personal_written, res.reviews, res.changed) == (0, [], False)
    assert slots(twice, "m01") == slots(once, "m01")


def test_deposit_beyond_left_month_reason():
    ledger = make_ledger([member("m01", "회원일", left="2026-03")])
    _, res = apply(ledger, [deposit("2026-01-10T10:00", "회원일", 60000)])
    assert res.reviews[0]["reason"].startswith("탈퇴월(2026-03) 이후")


def test_same_file_is_skipped():
    ledger = make_ledger([member("m01", "회원일")])
    once, _ = apply(ledger, [deposit("2026-01-10T10:00", "회원일", 20000)], source_file="a.xlsx")
    again, res = apply(once, [deposit("2026-01-10T10:00", "회원일", 20000)], source_file="a.xlsx")
    assert res.skipped and again is once


def test_left_member_deposit_is_unmatched():
    ledger = make_ledger([member("m01", "회원일", left="2026-03")])
    new, res = apply(ledger, [deposit("2026-03-10T10:00", "회원일", 20000)])
    assert slots(new, "m01") == {} and res.reviews[0]["name"] == "(미매칭)"


def test_months_extend_by_twelve_when_short():
    ledger = make_ledger([member("m01", "회원일")], last="2026-12",
                         deposits={"m01": {"2026-12": {"date": "2026-12-01", "amount": 20000}}})
    new, res = apply(ledger, [deposit("2026-12-20T10:00", "회원일", 40000)])
    assert new["dues"]["months"]["last"] == "2027-12"
    assert slots(new, "m01").keys() >= {"2027-01", "2027-02"}
    assert res.notes


def test_cashbook_rows_and_balance():
    ledger = make_ledger([member("m01", "회원일")], opening=100000)
    ledger["group"]["category_overrides"] = {"펜션": "MT"}  # 그룹 규칙이 공통 규칙보다 먼저
    txs = [deposit("2026-01-10T10:00", "회원일", 40000, balance=140000),
           tx("2026-01-12T10:00", -30000, "일반이체", "OO식당", balance=110000),
           tx("2026-01-13T10:00", -50000, "일반이체", "OO펜션", balance=60000),
           tx("2026-01-20T10:00", 500, "캐시백", "체크카드 캐시백", balance=60500),
           tx("2026-01-31T00:00", 30, "예금이자", balance=60530)]
    new, res = apply(ledger, txs, source_file="x.xlsx")
    rows = [(e["kind"], e["category"], e["amount"]) for e in new["cashbook"]["entries"]]
    assert rows == [("수입", "회비 정산", 40000), ("지출", "식비", 30000), ("지출", "MT", 50000),
                    ("수입", "캐시백", 500), ("수입", "이자", 30)]
    assert [e["seq"] for e in new["cashbook"]["entries"]] == [1, 2, 3, 4, 5]
    assert res.ledger_balance == res.bank_balance == 60530 and res.balance_ok
    # 세부내역에 엑셀 시절의 "자동화 " 머리말을 붙이지 않는다 (2026-11-30, 이미 있는 줄은 그대로)
    assert [e["detail"] for e in new["cashbook"]["entries"]] == [
        "2026년 1월 회비 정산", "OO식당", "OO펜션", "체크카드 캐시백", "카카오뱅크 예금이자 2026-01-31"]


@pytest.mark.parametrize("name, expected", [
    ("카카오뱅크_거래내역_N0000000000_2026103013342148.xlsx", "2026-10-30T13:34:21"),
    ("다른파일.xlsx", None),
])
def test_exported_at_from_filename(name, expected):
    assert exported_at_from_filename(name) == expected


def test_unmatched_deposit_can_be_assigned():
    ledger = make_ledger([member("m01", "회원일"), member("m02", "회원이")])
    asked = []

    def owner(t, members, reason):
        asked.append([m["id"] for m in members])
        return "m02"

    new, res = apply(ledger, [deposit("2026-01-10T10:00", "엄마이름", 20000)], resolve_unmatched=owner)
    assert asked == [["m01", "m02"]]
    assert slots(new, "m02") == {"2026-01": 20000} and res.reviews == []


def test_category_answer_is_learned_and_not_asked_again():
    ledger = make_ledger([member("m01", "회원일")])
    asked = []

    def category(t):
        asked.append(t.description)
        return ("교통비", "택시")

    txs = [tx("2026-01-05T10:00", -8000, "일반이체", "OO택시 결제"),
           tx("2026-01-06T10:00", -9000, "일반이체", "OO택시 결제")]
    new, _ = apply(ledger, txs, resolve_category=category)
    assert asked == ["OO택시 결제"]  # 두 번째는 배운 키워드로 자동 분류
    assert [e["category"] for e in new["cashbook"]["entries"]] == ["교통비", "교통비"]
    assert new["group"]["category_overrides"] == {"택시": "교통비"}

    rerun, res = apply(new, txs, resolve_category=category)  # 이미 기록한 지출은 다시 묻지 않음
    assert asked == ["OO택시 결제"] and res.transaction_written == 0


def test_reapplying_overlap_does_not_reassign_unmatched_deposit():
    ledger = make_ledger([member("m01", "회원일"), member("m02", "회원이")])
    txs = [deposit("2026-01-10T10:00", "엄마이름", 20000)]
    once, _ = apply(ledger, txs, source_file="a.xlsx", resolve_unmatched=lambda t, ms, r: "m01")
    asked = []
    twice, res = apply(once, txs, source_file="b.xlsx",
                       resolve_unmatched=lambda t, ms, r: asked.append(1) or "m02")
    assert asked == [] and (res.personal_written, res.reviews) == (0, [])
    assert slots(twice, "m01") == {"2026-01": 20000} and slots(twice, "m02") == {}
