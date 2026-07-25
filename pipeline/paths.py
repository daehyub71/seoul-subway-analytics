"""파이프라인 입출력 경로.

원본 CSV는 워크스페이스 공용 디렉토리(`../basic_data/`)에 있으며 읽기 전용이다.
산출 JSON은 `public/data/`에 쓰고 리포에 커밋한다 (PLAN §1.1).
"""

from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = PROJECT_ROOT.parent / "basic_data"
OUTPUT_DIR = PROJECT_ROOT / "public" / "data"

CARD_GLOB = "CARD_SUBWAY_MONTH_*.csv"
COORDS_CANONICAL = "station_coords_canonical.csv"
COORDS_MASTER = "지하철역_GEOM (역사마스터).csv"
COORDS_RAW = "station_coords_raw.csv"


def card_files() -> list[Path]:
    """원본 승하차 CSV 목록을 파일명 순으로 반환한다."""
    return sorted(DATA_DIR.glob(CARD_GLOB))
