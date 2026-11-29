"""Deterministic fit score, 0-100, with reasons. No randomness, no model inference.
Same profile + same notice + same RULESET -> same result."""
from __future__ import annotations
from datetime import datetime, timezone

RULESET = "score-2026.1"
CPV_POINTS = {8: 40, 5: 30, 4: 20, 2: 10}   # shared prefix length -> points
COUNTRY, KEYWORD_EACH, KEYWORD_CAP, DEADLINE_OK, DEADLINE_SOON, VALUE = 25, 5, 15, 10, 5, 10


def _cpv_points(profile_cpv: list[str], notice_cpv: list[str]) -> tuple[int, str | None]:
    best, why = 0, None
    for p in sorted(profile_cpv):
        for n in sorted(notice_cpv):
            for ln in (8, 5, 4, 2):
                if len(p) >= ln and len(n) >= ln and p[:ln] == n[:ln]:
                    if CPV_POINTS[ln] > best:
                        best, why = CPV_POINTS[ln], f"CPV {n} matches your CPV {p} on {ln} digits"
                    break
    return best, why


def score(profile: dict, notice: dict, now: datetime) -> dict:
    """profile: cpv[], countries[], keywords[], min_value_minor, max_value_minor.
    notice: cpv[], country, title, deadline_at (ISO), estimated_value_minor. `now` is passed in, never read."""
    reasons: list[str] = []
    total = 0
    deadline = notice.get("deadline_at")
    days_left = None
    if deadline:
        d = datetime.fromisoformat(deadline.replace("Z", "+00:00"))
        if d.tzinfo is None:
            d = d.replace(tzinfo=timezone.utc)
        days_left = (d - now).total_seconds() / 86400
        if days_left < 0:
            return {"score": 0, "excluded": True, "reasons": ["Deadline has passed"], "ruleset_version": RULESET}
    pts, why = _cpv_points(profile.get("cpv", []), notice.get("cpv", []))
    if pts:
        total += pts; reasons.append(why)
    if notice.get("country") and notice["country"] in {c.upper() for c in profile.get("countries", [])}:
        total += COUNTRY; reasons.append(f"Located in {notice['country']}, one of your target countries")
    title = (notice.get("title") or "").lower()
    hits = [k for k in sorted({k.lower() for k in profile.get("keywords", []) if k.strip()}) if k in title]
    if hits:
        kp = min(KEYWORD_EACH * len(hits), KEYWORD_CAP); total += kp
        reasons.append("Title contains " + ", ".join(f"“{h}”" for h in hits))
    if days_left is not None:
        if days_left >= 7:
            total += DEADLINE_OK; reasons.append(f"{int(days_left)} days left to respond")
        else:
            total += DEADLINE_SOON; reasons.append(f"Only {int(days_left)} days left to respond")
    v = notice.get("estimated_value_minor")
    lo, hi = profile.get("min_value_minor"), profile.get("max_value_minor")
    if v is not None and (lo is not None or hi is not None) and (lo is None or v >= lo) and (hi is None or v <= hi):
        total += VALUE; reasons.append("Estimated value is within your range")
    return {"score": min(total, 100), "excluded": False, "reasons": reasons, "ruleset_version": RULESET}
