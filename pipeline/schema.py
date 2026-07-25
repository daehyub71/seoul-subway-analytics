"""산출 JSON 스키마 정의와 검증 (F6.5).

외부 스키마 라이브러리를 쓰지 않는다 — 검사할 구조가 단순하고, 의존성을 늘리지
않는다는 원칙(워크스페이스 규칙)을 따른다.
"""

from typing import Any

SCHEMA_VERSION = 1

STATION_FIELDS = {
    "id": str,
    "name": str,
    "lines": list,
    "type": str,
}
# 결측이 허용되는 필드 (좌표가 없는 역, 비교 기간이 없는 역)
STATION_NULLABLE = ["lat", "lng", "sat", "sun", "mon", "fri", "weekday_avg", "recovery", "inflow"]

SHIFT_FIELDS = ["id", "name", "d_mon", "d_fri", "d_sat", "d_sun"]


class SchemaError(ValueError):
    """산출 JSON이 계약을 어겼을 때."""


def _require(condition: bool, message: str) -> None:
    if not condition:
        raise SchemaError(message)


def _rows_of(payload: dict[str, Any], key: str) -> list[dict[str, Any]]:
    rows = payload.get(key)
    if not isinstance(rows, list) or not rows:
        raise SchemaError(f"{key}가 비어 있다")
    return rows


def validate_stations(payload: dict[str, Any]) -> None:
    _require(payload.get("schema_version") == SCHEMA_VERSION, "schema_version 불일치")
    rows = _rows_of(payload, "stations")

    seen: set[str] = set()
    for row in rows:
        for field, kind in STATION_FIELDS.items():
            _require(field in row, f"필수 필드 누락: {field}")
            _require(isinstance(row[field], kind), f"{field} 타입 오류: {row[field]!r}")
        for field in STATION_NULLABLE:
            _require(field in row, f"필수 필드 누락: {field}")
            _require(
                row[field] is None or isinstance(row[field], int | float),
                f"{field}는 수치 또는 null이어야 한다: {row[field]!r}",
            )
        _require(row["id"].isascii(), f"슬러그가 ASCII가 아니다: {row['id']}")
        _require(row["id"] not in seen, f"슬러그 중복: {row['id']}")
        seen.add(row["id"])


def validate_series(payload: dict[str, Any], axis: str, stride: int = 1) -> None:
    """`station_monthly` / `station_dow`처럼 축 + 계열 구조인 파일.

    `stride`는 축 한 칸이 차지하는 값의 개수다 (요일 프로파일은 연도당 7개).
    """
    _require(payload.get("schema_version") == SCHEMA_VERSION, "schema_version 불일치")
    labels = payload.get(axis)
    series = payload.get("series")
    if not isinstance(labels, list) or not labels:
        raise SchemaError(f"{axis}가 비어 있다")
    if not isinstance(series, dict) or not series:
        raise SchemaError("series가 비어 있다")

    width = len(labels) * stride
    for station_id, values in series.items():
        _require(station_id.isascii(), f"슬러그가 ASCII가 아니다: {station_id}")
        _require(len(values) == width, f"{station_id}의 길이가 {axis}와 다르다")


def validate_shift(payload: dict[str, Any]) -> None:
    _require(payload.get("schema_version") == SCHEMA_VERSION, "schema_version 불일치")
    for row in _rows_of(payload, "stations"):
        for field in SHIFT_FIELDS:
            _require(field in row, f"필수 필드 누락: {field}")


def validate_did(payload: dict[str, Any]) -> None:
    _require(payload.get("schema_version") == SCHEMA_VERSION, "schema_version 불일치")
    for field in ("event", "groups", "estimates", "parallel_trend", "event_study", "caveats"):
        _require(field in payload, f"필수 필드 누락: {field}")

    estimates = payload["estimates"]
    for key in ("primary", "trend_adjusted", "transfer"):
        _require(key in estimates, f"추정치 누락: {key}")
        _require("effect_pct" in estimates[key], f"{key}에 effect_pct가 없다")

    _require(bool(payload["caveats"]), "한계 문구가 비어 있다")
    _require(len(payload["event_study"]) > 0, "이벤트 스터디가 비어 있다")


def validate_meta(payload: dict[str, Any]) -> None:
    _require(payload.get("schema_version") == SCHEMA_VERSION, "schema_version 불일치")
    for field in ("period", "counts", "excluded", "source"):
        _require(field in payload, f"필수 필드 누락: {field}")
