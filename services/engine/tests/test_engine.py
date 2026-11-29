import json
from pathlib import Path
from app.connectors.base import Connector, Page, run_page
from app.connectors.eu_ted.connector import TedConnector
from app.canonical import CanonicalNotice
from app.linking.dedup import link
from app.registry.loader import load, due_sources

FIX = json.loads((Path(__file__).parent / "fixtures/ted_sample.json").read_text())


class Fake(TedConnector):
    def __init__(self): pass
    def discover(self, cursor): return Page(FIX["notices"], None)


def test_ted_normalize_and_quarantine():
    ok, bad, nxt = run_page(Fake(), None)
    assert len(ok) == 1 and len(bad) == 1 and nxt is None
    n = ok[0]
    assert n.country == "NO" and n.buyer_name == "City of Oslo" and n.currency is None


def test_hash_is_stable():
    ok, _, _ = run_page(Fake(), None)
    assert ok[0].content_hash() == run_page(Fake(), None)[0][0].content_hash()


def test_linking_deterministic_and_bands():
    a = CanonicalNotice("s1", "1", buyer_name="City of Oslo", title="Road maintenance services", cpv=("45233141",), published_at="2026-01-01", procedure_id="P1")
    b = CanonicalNotice("s2", "9", buyer_name="City of Oslo", title="Road maintenance services", cpv=("45233141",), published_at="2026-01-05", procedure_id="P1")
    c = CanonicalNotice("s2", "10", buyer_name="City of Oslo", title="School catering", cpv=("55524000",), published_at="2026-01-05")
    r1, r2 = link([a, b, c]), link([c, b, a])
    assert r1 == r2
    bands = {(d.a, d.b): d.band for d in r1}
    assert bands[("s1:1", "s2:9")] == "link" and bands[("s1:1", "s2:10")] == "separate"


def test_licence_gate():
    assert due_sources(load()) == []


def test_ted_award_supplier_only_for_award_notices():
    c = TedConnector.__new__(TedConnector)
    award = c.normalize({"publication-number": "5-2026", "notice-type": "can-standard", "organisation-name-tenderer": {"eng": ["Acme AS"]}})
    cn = c.normalize({"publication-number": "6-2026", "notice-type": "cn-standard", "organisation-name-tenderer": {"eng": ["Acme AS"]}})
    assert award.awarded_supplier == "Acme AS" and cn.awarded_supplier is None
