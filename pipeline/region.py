"""권역 필터 (SPEC R9).

분석 모집단은 수도권(서울·경기·인천)이다. 원본은 "서울시" 데이터이지만
장항선·경부선·경춘선을 통해 충남·강원 역이 섞여 있다.

**좌표 경계상자로 자동 판정하지 않는다.** bbox로 자르면 여주(65.6km)·연천(60.0km)
같은 경기 소재 역이 함께 잘린다. 실제 거리 분포에서 경계가 뚜렷하게 갈리므로
(경부선 성환 73.5km/충남 ↔ 평택 64.7km/경기, 경춘선 굴봉산 59.0km/강원 ↔
가평 54.4km/경기) 시·도 기준으로 명시한 목록을 쓴다.
"""

import pandas as pd

# 충남 — 경부선 천안 이남 + 장항선 전 구간
CHUNGNAM = {
    "천안",
    "두정",
    "직산",
    "성환",
    "봉명",
    "쌍용",
    "아산",
    "탕정",
    "배방",
    "온양온천",
    "신창",
}

# 강원 — 경춘선 굴봉산 이동(以東)
GANGWON = {
    "굴봉산",
    "백양리",
    "강촌",
    "김유정",
    "남춘천",
    "춘천",
}

NON_METRO_STATIONS = frozenset(CHUNGNAM | GANGWON)


def filter_metro(daily: pd.DataFrame) -> pd.DataFrame:
    """수도권 밖 역을 제외한다."""
    return daily[~daily["station"].isin(NON_METRO_STATIONS)].reset_index(drop=True)
