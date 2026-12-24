## Dataset, Storage & EDA Scope

- **Dataset choice:** USGS FDSN Event API (GeoJSON feed) provides real-world, continuously updated seismic records with coordinates, depth, magnitude, and tsunami flags—ideal for testing schema validation, deduplication, and geospatial/temporal EDA without requiring a paid API key.
- **Storage target:** SQLite (`data/earthquakes.db`) is the primary load target because a primary key on `event_id` plus delete-and-insert upsert makes reruns idempotent. For rubric/export compatibility, a deduplicated CSV snapshot (`data/earthquakes_clean.csv`, written with `index=False`) can also be generated.
- **EDA plan:** Audit missing magnitudes and negative depths, inspect magnitude distributions, map epicenters (longitude vs. latitude), compare depth against magnitude, track daily UTC event counts, and surface the top 10 strongest events.

# USGS Earthquake Catalog ETL & EDA

An end-to-end Python ETL pipeline and exploratory data analysis (EDA) workflow for USGS earthquake events. It extracts GeoJSON snapshots from the USGS FDSN Event API, validates records with Pydantic, quarantines invalid payloads, transforms/deduplicates data with pandas, upserts idempotently into SQLite via SQLAlchemy, and visualizes results in Jupyter.

## Project Structure

```text
Earthquake Catalog/
├── config/
│   └── settings.py          # Loads .env and resolves paths/parameters
├── data/
│   ├── earthquakes.db       # SQLite database (gitignored)
│   ├── raw/                 # Timestamped GeoJSON snapshots (gitignored)
│   └── quarantine/          # Invalid records rejected by Pydantic (gitignored)
├── notebooks/
│   └── eda.ipynb            # Exploratory data analysis & plots
├── src/
│   ├── __init__.py
│   ├── extract.py           # Retrying API client & raw snapshot saver
│   ├── models.py            # Pydantic validation schema
│   ├── transform.py         # Flattening, quarantine, deduplication & features
│   ├── load.py              # Idempotent SQLite table creation & upsert
│   └── pipeline.py          # End-to-end orchestration
├── .env                     # Local environment config (gitignored)
├── .env.example             # Template environment config
├── .gitignore
├── main.py                  # CLI entry point
└── requirements.txt