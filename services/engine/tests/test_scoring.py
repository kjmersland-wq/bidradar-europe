from datetime import datetime, timezone
from app.scoring import score, RULESET

NOW = datetime(2026, 11, 29, tzinfo=timezone.utc)
PROFILE = {"cpv": ["45233141"], "countries": ["NO"], "keywords": ["road", "bridge"], "min_value_minor": 1_000_000, "max_value_minor": 50_000_000}
NOTICE = {"cpv": ["45233141"], "country": "NO", "title": "Road and bridge maintenance", "deadline_at": "2026-12-20T00:00:00Z", "estimated_value_minor": 10_000_000}


def test_golden_full_match():
    r = score(PROFILE, NOTICE, NOW)
    assert r["score"] == 40 + 25 + 10 + 10 + 10 and r["ruleset_version"] == RULESET and not r["excluded"]
    assert len(r["reasons"]) == 5


def test_deterministic():
    assert score(PROFILE, NOTICE, NOW) == score(PROFILE, NOTICE, NOW)


def test_expired_is_excluded():
    r = score(PROFILE, {**NOTICE, "deadline_at": "2026-11-01T00:00:00Z"}, NOW)
    assert r["excluded"] and r["score"] == 0


def test_partial_cpv_and_no_data_never_invented():
    r = score(PROFILE, {"cpv": ["45230000"], "title": None}, NOW)
    assert r["score"] == 20  # same 4-digit class only; missing country/deadline/value add nothing
