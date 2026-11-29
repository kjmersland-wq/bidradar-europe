from pathlib import Path
import yaml

STATUSES = {"investigating", "approved", "in_development", "beta", "production", "degraded", "suspended"}
RUNNABLE = {"beta", "production", "in_development"}


def load(path: Path | None = None) -> list[dict]:
    data = yaml.safe_load((path or Path(__file__).with_name("sources.yaml")).read_text())["sources"]
    for s in data:
        if s["status"] not in STATUSES:
            raise ValueError(f"{s['id']}: bad status {s['status']}")
    return data


def due_sources(sources: list[dict]) -> list[dict]:
    """Licence gate: a source never syncs until its licence is reviewed."""
    return [s for s in sources if s["status"] in RUNNABLE and s.get("licence_reviewed")]
