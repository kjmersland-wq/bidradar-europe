"""Connector contract. Retry, backoff, rate limiting and cursors are engine-provided, not per connector."""
from __future__ import annotations
from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Any, Iterable
from ..canonical import CanonicalNotice


@dataclass(frozen=True)
class Page:
    items: list[Any]
    next_cursor: str | None


class Connector(ABC):
    source_id: str

    @abstractmethod
    def discover(self, cursor: str | None) -> Page:
        """Return the next page of raw items (or references) after cursor."""

    @abstractmethod
    def parse(self, raw: Any) -> dict:
        """Parse one raw item into source-shaped fields."""

    @abstractmethod
    def normalize(self, parsed: dict, raw_key: str | None = None) -> CanonicalNotice:
        """Map source fields to the canonical model without inventing values."""

    def health(self) -> dict:
        return {"source_id": self.source_id, "ok": True}


def run_page(connector: Connector, cursor: str | None):
    """Returns (valid notices, quarantined [(parsed, problems)], next_cursor)."""
    from ..canonical import validate
    page = connector.discover(cursor)
    ok, bad = [], []
    for raw in page.items:
        try:
            parsed = connector.parse(raw)
            n = connector.normalize(parsed)
        except Exception as e:  # one bad record never stops the run
            bad.append((raw, [f"parse_error: {e}"]))
            continue
        problems = validate(n)
        (bad if problems else ok).append((parsed, problems) if problems else n)
    return ok, bad, page.next_cursor
