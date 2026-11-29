import time, json
from fastapi.testclient import TestClient
from app import main, security
from app.connectors.base import Page


def test_sync_requires_signature_and_licence_gate(monkeypatch):
    monkeypatch.setenv("ENGINE_HMAC_SECRET", "s3cret")
    c = TestClient(main.app)
    assert c.post("/v1/sync/eu_ted").status_code == 401
    ts = str(time.time())
    sig = security.sign("s3cret", ts, b"")
    r = c.post("/v1/sync/eu_ted", headers={"x-timestamp": ts, "x-signature": sig})
    assert r.status_code == 409  # licence not reviewed yet


def test_signature_expiry():
    assert not security.verify("k", "1", b"", security.sign("k", "1", b""), now=10_000)
