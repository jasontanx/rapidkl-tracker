from collections import defaultdict


def time_to_seconds(t: str) -> int:
    """Parse GTFS HH:MM:SS time (which may exceed 24:00:00) into seconds since service start."""
    h, m, s = t.split(":")
    return int(h) * 3600 + int(m) * 60 + int(s)


def expand_frequency_window(start: int, end: int, headway: int) -> list[int]:
    """Return all departure seconds for one frequency row [start, end] inclusive at headway."""
    out = []
    t = start
    while t <= end:
        out.append(t)
        t += headway
    return out


def departures_per_hour(departure_seconds: list[int]) -> dict[int, int]:
    """Bucket departure seconds into per-hour counts (hour 0..23, modulo 24)."""
    buckets: dict[int, int] = defaultdict(int)
    for s in departure_seconds:
        hour = (s // 3600) % 24
        buckets[hour] += 1
    return dict(buckets)
