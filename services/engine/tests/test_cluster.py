from app.linking.cluster import cluster

BASE = {"country": "NO", "buyer_name": "City of Oslo", "cpv": ["45233141"], "title": "Road maintenance services"}
N = [
    {**BASE, "id": "b", "source_record_id": "2", "published_at": "2026-11-05"},
    {**BASE, "id": "a", "source_record_id": "1", "published_at": "2026-11-01"},
    {**BASE, "id": "z", "source_record_id": "9", "title": "School catering", "cpv": ["55524000"], "published_at": "2026-11-01"},
]


def test_cluster_is_stable_and_order_independent():
    r1, r2 = cluster(N), cluster(list(reversed(N)))
    assert r1 == r2
    assert len(r1["clusters"]) == 1 and r1["clusters"][0]["members"] == ["a", "b"]
    assert "z" not in r1["clusters"][0]["members"]


def test_cluster_id_survives_new_later_member():
    base = cluster(N)["clusters"][0]["cluster_id"]
    more = N + [{**BASE, "id": "c", "source_record_id": "3", "published_at": "2026-11-09"}]
    assert cluster(more)["clusters"][0]["cluster_id"] == base
