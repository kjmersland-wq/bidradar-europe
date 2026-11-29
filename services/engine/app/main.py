"""BidRadar engine. Deterministic: same input + same ruleset_version -> same output."""
from dataclasses import asdict
from fastapi import FastAPI, HTTPException, Request

from .canonical import CanonicalNotice
from .connectors.base import run_page
from .registry.loader import load, due_sources
from . import security, scoring
from .linking.cluster import cluster
from datetime import datetime, timezone
from pydantic import BaseModel

ENGINE_VERSION = "0.2.0"
RULESET_VERSION = "2026.1"

app = FastAPI(title="BidRadar Europe engine", version=ENGINE_VERSION)


def get_connector(source_id: str):
    if source_id == "eu_ted":
        from .connectors.eu_ted.connector import TedConnector
        return TedConnector()
    raise KeyError(source_id)


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "engine_version": ENGINE_VERSION, "ruleset_version": RULESET_VERSION}


@app.post("/v1/sync/{source_id}")
async def sync(source_id: str, request: Request, cursor: str | None = None) -> dict:
    body = await request.body()
    if not security.secret() or not security.verify(
        security.secret(), request.headers.get("x-timestamp", ""), body, request.headers.get("x-signature", "")):
        raise HTTPException(401, "bad signature")
    if source_id not in {s["id"] for s in due_sources(load())}:
        raise HTTPException(409, "source not runnable (status or licence gate)")
    ok, bad, nxt = run_page(get_connector(source_id), cursor)
    return {
        "source_id": source_id, "next_cursor": nxt, "engine_version": ENGINE_VERSION,
        "notices": [{**asdict(n), "content_hash": n.content_hash()} for n in ok],
        "quarantined": [{"problems": p} for _, p in bad],
    }


class ScoreRequest(BaseModel):
    profile: dict
    notices: list[dict]
    now: str | None = None   # ISO; the caller may pin it for reproducibility


@app.post("/v1/score")
async def score(request: Request) -> dict:
    body = await request.body()
    if not security.secret() or not security.verify(
        security.secret(), request.headers.get("x-timestamp", ""), body, request.headers.get("x-signature", "")):
        raise HTTPException(401, "bad signature")
    req = ScoreRequest.model_validate_json(body)
    now = datetime.fromisoformat(req.now.replace("Z", "+00:00")) if req.now else datetime.now(timezone.utc)
    return {"ruleset_version": scoring.RULESET, "now": now.isoformat(),
            "results": [{"id": n.get("id"), **scoring.score(req.profile, n, now)} for n in req.notices]}


class LinkRequest(BaseModel):
    notices: list[dict]


@app.post("/v1/link")
async def link_notices(request: Request) -> dict:
    body = await request.body()
    if not security.secret() or not security.verify(
        security.secret(), request.headers.get("x-timestamp", ""), body, request.headers.get("x-signature", "")):
        raise HTTPException(401, "bad signature")
    return cluster(LinkRequest.model_validate_json(body).notices)
