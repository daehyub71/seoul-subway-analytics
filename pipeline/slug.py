"""역명 → ASCII 슬러그 (국어의 로마자 표기법, 글자 단위).

`/station/[id]`를 정적 생성하면 라우트 파라미터가 **파일명이 된다.** 한글 파일명은
macOS(NFD)/Linux(NFC) 정규화 차이로 배포를 깨뜨리므로(워크스페이스 실제 사고)
URL에는 반드시 ASCII 슬러그를 쓴다.

음운 변화는 ㄹ+ㄹ 유음화(`올림픽` → `ollimpik`)만 적용한다. 규칙이 음절 정보만으로
결정되기 때문이다. 합성어에서 일어나는 ㄴ 첨가(`서울역` → 서울력)는 형태소 경계를
알아야 하므로 적용하지 않는다 — 목적이 정확한 표기가 아니라 **안정적이고 충돌하지
않는 식별자**이기 때문이다.
"""

from collections.abc import Iterable

HANGUL_BASE = 0xAC00
HANGUL_LAST = 0xD7A3

INITIALS = [
    "g", "kk", "n", "d", "tt", "r", "m", "b", "pp",
    "s", "ss", "", "j", "jj", "ch", "k", "t", "p", "h",
]
MEDIALS = [
    "a", "ae", "ya", "yae", "eo", "e", "yeo", "ye", "o", "wa", "wae",
    "oe", "yo", "u", "wo", "we", "wi", "yu", "eu", "ui", "i",
]
FINALS = [
    "", "k", "k", "ks", "n", "nj", "nh", "t", "l", "lk", "lm", "lb", "ls",
    "lt", "lp", "lh", "m", "p", "ps", "t", "t", "ng", "t", "t", "k", "t", "p", "h",
]


def _romanize_char(char: str) -> str:
    code = ord(char) - HANGUL_BASE
    initial, rest = divmod(code, 588)
    medial, final = divmod(rest, 28)
    return INITIALS[initial] + MEDIALS[medial] + FINALS[final]


def make_slug(name: str) -> str:
    """역명을 소문자 ASCII 슬러그로 바꾼다."""
    parts: list[str] = []
    for char in name:
        if HANGUL_BASE <= ord(char) <= HANGUL_LAST:
            roman = _romanize_char(char)
            # ㄹ 받침 뒤의 ㄹ 초성은 'll'로 이어 적는다 (유음화)
            if roman.startswith("r") and parts and parts[-1].endswith("l"):
                roman = "l" + roman[1:]
            parts.append(roman)
        elif char.isascii() and char.isalnum():
            parts.append(char.lower())
        else:
            parts.append("-")

    slug = "".join(parts)
    while "--" in slug:
        slug = slug.replace("--", "-")
    return slug.strip("-")


def make_slug_map(names: Iterable[str]) -> dict[str, str]:
    """역명 → 슬러그 사전. 충돌하면 뒤에 번호를 붙인다.

    입력 순서와 무관하게 같은 결과가 나오도록 역명 순으로 처리한다.
    """
    slugs: dict[str, str] = {}
    used: set[str] = set()
    for name in sorted(set(names)):
        base = make_slug(name) or "station"
        slug = base
        suffix = 2
        while slug in used:
            slug = f"{base}-{suffix}"
            suffix += 1
        used.add(slug)
        slugs[name] = slug
    return slugs
