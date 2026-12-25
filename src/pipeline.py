from config.settings import (
    CSV_PATH,
    DB_PATH,
    MAX_RETRIES,
    MIN_MAGNITUDE,
    QUARANTINE_DIR,
    RAW_DIR,
    TABLE_NAME,
    TIMEOUT_SECONDS,
    USGS_API_KEY,
    USGS_URL,
)
from src.extract import fetch_usgs_geojson, save_raw_snapshot
from src.load import load_to_csv, load_to_sqlite
from src.transform import clean_and_transform, flatten_and_validate, save_quarantine


def run_pipeline(starttime: str, endtime: str, minmagnitude: float | None = None) -> dict:
    if minmagnitude is None:
        minmagnitude = MIN_MAGNITUDE

    payload = fetch_usgs_geojson(
        url=USGS_URL,
        starttime=starttime,
        endtime=endtime,
        api_key=USGS_API_KEY,
        minmagnitude=minmagnitude,
        timeout=TIMEOUT_SECONDS,
        max_retries=MAX_RETRIES,
    )
    raw_path = save_raw_snapshot(payload, RAW_DIR)

    valid_df, quarantined = flatten_and_validate(payload)
    quarantine_path = save_quarantine(quarantined, QUARANTINE_DIR)

    rows_before_clean = len(valid_df)
    cleaned_df = clean_and_transform(valid_df)
    rows_after_clean = len(cleaned_df)

    loaded_db = load_to_sqlite(cleaned_df, DB_PATH, TABLE_NAME)
    loaded_csv = load_to_csv(cleaned_df, CSV_PATH)

    return {
        "fetched": len(payload.get("features") or []),
        "valid_after_pydantic": len(valid_df),
        "quarantined": len(quarantined),
        "rows_before_clean": rows_before_clean,
        "rows_after_clean": rows_after_clean,
        "loaded_to_db": loaded_db,
        "loaded_to_csv": loaded_csv,
        "raw_snapshot": str(raw_path),
        "quarantine_file": str(quarantine_path) if quarantine_path else None,
        "db_path": str(DB_PATH),
        "csv_path": str(CSV_PATH),
    }
