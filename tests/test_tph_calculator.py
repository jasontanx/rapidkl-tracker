from lib.tph_calculator import expand_frequency_window, departures_per_hour, time_to_seconds


def test_time_to_seconds_handles_24h_overflow():
    assert time_to_seconds("06:00:00") == 21600
    assert time_to_seconds("25:30:00") == 25 * 3600 + 30 * 60  # GTFS allows >24h


def test_expand_frequency_window_basic():
    # 06:00 to 06:30, headway 600s = 4 departures (0, 600, 1200, 1800)
    deps = expand_frequency_window(start=21600, end=23400, headway=600)
    assert deps == [21600, 22200, 22800, 23400]


def test_expand_frequency_window_excludes_end_when_not_aligned():
    deps = expand_frequency_window(start=21600, end=23700, headway=600)
    assert deps == [21600, 22200, 22800, 23400]


def test_departures_per_hour_buckets_correctly():
    # 5 departures in hour 6, 2 in hour 7
    deps = [21600, 22200, 22800, 23400, 24000, 25200, 27000]
    buckets = departures_per_hour(deps)
    assert buckets[6] == 5
    assert buckets[7] == 2
    assert buckets.get(8, 0) == 0


def test_departures_per_hour_modulo_24():
    # 25:30:00 should bucket as hour 1 (next day)
    deps = [25 * 3600 + 30 * 60]
    buckets = departures_per_hour(deps)
    assert buckets[1] == 1
