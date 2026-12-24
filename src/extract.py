import json
import time
from datetime import datetime, timezone
from pathlib import Path
import requests


def fetch_usgs_geojson(
    url: str,
    starttime: str,
    endtime: str,
    minmagnitude: float = 2.5,
    timeout: int = 30,
    max_retries: int = 3,
) -> dict:
    params = {
        "format": "geojson",
        "starttime": starttime,
        "endtime": endtime,
        "minmagnitude": minmagnitude,
    }

    last_error = None
    for attempt in range(1, max_retries + 1):
        try:
            response = requests.get(url, params=params, timeout=timeout)
            response.raise_for_status()
            return response.json()
        except requests.RequestException as exc:
            last_error = exc
            if attempt < max_retries:
                time.sleep(2 ** (attempt - 1))

    raise RuntimeError(f"USGS API request failed after {max_retries} attempts: {last_error}")


def save_raw_snapshot(payload: dict, raw_dir: Path) -> Path:
    raw_dir.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    out_path = raw_dir / f"usgs_{stamp}.json"
    out_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    return out_path