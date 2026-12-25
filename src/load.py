from pathlib import Path

import pandas as pd
from sqlalchemy import create_engine, text


def load_to_sqlite(df: pd.DataFrame, db_path: Path, table_name: str = "earthquakes") -> int:
    """Idempotent upsert: delete existing event_ids then insert. Reruns add no duplicates."""
    db_path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(f"sqlite:///{db_path}")

    create_sql = f"""
    CREATE TABLE IF NOT EXISTS {table_name} (
        event_id TEXT PRIMARY KEY,
        title TEXT,
        place TEXT,
        region TEXT,
        mag REAL,
        mag_type TEXT,
        time_ms INTEGER,
        updated_ms REAL,
        tz REAL,
        tsunami INTEGER,
        sig REAL,
        alert TEXT,
        status TEXT,
        event_type TEXT,
        longitude REAL,
        latitude REAL,
        depth_km REAL,
        event_time_utc TEXT,
        year INTEGER,
        month INTEGER,
        day INTEGER,
        hour_utc INTEGER,
        day_of_week TEXT,
        depth_category TEXT,
        mag_category TEXT,
        mag_is_missing BOOLEAN,
        depth_is_negative BOOLEAN
    )
    """

    with engine.begin() as conn:
        conn.execute(text(create_sql))

        if df.empty:
            return 0

        event_ids = df["event_id"].dropna().unique().tolist()
        placeholders = ", ".join(f":id_{i}" for i in range(len(event_ids)))
        params = {f"id_{i}": eid for i, eid in enumerate(event_ids)}
        conn.execute(
            text(f"DELETE FROM {table_name} WHERE event_id IN ({placeholders})"),
            params,
        )

        export_df = df.copy()
        if pd.api.types.is_datetime64_any_dtype(export_df["event_time_utc"]):
            export_df["event_time_utc"] = export_df["event_time_utc"].dt.strftime(
                "%Y-%m-%d %H:%M:%S%z"
            )
        export_df.to_sql(table_name, conn, if_exists="append", index=False)

    return len(export_df)


def load_to_csv(df: pd.DataFrame, csv_path: Path) -> int:
    """Write a full snapshot with index=False. Merge on event_id so a rerun adds no duplicates."""
    csv_path.parent.mkdir(parents=True, exist_ok=True)
    export_df = df.copy()
    if "event_time_utc" in export_df.columns and pd.api.types.is_datetime64_any_dtype(
        export_df["event_time_utc"]
    ):
        export_df["event_time_utc"] = export_df["event_time_utc"].dt.strftime(
            "%Y-%m-%d %H:%M:%S%z"
        )

    if csv_path.exists() and csv_path.stat().st_size > 0:
        existing = pd.read_csv(csv_path)
        combined = pd.concat([existing, export_df], ignore_index=True)
    else:
        combined = export_df

    if "updated_ms" in combined.columns:
        combined = combined.sort_values("updated_ms", ascending=False, na_position="last")
    combined = combined.drop_duplicates(subset=["event_id"], keep="first")
    combined.to_csv(csv_path, index=False)
    return len(combined)
