"""공용 예시 묶음이 규격을 통과하는지 (웹 테스트도 같은 파일을 쓴다). docs/spec.md 7.5."""
from __future__ import annotations

import json
from pathlib import Path

from SageLedger.ledger_report import validate_bundle

EXAMPLE = Path(__file__).resolve().parents[1] / "contracts" / "examples" / "bundle.example.json"


def test_example_bundle_matches_contract():
    validate_bundle(json.loads(EXAMPLE.read_text(encoding="utf-8")))
