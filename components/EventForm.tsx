"use client";

import { Calendar, IndianRupee, Sparkles, Users } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { EventInputSchema, type EventInput } from "@/lib/schemas";

const PRESET_EVENT_TYPES = [
  "College fest",
  "Workshop",
  "Birthday party",
  "Wedding",
  "Corporate event",
  "Other",
] as const;

interface EventFormProps {
  disabled: boolean;
  onSubmit: (input: EventInput) => void;
}

export function EventForm({ disabled, onSubmit }: EventFormProps) {
  const [selectedType, setSelectedType] = useState<string>("College fest");
  const [customType, setCustomType] = useState<string>("");
  const [date, setDate] = useState<string>("");
  const [minDate, setMinDate] = useState<string>("");
  const [budget, setBudget] = useState<string>("50000");
  const [guests, setGuests] = useState<string>("120");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    const nextWeek = new Date(Date.now() + 7 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    setMinDate(today);
    setDate((prev) => prev || nextWeek);
  }, []);

  const effectiveEventType =
    selectedType === "Other" ? customType.trim() : selectedType;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const parsed = EventInputSchema.safeParse({
      eventType: effectiveEventType,
      date,
      budget,
      guests,
    });

    if (!parsed.success) {
      const flattened = parsed.error.flatten().fieldErrors;
      setFieldErrors({
        eventType: flattened.eventType?.[0] ?? "",
        date: flattened.date?.[0] ?? "",
        budget: flattened.budget?.[0] ?? "",
        guests: flattened.guests?.[0] ?? "",
      });
      return;
    }

    setFieldErrors({});
    onSubmit(parsed.data);
  }

  return (
    <section
      aria-labelledby="event-form-heading"
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="mb-5 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="event-form-heading"
            className="text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            Event Details
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Describe your event and let the trio plan, budget, and stress-test it.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <fieldset disabled={disabled} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="event-type"
              className="text-xs font-medium uppercase tracking-wide text-slate-600 dark:text-slate-400"
            >
              Event type
            </label>
            <select
              id="event-type"
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {PRESET_EVENT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
            {fieldErrors.eventType && selectedType !== "Other" && (
              <p className="text-xs text-rose-600 dark:text-rose-400">
                {fieldErrors.eventType}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="event-date"
              className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-slate-600 dark:text-slate-400"
            >
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              Date
            </label>
            <input
              id="event-date"
              type="date"
              min={minDate}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            {fieldErrors.date && (
              <p className="text-xs text-rose-600 dark:text-rose-400">
                {fieldErrors.date}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="event-budget"
              className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-slate-600 dark:text-slate-400"
            >
              <IndianRupee className="h-3.5 w-3.5" aria-hidden="true" />
              Total budget (INR)
            </label>
            <input
              id="event-budget"
              type="number"
              min={1}
              step={500}
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              placeholder="50000"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            {fieldErrors.budget && (
              <p className="text-xs text-rose-600 dark:text-rose-400">
                {fieldErrors.budget}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="event-guests"
              className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-slate-600 dark:text-slate-400"
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              Guests (1–5,000)
            </label>
            <input
              id="event-guests"
              type="number"
              min={1}
              max={5000}
              value={guests}
              onChange={(e) => setGuests(e.target.value)}
              placeholder="120"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            {fieldErrors.guests && (
              <p className="text-xs text-rose-600 dark:text-rose-400">
                {fieldErrors.guests}
              </p>
            )}
          </div>

          {selectedType === "Other" && (
            <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-4">
              <label
                htmlFor="custom-event-type"
                className="text-xs font-medium uppercase tracking-wide text-slate-600 dark:text-slate-400"
              >
                Specify your event type
              </label>
              <input
                id="custom-event-type"
                type="text"
                value={customType}
                onChange={(e) => setCustomType(e.target.value)}
                placeholder="e.g., Community hackathon, Baby shower, Art exhibition"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              {fieldErrors.eventType && (
                <p className="text-xs text-rose-600 dark:text-rose-400">
                  {fieldErrors.eventType}
                </p>
              )}
            </div>
          )}
        </fieldset>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            All Gemini calls run securely on the server. Up to 2 automated review revisions.
          </p>
          <button
            type="submit"
            disabled={disabled}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>{disabled ? "Agents Planning..." : "Generate Event Plan"}</span>
          </button>
        </div>
      </form>
    </section>
  );
}
