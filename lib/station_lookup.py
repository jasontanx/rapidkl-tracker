from dataclasses import dataclass
from typing import Optional
import re


@dataclass
class StationLookup:
    by_id: dict
    by_normalized_name: dict

    def get_record(self, station_id: str) -> Optional[dict]:
        return self.by_id.get(station_id)


def _normalize(s: str) -> str:
    return re.sub(r"\s+", " ", s.strip()).lower()


def build_lookup(stations: list[dict]) -> StationLookup:
    by_id = {s["id"]: s for s in stations}
    by_name = {_normalize(s["name"]): s["id"] for s in stations}
    return StationLookup(by_id=by_id, by_normalized_name=by_name)


def canonicalize(source: str, lookup: StationLookup) -> Optional[str]:
    if source in lookup.by_id:
        return source
    return lookup.by_normalized_name.get(_normalize(source))
