"""경로 설정 스모크 테스트."""

from pipeline import paths


def test_paths_data_dir_exists() -> None:
    assert paths.DATA_DIR.is_dir(), f"원본 데이터 디렉토리 없음: {paths.DATA_DIR}"


def test_paths_card_files_found() -> None:
    files = paths.card_files()
    assert len(files) == 50, f"원본 CSV 50개를 기대했으나 {len(files)}개 발견"


def test_paths_coords_files_exist() -> None:
    for name in (paths.COORDS_CANONICAL, paths.COORDS_MASTER):
        assert (paths.DATA_DIR / name).is_file(), f"좌표 파일 없음: {name}"
