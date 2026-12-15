from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("TRIADS_DB_PATH", str(tmp_path / "test.db"))
    monkeypatch.setenv("TRIADS_RECORDINGS_DIR", str(tmp_path / "takes"))
    with TestClient(app) as test_client:
        yield test_client


def block(event_id: str) -> dict:
    return {
        "id": event_id,
        "at": 1,
        "day": "2026-12-15",
        "type": "block",
        "focus": "f1",
        "kind": "improv",
        "seconds": 600,
    }


def exit_test(event_id: str, recording: str | None) -> dict:
    return {
        "id": event_id,
        "at": 2,
        "day": "2026-12-15",
        "type": "exit",
        "focus": "f1",
        "passed": True,
        "ear": {"asked": 30, "correct": 30},
        "sing": {"asked": 5, "correct": 5},
        "ticks": [True, True, True],
        "recording": recording,
    }


def test_i7_pushing_the_same_event_twice_stores_it_once(client):
    """I7: a repeated push, from a retry or a second device, is a no-op."""
    assert client.post("/api/events", json={"events": [block("a")]}).json() == {"stored": 1}
    assert client.post("/api/events", json={"events": [block("a"), block("b")]}).json() == {
        "stored": 1
    }
    pulled = client.get("/api/events?after=0").json()
    assert [e["id"] for e in pulled["events"]] == ["a", "b"]
    # The event comes back exactly as it was sent.
    assert pulled["events"][0] == block("a")


def test_pulling_after_a_position_returns_only_newer_events(client):
    client.post("/api/events", json={"events": [block("a")]})
    first = client.get("/api/events?after=0").json()
    client.post("/api/events", json={"events": [block("b")]})
    second = client.get(f"/api/events?after={first['last']}").json()
    assert [e["id"] for e in second["events"]] == ["b"]
    assert client.get(f"/api/events?after={second['last']}").json()["events"] == []


def test_i9_a_take_no_exit_test_names_is_refused(client, tmp_path):
    """I9: only exit-test takes are kept; anything else has nowhere to land."""
    client.post("/api/events", json={"events": [block("a"), exit_test("x", None)]})
    response = client.put(
        "/api/recordings/daily-take", content=b"RIFF....", headers={"Content-Type": "audio/wav"}
    )
    assert response.status_code == 409
    assert not (tmp_path / "takes").exists() or not any((tmp_path / "takes").iterdir())


def test_i9_an_exit_test_take_is_kept_and_served(client):
    client.post("/api/events", json={"events": [exit_test("x", "take-1")]})
    response = client.put(
        "/api/recordings/take-1", content=b"RIFFdata", headers={"Content-Type": "audio/wav"}
    )
    assert response.status_code == 204
    assert client.get("/api/recordings/take-1").content == b"RIFFdata"
    assert [r["id"] for r in client.get("/api/recordings").json()] == ["take-1"]


def test_recording_ids_cannot_reach_outside_the_directory(client):
    assert client.get("/api/recordings/..%2Fsecret").status_code in (400, 404)
