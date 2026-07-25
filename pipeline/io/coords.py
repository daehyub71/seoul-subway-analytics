"""역 좌표 로드와 조인 (SPEC R6).

`station_coords_canonical.csv`를 우선 쓰고, 없는 역은 역사마스터로 보완한다.
그래도 못 찾은 역은 **경고와 함께 목록을 남긴다** — 조용한 누락을 금지한다 (F6.4).
"""

import csv
import logging
from collections.abc import Iterable
from dataclasses import dataclass

from pipeline import paths
from pipeline.normalize import normalize_station

logger = logging.getLogger(__name__)

Coord = tuple[float, float]


@dataclass(frozen=True)
class CoordJoin:
    """좌표 조인 결과."""

    found: dict[str, Coord]
    missing: list[str]


def load_coords() -> dict[str, Coord]:
    """정규화된 역명을 키로 하는 좌표 사전을 만든다.

    먼저 등록된 좌표를 우선하므로 canonical → 역사마스터 순으로 읽는다.
    """
    coords: dict[str, Coord] = {}

    canonical = paths.DATA_DIR / paths.COORDS_CANONICAL
    with canonical.open(encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            coords.setdefault(
                normalize_station(row["station"]),
                (float(row["lat"]), float(row["lng"])),
            )

    master = paths.DATA_DIR / paths.COORDS_MASTER
    with master.open(encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            coords.setdefault(
                normalize_station(row["역한글명칭"]),
                (float(row["환승역Y좌표"]), float(row["환승역X좌표"])),
            )

    # 당고개처럼 앞의 두 파일에는 없고 raw에만 있는 역이 있다 (SPEC Q8).
    # raw에는 좌표가 비어 있는 행이 30개 있으므로 건너뛴다.
    raw = paths.DATA_DIR / paths.COORDS_RAW
    with raw.open(encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            if not row["lat"] or not row["lng"]:
                continue
            coords.setdefault(
                normalize_station(row["name"]),
                (float(row["lat"]), float(row["lng"])),
            )

    return coords


def join_coords(stations: Iterable[str]) -> CoordJoin:
    """역명 목록에 좌표를 붙이고 미매칭 역을 보고한다."""
    coords = load_coords()
    found: dict[str, Coord] = {}
    missing: list[str] = []

    for station in dict.fromkeys(stations):
        point = coords.get(station)
        if point is None:
            missing.append(station)
        else:
            found[station] = point

    if missing:
        logger.warning("좌표 미매칭 %d개 역: %s", len(missing), ", ".join(missing))

    return CoordJoin(found=found, missing=missing)
