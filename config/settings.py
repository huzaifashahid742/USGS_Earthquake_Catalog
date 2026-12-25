from pathlib import Path
from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    """All secrets and run parameters come from `.env` via pydantic-settings."""

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    usgs_url: str = Field(
        default="https://earthquake.usgs.gov/fdsnws/event/1/query",
        description="USGS FDSN Event API endpoint",
    )
    usgs_api_key: str = Field(
        min_length=1,
        description="Client identifier kept out of source; sent as User-Agent",
    )
    db_path: str = "data/earthquakes.db"
    csv_path: str = "data/earthquakes_clean.csv"
    raw_dir: str = "data/raw"
    quarantine_dir: str = "data/quarantine"
    table_name: str = "earthquakes"
    min_magnitude: float = 2.5
    lookback_days: int = 30
    timeout_seconds: int = 30
    max_retries: int = 3

    @field_validator("usgs_api_key")
    @classmethod
    def key_must_not_be_placeholder(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("USGS_API_KEY must be set in .env")
        return cleaned

    def _resolve(self, raw: str) -> Path:
        path = Path(raw)
        return path if path.is_absolute() else BASE_DIR / path

    @property
    def db_file(self) -> Path:
        return self._resolve(self.db_path)

    @property
    def csv_file(self) -> Path:
        return self._resolve(self.csv_path)

    @property
    def raw_folder(self) -> Path:
        return self._resolve(self.raw_dir)

    @property
    def quarantine_folder(self) -> Path:
        return self._resolve(self.quarantine_dir)


settings = Settings()

USGS_URL = settings.usgs_url
USGS_API_KEY = settings.usgs_api_key
DB_PATH = settings.db_file
CSV_PATH = settings.csv_file
RAW_DIR = settings.raw_folder
QUARANTINE_DIR = settings.quarantine_folder
TABLE_NAME = settings.table_name
MIN_MAGNITUDE = settings.min_magnitude
LOOKBACK_DAYS = settings.lookback_days
TIMEOUT_SECONDS = settings.timeout_seconds
MAX_RETRIES = settings.max_retries
