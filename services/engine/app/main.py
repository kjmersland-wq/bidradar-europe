"""BidRadar engine. Deterministic: same input + same ruleset_version -> same output."""
from fastapi import FastAPI

ENGINE_VERSION = "0.1.0"
RULESET_VERSION = "2026.1"

app = FastAPI(title="BidRadar Europe engine", version=ENGINE_VERSION)


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "engine_version": ENGINE_VERSION, "ruleset_version": RULESET_VERSION}
