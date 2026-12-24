from config.settings import (
    DB_PATH,
    MAX_RETRIES,
    QUARANTINE_DIR,
    RAW_DIR,
    TABLE_NAME,
    TIMEOUT_SECONDS,
    USGS_URL,
)
from src.extract import fetch_usgs_geojson, save_raw_snapshot
from src.load import load_to_sqlite
from src.transform import clean_and_transform, flatten_and_validate, save_quarantine


def run_pipeline(starttime: str, endtime: str, minmagnitude: float = 2.5) -> dict:
    payload = fetch_usgs_geojson(
        url=USGS_URL,
        starttime=starttime,
        endtime=endtime,
        minmagnitude=minmagnitude,
        timeout=TIMEOUT_SECONDS,
        max_retries=MAX_RETRIES,
    )
    raw_path = save_raw_snapshot(payload, RAW_DIR)

    valid_df, quarantined = flatten_and_validate(payload)
    quarantine_path = save_quarantine(quarantined, QUARANTINE_DIR)

    cleaned_df = clean_and_transform(valid_df)
    loaded_count = load_to_sqlite(cleaned_df, DB_PATH, TABLE_NAME)

    return {
        "fetched": len(payload.get("features") or []),
        "valid_after_pydantic": len(valid_df),
        "quarantined": len(quarantined),
        "loaded_to_db": loaded_count,
        "raw_snapshot": str(raw_path),
        "quarantine_file": str(quarantine_path) if quarantine_path else None,
        "db_path": str(DB_PATH),
    }