from pathlib import Path
import traceback
import joblib
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

ROOT_DIR = Path(__file__).resolve().parent.parent
MODEL_PATH = ROOT_DIR / "models" / "earthquake_pipeline.joblib"

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

model = joblib.load(MODEL_PATH)


class PredictRequest(BaseModel):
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
def predict(payload: PredictRequest):
    try:
        df = pd.DataFrame([payload.model_dump()])
        pred = int(model.predict(df)[0])
        if hasattr(model, "predict_proba"):
            prob = float(model.predict_proba(df)[0][1])
        else:
            prob = float(pred)
        return {"prediction": pred, "probability": prob}
    except Exception as exc:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(exc))