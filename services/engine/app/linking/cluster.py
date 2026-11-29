"""Turn link decisions into stable clusters. Deterministic: same notices + ruleset -> same clusters and ids."""
from __future__ import annotations
import hashlib
from ..canonical import CanonicalNotice
from .dedup import link, RULESET

_FIELDS = set(CanonicalNotice.__dataclass_fields__)


def _to_notice(d: dict) -> CanonicalNotice:
    k = {f: d.get(f) for f in _FIELDS if f in d}
    k["cpv"] = tuple(d.get("cpv") or ())
    k["region_nuts"] = ()
    k["source_id"] = d.get("id", "")          # unique key inside this request
    k["source_record_id"] = d.get("source_record_id") or d.get("id", "")
    return CanonicalNotice(**k)


def cluster(notices: list[dict]) -> dict:
    by_key = {}
    items = []
    for d in notices:
        n = _to_notice(d)
        by_key[f"{n.source_id}:{n.source_record_id}"] = d
        items.append(n)
    parent = {k: k for k in by_key}

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]; x = parent[x]
        return x

    decisions = link(items)
    review = []
    for dc in decisions:
        if dc.band == "link":
            ra, rb = find(dc.a), find(dc.b)
            if ra != rb:
                parent[max(ra, rb)] = min(ra, rb)
        elif dc.band == "review":
            review.append(dc)
    groups: dict[str, list[str]] = {}
    for k in sorted(by_key):
        groups.setdefault(find(k), []).append(k)
    clusters = []
    for members in groups.values():
        if len(members) < 2:
            continue
        # stable id: derived from the earliest member (published_at, then id)
        first = min(members, key=lambda k: (by_key[k].get("published_at") or "9999", by_key[k]["id"]))
        cid = "c_" + hashlib.sha256(by_key[first]["id"].encode()).hexdigest()[:20]
        clusters.append({"cluster_id": cid, "members": [by_key[k]["id"] for k in sorted(members)]})
    clusters.sort(key=lambda c: c["cluster_id"])
    return {"ruleset_version": RULESET, "clusters": clusters,
            "review": [{"a": by_key[d.a]["id"], "b": by_key[d.b]["id"], "score": d.score, "evidence": list(d.evidence)} for d in review]}
