from __future__ import annotations

import argparse
import sys

from app import generate_ledger
from kakao_send import send_group, summary_message
from SageLedger.config import load_room


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(
        description="장부 자동 작성 후 개인입금 캡처와 함께 카카오톡 단톡방으로 전송"
    )
    p.add_argument("group", help="모임 이름 (config/groups.yml 키, 예: fit, scm)")
    p.add_argument("--groups", default="config/groups.yml", help="모임 설정 yml 경로")
    p.add_argument(
        "--no-capture",
        action="store_true",
        help="개인입금 캡처 이미지 없이 엑셀만 전송",
    )
    return p


def verify_balance(bank_balance: int | None, ledger_balance: int | None) -> None:
    """장부 계산 잔액과 카카오뱅크 거래내역 최종 잔액이 일치하는지 검증.

    불일치/잔액 미확인 시 errmsg 출력 후 종료(전송 단계로 넘어가지 않음).
    """
    if ledger_balance is None or bank_balance is None:
        print("[중단] 잔액을 확인하지 못했습니다. 카카오톡 전송을 진행하지 않습니다.")
        sys.exit(1)

    if bank_balance != ledger_balance:
        diff = ledger_balance - bank_balance
        print(f"[중단] 잔액 불일치: 장부 {ledger_balance:,}원 ≠ 카카오뱅크 {bank_balance:,}원 "
              f"({diff:+,}원). 카카오톡 전송을 진행하지 않습니다.")
        sys.exit(1)

    print(f"잔액 확인 정상: {bank_balance:,}원. 전송을 진행합니다.")


def main() -> None:
    args = build_parser().parse_args()

    # 1) 장부 자동 작성 (Excel)
    result = generate_ledger(args.group, groups_path=args.groups)

    # 2) 새로 반영된 게 없으면 전송할 것도 없다 (거래내역이 지난달 파일인 경우 등).
    if result["personal_written"] == 0 and result["transaction_written"] == 0:
        print("[중단] 장부에 새로 반영된 내역이 없습니다. "
              "거래내역 파일이 최신인지 확인하세요. 카카오톡 전송을 진행하지 않습니다.")
        sys.exit(1)

    # 3) 잔액 게이트: 장부 계산 잔액 == 카카오뱅크 최종 잔액 (불일치 시 전송 안 함)
    verify_balance(result["bank_balance"], result["ledger_balance"])

    # 4) 카카오톡 전송 (캡처 이미지 → 엑셀 → 요약 문구)
    room = load_room(args.group, args.groups)
    summary = summary_message(
        result["group_name"], result["month"], result["total_income"],
        result["total_expense"], result["ledger_balance"],
    )
    elapsed = send_group(
        args.group, room, result["output"], not args.no_capture, args.groups, summary
    )

    print(f"\n✅ {args.group.upper()} 장부 전송 완료 "
          f"(잔액 {result['ledger_balance']:,}원) · {elapsed:.1f}초")


if __name__ == "__main__":
    main()
