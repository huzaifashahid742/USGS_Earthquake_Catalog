from typing import Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator


class EarthquakeRecord(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    event_id: str = Field(min_length=1)
    title: Optional[str] = None
    place: Optional[str] = None
    mag: Optional[float] = None
    mag_type: Optional[str] = None
    time_ms: int
    updated_ms: Optional[int] = None
    tz: Optional[int] = None
    tsunami: int = 0
    sig: Optional[int] = None
    alert: Optional[str] = None
    status: Optional[str] = None
    event_type: Optional[str] = None
    longitude: float = Field(ge=-180.0, le=180.0)
    latitude: float = Field(ge=-90.0, le=90.0)
    depth_km: float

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