export const TIME_TRIALS_KEY = "kdbc-time-trials-v1";
export const STROKE_REVIEWS_KEY = "kdbc-stroke-reviews-v1";
export const CHECKPOINTS = ["Early", "Mid", "Pre-race"] as const;

export type TimeTrial = {
  id: string;
  date: string;
  checkpoint: "" | (typeof CHECKPOINTS)[number];
  crew: string;
  boat: string;
  distance: number;
  seconds: number;
  rate: number | null;
  conditions: string;
  coach: string;
  notes: string;
};

// Same column order as the "Time trials" tab in KDBC 2027 Club Records. Its last column is a formula, so it is left out.
export const SHEET_COLUMNS = ["Date", "Checkpoint", "Crew or paddler", "Boat or seat", "Distance (m)", "Time (seconds)", "Stroke rate (spm)", "Conditions", "Coach", "Notes"];

const text = (value: unknown) => typeof value === "string" ? value : "";
const positive = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value > 0;

export function localDay(now = new Date()) {
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
}

// Accepts 58.4 or 1:02.5 and returns seconds.
export function parseTime(value: string) {
  const match = /^(?:(\d{1,2}):([0-5]?\d(?:\.\d+)?)|(\d+(?:\.\d+)?))$/.exec(value.trim().replace(",", "."));
  if (!match) return null;
  const seconds = match[3] ? Number(match[3]) : Number(match[1]) * 60 + Number(match[2]);
  return seconds > 0 ? Math.round(seconds * 100) / 100 : null;
}

export function formatTime(seconds: number) {
  const hundredths = Math.round(seconds * 100);
  const minutes = Math.floor(hundredths / 6000);
  const rest = (hundredths % 6000) / 100;
  const shown = rest.toFixed(hundredths % 10 ? 2 : 1);
  return minutes ? `${minutes}:${rest < 10 ? "0" : ""}${shown}` : `${shown} s`;
}

export function parseTrials(value: string | null): TimeTrial[] {
  try {
    const saved: unknown = JSON.parse(value ?? "[]");
    if (!Array.isArray(saved)) return [];
    return saved.filter((item) => item && typeof item.id === "string" && /^\d{4}-\d\d-\d\d$/.test(text(item.date)) && positive(item.distance) && positive(item.seconds)).map((item) => ({
      id: item.id,
      date: item.date,
      checkpoint: CHECKPOINTS.includes(item.checkpoint) ? item.checkpoint : "",
      crew: text(item.crew),
      boat: text(item.boat),
      distance: item.distance,
      seconds: item.seconds,
      rate: positive(item.rate) ? item.rate : null,
      conditions: text(item.conditions),
      coach: text(item.coach),
      notes: text(item.notes),
    }));
  } catch {
    return [];
  }
}

export const newestFirst = (a: TimeTrial, b: TimeTrial) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id);
export const per100 = (trial: TimeTrial) => trial.seconds / trial.distance * 100;
export const metresPerStroke = (trial: TimeTrial) => trial.rate ? trial.distance / (trial.seconds / 60 * trial.rate) : null;

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

// The last earlier trial that can fairly be compared: same crew, same boat or seat, same distance.
export function previousTrial(trial: TimeTrial, trials: TimeTrial[]) {
  return trials.filter((item) => item.date < trial.date && item.distance === trial.distance && same(item.crew, trial.crew) && same(item.boat, trial.boat)).sort(newestFirst)[0] ?? null;
}

// Text starting with = + - or @ would run as a formula in a spreadsheet, so it is marked as plain text.
const cell = (value: string | number | null) => {
  if (typeof value === "number") return String(value);
  const plain = (value ?? "").replace(/\s+/g, " ").trim();
  return /^[=+\-@]/.test(plain) ? `'${plain}` : plain;
};

const sheetRow = (trial: TimeTrial) => [trial.date, trial.checkpoint, trial.crew, trial.boat, trial.distance, trial.seconds, trial.rate, trial.conditions, trial.coach, trial.notes].map(cell);
const oldestFirst = (trials: TimeTrial[]) => [...trials].sort(newestFirst).reverse();

// Rows to paste straight into the sheet, without the header.
export const trialsForPasting = (trials: TimeTrial[]) => oldestFirst(trials).map((trial) => sheetRow(trial).join("\t")).join("\n");

export const trialsAsCsv = (trials: TimeTrial[]) => [SHEET_COLUMNS, ...oldestFirst(trials).map(sheetRow)]
  .map((row) => row.map((value) => /[",]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value).join(",")).join("\r\n");
