import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def _resolve_path(env_key: str, default_rel: str) -> Path:
    raw = os.getenv(env_key, default_rel)
    path = Path(raw)
    return path if path.is_absolute() else BASE_DIR / path


USGS_URL = os.getenv("USGS_URL", "https://earthquake.usgs.gov/fdsnws/event/1/query")
DB_PATH = _resolve_path("DB_PATH", "data/earthquakes.db")
RAW_DIR = _resolve_path("RAW_DIR", "data/raw")
QUARANTINE_DIR = _resolve_path("QUARANTINE_DIR", "data/quarantine")

TABLE_NAME = os.getenv("TABLE_NAME", "earthquakes")
MIN_MAGNITUDE = float(os.getenv("MIN_MAGNITUDE", "2.5"))
LOOKBACK_DAYS = int(os.getenv("LOOKBACK_DAYS", "30"))
TIMEOUT_SECONDS = int(os.getenv("TIMEOUT_SECONDS", "30"))
MAX_RETRIES = int(os.getenv("MAX_RETRIES", "3"))