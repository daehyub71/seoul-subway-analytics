"""역명·노선명 정규화 (SPEC R2, R4).

원본의 역명에는 병기역명이 괄호로 붙어 있다 (`구의(광진구청)`). 좌표 파일과
표기가 달라 조인이 실패하므로 괄호 이후를 제거해 논리 키로 삼는다.
표기 흔들림(공백)과 개명 이력도 여기서 하나로 모은다 (SPEC Q7).
"""

# 9호선 연장 구간은 2018-12-02에 노선명이 바뀌었다. 동일 노선으로 취급한다.
LINE_ALIASES = {
    "9호선2단계": "9호선(연장)",
    "9호선2~3단계": "9호선(연장)",
}

# 개명·표기 차이로 좌표 조인이 실패하는 역. 괄호·공백 제거 후에 적용한다.
STATION_ALIASES = {
    "인천국제공항": "인천공항1터미널",  # 2018년 2터미널 개장과 함께 개명
    "쌍용동": "쌍용",
}


def normalize_station(name: str) -> str:
    """역명에서 병기역명·공백을 제거하고 개명 이력을 하나로 모은다."""
    base = "".join(name.split("(")[0].split())
    return STATION_ALIASES.get(base, base)


def normalize_line(name: str) -> str:
    """노선명 표기 변경 이력을 하나로 모은다."""
    stripped = name.strip()
    return LINE_ALIASES.get(stripped, stripped)
