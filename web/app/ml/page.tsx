"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { Activity, ArrowLeft, Cpu } from "lucide-react";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

interface PredictionResponse {
  prediction: number;
  probability: number;
  error?: string;
}

export default function MlPredictorPage() {
  const [form, setForm] = useState({
    latitude: 35.6,
    longitude: 139.7,
    depth_km: 42.0,
    month: 11,
    day: 18,
    hour_utc: 6,
    region: "Japan",
    mag_type: "mww",
    day_of_week: "Wednesday",
  });

  const [result, setResult] = useState<PredictionResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/api/predict`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error(`Prediction request failed (${res.status})`);
      const data = (await res.json()) as PredictionResponse;
      if (data.error) throw new Error(data.error);
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to run prediction");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#060913] text-slate-100">
      <header className="border-b border-slate-800/80 bg-[#060913]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-500/15 text-amber-300">
              <Cpu className="h-5 w-5" />
            </div>
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-400">
                Project 2 · scikit-learn
              </span>
              <h1 className="text-xl font-semibold text-white">M&ge;4.0 Magnitude Predictor</h1>
            </div>
          </div>

          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800"
          >
            <ArrowLeft className="h-4 w-4 text-sky-400" />
            Back to ETL &amp; EDA
          </Link>
        </div>
      </header>

      <main className="mx-auto grid max-w-5xl gap-6 px-6 py-8 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="grid gap-4 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-6 sm:grid-cols-2 lg:col-span-7"
        >
          <label className="text-xs text-slate-400">
            Latitude
            <input
              type="number"
              step="any"
              value={form.latitude}
              onChange={(e) => setForm({ ...form, latitude: Number(e.target.value) })}
              className="mt-1 w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white"
              required
            />
          </label>
          <label className="text-xs text-slate-400">
            Longitude
            <input
              type="number"
              step="any"
              value={form.longitude}
              onChange={(e) => setForm({ ...form, longitude: Number(e.target.value) })}
              className="mt-1 w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white"
              required
            />
          </label>
          <label className="text-xs text-slate-400">
            Depth (km)
            <input
              type="number"
              step="any"
              value={form.depth_km}
              onChange={(e) => setForm({ ...form, depth_km: Number(e.target.value) })}
              className="mt-1 w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white"
              required
            />
          </label>
          <label className="text-xs text-slate-400">
            Region
            <input
              type="text"
              value={form.region}
              onChange={(e) => setForm({ ...form, region: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white"
              required
            />
          </label>
          <label className="text-xs text-slate-400">
            Month
            <input
              type="number"
              min={1}
              max={12}
              value={form.month}
              onChange={(e) => setForm({ ...form, month: Number(e.target.value) })}
              className="mt-1 w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white"
              required
            />
          </label>
          <label className="text-xs text-slate-400">
            Day
            <input
              type="number"
              min={1}
              max={31}
              value={form.day}
              onChange={(e) => setForm({ ...form, day: Number(e.target.value) })}
              className="mt-1 w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white"
              required
            />
          </label>
          <label className="text-xs text-slate-400">
            Hour UTC
            <input
              type="number"
              min={0}
              max={23}
              value={form.hour_utc}
              onChange={(e) => setForm({ ...form, hour_utc: Number(e.target.value) })}
              className="mt-1 w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white"
              required
            />
          </label>
          <label className="text-xs text-slate-400">
            Mag Type
            <select
              value={form.mag_type}
              onChange={(e) => setForm({ ...form, mag_type: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white"
            >
              <option value="mww">mww</option>
              <option value="mwb">mwb</option>
              <option value="mwr">mwr</option>
              <option value="mb">mb</option>
              <option value="ml">ml</option>
            </select>
          </label>
          <label className="text-xs text-slate-400 sm:col-span-2">
            Day of Week
            <select
              value={form.day_of_week}
              onChange={(e) => setForm({ ...form, day_of_week: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white"
            >
              {["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map(
                (d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                )
              )}
            </select>
          </label>

          <div className="sm:col-span-2 pt-2">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-300 disabled:opacity-60"
            >
              <Activity className="h-4 w-4" />
              {loading ? "Scoring..." : "Run Pipeline Prediction"}
            </button>
          </div>
        </form>

        <aside className="flex flex-col justify-between rounded-2xl border border-slate-800/80 bg-slate-900/60 p-6 lg:col-span-5">
          <div>
            <h2 className="text-sm font-semibold text-white">Model Output</h2>
            <p className="text-xs text-slate-400">Loaded from models/earthquake_pipeline.joblib</p>

            {error && (
              <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-950/40 p-3 text-xs text-rose-200">
                {error}
              </div>
            )}

            {result ? (
              <div className="mt-4 space-y-3 rounded-xl border border-slate-800 bg-slate-950 p-4">
                <div className="text-xs uppercase tracking-wider text-slate-400">Predicted Class</div>
                <div className="text-xl font-bold text-white">
                  {result.prediction === 1 ? "4.0 or above (1)" : "Below 4.0 (0)"}
                </div>
                <div className="font-mono text-sm text-amber-300">
                  P(M&ge;4.0): {(result.probability * 100).toFixed(1)}%
                </div>
              </div>
            ) : (
              <div className="mt-4 rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-500">
                Submit features to score a live event.
              </div>
            )}
          </div>
        </aside>
      </main>
    </div>
  );
}