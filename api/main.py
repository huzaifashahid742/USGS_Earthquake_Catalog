from pathlib import Path
import joblib
import pandas as pd
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

ROOT = Path(__file__).resolve().parent.parent
MODEL_PATH = ROOT / "models" / "earthquake_pipeline.joblib"

app = FastAPI(title="Earthquake Catalog API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

model = joblib.load(MODEL_PATH) if MODEL_PATH.exists() else None


class EarthquakeInput(BaseModel):
    latitude: float
    longitude: float
    depth_km: float
    month: int
    day: int
    hour_utc: int
    region: str
    mag_type: str
    day_of_week: str


@app.post("/api/predict")
def predict(payload: EarthquakeInput) -> dict:
    if model is None:
        return {"error": "Model file not found at models/earthquake_pipeline.joblib"}
    df = pd.DataFrame([payload.model_dump()])
    pred = int(model.predict(df)[0])
    prob = float(model.predict_proba(df)[0, 1])
    return {"prediction": pred, "probability": prob}