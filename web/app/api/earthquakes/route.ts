import { NextRequest, NextResponse } from "next/server";
import {
  classifyDepth,
  classifyMagnitude,
  EarthquakeEvent,
  extractRegion,
  QuarantinedEvent,
  toCsv,
} from "@/src/lib/earthquakes";

interface UsgsFeature {
  id?: string;
  properties?: {
    title?: string | null;
    place?: string | null;
    mag?: number | null;
    magType?: string | null;
    time?: number | null;
    updated?: number | null;
    tsunami?: number | null;
    sig?: number | null;
    alert?: string | null;
    status?: string | null;
    type?: string | null;
  };
  geometry?: {
    coordinates?: unknown[];
  };
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const days = Math.min(Math.max(Number(searchParams.get("days") ?? "7") || 7, 1), 30);
  const minmag = Math.min(Math.max(Number(searchParams.get("minmagnitude") ?? "2.5") || 2.5, 0), 9);
  const format = searchParams.get("format");

  const now = new Date();
  const start = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  const starttime = start.toISOString().slice(0, 10);
  const endtime = now.toISOString().slice(0, 10);

  const baseUrl =
    process.env.USGS_FEED_URL ?? "https://earthquake.usgs.gov/fdsnws/event/1/query";
  const upstream = new URL(baseUrl);
  upstream.searchParams.set("format", "geojson");
  upstream.searchParams.set("starttime", starttime);
  upstream.searchParams.set("endtime", endtime);
  upstream.searchParams.set("minmagnitude", String(minmag));
  upstream.searchParams.set("orderby", "time");

  let res: Response;
  try {
    res = await fetch(upstream.toString(), {
      next: { revalidate: 300 },
      headers: { "User-Agent": "Earthquake-Catalog-UI/1.0" },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upstream USGS fetch failed" },
      { status: 502 }
    );
  }

  if (!res.ok) {
    return NextResponse.json(
      { error: `Upstream USGS request failed (${res.status})` },
      { status: 502 }
    );
  }

  const payload = (await res.json()) as { features?: UsgsFeature[] };
  const features = Array.isArray(payload.features) ? payload.features : [];

  const quarantined: QuarantinedEvent[] = [];
  const deduped = new Map<string, EarthquakeEvent>();

  for (const feat of features) {
    const props = feat.properties ?? {};
    const coords = Array.isArray(feat.geometry?.coordinates) ? feat.geometry.coordinates : [];
    const lon = typeof coords[0] === "number" ? coords[0] : Number(coords[0]);
    const lat = typeof coords[1] === "number" ? coords[1] : Number(coords[1]);
    const depth = typeof coords[2] === "number" ? coords[2] : Number(coords[2]);
    const timeMs = typeof props.time === "number" ? props.time : Number(props.time);
    const updatedRaw = props.updated == null ? null : Number(props.updated);
    const updatedMs = updatedRaw !== null && Number.isFinite(updatedRaw) ? updatedRaw : null;
    const mag =
      props.mag === null || props.mag === undefined || Number.isNaN(Number(props.mag))
        ? null
        : Number(props.mag);

    const reasons: string[] = [];
    if (!feat.id) reasons.push("missing event_id");
    if (!Number.isFinite(timeMs) || timeMs <= 0) reasons.push("invalid time_ms");
    if (!Number.isFinite(lon) || lon < -180 || lon > 180) reasons.push("longitude out of [-180, 180]");
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) reasons.push("latitude out of [-90, 90]");
    if (!Number.isFinite(depth) || depth < -100 || depth > 1000) {
      reasons.push("depth_km out of [-100, 1000]");
    }

    if (reasons.length > 0 || !feat.id) {
      quarantined.push({ event_id: feat.id ?? null, reasons });
      continue;
    }

    const record: EarthquakeEvent = {
      event_id: feat.id,
      title: props.title ?? "Untitled Event",
      place: props.place ?? "Unknown",
      region: extractRegion(props.place),
      mag,
      mag_type: props.magType ?? null,
      time_ms: timeMs,
      updated_ms: updatedMs,
      tsunami: Number(props.tsunami ?? 0) === 1 ? 1 : 0,
      sig: props.sig ?? null,
      alert: props.alert ?? null,
      status: props.status ?? null,
      event_type: props.type ?? null,
      longitude: lon,
      latitude: lat,
      depth_km: depth,
      event_time_utc: new Date(timeMs).toISOString(),
      depth_category: classifyDepth(depth),
      mag_category: classifyMagnitude(mag),
      mag_is_missing: mag === null,
      depth_is_negative: depth < 0,
    };

    const existing = deduped.get(record.event_id);
    if (!existing || (record.updated_ms ?? 0) >= (existing.updated_ms ?? 0)) {
      deduped.set(record.event_id, record);
    }
  }

  const events = Array.from(deduped.values()).sort((a, b) => b.time_ms - a.time_ms);

  if (format === "csv") {
    return new NextResponse(toCsv(events), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="earthquakes_clean.csv"',
      },
    });
  }

  return NextResponse.json({
    meta: {
      starttime,
      endtime,
      minmagnitude: minmag,
      fetched: features.length,
      valid_count: events.length,
      quarantined_count: quarantined.length,
      generated_at: new Date().toISOString(),
    },
    events,
    quarantined,
  });
}