"""EU TED connector (wave 0). Uses the public TED Search API v3 (anonymous).
Verified from TED docs (Phase 0): endpoint, anonymous access, body parameters (query, fields, page, limit,
scope, paginationMode, iterationNextToken) and scroll limits. Field names publication-number, publication-date,
buyer-name, buyer-country are documented. NOT yet verified against a live response: notice-type, notice-title,
classification-cpv, deadline-receipt-tender-date-lot, links, and the response keys. See docs/sources/eu_ted.md."""
from __future__ import annotations
from datetime import date, timedelta
import httpx
from ..base import Connector, Page
from ...canonical import CanonicalNotice

SEARCH_URL = "https://api.ted.europa.eu/v3/notices/search"
FIELDS = ["publication-number", "notice-type", "notice-title", "buyer-name", "buyer-country",
          "classification-cpv", "publication-date", "deadline-receipt-tender-date-lot", "organisation-name-tenderer", "links"]


def _first(v):
    if isinstance(v, dict):
        return next(iter(v.values()), [None])[0] if v else None
    if isinstance(v, list):
        return v[0] if v else None
    return v


class TedConnector(Connector):
    source_id = "eu_ted"

    def __init__(self, client: httpx.Client | None = None, page_size: int = 100, days_back: int = 7):
        self.days_back = days_back
        self.client, self.page_size = client or httpx.Client(timeout=30, headers={"User-Agent": "BidRadarEurope/0.1 (+https://www.bidradar-europe.com)"}), page_size

    def discover(self, cursor: str | None) -> Page:
        # Documented limits (scroll mode): <=250 notices/page and <=10,000 fields/page.
        limit = min(self.page_size, 250, 10_000 // len(FIELDS))
        since = (date.today() - timedelta(days=self.days_back)).strftime("%Y%m%d")
        body = {"query": f"publication-date>={since}", "fields": FIELDS, "limit": limit,
                "scope": "ACTIVE", "paginationMode": "ITERATION"}
        if cursor:
            body["iterationNextToken"] = cursor
        r = self.client.post(SEARCH_URL, json=body)
        r.raise_for_status()
        data = r.json()
        return Page(items=data.get("notices", []), next_cursor=data.get("iterationNextToken"))

    def parse(self, raw: dict) -> dict:
        return raw

    def normalize(self, p: dict, raw_key: str | None = None) -> CanonicalNotice:
        links = p.get("links") or {}
        url = None
        if isinstance(links, dict):
            html = links.get("html") or {}
            url = next(iter(html.values()), None) if isinstance(html, dict) else None
        ntype = {"cn-standard": "contract_notice", "can-standard": "award", "pin-only": "prior_information"}.get(p.get("notice-type"))
        return CanonicalNotice(
            source_id=self.source_id, source_record_id=str(p.get("publication-number") or ""),
            notice_type=ntype, country=(_first(p.get("buyer-country")) or "")[:2].upper() or None,
            buyer_name=_first(p.get("buyer-name")), title=_first(p.get("notice-title")),
            cpv=tuple(p.get("classification-cpv") or ()), published_at=p.get("publication-date"),
            deadline_at=_first(p.get("deadline-receipt-tender-date-lot")),
            awarded_supplier=_first(p.get("organisation-name-tenderer")) if ntype == "award" else None, source_url=url,
            licence="EU open data (verify in Phase 0)", raw_key=raw_key)
