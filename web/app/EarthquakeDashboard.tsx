"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Database,
  Download,
  Globe2,
  LayoutDashboard,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Table2,
  X,
} from "lucide-react";
import type {
  DepthCategory,
  EarthquakeEvent,
  EarthquakesApiResponse,
  QuarantinedEvent,
} from "../src/lib/earthquakes";

type TabId = "overview" | "spatial" | "catalog" | "validation";
type SortKey = "time_ms" | "mag" | "depth_km";

function getMagBadgeStyle(mag: number | null): string {
  if (mag === null) return "border-slate-700 bg-slate-800/80 text-slate-300";
  if (mag >= 6.0) return "border-rose-500/40 bg-rose-500/15 text-rose-300";
  if (mag >= 5.0) return "border-orange-500/40 bg-orange-500/15 text-orange-300";
  if (mag >= 4.0) return "border-amber-500/40 bg-amber-500/15 text-amber-300";
  return "border-sky-500/35 bg-sky-500/15 text-sky-300";
}

function getDepthPillStyle(depthCategory: DepthCategory): string {
  switch (depthCategory) {
    case "shallow":
      return "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30";
    case "intermediate":
      return "bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30";
    case "deep":
      return "bg-indigo-500/15 text-indigo-300 ring-1 ring-indigo-500/30";
    default:
      return "bg-slate-800 text-slate-300 ring-1 ring-slate-700";
  }
}

const TABS: { id: TabId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "spatial", label: "Spatial & Depth", icon: Globe2 },
  { id: "catalog", label: "Catalog Table", icon: Table2 },
  { id: "validation", label: "Validation & ETL", icon: ShieldCheck },
];

export function EarthquakeDashboard() {
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [days, setDays] = useState(7);
  const [minMag, setMinMag] = useState(2.5);
  const [depthFilter, setDepthFilter] = useState<"all" | DepthCategory>("all");
  const [tsunamiOnly, setTsunamiOnly] = useState(false);
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("time_ms");

  const [data, setData] = useState<EarthquakesApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedEvent, setSelectedEvent] = useState<EarthquakeEvent | null>(null);
  const [hoveredEvent, setHoveredEvent] = useState<EarthquakeEvent | null>(null);

  async function loadEvents(d = days, m = minMag) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/earthquakes?days=${d}&minmagnitude=${m}`);
      if (!res.ok) throw new Error(`Upstream sync failed (${res.status})`);
      const json = (await res.json()) as EarthquakesApiResponse;
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load events");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadEvents(days, minMag);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days, minMag]);

  const filteredEvents = useMemo<EarthquakeEvent[]>(() => {
    const events = data?.events ?? [];
    const needle = query.trim().toLowerCase();

    const matches = events.filter((ev) => {
      if (depthFilter !== "all" && ev.depth_category !== depthFilter) return false;
      if (tsunamiOnly && ev.tsunami !== 1) return false;
      if (!needle) return true;
      return (
        ev.title.toLowerCase().includes(needle) ||
        ev.region.toLowerCase().includes(needle) ||
        ev.event_id.toLowerCase().includes(needle)
      );
    });

    return [...matches].sort((a, b) => {
      if (sortBy === "mag") return (b.mag ?? -99) - (a.mag ?? -99);
      if (sortBy === "depth_km") return b.depth_km - a.depth_km;
      return b.time_ms - a.time_ms;
    });
  }, [data, depthFilter, tsunamiOnly, query, sortBy]);

  const stats = useMemo(() => {
    const mags = filteredEvents
      .map((e) => e.mag)
      .filter((m): m is number => m !== null && Number.isFinite(m));
    const avgMag = mags.length
      ? (mags.reduce((a, b) => a + b, 0) / mags.length).toFixed(2)
      : "—";
    const avgDepth = filteredEvents.length
      ? `${(filteredEvents.reduce((a, e) => a + e.depth_km, 0) / filteredEvents.length).toFixed(1)} km`
      : "—";

    const depthCounts = {
      shallow: filteredEvents.filter((e) => e.depth_category === "shallow").length,
      intermediate: filteredEvents.filter((e) => e.depth_category === "intermediate").length,
      deep: filteredEvents.filter((e) => e.depth_category === "deep").length,
    };

    const magBuckets = [
      { label: "< 3.0", count: filteredEvents.filter((e) => (e.mag ?? 0) < 3).length, color: "bg-sky-400" },
      { label: "3.0–3.9", count: filteredEvents.filter((e) => (e.mag ?? 0) >= 3 && (e.mag ?? 0) < 4).length, color: "bg-cyan-400" },
      { label: "4.0–4.9", count: filteredEvents.filter((e) => (e.mag ?? 0) >= 4 && (e.mag ?? 0) < 5).length, color: "bg-amber-400" },
      { label: "5.0–5.9", count: filteredEvents.filter((e) => (e.mag ?? 0) >= 5 && (e.mag ?? 0) < 6).length, color: "bg-orange-400" },
      { label: "6.0+", count: filteredEvents.filter((e) => (e.mag ?? 0) >= 6).length, color: "bg-rose-400" },
    ];

    const topEvents = [...filteredEvents]
      .sort((a, b) => (b.mag ?? -99) - (a.mag ?? -99))
      .slice(0, 8);

    return {
      total: filteredEvents.length,
      maxMag: mags.length ? Math.max(...mags).toFixed(1) : "—",
      avgMag,
      avgDepth,
      tsunamis: filteredEvents.filter((e) => e.tsunami === 1).length,
      quarantined: data?.meta.quarantined_count ?? 0,
      depthCounts,
      magBuckets,
      topEvents,
    };
  }, [filteredEvents, data]);

  const maxBucket = Math.max(1, ...stats.magBuckets.map((b) => b.count));
  const activeInspector = hoveredEvent ?? selectedEvent;
  const hasFilters =
    depthFilter !== "all" || tsunamiOnly || query.trim().length > 0 || minMag !== 2.5 || days !== 7;

  function resetFilters() {
    setDays(7);
    setMinMag(2.5);
    setDepthFilter("all");
    setTsunamiOnly(false);
    setQuery("");
    setSortBy("time_ms");
  }

  return (
    <div className="min-h-screen bg-[#060913] text-slate-100">
      {/* Header & Navigation Tabs */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#060913]/90 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-6 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4">
            <div className="flex items-center gap-3.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-400/30 bg-gradient-to-br from-sky-500/20 to-indigo-500/20 text-sky-400">
                <Activity className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-sky-400">
                    USGS FDSN Telemetry
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    Live
                  </span>
                </div>
                <h1 className="text-xl font-semibold tracking-tight text-white">
                  Earthquake Catalog Studio
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                onClick={() => loadEvents(days, minMag)}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-800"
              >
                <RefreshCw className={`h-4 w-4 text-sky-400 ${loading ? "animate-spin" : ""}`} />
                Sync
              </button>
              <a
                href={`/api/earthquakes?days=${days}&minmagnitude=${minMag}&format=csv`}
                className="inline-flex items-center gap-2 rounded-xl bg-sky-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-sky-300"
              >
                <Download className="h-4 w-4" />
                Export CSV
              </a>
            </div>
          </div>

          {/* Tab Strip */}
          <nav className="-mb-px flex gap-1 overflow-x-auto">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? "border-sky-400 text-sky-300"
                      : "border-transparent text-slate-400 hover:border-slate-700 hover:text-slate-200"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {tab.label}
                  {tab.id === "validation" && stats.quarantined > 0 && (
                    <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                      {stats.quarantined}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-6 py-6">
        {/* Compact Global Controls */}
        <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-800/80 bg-slate-900/50 p-3.5">
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs font-medium text-white outline-none focus:border-sky-500"
          >
            <option value={1}>Last 24h</option>
            <option value={7}>Last 7 days</option>
            <option value={14}>Last 14 days</option>
            <option value={30}>Last 30 days</option>
          </select>

          <div className="flex items-center gap-2.5 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs">
            <span className="text-slate-400">Min Mag</span>
            <input
              type="range"
              min={0}
              max={6}
              step={0.5}
              value={minMag}
              onChange={(e) => setMinMag(Number(e.target.value))}
              className="w-24 accent-sky-400"
            />
            <span className="w-7 font-mono font-semibold text-sky-300">{minMag.toFixed(1)}</span>
          </div>

          <select
            value={depthFilter}
            onChange={(e) => setDepthFilter(e.target.value as "all" | DepthCategory)}
            className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs font-medium text-white outline-none focus:border-sky-500"
          >
            <option value="all">All depths</option>
            <option value="shallow">Shallow (&le;70 km)</option>
            <option value="intermediate">Intermediate (70–300 km)</option>
            <option value="deep">Deep (300–1000 km)</option>
          </select>

          <button
            onClick={() => setTsunamiOnly((p) => !p)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
              tsunamiOnly
                ? "border-rose-500/50 bg-rose-500/20 text-rose-200"
                : "border-slate-800 bg-slate-950 text-slate-400 hover:text-white"
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            Tsunami only
          </button>

          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search region or event ID..."
              className="w-full rounded-xl border border-slate-800 bg-slate-950 py-2 pl-8 pr-3 text-xs text-white placeholder:text-slate-600 outline-none focus:border-sky-500"
            />
          </div>

          {hasFilters && (
            <button
              onClick={resetFilters}
              className="inline-flex items-center gap-1 px-2 text-xs font-medium text-sky-400 hover:text-sky-300"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          )}
        </section>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        {/* TAB 1: OVERVIEW */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <KpiCard icon={Activity} label="Valid Events" value={loading ? "…" : String(stats.total)} sub={`Avg mag ${stats.avgMag}`} accent="text-sky-400" />
              <KpiCard icon={BarChart3} label="Peak Magnitude" value={loading ? "…" : stats.maxMag} sub="Strongest in window" accent="text-amber-400" />
              <KpiCard icon={AlertTriangle} label="Tsunami Alerts" value={loading ? "…" : String(stats.tsunamis)} sub={`Avg depth ${stats.avgDepth}`} accent="text-rose-400" />
              <KpiCard icon={ShieldCheck} label="Quarantined Rows" value={loading ? "…" : String(stats.quarantined)} sub="Rejected by schema" accent="text-emerald-400" />
            </section>

            <section className="grid gap-6 lg:grid-cols-3">
              {/* Magnitude Histogram */}
              <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 lg:col-span-2">
                <h2 className="text-sm font-semibold text-white">Magnitude Distribution</h2>
                <p className="text-xs text-slate-400">Event frequency across Richter / moment bins</p>
                <div className="mt-6 space-y-3.5">
                  {stats.magBuckets.map((b) => {
                    const pct = Math.round((b.count / maxBucket) * 100);
                    return (
                      <div key={b.label} className="grid grid-cols-[64px_1fr_44px] items-center gap-3 text-xs">
                        <span className="font-mono text-slate-300">{b.label}</span>
                        <div className="h-3 overflow-hidden rounded-full bg-slate-800/80">
                          <div className={`h-full rounded-full ${b.color} transition-all`} style={{ width: `${pct}%` }} />
                        </div>
                        <span className="text-right font-mono text-slate-400">{b.count}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Depth Breakdown */}
              <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
                <h2 className="text-sm font-semibold text-white">Depth Regimes</h2>
                <p className="text-xs text-slate-400">Share of shallow, intermediate & deep quakes</p>
                <div className="mt-6 space-y-4">
                  {(["shallow", "intermediate", "deep"] as const).map((key) => {
                    const count = stats.depthCounts[key];
                    const share = stats.total ? Math.round((count / stats.total) * 100) : 0;
                    const barColor =
                      key === "shallow" ? "bg-emerald-400" : key === "intermediate" ? "bg-amber-400" : "bg-indigo-400";
                    return (
                      <div key={key} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="capitalize text-slate-200">{key}</span>
                          <span className="font-mono text-slate-400">
                            {count} ({share}%)
                          </span>
                        </div>
                        <div className="h-2.5 overflow-hidden rounded-full bg-slate-800/80">
                          <div className={`h-full rounded-full ${barColor}`} style={{ width: `${share}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Top Strongest Events */}
            <section className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-white">Top Strongest Events</h2>
                  <p className="text-xs text-slate-400">Click any event to open its detail card</p>
                </div>
                <button
                  onClick={() => setActiveTab("catalog")}
                  className="text-xs font-medium text-sky-400 hover:text-sky-300"
                >
                  View full catalog &rarr;
                </button>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {stats.topEvents.map((ev) => (
                  <button
                    key={ev.event_id}
                    onClick={() => setSelectedEvent(ev)}
                    className="flex flex-col items-start rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-left transition hover:border-sky-500/50 hover:bg-slate-900"
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className={`rounded-md border px-2 py-0.5 font-mono text-xs font-semibold ${getMagBadgeStyle(ev.mag)}`}>
                        M {ev.mag?.toFixed(1) ?? "N/A"}
                      </span>
                      <span className="font-mono text-[10px] text-slate-500">
                        {ev.depth_km.toFixed(0)} km
                      </span>
                    </div>
                    <p className="mt-2.5 line-clamp-2 text-xs font-medium text-white">{ev.place}</p>
                    <span className="mt-1.5 text-[10px] text-slate-500">
                      {ev.event_time_utc.replace("T", " ").slice(0, 16)} UTC
                    </span>
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: SPATIAL & DEPTH */}
        {activeTab === "spatial" && (
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-semibold text-white">Global Epicenter Map</h2>
                    <p className="text-xs text-slate-400">Longitude vs. Latitude — size scales by magnitude</p>
                  </div>
                  <div className="flex gap-3 text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-sky-400" /> Standard</span>
                    <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-rose-400" /> Tsunami</span>
                  </div>
                </div>
                <svg viewBox="-180 -90 360 180" className="mt-4 h-72 w-full rounded-xl border border-slate-800 bg-[#040710]">
                  {[-60, -30, 0, 30, 60].map((lat) => (
                    <line key={`lat-${lat}`} x1="-180" y1={-lat} x2="180" y2={-lat} stroke="#131c31" strokeWidth="0.5" />
                  ))}
                  {[-120, -60, 0, 60, 120].map((lon) => (
                    <line key={`lon-${lon}`} x1={lon} y1="-90" x2={lon} y2="90" stroke="#131c31" strokeWidth="0.5" />
                  ))}
                  {filteredEvents.map((ev) => (
                    <circle
                      key={ev.event_id}
                      cx={ev.longitude}
                      cy={-ev.latitude}
                      r={Math.max(1.8, (ev.mag ?? 2.5) * 0.8)}
                      fill={ev.tsunami ? "#fb7185" : "#38bdf8"}
                      fillOpacity={0.8}
                      stroke={selectedEvent?.event_id === ev.event_id ? "#fff" : "none"}
                      strokeWidth={1.2}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredEvent(ev)}
                      onMouseLeave={() => setHoveredEvent(null)}
                      onClick={() => setSelectedEvent(ev)}
                    />
                  ))}
                </svg>
              </div>

              <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
                <h2 className="text-sm font-semibold text-white">Depth vs. Magnitude Scatter</h2>
                <p className="text-xs text-slate-400">Hypocenter depth (0–700 km) plotted against magnitude (0–9)</p>
                <svg viewBox="0 0 700 220" className="mt-4 h-60 w-full rounded-xl border border-slate-800 bg-[#040710]">
                  {[40, 90, 140, 190].map((y) => (
                    <line key={`gy-${y}`} x1="28" y1={y} x2="684" y2={y} stroke="#131c31" strokeWidth="1" />
                  ))}
                  {filteredEvents.map((ev) => {
                    const x = Math.min(678, Math.max(32, (ev.depth_km / 700) * 646 + 32));
                    const y = Math.min(198, Math.max(18, 198 - ((ev.mag ?? 0) / 9) * 176));
                    return (
                      <circle
                        key={`d-${ev.event_id}`}
                        cx={x}
                        cy={y}
                        r={Math.max(3.5, (ev.mag ?? 2) * 1.1)}
                        fill={ev.tsunami ? "#fb7185" : "#34d399"}
                        fillOpacity={0.72}
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredEvent(ev)}
                        onMouseLeave={() => setHoveredEvent(null)}
                        onClick={() => setSelectedEvent(ev)}
                      />
                    );
                  })}
                </svg>
              </div>
            </div>

            {/* Live Inspector Sidebar */}
            <aside className="h-fit rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
              <h2 className="text-sm font-semibold text-white">Event Inspector</h2>
              <p className="text-xs text-slate-400">Hover or click any point on the plots</p>
              {activeInspector ? (
                <div className="mt-4 space-y-3 text-xs">
                  <div className="flex items-center gap-2">
                    <span className={`rounded-md border px-2 py-0.5 font-mono font-semibold ${getMagBadgeStyle(activeInspector.mag)}`}>
                      M {activeInspector.mag?.toFixed(1) ?? "N/A"}
                    </span>
                    <span className={`rounded-full px-2 py-0.5 font-medium capitalize ${getDepthPillStyle(activeInspector.depth_category)}`}>
                      {activeInspector.depth_category}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-white">{activeInspector.title}</p>
                  <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-[11px]">
                    <div className="flex justify-between"><span className="text-slate-500">Event ID</span><span className="text-slate-200">{activeInspector.event_id}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">Latitude</span><span className="text-slate-200">{activeInspector.latitude.toFixed(3)}&deg;</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">Longitude</span><span className="text-slate-200">{activeInspector.longitude.toFixed(3)}&deg;</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">Depth</span><span className="text-slate-200">{activeInspector.depth_km.toFixed(1)} km</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">Tsunami</span><span className={activeInspector.tsunami ? "text-rose-400" : "text-emerald-400"}>{activeInspector.tsunami ? "Flagged" : "None"}</span></div>
                  </div>
                </div>
              ) : (
                <div className="mt-6 rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-500">
                  No event selected yet.
                </div>
              )}
            </aside>
          </div>
        )}

        {/* TAB 3: CATALOG TABLE */}
        {activeTab === "catalog" && (
          <section className="overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-900/60">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-3.5">
              <div>
                <h2 className="text-sm font-semibold text-white">Validated Earthquake Catalog</h2>
                <p className="text-xs text-slate-400">Showing {Math.min(filteredEvents.length, 75)} of {filteredEvents.length} records</p>
              </div>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs text-white"
              >
                <option value="time_ms">Sort: Most recent</option>
                <option value="mag">Sort: Highest magnitude</option>
                <option value="depth_km">Sort: Deepest first</option>
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-950/70 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-5 py-3">Time (UTC)</th>
                    <th className="px-5 py-3">Mag</th>
                    <th className="px-5 py-3">Event</th>
                    <th className="px-5 py-3">Depth</th>
                    <th className="px-5 py-3">Regime</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {filteredEvents.slice(0, 75).map((ev) => (
                    <tr
                      key={ev.event_id}
                      onClick={() => setSelectedEvent(ev)}
                      className="cursor-pointer transition hover:bg-slate-800/50"
                    >
                      <td className="whitespace-nowrap px-5 py-3 font-mono text-xs text-slate-300">
                        {ev.event_time_utc.replace("T", " ").slice(0, 19)}
                      </td>
                      <td className="px-5 py-3">
                        <span className={`inline-flex rounded-md border px-2 py-0.5 font-mono text-xs font-semibold ${getMagBadgeStyle(ev.mag)}`}>
                          {ev.mag !== null ? ev.mag.toFixed(1) : "N/A"}
                        </span>
                      </td>
                      <td className="px-5 py-3 font-medium text-white">
                        <div className="flex items-center gap-2">
                          <span>{ev.title}</span>
                          {ev.tsunami === 1 && (
                            <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-rose-300">
                              Tsunami
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 font-mono text-xs text-slate-300">
                        {ev.depth_km.toFixed(1)} km
                      </td>
                      <td className="px-5 py-3">
                        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${getDepthPillStyle(ev.depth_category)}`}>
                          {ev.depth_category}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* TAB 4: VALIDATION & ETL */}
        {activeTab === "validation" && (
          <div className="space-y-6">
            <section className="grid gap-4 md:grid-cols-3">
              <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
                <Database className="h-5 w-5 text-sky-400" />
                <h3 className="mt-3 text-sm font-semibold text-white">1. Extract (USGS FDSN)</h3>
                <p className="mt-1 text-xs text-slate-400">
                  Live GeoJSON feed queried from <code className="text-sky-300">earthquake.usgs.gov</code> using your selected window and magnitude threshold.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
                <ShieldCheck className="h-5 w-5 text-emerald-400" />
                <h3 className="mt-3 text-sm font-semibold text-white">2. Transform & Validate</h3>
                <p className="mt-1 text-xs text-slate-400">
                  Mirrors Python Pydantic checks: non-empty ID, valid epoch timestamp, lat/lon bounds, and depth range before deduplication by <code className="text-emerald-300">event_id</code>.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
                <Download className="h-5 w-5 text-amber-400" />
                <h3 className="mt-3 text-sm font-semibold text-white">3. Serve & Export CSV</h3>
                <p className="mt-1 text-xs text-slate-400">
                  Stateless API route compatible with Vercel serverless hosting, exporting clean <code className="text-amber-300">earthquakes_clean.csv</code> on demand.
                </p>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
              <h2 className="text-sm font-semibold text-white">Quarantine Audit Log</h2>
              <p className="text-xs text-slate-400">Records rejected during the latest sync ({data?.meta.fetched ?? 0} fetched)</p>
              <div className="mt-4 space-y-3">
                {(data?.quarantined ?? []).length === 0 ? (
                  <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-4 text-sm text-emerald-200">
                    100% pass rate — all {data?.meta.fetched ?? 0} records cleared schema and range checks.
                  </div>
                ) : (
                  (data?.quarantined ?? []).map((item: QuarantinedEvent, idx) => (
                    <div key={`${item.event_id ?? "q"}-${idx}`} className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-3.5 text-xs">
                      <p className="font-mono font-semibold text-amber-300">{item.event_id ?? "Missing event_id"}</p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-300">
                        {item.reasons.map((r) => <li key={r}>{r}</li>)}
                      </ul>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        )}
      </main>

      {/* Event Detail Modal */}
      {selectedEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-950 p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className={`rounded-md border px-2 py-0.5 font-mono text-xs font-semibold ${getMagBadgeStyle(selectedEvent.mag)}`}>
                    M {selectedEvent.mag?.toFixed(1) ?? "N/A"}
                  </span>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${getDepthPillStyle(selectedEvent.depth_category)}`}>
                    {selectedEvent.depth_category}
                  </span>
                </div>
                <h3 className="mt-2 text-lg font-semibold text-white">{selectedEvent.title}</h3>
              </div>
              <button
                onClick={() => setSelectedEvent(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-slate-900/50 p-4 font-mono text-xs">
              <div><p className="text-slate-500">Event ID</p><p className="text-white">{selectedEvent.event_id}</p></div>
              <div><p className="text-slate-500">Time (UTC)</p><p className="text-white">{selectedEvent.event_time_utc.replace("T", " ").slice(0, 19)}</p></div>
              <div><p className="text-slate-500">Latitude</p><p className="text-white">{selectedEvent.latitude.toFixed(4)}&deg;</p></div>
              <div><p className="text-slate-500">Longitude</p><p className="text-white">{selectedEvent.longitude.toFixed(4)}&deg;</p></div>
              <div><p className="text-slate-500">Depth</p><p className="text-white">{selectedEvent.depth_km.toFixed(1)} km</p></div>
              <div><p className="text-slate-500">Tsunami Flag</p><p className={selectedEvent.tsunami ? "text-rose-400" : "text-emerald-400"}>{selectedEvent.tsunami ? "Yes" : "No"}</p></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function KpiCard({
  icon: Icon,
  label,
  value,
  sub,
  accent,
}: {
  icon: typeof Activity;
  label: string;
  value: string;
  sub: string;
  accent: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4">
      <div className="flex items-center justify-between text-xs font-medium text-slate-400">
        <span>{label}</span>
        <Icon className={`h-4 w-4 ${accent}`} />
      </div>
      <p className="mt-2 text-2xl font-bold tracking-tight text-white">{value}</p>
      <p className="mt-1 text-[11px] text-slate-500">{sub}</p>
    </div>
  );
}