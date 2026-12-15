"""All SQL lives here, so the routes stay about HTTP and the rules stay testable."""

from __future__ import annotations

import json
import sqlite3

from .schemas import Recording, Settings, TeacherEvent

DEFAULTS = Settings()


def _preferences(conn: sqlite3.Connection) -> dict[str, str]:
    rows = conn.execute("SELECT key, value FROM preference").fetchall()
    return {row["key"]: row["value"] for row in rows}


def get_settings(conn: sqlite3.Connection) -> Settings:
    prefs = _preferences(conn)
    # The old drill mode is gone. A database that last saved it opens on
    # learning mode, which is what replaced it.
    mode = prefs.get("mode", DEFAULTS.mode)
    return Settings(
        learn_key=int(prefs.get("learn_key", DEFAULTS.learn_key)),
        learn_quality=prefs.get("learn_quality", DEFAULTS.learn_quality),
        learn_string_set=int(prefs.get("learn_string_set", DEFAULTS.learn_string_set)),
        bpm=int(prefs.get("bpm", DEFAULTS.bpm)),
        show_labels=prefs.get("show_labels", "1") == "1",
        mode=mode if mode in ("learn", "comp", "ear") else DEFAULTS.mode,
        comp_key=int(prefs.get("comp_key", DEFAULTS.comp_key)),
        comp_progression=prefs.get("comp_progression", DEFAULTS.comp_progression),
        comp_string_set=int(prefs.get("comp_string_set", DEFAULTS.comp_string_set)),
        comp_instrument=prefs.get("comp_instrument", DEFAULTS.comp_instrument),
        comp_bpm=int(prefs.get("comp_bpm", DEFAULTS.comp_bpm)),
        comp_random_key=prefs.get("comp_random_key", "0") == "1",
        comp_root_only=prefs.get("comp_root_only", "0") == "1",
    )


def save_settings(conn: sqlite3.Connection, settings: Settings) -> Settings:
    conn.executemany(
        "INSERT INTO preference (key, value) VALUES (?, ?) "
        "ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        [
            ("learn_key", str(settings.learn_key)),
            ("learn_quality", settings.learn_quality),
            ("learn_string_set", str(settings.learn_string_set)),
            ("bpm", str(settings.bpm)),
            ("show_labels", "1" if settings.show_labels else "0"),
            ("mode", settings.mode),
            ("comp_key", str(settings.comp_key)),
            ("comp_progression", settings.comp_progression),
            ("comp_string_set", str(settings.comp_string_set)),
            ("comp_instrument", settings.comp_instrument),
            ("comp_bpm", str(settings.comp_bpm)),
            ("comp_random_key", "1" if settings.comp_random_key else "0"),
            ("comp_root_only", "1" if settings.comp_root_only else "0"),
        ],
    )
    return get_settings(conn)


def add_events(conn: sqlite3.Connection, events: list[TeacherEvent]) -> int:
    """Store events not already held. Returns how many were new."""
    before = conn.total_changes
    conn.executemany(
        "INSERT OR IGNORE INTO teacher_event (id, body) VALUES (?, ?)",
        [(event.id, json.dumps(event.model_dump())) for event in events],
    )
    return conn.total_changes - before


def events_after(conn: sqlite3.Connection, after: int) -> tuple[list[dict], int]:
    rows = conn.execute(
        "SELECT seq, body FROM teacher_event WHERE seq > ? ORDER BY seq", (after,)
    ).fetchall()
    last = rows[-1]["seq"] if rows else max(after, 0)
    return [json.loads(row["body"]) for row in rows], last


def exit_names_recording(conn: sqlite3.Connection, recording_id: str) -> bool:
    """True when a stored exit test says this take is its recording."""
    row = conn.execute(
        "SELECT 1 FROM teacher_event "
        "WHERE json_extract(body, '$.type') = 'exit' "
        "AND json_extract(body, '$.recording') = ? LIMIT 1",
        (recording_id,),
    ).fetchone()
    return row is not None


def add_recording(conn: sqlite3.Connection, recording_id: str, size: int) -> None:
    conn.execute(
        "INSERT INTO recording (id, bytes) VALUES (?, ?) "
        "ON CONFLICT(id) DO UPDATE SET bytes = excluded.bytes",
        (recording_id, size),
    )


def recordings(conn: sqlite3.Connection) -> list[Recording]:
    rows = conn.execute("SELECT id, bytes, stored_at FROM recording ORDER BY stored_at").fetchall()
    return [Recording(id=row["id"], bytes=row["bytes"], stored_at=row["stored_at"]) for row in rows]
