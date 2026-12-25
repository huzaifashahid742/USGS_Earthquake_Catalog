from datetime import datetime, timedelta, timezone

from config.settings import LOOKBACK_DAYS, MIN_MAGNITUDE
from src.pipeline import run_pipeline


def main() -> None:
    end_dt = datetime.now(timezone.utc)
    start_dt = end_dt - timedelta(days=LOOKBACK_DAYS)

    summary = run_pipeline(
        starttime=start_dt.strftime("%Y-%m-%d"),
        endtime=end_dt.strftime("%Y-%m-%d"),
        minmagnitude=MIN_MAGNITUDE,
    )
    for key, value in summary.items():
        print(f"{key}: {value}")


if __name__ == "__main__":
    main()
