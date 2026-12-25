import json
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

import requests

USGS_MAX_EVENTS = 20_000


def _parse_day(value: str) -> datetime:
    return datetime.strptime(value[:10], "%Y-%m-%d").replace(tzinfo=timezone.utc)


def _fmt(dt: datetime) -> str:
    return dt.strftime("%Y-%m-%d")


def _one_request(
    url: str,
    params: dict,
    headers: dict,
    timeout: int,
    max_retries: int,
    verbose: bool,
) -> requests.Response:
    last_error = None
    for attempt in range(1, max_retries + 1):
        try:
            response = requests.get(url, params=params, headers=headers, timeout=timeout)
            if verbose:
                print("Endpoint:", url)
                print("Query parameters:", params)
                print("HTTP status code:", response.status_code)
            if response.status_code == 429:
                raise requests.RequestException("429 Too Many Requests")
            if response.status_code >= 500:
                raise requests.RequestException(f"{response.status_code} server error")
            return response
        except requests.RequestException as exc:
            last_error = exc
            if attempt < max_retries:
                time.sleep(2 ** (attempt - 1))
    raise RuntimeError(f"USGS API request failed after {max_retries} attempts: {last_error}")


def _fetch_window(
    url: str,
    start: datetime,
    end: datetime,
    api_key: str,
    minmagnitude: float,
    timeout: int,
    max_retries: int,
    verbose: bool,
) -> dict:
    """Fetch one time window. If USGS says the result is too large, split the window."""
    params = {
        "format": "geojson",
        "starttime": _fmt(start),
        "endtime": _fmt(end),
        "minmagnitude": minmagnitude,
        "orderby": "time",
        "limit": USGS_MAX_EVENTS,
    }
    headers = {
        "User-Agent": f"EarthquakeCatalogETL/1.0 ({api_key})",
        "Accept": "application/json",
    }
    response = _one_request(url, params, headers, timeout, max_retries, verbose)

    if response.status_code == 400:
        body = response.text[:400]
        too_big = "exceed" in body.lower() or "20000" in body or "20,000" in body
        span_days = (end - start).days
        if too_big and span_days >= 1:
            mid = start + (end - start) / 2
            if verbose:
                print("Window too large; splitting at", _fmt(mid))
            left = _fetch_window(
                url, start, mid, api_key, minmagnitude, timeout, max_retries, verbose
            )
            right = _fetch_window(
                url, mid, end, api_key, minmagnitude, timeout, max_retries, verbose
            )
            return {
                "type": "FeatureCollection",
                "features": (left.get("features") or []) + (right.get("features") or []),
            }
        raise RuntimeError(
            "400 Bad Request — check starttime/endtime/minmagnitude: " + body
        )

    response.raise_for_status()
    return response.json()


def fetch_usgs_geojson(
    url: str,
    starttime: str,
    endtime: str,
    api_key: str,
    minmagnitude: float = 2.5,
    timeout: int = 30,
    max_retries: int = 3,
    verbose: bool = True,
    chunk_days: int = 30,
) -> dict:
    """GET USGS FDSN Event API.

    Status codes: 200 OK · 400 bad params or too many events · 429 rate limit · 5xx retry.
    USGS refuses a single query over 20,000 events, so long windows are fetched in chunks.
    """
    start = _parse_day(starttime)
    end = _parse_day(endtime)
    now = datetime.now(timezone.utc)
    if end > now:
        if verbose:
            print("Clamping endtime to now (UTC):", _fmt(now))
        end = now
    if start >= end:
        raise RuntimeError(
            f"Empty time range after clamping: starttime={_fmt(start)} endtime={_fmt(end)}. "
            "Check the system clock and LOOKBACK_DAYS."
        )

    features: list[dict] = []
    cursor = start
    while cursor < end:
        window_end = min(cursor + timedelta(days=chunk_days), end)
        chunk = _fetch_window(
            url,
            cursor,
            window_end,
            api_key,
            minmagnitude,
            timeout,
            max_retries,
            verbose,
        )
        features.extend(chunk.get("features") or [])
        cursor = window_end

    seen: dict[str, dict] = {}
    for feat in features:
        eid = feat.get("id")
        if eid is not None:
            seen[eid] = feat
    merged = list(seen.values())
    if verbose:
        print("Total unique events after chunked fetch:", len(merged))
    return {"type": "FeatureCollection", "features": merged}


def save_raw_snapshot(payload: dict, raw_dir: Path) -> Path:
    raw_dir.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    out_path = raw_dir / f"usgs_{stamp}.json"
    out_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    return out_path
