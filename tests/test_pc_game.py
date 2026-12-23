"""게임 회원 관리 명령 (docs/spec.md 3.5). 가짜 콘솔·클라이언트와 임시 폴더만 쓴다."""
from __future__ import annotations

import importlib.util
import json
from pathlib import Path

import pytest
from test_pc_commands import FakeConsole

from SageLedger import pc_game as game
from SageLedger.pc_api import UploadError
from SageLedger.pc_commands import CommandError, Context


class FakeGameClient:
    def __init__(self, fail_at: int | None = None):
        self.web: dict[str, str] = {}
        self.fail_at, self.count = fail_at, 0

    def set_player(self, player_id, password):
        self.count += 1
        if self.count == self.fail_at:
            raise UploadError("업로드 실패 500")
        self.web[player_id] = password

    def remove_player(self, player_id):
        del self.web[player_id]


def context(root: Path, client, **console) -> Context:
    return Context(root=root, console=FakeConsole(**console), client=client)


def book(root: Path) -> dict:
    return json.loads((root / "data" / "game_players.json").read_text(encoding="utf-8"))


def test_add_registers_passwords_without_sending_names(tmp_path):
    client = FakeGameClient()
    ctx = context(tmp_path, client)
    game.add(ctx, ["회원1", "회원2"])
    players = book(tmp_path)["players"]
    assert [(p["id"], p["name"]) for p in players] == [("m01", "회원1"), ("m02", "회원2")]
    assert client.web == {p["id"]: p["password"] for p in players}
    assert len({p["password"] for p in players}) == 2 and all(len(p["password"]) == 8 for p in players)
    assert f"회원1: {players[0]['password']}" in ctx.console.said


def test_add_rejects_bad_names_before_registering_anyone(tmp_path):
    client = FakeGameClient()
    game.add(context(tmp_path, client), ["회원1"])
    for names in (["회원2", "회원1"], ["회원3", "회원3"], ["회원4", "나"], ["가" * 21]):
        with pytest.raises(CommandError):
            game.add(context(tmp_path, client), names)
    assert list(client.web) == ["m01"]


def test_add_keeps_what_was_registered_before_a_failure(tmp_path):
    client = FakeGameClient(fail_at=2)
    with pytest.raises(CommandError):
        game.add(context(tmp_path, client), ["회원1", "회원2"])
    assert [p["name"] for p in book(tmp_path)["players"]] == ["회원1"]
    game.add(context(tmp_path, client), ["회원2"])
    assert list(client.web) == ["m01", "m02"]


def test_password_typed_or_generated(tmp_path):
    client = FakeGameClient()
    game.add(context(tmp_path, client), ["회원1"])
    game.password(context(tmp_path, client, secrets=["my-own-pw"]), "회원1")
    assert client.web["m01"] == book(tmp_path)["players"][0]["password"] == "my-own-pw"
    game.password(context(tmp_path, client, secrets=[""]), "회원1")
    assert client.web["m01"] != "my-own-pw" and len(client.web["m01"]) == 8
    with pytest.raises(CommandError):
        game.password(context(tmp_path, client, secrets=["short"]), "회원1")
    with pytest.raises(CommandError):
        game.password(context(tmp_path, client, secrets=[""]), "없는사람")


def test_removed_number_is_not_reused(tmp_path):
    client = FakeGameClient()
    game.add(context(tmp_path, client), ["회원1", "회원2"])
    game.remove(context(tmp_path, client, confirms=[False]), "회원2")
    assert "m02" in client.web
    game.remove(context(tmp_path, client, confirms=[True]), "회원2")
    game.add(context(tmp_path, client), ["회원3"])
    assert list(client.web) == ["m01", "m03"]


def test_needs_upload_but_list_does_not(tmp_path):
    with pytest.raises(CommandError):
        game.add(context(tmp_path, None), ["회원1"])
    ctx = context(tmp_path, None)
    game.show(ctx)
    assert "게임 회원이 없어요" in ctx.console.said[0]


def test_commit_check_knows_player_names_and_passwords(tmp_path):
    client = FakeGameClient()
    game.add(context(tmp_path, client), ["회원1", "상황판"])
    env = "SAGELEDGER_API_BASE=https://example.test\nKAKAO_PASSWORD=fake-pw\n"
    (tmp_path / ".env").write_text(env, encoding="utf-8")
    script = Path(__file__).parents[1] / "scripts/check_private.py"
    spec = importlib.util.spec_from_file_location("check_private", script)
    check = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(check)
    assert check.load_names([tmp_path]) == {"회원1"}  # 상황판 계정 이름은 개인정보가 아니다
    # 공개 주소는 뺀다
    assert check.load_secrets([tmp_path]) == {client.web["m01"], client.web["m02"], "fake-pw"}
