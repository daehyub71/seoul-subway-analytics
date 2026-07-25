"""원본 승하차 CSV 로드 (SPEC R1, R5).

인코딩은 **파일명으로 추론하지 않는다**. CP949 파일이 연간 파일 8개뿐 아니라
`202402`, `202502` 월간 파일에도 섞여 있다 (SPEC §3.3 Q1).
"""

from pathlib import Path

import pandas as pd

from pipeline import paths
from pipeline.normalize import normalize_line, normalize_station

COLUMNS = ["date", "line", "station", "boarding", "alighting", "registered"]
KEEP = ["date", "line", "station", "boarding", "alighting"]


def detect_encoding(path: Path) -> str:
    """UTF-8 디코딩을 시도하고, 실패하면 CP949로 판정한다."""
    try:
        path.read_text(encoding="utf-8")
    except UnicodeDecodeError:
        return "cp949"
    return "utf-8-sig"


def read_card_file(path: Path) -> pd.DataFrame:
    """승하차 CSV 한 개를 읽어 정규화된 데이터프레임으로 반환한다.

    2023년 이후 파일에는 7번째 빈 필드가 있으므로 앞 6개 컬럼만 사용한다.
    """
    df = pd.read_csv(
        path,
        encoding=detect_encoding(path),
        header=None,
        skiprows=1,
        names=COLUMNS,
        usecols=range(len(COLUMNS)),
        dtype=str,
    )
    df["date"] = pd.to_datetime(df["date"], format="%Y%m%d")
    df["line"] = df["line"].map(normalize_line)
    df["station"] = df["station"].map(normalize_station)
    # 2015년 파일은 `"14586.0"` 형태이므로 float를 거쳐 정수로 바꾼다.
    for col in ("boarding", "alighting"):
        df[col] = pd.to_numeric(df[col]).astype("int64")
    return df[KEEP]


def load_card_data(files: list[Path] | None = None) -> pd.DataFrame:
    """원본 CSV 전량(또는 지정한 파일들)을 하나의 데이터프레임으로 읽는다."""
    targets = paths.card_files() if files is None else files
    if not targets:
        raise FileNotFoundError(f"원본 CSV를 찾지 못했다: {paths.DATA_DIR}")
    return pd.concat([read_card_file(p) for p in targets], ignore_index=True)
