"""EU TED connector (wave 0). Uses the public TED Search API v3 (anonymous).
NOTE: field names below follow the TED v3 documentation as understood at design time and
must be verified against live responses in Phase 0 before this source leaves 'In development'."""
from __future__ import annotations
import httpx
from ..base import Connector, Page
from ...canonical import CanonicalNotice

SEARCH_URL = "https://api.ted.europa.eu/v3/notices/search"
FIELDS = ["publication-number", "notice-type", "notice-title", "buyer-name", "buyer-country",
          "classification-cpv", "publication-date", "deadline-receipt-tender-date-lot", "links"]


def _first(v):
    if isinstance(v, dict):
        return next(iter(v.values()), [None])[0] if v else None
    if isinstance(v, list):
        return v[0] if v else None
    return v


class TedConnector(Connector):
    source_id = "eu_ted"

    def __init__(self, client: httpx.Client | None = None, page_size: int = 100):
        self.client, self.page_size = client or httpx.Client(timeout=30, headers={"User-Agent": "BidRadarEurope/0.1 (+https://www.bidradar-europe.com)"}), page_size

    def discover(self, cursor: str | None) -> Page:
        body = {"query": "publication-date>=today(-7)", "fields": FIELDS, "limit": self.page_size,
                "paginationMode": "ITERATION"}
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
            deadline_at=_first(p.get("deadline-receipt-tender-date-lot")), source_url=url,
            licence="EU open data (verify in Phase 0)", raw_key=raw_key)
