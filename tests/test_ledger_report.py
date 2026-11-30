"""미납·월말 요약·통계·웹 묶음 (docs/spec.md 2.3, 4.4, 4.5). 가짜 데이터만."""
from __future__ import annotations

import json
from datetime import datetime

import pytest
from factories import make_ledger, member

from SageLedger.ledger import load_ledger, restore_latest_snapshot, save_ledger
from SageLedger.ledger_report import (
    build_bundle,
    current_unpaid_through,
    deposit_timing,
    month_summary,
    stats,
    unpaid_months,
    validate_bundle,
)


def paid(*months, amount=20000):
    return {ym: {"date": f"{ym}-05", "amount": amount} for ym in months}


def entry(seq, date, kind, category, amount):
    return {"seq": seq, "date": date, "kind": kind, "category": category, "detail": "", "amount": amount}


@pytest.fixture
def ledger():
    members = [member("m01", "회원일"),
               member("m02", "회원이", joined="2026-03"),
               member("m03", "회원삼", left="2026-03"),
               member("m04", "회원사", history=[{"from": "2026-01", "status": "취직"},
                                              {"from": "2026-04", "status": "미취직"}])]
    deposits = {"m01": paid("2026-01", "2026-02", "2026-03"), "m02": paid("2026-03"),
                "m03": paid("2026-01"), "m04": paid("2026-01", "2026-02", "2026-03")}
    entries = [entry(1, "2026-02-28", "수입", "회비 정산", 80000),
               entry(2, "2026-03-15", "지출", "식비", 30000),
               entry(3, "2026-03-31", "수입", "이자", 100),
               entry(4, "2026-04-02", "지출", "여행비", 50000)]
    L = make_ledger(members, deposits=deposits, entries=entries, opening=10000)
    L["imports"] = [{"file": "x.xlsx", "exported_at": "2026-03-31T23:00:00",
                     "last_tx": "2026-03-31T00:00:00", "bank_balance": 60100}]
    return L


def test_current_month_is_not_unpaid_yet():
    assert current_unpaid_through(datetime(2026, 4, 15)) == "2026-03"


def test_unpaid_respects_joined_and_left(ledger):
    assert unpaid_months(ledger, "2026-04") == {"m01": ["2026-04"], "m02": ["2026-04"],
                                                "m03": ["2026-02"], "m04": ["2026-04"]}


def test_month_summary_counts_target_month_only(ledger):
    s = month_summary(ledger)
    assert (s["month"], s["income"], s["expense"], s["balance"]) == ("2026-03", 100, 30000, 60100)
    assert [(u["name"], u["months"]) for u in s["unpaid"]] == [("회원삼", ["2026-02"])]
    # 문구에는 미납이 없다 (unpaid 는 캡처용으로만 남는다)
    assert s["text"] == ("📢 테스트 모임 3월 장부 정리 완료됐어요!\n\n💰 수입   100원\n💸 지출   30,000원\n"
                         "🏦 잔액   60,100원\n\n3월 한 달도 고생 많으셨습니다 🙌")


def test_month_summary_for_given_month_without_imports(ledger):
    # 엑셀에서 옮긴 장부(반영 기록 없음)는 달을 지정해야 요약이 생기고, 내보내기 시각이 없다
    ledger["imports"] = []
    assert month_summary(ledger) is None
    s = month_summary(ledger, "2026-03")
    assert (s["month"], s["income"], s["expense"], s["balance"], s["exported_at"]) == \
        ("2026-03", 100, 30000, 60100, None)
    assert s["text"].startswith("📢 ") and "3월 한 달도" in s["text"]
    bundle = build_bundle(ledger, "", datetime(2026, 4, 15), summary_month="2026-03")
    validate_bundle(bundle)
    assert bundle["summary"]["month"] == "2026-03" and bundle["last_import"] is None


def test_summary_unpaid_lists_target_month_when_applied_on_last_day(ledger):
    # 말일에 반영하면 기준일이 정산 달 안이라 맨 위 unpaid 에는 정산 달이 없다.
    # 캡처 표는 summary 의 달 목록을 그린다
    del ledger["dues"]["deposits"]["m04"]["2026-03"]
    bundle = build_bundle(ledger, "", datetime(2026, 3, 31, 9))
    validate_bundle(bundle)
    assert bundle["schema_version"] == 3
    assert {u["member_id"]: u["months"] for u in bundle["unpaid"]} == {"m03": ["2026-02"]}
    summary_unpaid = {u["member_id"]: u["months"] for u in bundle["summary"]["unpaid"]}
    assert summary_unpaid == {"m03": ["2026-02"], "m04": ["2026-03"]}
    assert "미납" not in bundle["summary"]["text"]


def test_stats_monthly_and_members(ledger):
    st = stats(ledger, "2026-04", unpaid_through="2026-04")
    by_month = {m["month"]: m for m in st["monthly"]}
    assert [m["month"] for m in st["monthly"]] == ["2026-02", "2026-03", "2026-04"]
    assert by_month["2026-03"]["expense_by_category"] == {"식비": 30000}
    assert by_month["2026-03"]["interest"] == 100
    assert (by_month["2026-03"]["members_due"], by_month["2026-03"]["members_paid"]) == (3, 3)
    assert by_month["2026-04"]["balance_end"] == 10100
    m02 = next(m for m in st["members"] if m["member_id"] == "m02")
    assert (m02["paid_months"], m02["total_paid"], m02["unpaid_months"]) == (1, 20000, 1)


def test_bundle_hides_private_fields_and_matches_contract(ledger):
    ledger["reviews"] = [{"when": None, "name": "(미매칭)", "amount": 1, "reason": "검토사유내용"}]
    bundle = build_bundle(ledger, "# 회칙", datetime(2026, 4, 15), avatars=frozenset({"m01"}))
    validate_bundle(bundle)
    assert bundle["review_count"] == 1  # 개수만 나가고 내용은 PC 에만
    text = json.dumps(bundle, ensure_ascii=False)
    for private in ("취직", "미취직", "TEST_KAKAO_PW", "x.xlsx", "status", "검토사유내용", "(미매칭)"):
        assert private not in text
    m04 = next(m for m in bundle["members"] if m["id"] == "m04")
    assert m04["dues"] == [{"from": "2026-01", "amount": 20000}, {"from": "2026-04", "amount": 10000}]
    assert [c["balance"] for c in bundle["cashbook"]] == [90000, 60000, 60100, 10100]
    # 통계는 기준일이 속한 달까지, 미납은 그 전 달까지 ("대기")
    assert bundle["stats"]["monthly"][-1]["month"] == "2026-04"
    assert [u["member_id"] for u in bundle["unpaid"]] == ["m03"]


@pytest.mark.parametrize("ym, date, timing", [
    ("2026-03", "2026-03-31", "on_time"),
    ("2026-03", "2026-02-25", "early"),   # 3월분을 2월에
    ("2026-01", "2025-12-30", "early"),   # 해를 넘겨 미리
    ("2026-03", "2026-04-02", "late"),    # 3월분을 4월에
    ("2025-12", "2026-01-03", "late"),    # 해를 넘겨 늦게
    ("2026-03", None, None),              # 입금일 없는 예전 기록
])
def test_deposit_timing_compares_deposit_month_with_slot_month(ym, date, timing):
    assert deposit_timing(ym, date) == timing


def test_bundle_deposits_carry_timing(ledger):
    # 한 번에 낸 석 달치: PC 가 회비 단위로 나눠 같은 입금일로 채운 칸 → 첫 달 정상, 나머지 선납
    ledger["dues"]["deposits"]["m02"] = {ym: {"date": "2026-03-02", "amount": 20000}
                                         for ym in ("2026-03", "2026-04", "2026-05")}
    ledger["dues"]["deposits"]["m03"]["2026-01"] = {"date": None, "amount": 20000}
    bundle = build_bundle(ledger, "", datetime(2026, 4, 15))
    validate_bundle(bundle)
    deposits = bundle["dues"]["deposits"]
    assert {ym: s["timing"] for ym, s in deposits["m02"].items()} == {
        "2026-03": "on_time", "2026-04": "early", "2026-05": "early"}
    assert deposits["m03"]["2026-01"] == {"date": None, "amount": 20000, "timing": None}


def test_save_keeps_snapshot_and_restore(tmp_path, ledger):
    path = tmp_path / "test" / "ledger.json"
    assert save_ledger(ledger, path) is None
    changed = {**ledger, "reviews": [{"when": None, "name": "x", "amount": 0, "reason": "r"}]}
    snap = save_ledger(changed, path, now=datetime(2026, 4, 1, 12))
    assert snap.exists() and load_ledger(path)["reviews"]
    restore_latest_snapshot(path)
    assert load_ledger(path)["reviews"] == [] and not snap.exists()


def test_month_summary_adds_site_link_without_password(ledger):
    s = month_summary(ledger, site_url="https://ledger.example.com")
    assert s["text"].endswith("🏦 잔액   60,100원\n\n자세한 장부는 아래 주소에서 볼 수 있어요.\n"
                              "🔗 https://ledger.example.com\n\n3월 한 달도 고생 많으셨습니다 🙌")
    assert "비밀번호" not in s["text"]
