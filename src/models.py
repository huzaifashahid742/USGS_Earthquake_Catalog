from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator


class EarthquakeRecord(BaseModel):
    """One USGS event after flattening. Invalid rows are quarantined, not loaded."""

    model_config = ConfigDict(str_strip_whitespace=True)

    event_id: str = Field(min_length=1, description="USGS event id")
    title: Optional[str] = None
    place: Optional[str] = None
    mag: Optional[float] = Field(default=None, ge=-1.0, le=10.0)
    mag_type: Optional[str] = None
    time_ms: int = Field(gt=0, description="Origin time as epoch milliseconds")
    updated_ms: Optional[int] = None
    tz: Optional[int] = None
    tsunami: int = Field(default=0, ge=0, le=1)
    sig: Optional[int] = Field(default=None, ge=0)
    alert: Optional[str] = None
    status: Optional[str] = None
    event_type: Optional[str] = None
    longitude: float = Field(ge=-180.0, le=180.0)
    latitude: float = Field(ge=-90.0, le=90.0)
    depth_km: float = Field(ge=-10.0, le=1000.0)

    @field_validator("mag", "depth_km", "latitude", "longitude", mode="before")
    @classmethod
    def reject_booleans(cls, v):
        if isinstance(v, bool):
            raise ValueError("Boolean is not a valid numeric value")
        return v

    @field_validator("time_ms")
    @classmethod
    def valid_epoch_ms(cls, v: int) -> int:
        if isinstance(v, bool) or v <= 0:
            raise ValueError("time_ms must be a positive epoch timestamp in milliseconds")
        return v


def demo_rejected_record() -> dict:
    """Synthetic row that breaks longitude le=180 — used in the viva notebook."""
    return {
        "event_id": "bad_demo_longitude",
        "title": "Invalid test event",
        "place": "Nowhere",
        "mag": 3.2,
        "time_ms": 1_700_000_000_000,
        "tsunami": 0,
        "longitude": 250.0,
        "latitude": 12.0,
        "depth_km": 10.0,
    }


def explain_rejection(record: dict | None = None) -> str:
    record = record or demo_rejected_record()
    try:
        EarthquakeRecord.model_validate(record)
        return "Record was unexpectedly valid"
    except ValidationError as exc:
        first = exc.errors()[0]
        return (
            f"Rejected field={first['loc']} type={first['type']} msg={first['msg']}"
        )
