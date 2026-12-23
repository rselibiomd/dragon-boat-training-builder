"use client";

import { useEffect, useState } from "react";
import { CHECKPOINTS, TIME_TRIALS_KEY, formatTime, metresPerStroke, newestFirst, parseTime, parseTrials, per100, previousTrial, trialsAsCsv, trialsForPasting, type TimeTrial } from "./time-trials";
import { localDay } from "./session-store";

const emptyForm = () => ({ date: localDay(), checkpoint: "" as TimeTrial["checkpoint"], crew: "", boat: "Full boat", distance: "200", time: "", rate: "", conditions: "", coach: "", notes: "" });

function comparison(trial: TimeTrial, trials: TimeTrial[]) {
  const previous = previousTrial(trial, trials);
  if (!previous) return "";
  const change = per100(trial) - per100(previous);
  const result = Math.abs(change) < 0.05 ? "Same pace as" : `${Math.abs(change).toFixed(1)} s per 100 m ${change < 0 ? "faster" : "slower"} than`;
  return `${result} ${previous.date}. Then: ${previous.conditions || "conditions not recorded"}. Now: ${trial.conditions || "conditions not recorded"}.`;
}

export default function TimeTrialsPanel({ showNotice }: { showNotice: (message: string) => void }) {
  const [trials, setTrials] = useState<TimeTrial[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setTrials(parseTrials(window.localStorage.getItem(TIME_TRIALS_KEY))));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const set = (patch: Partial<ReturnType<typeof emptyForm>>) => setForm((current) => ({ ...current, ...patch }));

  function store(next: TimeTrial[]) {
    try {
      window.localStorage.setItem(TIME_TRIALS_KEY, JSON.stringify(next));
    } catch {
      setError("This browser could not save. Copy the result somewhere else.");
      return false;
    }
    setTrials(next);
    return true;
  }

  function save() {
    const seconds = parseTime(form.time);
    const distance = Number(form.distance);
    const rate = form.rate.trim() ? Number(form.rate) : null;
    if (!form.date) return setError("Pick the date.");
    if (!form.crew.trim()) return setError("Add the crew or paddler.");
    if (!(distance > 0)) return setError("Add the distance in metres.");
    if (seconds === null) return setError("Add the time as seconds (58.4) or minutes and seconds (1:02.5).");
    if (rate !== null && !(rate >= 20 && rate <= 150)) return setError("Stroke rate should be between 20 and 150 spm, or blank.");
    const trial: TimeTrial = {
      id: editingId || `trial-${Date.now()}`,
      date: form.date, checkpoint: form.checkpoint, crew: form.crew.trim(), boat: form.boat.trim(), distance, seconds, rate,
      conditions: form.conditions.trim(), coach: form.coach.trim(), notes: form.notes.trim(),
    };
    if (!store([trial, ...trials.filter((item) => item.id !== trial.id)])) return;
    showNotice(editingId ? "Time trial updated" : "Time trial saved on this device");
    setError("");
    setEditingId("");
    setForm((current) => ({ ...current, crew: editingId ? "" : current.crew, time: "", rate: "", notes: "" }));
  }

  function edit(trial: TimeTrial) {
    setEditingId(trial.id);
    setError("");
    setForm({ ...trial, distance: String(trial.distance), time: String(trial.seconds), rate: trial.rate ? String(trial.rate) : "" });
    document.getElementById("time-trials-title")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function cancel() {
    setEditingId("");
    setError("");
    setForm(emptyForm());
  }

  function remove(id: string) {
    if (!window.confirm("Delete this time trial?")) return;
    if (store(trials.filter((item) => item.id !== id)) && editingId === id) cancel();
  }

  async function copyRows() {
    try {
      await navigator.clipboard.writeText(trialsForPasting(trials));
      showNotice("Copied. Paste into the first empty Date cell");
    } catch {
      showNotice("Could not copy. Use Download CSV");
    }
  }

  function downloadCsv() {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([`\uFEFF${trialsAsCsv(trials)}`], { type: "text/csv;charset=utf-8" }));
    link.download = `kdbc-time-trials-${localDay()}.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 0);
  }

  return (
    <section className="practice-review time-trials" aria-labelledby="time-trials-title">
      <div className="review-heading"><div><p className="eyebrow">Is the boat faster?</p><h2 id="time-trials-title">Time trials</h2><p>Use the same distance each time, and record the conditions. Wind and current can change a time more than training does.</p></div><span>{trials.length} saved</span></div>
      <div className="review-grid">
        <label><span>Date</span><input onChange={(event) => set({ date: event.target.value })} type="date" value={form.date} /></label>
        <label><span>Checkpoint</span><select onChange={(event) => set({ checkpoint: event.target.value as TimeTrial["checkpoint"] })} value={form.checkpoint}><option value="">Other test</option>{CHECKPOINTS.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label><span>Crew or paddler</span><input onChange={(event) => set({ crew: event.target.value })} value={form.crew} /></label>
        <label><span>Boat or seat</span><input onChange={(event) => set({ boat: event.target.value })} value={form.boat} /></label>
        <label><span>Distance (m)</span><input inputMode="numeric" min="1" onChange={(event) => set({ distance: event.target.value })} type="number" value={form.distance} /></label>
        <label><span>Time</span><input onChange={(event) => set({ time: event.target.value })} placeholder="58.4 or 1:02.5" value={form.time} /></label>
        <label><span>Average rate (spm)</span><input inputMode="decimal" onChange={(event) => set({ rate: event.target.value })} placeholder="Measured, or leave blank" type="number" value={form.rate} /></label>
        <label><span>Conditions</span><input onChange={(event) => set({ conditions: event.target.value })} placeholder="Wind, current, water" value={form.conditions} /></label>
        <label><span>Coach</span><input onChange={(event) => set({ coach: event.target.value })} value={form.coach} /></label>
        <label><span>Notes</span><input onChange={(event) => set({ notes: event.target.value })} value={form.notes} /></label>
      </div>
      {error && <p className="time-trial-error" role="alert">{error}</p>}
      <button className="review-save" onClick={save} type="button">{editingId ? "Update time trial" : "Save time trial"}</button>
      {editingId && <button className="review-cancel" onClick={cancel} type="button">Cancel editing</button>}
      {trials.length > 0 && <div className="review-history">
        <h3>Results</h3>
        <div className="time-trial-export"><button onClick={copyRows} type="button">Copy for club records sheet</button><button onClick={downloadCsv} type="button">Download CSV</button></div>
        {[...trials].sort(newestFirst).map((trial) => {
          const metres = metresPerStroke(trial);
          const change = comparison(trial, trials);
          return <article key={trial.id}><div><strong>{trial.crew}: {trial.distance} m in {formatTime(trial.seconds)}</strong><span>{[trial.date, trial.checkpoint, trial.boat, `${per100(trial).toFixed(1)} s per 100 m`, trial.rate && `${trial.rate} spm`, metres && `about ${metres.toFixed(1)} m per stroke`].filter(Boolean).join(" · ")}</span>{change && <small>{change}</small>}</div><div><button onClick={() => edit(trial)} type="button">Edit</button><button onClick={() => remove(trial.id)} type="button">Delete</button></div></article>;
        })}
      </div>}
    </section>
  );
}
