import pytest

from mash.agents import CannotSwitch, Claude, Codex, Ladder
from mash.arcade import Arcade
from mash.keys import ENTER, ESC, KEY, PASSIVE, KeyParser
from mash.screen import Terminal, split_complete

RULE = "─" * 60


def terminal(*rows, cols=60):
    term = Terminal(cols, len(rows))
    term.feed("\r\n".join(rows).encode())
    return term


def drive(script):
    """Run a script whose conditions are expected to hold straight away."""
    result = None
    try:
        while True:
            condition, _ = script.send(result)
            result = bool(condition())
    except StopIteration:
        pass


def test_ladder_bounces():
    ladder = Ladder(["low", "medium", "high"], "medium")
    assert [(ladder.step(), ladder.level) for _ in range(5)] == [
        (1, "high"), (-1, "medium"), (-1, "low"), (1, "medium"), (1, "high")]


def test_ladder_starting_at_the_top_goes_down():
    ladder = Ladder(["low", "high"], "high")
    assert (ladder.step(), ladder.level) == (-1, "low")


def test_keys():
    parser = KeyParser()
    assert parser.feed(b"hi\r\r") == [(KEY, b"hi"), (ENTER, b"\r"), (ENTER, b"\r")]
    assert parser.feed(b"\x1b[13u\x1b[I\x1b[A") == [(ENTER, b"\x1b[13u"), (PASSIVE, b"\x1b[I"), (KEY, b"\x1b[A")]
    assert parser.feed(b"\x1b[13;2u") == [(KEY, b"\x1b[13;2u")]  # Shift+Enter is a newline
    assert parser.feed(b"\x1b") == [] and parser.flush() == [(ESC, b"\x1b")]


def test_enter_inside_a_paste_is_text():
    parser = KeyParser()
    tokens = parser.feed(b"\x1b[200~a\rb\x1b[20") + parser.feed(b"1~\r")
    assert [kind for kind, _ in tokens] == [KEY, KEY, ENTER]
    assert b"".join(raw for _, raw in tokens) == b"\x1b[200~a\rb\x1b[201~\r"


@pytest.mark.parametrize("data, whole", [
    (b"ab\x1b[3", b"ab"), (b"ab\x1b[31m", b"ab\x1b[31m"), (b"\x1b]0;title", b""),
    ("é".encode()[:1], b""), ("a─".encode()[:-1], b"a"), ("─".encode(), "─".encode())])
def test_output_is_split_between_sequences(data, whole):
    assert split_complete(data) == (whole, data[len(whole):])


def test_draft():
    assert Claude(terminal(RULE, "❯ fix it", RULE).screen, None).draft() == "fix it"
    assert Claude(terminal(RULE, "❯ \x1b[2mTry this\x1b[0m", RULE).screen, None).draft() == ""
    assert Claude(terminal(RULE, "❯ 1. Yes", "  2. No", RULE).screen, None).draft() is None
    assert Claude(terminal("❯ old message", "", "● ok").screen, None).draft() is None


@pytest.mark.parametrize("row, level", [("  ‹ high ›", "high"), ("   low ›", "low"), ("  ‹ max", "max")])
def test_compact_slider(row, level):
    assert Claude(terminal("  Effort", "", row).screen, None).pointed() == level


MODELS = [{"slug": "gpt-x", "display_name": "GPT-X-Big",
           "supported_reasoning_levels": [{"effort": e} for e in ("low", "medium", "high", "ultra", "persistent")]}]


def codex(footer):
    agent = Codex(terminal(RULE, "› hello", RULE, footer).screen, None)
    agent.models = MODELS
    return agent


def test_codex_levels_come_from_its_catalog():
    agent = codex("  GPT-X Big medium · ~/code")
    drive(agent.open())
    assert (agent.current, agent.levels) == ("medium", ["low", "medium", "high"])


def test_codex_unknown_model_is_not_guessed_at():
    with pytest.raises(CannotSwitch, match="no levels for Mystery"):
        drive(codex("  Mystery medium · ~/code").open())


@pytest.mark.parametrize("label", [(40, 58, True), (8, 14, False)])
def test_animation_cleans_up_after_itself(label):
    rows = ["日本語 \x1b[31mred\x1b[0m " + "text 漢字 " * 4] * 6 + ["  GPT-X medium · ~/code"]
    term = terminal(*rows)
    before = term.screen.snapshot(0, 7)
    arcade = Arcade(before, 0, label, seed=1)
    arcade.begin("medium")
    for step in range(60):
        now = step / 30
        if step in (0, 5, 9, 14):
            arcade.fire(1 if step < 9 else -1, "high", now)
        term.feed(arcade.frame(now).encode())
    assert term.screen.snapshot(0, 7) != before
    term.feed(arcade.restore().encode())
    assert term.screen.snapshot(0, 7) == before
