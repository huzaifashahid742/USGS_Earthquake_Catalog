"""Generate viva-ready notebooks. Run from project root: python scripts/build_notebooks.py"""
from pathlib import Path

import nbformat as nbf

ROOT = Path(__file__).resolve().parent.parent
NB_DIR = ROOT / "notebooks"


def md(text: str):
    return nbf.v4.new_markdown_cell(text.strip())


def code(text: str):
    return nbf.v4.new_code_cell(text.strip() + "\n")


def write_eda():
    nb = nbf.v4.new_notebook()
    nb.metadata.kernelspec = {
        "display_name": "Python 3",
        "language": "python",
        "name": "python3",
    }
    cells = []

    cells.append(md("""
# Project 1 — ETL + EDA (USGS Earthquake Catalog)

**Dataset choice:** USGS FDSN Event API GeoJSON. Live worldwide earthquakes with magnitude, depth, and coordinates — enough structure to validate, clean, and plot.

**Where data is loaded:** SQLite (`data/earthquakes.db`) and CSV (`data/earthquakes_clean.csv`, `index=False`).

**EDA aim:** Are larger events deeper? Where do M≥4 events cluster? How many events per UTC day?
"""))

    cells.append(md("""
## 1. Extract from the API (live)

- **Endpoint:** `https://earthquake.usgs.gov/fdsnws/event/1/query`
- **Query parameters:** `format=geojson`, `starttime`, `endtime`, `minmagnitude`
- **Status codes:** `200` OK · `400` bad parameters · `429` rate limit · `5xx` server error
- **Why the key is in `.env`:** it is a secret/client identifier and must not be committed. **pydantic-settings** reads `USGS_API_KEY` into a typed `Settings` object.
"""))

    cells.append(code("""
import sys
from pathlib import Path
from datetime import datetime, timedelta, timezone

ROOT = Path.cwd().parent if Path.cwd().name == "notebooks" else Path.cwd()
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from config.settings import settings, USGS_URL, USGS_API_KEY, MIN_MAGNITUDE, LOOKBACK_DAYS
from src.extract import fetch_usgs_geojson
from src.models import EarthquakeRecord, demo_rejected_record, explain_rejection
from src.transform import flatten_and_validate, clean_and_transform
from src.load import load_to_csv, load_to_sqlite
from pydantic import ValidationError
import pandas as pd
import matplotlib.pyplot as plt

print("Settings class:", type(settings).__name__)
print("Endpoint loaded from .env:", settings.usgs_url)
print("API key loaded with pydantic-settings:", USGS_API_KEY[:4] + "…" + "(hidden)")
print("Key is not hardcoded; it comes from .env via BaseSettings.")
"""))

    cells.append(code("""
end_dt = datetime.now(timezone.utc)
start_dt = end_dt - timedelta(days=min(LOOKBACK_DAYS, 7))

payload = fetch_usgs_geojson(
    url=USGS_URL,
    starttime=start_dt.strftime("%Y-%m-%d"),
    endtime=end_dt.strftime("%Y-%m-%d"),
    api_key=USGS_API_KEY,
    minmagnitude=MIN_MAGNITUDE,
    verbose=True,
)
print("Features returned:", len(payload.get("features") or []))
"""))

    cells.append(md("""
## 2. Transform with pandas

Cleaning steps:
1. **Duplicates** — keep the latest `updated_ms` per `event_id`
2. **Types** — coerce mag/lat/lon/depth to numeric
3. **Missing / invalid times** — drop rows whose epoch cannot parse
4. **Features** — UTC parts, depth/mag categories, region from `place`
"""))

    cells.append(code("""
valid_df, quarantined = flatten_and_validate(payload)
print("Rows before cleaning (valid after Pydantic):", len(valid_df))
print("Quarantined by Pydantic:", len(quarantined))

cleaned = clean_and_transform(valid_df)
print("Rows after cleaning (dedupe + types):", len(cleaned))
print("Unique event_id:", cleaned["event_id"].nunique())
print("Missing mag:", int(cleaned["mag"].isna().sum()))
print("Negative depth:", int((cleaned["depth_km"] < 0).sum()))
cleaned.head(3)
"""))

    cells.append(md("""
## 3. Validate with Pydantic

`EarthquakeRecord` is a `BaseModel`. Field constraints include:
- `longitude` `ge=-180`, `le=180`
- `latitude` `ge=-90`, `le=90`
- `time_ms` `gt=0`
- `mag` `ge=-1`, `le=10`
- `tsunami` `ge=0`, `le=1`

Bad rows are caught with `ValidationError` and written to quarantine — they never reach CSV/SQLite.
"""))

    cells.append(code("""
print(EarthquakeRecord.model_json_schema()["properties"].keys())

bad = demo_rejected_record()
print("Rejected record:", bad)
print(explain_rejection(bad))

try:
    EarthquakeRecord.model_validate(bad)
except ValidationError as exc:
    err = exc.errors()[0]
    print("Constraint broken:", err["loc"], err["type"], err["msg"])
"""))

    cells.append(md("""
## 4. Load to CSV

- `to_csv(..., index=False)` so pandas does **not** write the 0,1,2,… index as a column.
- Reload with `read_csv` to prove the file is readable.
- A rerun **adds no duplicates** because we merge on `event_id` (and SQLite deletes then inserts the same primary key).
"""))

    cells.append(code("""
csv_path = ROOT / "data" / "earthquakes_clean.csv"
db_path = ROOT / "data" / "earthquakes.db"

n_csv = load_to_csv(cleaned, csv_path)
n_db = load_to_sqlite(cleaned, db_path)
print("CSV rows after write:", n_csv, "SQLite rows written:", n_db)

reloaded = pd.read_csv(csv_path)
print("Reloaded with read_csv, shape:", reloaded.shape)
print("Duplicate event_id in CSV:", reloaded["event_id"].duplicated().sum())

n_csv_again = load_to_csv(cleaned, csv_path)
print("CSV rows after rerun (must not grow):", n_csv_again)
assert n_csv_again == n_csv
print("Rerun added no duplicates.")
"""))

    cells.append(md("""
## 5. Structured EDA

**Question:** Do earthquakes with magnitude ≥ 4 cluster at greater depth than smaller events?
"""))

    cells.append(code("""
q = cleaned.dropna(subset=["mag", "depth_km"]).copy()
q["m4"] = q["mag"] >= 4.0
print(q.groupby("m4")["depth_km"].median())
print(q.groupby("m4")["depth_km"].describe())
"""))

    cells.append(code("""
fig, axes = plt.subplots(1, 2, figsize=(12, 4))
q["mag"].plot(kind="hist", bins=30, ax=axes[0], title="Magnitude distribution")
axes[0].set_xlabel("Magnitude")
axes[1].scatter(q["longitude"], q["latitude"], c=q["mag"], s=8, cmap="viridis", alpha=0.7)
axes[1].set_title("Epicenters (color = magnitude)")
axes[1].set_xlabel("Longitude")
axes[1].set_ylabel("Latitude")
plt.tight_layout()
plt.show()
"""))

    cells.append(code("""
fig, ax = plt.subplots(figsize=(6, 4))
ax.scatter(q["depth_km"], q["mag"], alpha=0.4, s=12)
ax.set_xlabel("Depth (km)")
ax.set_ylabel("Magnitude")
ax.set_title("Depth vs magnitude")
plt.tight_layout()
plt.show()
"""))

    cells.append(md("""
**Live follow-up with pandas:** Which regions produced the most M≥4 events in this window?
"""))

    cells.append(code("""
top_regions = (
    q[q["m4"]]
    .groupby("region")
    .size()
    .sort_values(ascending=False)
    .head(10)
)
print(top_regions)

daily = (
    q.set_index("event_time_utc")
    .resample("D")["event_id"]
    .count()
)
fig, ax = plt.subplots(figsize=(10, 3))
daily.plot(ax=ax, title="Daily earthquake count (UTC)")
ax.set_ylabel("Events")
plt.tight_layout()
plt.show()

q.sort_values("mag", ascending=False)[
    ["event_time_utc", "title", "mag", "depth_km", "region"]
].head(10)
"""))

    nb.cells = cells
    path = NB_DIR / "eda.ipynb"
    nbf.write(nb, path)
    print("Wrote", path)


def write_ml():
    nb = nbf.v4.new_notebook()
    nb.metadata.kernelspec = {
        "display_name": "Python 3",
        "language": "python",
        "name": "python3",
    }
    cells = []

    cells.append(md("""
# Project 2 — scikit-learn ML Pipeline

End-to-end `Pipeline`: **ColumnTransformer preprocessing + classifier**, cross-validated hyperparameter search, **one** evaluation on a held-out test set, then **joblib** save/reload.
"""))

    cells.append(code("""
import sys
from pathlib import Path
import warnings
warnings.filterwarnings("ignore")

ROOT = Path.cwd().parent if Path.cwd().name == "notebooks" else Path.cwd()
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
import joblib

from sklearn.model_selection import train_test_split, StratifiedKFold, RandomizedSearchCV
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import StandardScaler, OneHotEncoder
from sklearn.linear_model import LogisticRegression
from sklearn.dummy import DummyClassifier
from sklearn.metrics import (
    accuracy_score, balanced_accuracy_score, precision_score, recall_score,
    f1_score, classification_report, confusion_matrix, ConfusionMatrixDisplay,
    roc_auc_score,
)
from scipy.stats import loguniform

RANDOM_STATE = 42
print("Libraries imported. Seed:", RANDOM_STATE)
"""))

    cells.append(md("""
## 1. Problem and data split

- **Target:** `target = 1` if `mag >= 4.0`, else `0` (felt / moderate-or-larger vs smaller catalog events).
- **Task type:** binary classification (imbalanced — majority class is M<4).
- **Why split the test set first:** the test set is a stand-in for future unseen events. If you scale, impute, or search hyperparameters on it, scores are optimistic (**data leakage**).
- **`random_state=42`:** makes the split reproducible (same rows every run, same as `requirements.txt` + seed for the model).
- **`stratify=y`:** train and test keep the same class proportions.
- **Baseline:** `DummyClassifier(strategy="most_frequent")` — always predict the majority class.
"""))

    cells.append(code("""
csv_path = ROOT / "data" / "earthquakes_clean.csv"
df = pd.read_csv(csv_path)
df = df.dropna(subset=["mag"]).copy()
df["target"] = (df["mag"] >= 4.0).astype(int)

print("Task: binary classification")
print("Class balance:\\n", df["target"].value_counts(normalize=True))

numeric_features = ["latitude", "longitude", "depth_km", "month", "day", "hour_utc"]
categorical_features = ["region", "mag_type", "day_of_week"]
features = numeric_features + categorical_features

X = df[features].copy()
y = df["target"].copy()

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.20, random_state=RANDOM_STATE, stratify=y
)
print("Train:", X_train.shape, "Test:", X_test.shape)
print("Train class rate:\\n", y_train.value_counts(normalize=True))
print("Test class rate:\\n", y_test.value_counts(normalize=True))

baseline = DummyClassifier(strategy="most_frequent", random_state=RANDOM_STATE)
baseline.fit(X_train, y_train)
base_pred = baseline.predict(X_test)
print("Baseline accuracy:", accuracy_score(y_test, base_pred))
print("Baseline F1 (positive class):", f1_score(y_test, base_pred, zero_division=0))
print("Baseline is most_frequent — accuracy equals the majority class share.")
"""))

    cells.append(md("""
## 2. Preprocessing inside the Pipeline (no leakage)

`ColumnTransformer`:
- **Numeric:** median impute → `StandardScaler`
- **Categorical:** most-frequent impute → `OneHotEncoder(handle_unknown="ignore")`

These steps sit **inside** `Pipeline`, so `RandomizedSearchCV` fits them on each training fold only. Test data is transformed with fold-trained statistics, never used to compute the median or one-hot categories during search.
"""))

    cells.append(code("""
numeric_transformer = Pipeline(steps=[
    ("imputer", SimpleImputer(strategy="median")),
    ("scaler", StandardScaler()),
])
categorical_transformer = Pipeline(steps=[
    ("imputer", SimpleImputer(strategy="most_frequent")),
    ("encoder", OneHotEncoder(handle_unknown="ignore")),
])
preprocessor = ColumnTransformer(transformers=[
    ("num", numeric_transformer, numeric_features),
    ("cat", categorical_transformer, categorical_features),
])

clf_pipeline = Pipeline(steps=[
    ("preprocessor", preprocessor),
    ("model", LogisticRegression(max_iter=2000, random_state=RANDOM_STATE)),
])
clf_pipeline
"""))

    cells.append(md("""
## 3. Cross-validated hyperparameter search

- **Search space (`param_distributions` / step__param names):** `model__C`, `model__solver`, `model__class_weight`
- **Folds:** `StratifiedKFold(n_splits=5, shuffle=True, random_state=42)`
- **Scoring:** `f1` (positive class = M≥4)
- **Total fits:** `n_iter=12` × `5` folds = **60** model fits (plus a final refit on all training data)
"""))

    cells.append(code("""
param_distributions = {
    "model__C": loguniform(1e-2, 1e2),
    "model__solver": ["lbfgs", "liblinear"],
    "model__class_weight": [None, "balanced"],
}
cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=RANDOM_STATE)
n_iter = 12
print("Total CV fits:", n_iter * cv.get_n_splits(), "(n_iter x n_splits)")

search = RandomizedSearchCV(
    estimator=clf_pipeline,
    param_distributions=param_distributions,
    n_iter=n_iter,
    scoring="f1",
    cv=cv,
    random_state=RANDOM_STATE,
    n_jobs=-1,
    refit=True,
    verbose=1,
)
search.fit(X_train, y_train)
print("Best parameters:", search.best_params_)
print("Best CV F1:", search.best_score_)
best_pipeline = search.best_estimator_
"""))

    cells.append(md("""
## 4. Held-out test evaluation (used once)

The test set is scored **once** after search is finished. Using it to pick hyperparameters would leak.

Interpret the confusion matrix: false negatives miss M≥4 events; false positives flag small events as large.

**CV vs test gap:** CV F1 is the mean of 5 folds on train; test F1 is one unseen slice. A small gap means the model generalizes; a large drop means overfitting to the search.
"""))

    cells.append(code("""
y_pred = best_pipeline.predict(X_test)
y_prob = best_pipeline.predict_proba(X_test)[:, 1]
test_f1 = f1_score(y_test, y_pred, zero_division=0)

print("Test accuracy:", accuracy_score(y_test, y_pred))
print("Test balanced accuracy:", balanced_accuracy_score(y_test, y_pred))
print("Test precision:", precision_score(y_test, y_pred, zero_division=0))
print("Test recall:", recall_score(y_test, y_pred, zero_division=0))
print("Test F1:", test_f1)
print("Test ROC-AUC:", roc_auc_score(y_test, y_prob))
print("CV F1:", search.best_score_, "| gap (CV - test):", search.best_score_ - test_f1)
print(classification_report(y_test, y_pred, target_names=["Below 4.0", "4.0 or above"], zero_division=0))

cm = confusion_matrix(y_test, y_pred)
ConfusionMatrixDisplay(cm, display_labels=["Below 4.0", "4.0 or above"]).plot(cmap="Blues")
plt.title("Held-out test confusion matrix")
plt.show()
"""))

    cells.append(md("""
## 5. Saved model (joblib)

Reload the **whole Pipeline** (preprocessor + model) so production code does not re-fit scalers.

**Seeds:** `random_state=42` on split, CV shuffle, LogisticRegression, and RandomizedSearchCV.

**requirements.txt:** pins pandas, scikit-learn, joblib, pydantic-settings, etc. so another machine can reload this `.joblib` file.
"""))

    cells.append(code("""
model_dir = ROOT / "models"
model_dir.mkdir(parents=True, exist_ok=True)
model_path = model_dir / "earthquake_pipeline.joblib"
joblib.dump(best_pipeline, model_path)
print("Saved:", model_path)

loaded = joblib.load(model_path)
new_row = X_test.iloc[[0]]
print("Live new row:\\n", new_row)
print("Reloaded prediction:", loaded.predict(new_row)[0])
print("P(M>=4):", loaded.predict_proba(new_row)[0, 1])
print("Same as in-memory pipeline:", loaded.predict(new_row)[0] == best_pipeline.predict(new_row)[0])
print("requirements.txt is at", ROOT / "requirements.txt")
"""))

    nb.cells = cells
    path = NB_DIR / "ML_Pipeline.ipynb"
    nbf.write(nb, path)
    print("Wrote", path)


if __name__ == "__main__":
    NB_DIR.mkdir(parents=True, exist_ok=True)
    write_eda()
    write_ml()
