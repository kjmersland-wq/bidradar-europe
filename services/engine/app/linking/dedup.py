"""Deterministic deduplication. Same inputs + same RULESET -> same decisions."""
from __future__ import annotations
import re
from dataclasses import dataclass
from datetime import date
from difflib import SequenceMatcher
from ..canonical import CanonicalNotice

RULESET = "link-2026.2"
UPPER, LOWER = 0.85, 0.60   # auto-link / review thresholds
EXACT_BONUS = 0.20   # identical normalised title + buyer + overlapping CPV, published within WINDOW_DAYS
WINDOW_DAYS = 90
W = {"buyer": 0.30, "ref": 0.25, "cpv": 0.15, "date": 0.10, "value": 0.05, "title": 0.15}


def norm(s: str | None) -> str:
    return re.sub(r"[^a-z0-9]+", " ", (s or "").lower()).strip()


@dataclass(frozen=True)
class Decision:
    a: str
    b: str
    score: float
    band: str          # link | review | separate
    evidence: tuple
    ruleset: str = RULESET


def _blocks(n: CanonicalNotice) -> tuple:
    return (n.country, norm(n.buyer_id or n.buyer_name), tuple(sorted({c[:2] for c in n.cpv})))


def score(a: CanonicalNotice, b: CanonicalNotice) -> tuple[float, tuple]:
    ev, s = [], 0.0
    if a.procedure_id and a.procedure_id == b.procedure_id:
        return 1.0, ("shared procedure id",)
    if norm(a.buyer_name) and norm(a.buyer_name) == norm(b.buyer_name):
        s += W["buyer"]; ev.append("buyer")
    if a.cpv and b.cpv:
        j = len(set(a.cpv) & set(b.cpv)) / len(set(a.cpv) | set(b.cpv))
        if j: s += W["cpv"] * j; ev.append(f"cpv {j:.2f}")
    close = False
    if a.published_at and b.published_at:
        try:
            close = abs((date.fromisoformat(a.published_at[:10]) - date.fromisoformat(b.published_at[:10])).days) <= WINDOW_DAYS
        except ValueError:
            close = False
        if close:
            s += W["date"]; ev.append("date window")
    if a.estimated_value_minor and b.estimated_value_minor:
        r = min(a.estimated_value_minor, b.estimated_value_minor) / max(a.estimated_value_minor, b.estimated_value_minor)
        if r > 0.9: s += W["value"]; ev.append("value")
    t = SequenceMatcher(None, norm(a.title), norm(b.title)).ratio()
    s += W["title"] * t; ev.append(f"title {t:.2f}")
    if (close and norm(a.title) and norm(a.title) == norm(b.title) and norm(a.buyer_name) == norm(b.buyer_name)
            and a.cpv and set(a.cpv) & set(b.cpv)):
        s += EXACT_BONUS; ev.append("exact title, buyer and CPV")
    # reference equality carries its own weight
    if a.source_record_id and a.source_record_id == b.source_record_id:
        s += W["ref"]; ev.append("reference")
    return round(min(s, 1.0), 4), tuple(ev)


def link(notices: list[CanonicalNotice]) -> list[Decision]:
    """Compare only within blocks. Output order is fixed (sorted by ids)."""
    groups: dict = {}
    for n in sorted(notices, key=lambda x: (x.source_id, x.source_record_id)):
        groups.setdefault(_blocks(n)[:2], []).append(n)
    out = []
    for g in groups.values():
        for i, a in enumerate(g):
            for b in g[i + 1:]:
                s, ev = score(a, b)
                band = "link" if s >= UPPER else "review" if s >= LOWER else "separate"
                out.append(Decision(f"{a.source_id}:{a.source_record_id}", f"{b.source_id}:{b.source_record_id}", s, band, ev))
    return out
