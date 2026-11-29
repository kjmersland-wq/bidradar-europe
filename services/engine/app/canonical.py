"""Canonical notice model. Every field may be None: missing source data is never invented."""
from __future__ import annotations
import hashlib, json
from dataclasses import dataclass, field, asdict
from typing import Optional

NOTICE_TYPES = ("prior_information", "contract_notice", "correction", "change", "award", "modification")


@dataclass(frozen=True)
class CanonicalNotice:
    source_id: str
    source_record_id: str
    notice_type: Optional[str] = None
    procedure_id: Optional[str] = None
    lot_id: Optional[str] = None
    country: Optional[str] = None
    region_nuts: tuple = ()
    buyer_name: Optional[str] = None
    buyer_id: Optional[str] = None
    title: Optional[str] = None
    description: Optional[str] = None
    language: Optional[str] = None
    cpv: tuple = ()
    contract_type: Optional[str] = None
    procedure_type: Optional[str] = None
    estimated_value_minor: Optional[int] = None  # integer minor units
    currency: Optional[str] = None
    awarded_supplier: Optional[str] = None
    awarded_value_minor: Optional[int] = None
    published_at: Optional[str] = None   # ISO 8601 UTC
    deadline_at: Optional[str] = None
    award_date: Optional[str] = None
    source_url: Optional[str] = None
    licence: Optional[str] = None
    raw_key: Optional[str] = None

    def content_hash(self) -> str:
        data = json.dumps(asdict(self), sort_keys=True, ensure_ascii=False, default=list)
        return hashlib.sha256(data.encode()).hexdigest()


def validate(n: CanonicalNotice) -> list[str]:
    """Return a list of problems; non-empty means quarantine."""
    p = []
    if not n.source_id or not n.source_record_id:
        p.append("missing source identity")
    if n.notice_type is not None and n.notice_type not in NOTICE_TYPES:
        p.append(f"unknown notice_type {n.notice_type}")
    if n.country is not None and len(n.country) != 2:
        p.append("country must be ISO 3166 alpha-2")
    if n.currency is not None and len(n.currency) != 3:
        p.append("currency must be ISO 4217")
    return p
