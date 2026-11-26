"""V3 스파이크용 가짜 장부 JSON 생성 (실데이터 없음, 결정적)."""
from __future__ import annotations

import json
import random
from pathlib import Path

rng = random.Random(3)
YEAR, AS_OF_MONTH = 2026, 11
members = []
for i in range(1, 13):
    due = 20000 if i in (5, 9) else 30000
    joined = "2026-04" if i == 11 else None          # 연중 합류
    first = 4 if joined else 1
    stop = {3: 9, 7: 10, 12: 7}.get(i, AS_OF_MONTH)  # 3·7·12번은 그 이후 미납
    if i in (2, 6):
        stop = 12                                    # 선납
    deps = {}
    for m in range(first, stop + 1):
        if i == 4 and m in (5, 6, 7):                # 3개월치 한 번에 늦게 입금
            d = f"{YEAR}-07-28"
        else:
            pm = m if m <= AS_OF_MONTH else AS_OF_MONTH
            d = f"{YEAR}-{pm:02d}-{rng.randint(15, 28):02d}"
        amt = due * 2 if (i == 8 and m == 6) else due  # 금액이 회비와 다른 칸 예시
        deps[f"{YEAR}-{m:02d}"] = {"date": d, "amount": amt}
    members.append({"name": f"회원{i}", "monthly_due": due, "joined": joined, "deposits": deps})

doc = {
    "group": "fit",
    "title": "F. I. T  개인 입금 내역",
    "as_of": f"{YEAR}-{AS_OF_MONTH:02d}-26",
    "summary": {"total_income": 12_340_000, "total_expense": 9_870_500, "balance": 2_469_500},
    "members": members,
}
out = Path(__file__).with_name("dummy_ledger.json")
out.write_text(json.dumps(doc, ensure_ascii=False, indent=1), encoding="utf-8")
print(out)
