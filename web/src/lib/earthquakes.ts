export type DepthCategory = "shallow" | "intermediate" | "deep" | "unknown";
export type MagCategory =
  | "micro_minor"
  | "light"
  | "moderate"
  | "strong"
  | "major"
  | "unknown";

export interface EarthquakeEvent {
  event_id: string;
  title: string;
  place: string;
  region: string;
  mag: number | null;
  mag_type: string | null;
  time_ms: number;
  updated_ms: number | null;
  tsunami: number;
  sig: number | null;
  alert: string | null;
  status: string | null;
  event_type: string | null;
  longitude: number;
  latitude: number;
  depth_km: number;
  event_time_utc: string;
  depth_category: DepthCategory;
  mag_category: MagCategory;
  mag_is_missing: boolean;
  depth_is_negative: boolean;
}

export interface QuarantinedEvent {
  event_id: string | null;
  reasons: string[];
}

export interface EarthquakesApiResponse {
  meta: {
    starttime: string;
    endtime: string;
    minmagnitude: number;
    fetched: number;
    valid_count: number;
    quarantined_count: number;
    generated_at: string;
  };
  events: EarthquakeEvent[];
  quarantined: QuarantinedEvent[];
}

export function classifyDepth(depthKm: number): DepthCategory {
  if (depthKm <= 70) return "shallow";
  if (depthKm <= 300) return "intermediate";
  if (depthKm <= 1000) return "deep";
  return "unknown";
}

export function classifyMagnitude(mag: number | null): MagCategory {
  if (mag === null || Number.isNaN(mag)) return "unknown";
  if (mag <= 2.9) return "micro_minor";
  if (mag <= 4.9) return "light";
  if (mag <= 5.9) return "moderate";
  if (mag <= 6.9) return "strong";
  return "major";
}

export function extractRegion(place: string | null | undefined): string {
  if (!place) return "Unknown";
  const parts = place.split(",");
  return parts[parts.length - 1].trim() || "Unknown";
}

export function toCsv(events: EarthquakeEvent[]): string {
  const headers: (keyof EarthquakeEvent)[] = [
    "event_id",
    "title",
    "place",
    "region",
    "mag",
    "mag_type",
    "time_ms",
    "updated_ms",
    "tsunami",
    "sig",
    "alert",
    "status",
    "event_type",
    "longitude",
    "latitude",
    "depth_km",
    "event_time_utc",
    "depth_category",
    "mag_category",
    "mag_is_missing",
    "depth_is_negative",
  ];

  const escape = (val: unknown) => {
    if (val === null || val === undefined) return "";
    const str = String(val);
    return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };

  const lines = [
    headers.join(","),
    ...events.map((row) => headers.map((h) => escape(row[h])).join(",")),
  ];
  return lines.join("\n");
}