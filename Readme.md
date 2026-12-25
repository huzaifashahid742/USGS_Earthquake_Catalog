# USGS Earthquake Catalog — ETL + EDA + scikit-learn Pipeline

## Dataset, storage, and EDA (Project 1)

- **Dataset:** USGS FDSN Event API GeoJSON (`/fdsnws/event/1/query`). Real, continuously updated seismic events with coordinates, depth, magnitude, and tsunami flags. Good for schema validation, deduplication, and geospatial/temporal EDA.
- **API key:** USGS is a public catalog, but the client identifier still lives in `.env` as `USGS_API_KEY` and is loaded with **pydantic-settings** (never hardcoded). It is sent as the `User-Agent` header so the key never appears in notebooks or git.
- **Load target:** SQLite (`data/earthquakes.db`) with a primary key on `event_id`, plus a CSV snapshot (`data/earthquakes_clean.csv`) written with `to_csv(..., index=False)`. Both are idempotent: a rerun upserts by `event_id` and does not append duplicates.
- **EDA:** Missing magnitudes / negative depths, magnitude distribution, epicenter map, depth vs magnitude, daily UTC counts, and top events. Follow-up questions are answered live with pandas.

## Project 2 (scikit-learn)

Binary classification: `target = (mag >= 4.0)`. One `Pipeline` (ColumnTransformer preprocessing + model), `RandomizedSearchCV` with `StratifiedKFold`, held-out test evaluation, model saved and reloaded with **joblib**.

## Setup (runs on your laptop)

```bash
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
```

Edit `.env` and set `USGS_API_KEY` to any personal identifier (do not commit `.env`).

```bash
python main.py
jupyter notebook notebooks/eda.ipynb
jupyter notebook notebooks/ML_Pipeline.ipynb
```

## Project structure

```text
├── config/settings.py       # pydantic-settings BaseSettings from .env
├── data/earthquakes_clean.csv
├── models/earthquake_pipeline.joblib
├── notebooks/eda.ipynb
├── notebooks/ML_Pipeline.ipynb
├── src/extract.py
├── src/models.py            # Pydantic EarthquakeRecord + Field constraints
├── src/transform.py
├── src/load.py              # SQLite upsert + CSV (index=False)
├── src/pipeline.py
├── main.py
├── requirements.txt
└── .env.example
```
