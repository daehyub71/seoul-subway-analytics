"""개통 사건 정의 (SPEC §2.4, F3.7).

각 사건은 자기 분석 구간과 신설역·환승 접점역 목록을 갖는다. 구간은 사건마다
다르게 잡아야 한다 — 우이신설선은 코로나 이전에서 끊어야 하고, 신림선은
코로나 회복기 한가운데 개통했다.

**서해선은 제외했다.** 이 데이터에 잡히는 구간이 3개 역뿐이고 순수 신설역은
원종 1개여서, 잠식 효과를 측정할 처치 강도가 없다 (U4 재확정, 2026-07-25).
"""

import datetime as dt
from dataclasses import dataclass


@dataclass(frozen=True)
class EventSpec:
    """하나의 개통 사건."""

    key: str
    line: str
    opening: dt.date
    window_start: dt.date
    window_end: dt.date
    """사후로 세는 첫 달 (YYYY-MM). 개통일이 월말이면 그 달은 사전으로 둔다."""
    post_from: str
    new_stations: tuple[str, ...]
    transfer_stations: tuple[str, ...]
    caveats: tuple[str, ...]


UISINSEOL = EventSpec(
    key="uisinseol",
    line="우이신설선",
    opening=dt.date(2017, 9, 2),
    window_start=dt.date(2015, 1, 1),
    window_end=dt.date(2019, 12, 31),
    post_from="2017-09",
    new_stations=(
        "북한산우이", "솔밭공원", "4.19민주묘지", "가오리", "화계",
        "삼양", "삼양사거리", "솔샘", "북한산보국문", "정릉",
    ),
    transfer_stations=("성신여대입구", "보문", "신설동"),
    caveats=(
        "처치군이 3개 역뿐이라 통계적 검정력이 제한적이다.",
        "병행추세 가정이 기각된다 — 처치군은 개통 전부터 대조군 대비 완만히 하락하고 있었다.",
        "추정치가 반경 설정에 민감하다. 기본 추정과 추세 보정 추정을 함께 봐야 한다.",
        "이 결론은 우이신설선 사례에 한정되며 다른 노선으로 일반화할 수 없다.",
    ),
)

SILLIM = EventSpec(
    key="sillim",
    line="신림선",
    opening=dt.date(2022, 5, 28),
    # 코로나 충격기(2020~)를 피해 회복 국면만 쓴다. 사전 16개월 / 사후 23개월.
    window_start=dt.date(2021, 1, 1),
    window_end=dt.date(2024, 4, 30),
    post_from="2022-06",
    new_stations=(
        "관악산", "서울대벤처타운", "서원", "서울지방병무청",
        "당곡", "보라매공원", "보라매병원",
    ),
    transfer_stations=("샛강", "대방", "보라매", "신림"),
    caveats=(
        "코로나 회복 국면에 개통해 사전·사후 모두 회복 추세가 섞여 있다.",
        "사전기간이 16개월로 짧아 병행추세 검정의 검정력이 낮다.",
        "보조 사례다. 주 분석은 우이신설선이며, 두 사례가 같은 방향을 가리키는지 보는 용도다.",
    ),
)

EVENTS = (UISINSEOL, SILLIM)
