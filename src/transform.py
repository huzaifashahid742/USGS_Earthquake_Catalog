import json
from datetime import datetime, timezone
from pathlib import Path
import pandas as pd
from pydantic import ValidationError
from src.models import EarthquakeRecord


def flatten_and_validate(geojson: dict) -> tuple[pd.DataFrame, list[dict]]:
    features = geojson.get("features") or []
    valid_records = []
    quarantined = []

    for feat in features:
        props = feat.get("properties") or {}
        geom = feat.get("geometry") or {}
        coords = geom.get("coordinates") or [None, None, None]

        raw_record = {
            "event_id": feat.get("id"),
            "title": props.get("title"),
            "place": props.get("place"),
            "mag": props.get("mag"),
            "mag_type": props.get("magType"),
            "time_ms": props.get("time"),
            "updated_ms": props.get("updated"),
            "tz": props.get("tz"),
            "tsunami": 0 if props.get("tsunami") is None else props.get("tsunami"),
            "sig": props.get("sig"),
            "alert": props.get("alert"),
            "status": props.get("status"),
            "event_type": props.get("type"),
            "longitude": coords[0] if len(coords) > 0 else None,
            "latitude": coords[1] if len(coords) > 1 else None,
            "depth_km": coords[2] if len(coords) > 2 else None,
        }

        try:
            validated = EarthquakeRecord.model_validate(raw_record)
            valid_records.append(validated.model_dump())
        except ValidationError as exc:
            quarantined.append(
                {
                    "event_id": raw_record.get("event_id"),
                    "raw_record": raw_record,
                    "errors": exc.errors(),
                }
            )

    return pd.DataFrame(valid_records), quarantined


def save_quarantine(quarantined: list[dict], quarantine_dir: Path) -> Path | None:
    if not quarantined:
        return None
    quarantine_dir.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    out_path = quarantine_dir / f"quarantine_{stamp}.json"
    out_path.write_text(json.dumps(quarantined, indent=2, default=str), encoding="utf-8")
    return out_path


def clean_and_transform(df: pd.DataFrame) -> pd.DataFrame:
    if df.empty:
        return df

    df = df.copy()

    # 1. Deduplicate by event_id (keep most recently updated record)
    df["updated_ms"] = pd.to_numeric(df["updated_ms"], errors="coerce")
    df = df.sort_values("updated_ms", ascending=False, na_position="last")
    df = df.drop_duplicates(subset=["event_id"], keep="first")

    # 2. Enforce numeric/string types cleanly
    for col in ["mag", "longitude", "latitude", "depth_km"]:
        df[col] = pd.to_numeric(df[col], errors="coerce")
    df["tsunami"] = pd.to_numeric(df["tsunami"], errors="coerce").fillna(0).astype(int)

    # 3. Convert epoch ms to UTC datetime & extract parts
    dt_utc = pd.to_datetime(df["time_ms"], unit="ms", utc=True, errors="coerce")
    df = df[dt_utc.notna()].copy()
    dt_utc = pd.to_datetime(df["time_ms"], unit="ms", utc=True)

    df["event_time_utc"] = dt_utc
    df["year"] = dt_utc.dt.year.astype(int)
    df["month"] = dt_utc.dt.month.astype(int)
    df["day"] = dt_utc.dt.day.astype(int)
    df["hour_utc"] = dt_utc.dt.hour.astype(int)
    df["day_of_week"] = dt_utc.dt.day_name()

    # 4. Analytical features
    df["depth_category"] = pd.cut(
        df["depth_km"],
        bins=[-100.0, 70.0, 300.0, 1000.0],
        labels=["shallow", "intermediate", "deep"],
    ).astype(str)

    df["mag_category"] = pd.cut(
        df["mag"],
        bins=[-5.0, 2.9, 4.9, 5.9, 6.9, 12.0],
        labels=["micro_minor", "light", "moderate", "strong", "major"],
    ).astype(str)

    df["mag_is_missing"] = df["mag"].isna()
    df["depth_is_negative"] = df["depth_km"] < 0
    df["region"] = df["place"].fillna("Unknown").apply(lambda s: s.split(",")[-1].strip())

    return df.sort_values("event_time_utc", ascending=False).reset_index(drop=True)