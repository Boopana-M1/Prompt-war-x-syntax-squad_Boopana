"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { OrchestratorEvent } from "@/lib/events";

export default function Phase1CheckpointPage() {
  const [eventType, setEventType] = useState("College tech fest");
  const [date, setDate] = useState("");
  const [budget, setBudget] = useState("50000");
  const [guests, setGuests] = useState("150");
  const [running, setRunning] = useState(false);
  const [httpError, setHttpError] = useState<string | null>(null);
  const [events, setEvents] = useState<OrchestratorEvent[]>([]);

  useEffect(() => {
    const nextWeek = new Date(Date.now() + 7 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    setDate(nextWeek);
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setRunning(true);
    setHttpError(null);
    setEvents([]);

    try {
      const response = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventType,
          date,
          budget: Number(budget),
          guests: Number(guests),
        }),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        setHttpError(body.error || `Request failed (${response.status})`);
        return;
      }

      const reader = response.body?.getReader();
      if (!reader) {
        setHttpError("ReadableStream not supported by browser.");
        return;
      }

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";

        for (const chunk of parts) {
          const line = chunk
            .split("\n")
            .find((l) => l.startsWith("data: "));
          if (!line) continue;
          const jsonText = line.slice(6);
          const parsed = JSON.parse(jsonText) as OrchestratorEvent;
          setEvents((prev) => [...prev, parsed]);
        }
      }
    } catch (err) {
      setHttpError(
        err instanceof Error ? err.message : "Failed to stream plan events."
      );
    } finally {
      setRunning(false);
    }
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 font-mono">
      <h1 className="text-xl font-bold">
        Phase 1 Checkpoint — Raw Orchestrator SSE Stream
      </h1>
      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
        Temporary verification page for POST /api/plan. Set GEMINI_API_KEY in
        .env.local and run to inspect raw streamed events.
      </p>

      <form
        onSubmit={handleSubmit}
        className="mt-6 grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-900"
      >
        <label className="flex flex-col gap-1 text-xs">
          Event type
          <input
            type="text"
            value={eventType}
            onChange={(e) => setEventType(e.target.value)}
            required
            className="rounded border border-slate-300 px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs">
          Date
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
            className="rounded border border-slate-300 px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs">
          Budget (INR)
          <input
            type="number"
            min={1}
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            required
            className="rounded border border-slate-300 px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs">
          Guests
          <input
            type="number"
            min={1}
            max={5000}
            value={guests}
            onChange={(e) => setGuests(e.target.value)}
            required
            className="rounded border border-slate-300 px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </label>
        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={running}
            className="rounded bg-slate-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900"
          >
            {running ? "Streaming events..." : "Run Phase 1 Pipeline"}
          </button>
        </div>
      </form>

      {httpError && (
        <div className="mt-4 rounded border border-red-300 bg-red-50 p-3 text-xs text-red-700 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300">
          {httpError}
        </div>
      )}

      <section className="mt-6">
        <h2 className="text-sm font-semibold">
          Streamed Events ({events.length})
        </h2>
        <div className="mt-2 space-y-2">
          {events.map((evt, idx) => (
            <pre
              key={`${evt.type}-${idx}`}
              className="overflow-x-auto rounded border border-slate-200 bg-slate-100 p-3 text-xs dark:border-slate-800 dark:bg-slate-900"
            >
              {JSON.stringify(evt, null, 2)}
            </pre>
          ))}
        </div>
      </section>
    </main>
  );
}
