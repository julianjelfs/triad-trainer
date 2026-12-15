"""Teacher mode: the shared event log, and exit-test takes."""

from __future__ import annotations

import re
import sqlite3
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import FileResponse

from .. import db, repository
from ..dependencies import get_connection
from ..schemas import EventBatch, Pulled, Pushed, Recording

router = APIRouter(prefix="/api", tags=["teacher"])

RECORDING_ID = re.compile(r"^[A-Za-z0-9-]{1,64}$")
# Two minutes of 24kHz mono 16-bit WAV is under 6MB; this leaves room.
MAX_TAKE_BYTES = 20 * 1024 * 1024


@router.post("/events", response_model=Pushed)
def push_events(batch: EventBatch, conn: sqlite3.Connection = Depends(get_connection)) -> Pushed:
    return Pushed(stored=repository.add_events(conn, batch.events))


@router.get("/events", response_model=Pulled)
def pull_events(after: int = 0, conn: sqlite3.Connection = Depends(get_connection)) -> Pulled:
    events, last = repository.events_after(conn, after)
    return Pulled(events=events, last=last)


def _take_path(recording_id: str) -> Path:
    if not RECORDING_ID.match(recording_id):
        raise HTTPException(status_code=400, detail="Bad recording id")
    return db.recordings_path() / f"{recording_id}.wav"


@router.put("/recordings/{recording_id}", status_code=204)
async def upload_take(
    recording_id: str, request: Request, conn: sqlite3.Connection = Depends(get_connection)
) -> None:
    path = _take_path(recording_id)
    # Only exit-test takes are kept: a take must be named by an exit test the
    # Pi already holds, so daily practice audio has nowhere to land.
    if not repository.exit_names_recording(conn, recording_id):
        raise HTTPException(status_code=409, detail="No exit test names this recording")
    body = await request.body()
    if not body or len(body) > MAX_TAKE_BYTES:
        raise HTTPException(status_code=413, detail="Take is empty or too large")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(body)
    repository.add_recording(conn, recording_id, len(body))


@router.get("/recordings", response_model=list[Recording])
def list_takes(conn: sqlite3.Connection = Depends(get_connection)) -> list[Recording]:
    return repository.recordings(conn)


@router.get("/recordings/{recording_id}")
def get_take(recording_id: str) -> FileResponse:
    path = _take_path(recording_id)
    if not path.is_file():
        raise HTTPException(status_code=404, detail="No such take")
    return FileResponse(path, media_type="audio/wav")
