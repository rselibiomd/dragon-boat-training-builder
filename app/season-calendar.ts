// KDBC 2027 season calendar.
// Source: "KDBC 2027 Season Plan (draft)", as updated 8 Dec 2026 (Nico S).
// Festival dates marked tentative are estimates from previous years; confirm them when organizers publish.

export type SeasonFocus = "Stability" | "Technique" | "Endurance" | "Power" | "Speed";

export type Festival = {
  name: string;
  start: string;
  end: string;
  tentative: boolean;
};

export type WaterWeek = {
  week: number;
  phase: string;
  theme: string;
  rate: string;
  focus: SeasonFocus;
};

export type FoundationBlock = {
  block: string;
  name: string;
  firstWeek: number;
  lastWeek: number;
  focus: string;
};

export const SEASON_YEAR = 2027;
export const RACE_PACE_SPM = 69;
export const FOUNDATION_START = "2027-02-01";
export const WATER_START = "2027-04-26";
export const SEASON_END = "2027-09-12";
export const FITNESS_TEST_WEEKS = ["2027-02-01", "2027-03-08", "2027-04-19"];

export const FESTIVALS: Festival[] = [
  { name: "Ottawa", start: "2027-06-18", end: "2027-06-20", tentative: false },
  { name: "Montreal", start: "2027-07-16", end: "2027-07-18", tentative: false },
  { name: "Cornwall Waterfest", start: "2027-08-14", end: "2027-08-14", tentative: true },
  { name: "Carleton Place", start: "2027-09-11", end: "2027-09-11", tentative: true },
];

export const FOUNDATION_BLOCKS: FoundationBlock[] = [
  { block: "A", name: "Movement and base", firstWeek: 1, lastWeek: 4, focus: "Prehab, posture, hip hinge, rotation control, steady aerobic work" },
  { block: "B", name: "Strength", firstWeek: 5, lastWeek: 8, focus: "Leg drive, trunk and pulling strength, shoulder care" },
  { block: "C", name: "Paddling-specific", firstWeek: 9, lastWeek: 12, focus: "Rotation under load, power endurance, erg or paddle-specific work" },
];

export const WATER_WEEKS: WaterWeek[] = [
  { week: 1, phase: "Technique and Endurance", theme: "Shared stroke model", rate: "50 to 58", focus: "Technique" },
  { week: 2, phase: "Technique and Endurance", theme: "Catch and connection (early time trial)", rate: "52 to 60", focus: "Technique" },
  { week: 3, phase: "Technique and Endurance", theme: "Technical endurance and timing", rate: "54 to 62", focus: "Endurance" },
  { week: 4, phase: "Power", theme: "Power foundation", rate: "56 to 62", focus: "Power" },
  { week: 5, phase: "Power", theme: "Power endurance and start shape", rate: "58 to 64", focus: "Power" },
  { week: 6, phase: "Speed and Race", theme: "Race pace intro (mid time trial)", rate: "62 to 69", focus: "Speed" },
  { week: 7, phase: "Speed and Race", theme: "Race simulation before Ottawa", rate: "69", focus: "Speed" },
  { week: 8, phase: "Speed and Race", theme: "Race week: Ottawa", rate: "69", focus: "Speed" },
  { week: 9, phase: "Reset", theme: "Post-race reset", rate: "54 to 62", focus: "Technique" },
  { week: 10, phase: "Rebuild", theme: "Power endurance", rate: "58 to 64; race rhythm at 69", focus: "Power" },
  { week: 11, phase: "Speed and Race", theme: "Race pace under fatigue (pre-race time trial)", rate: "Hold 69 under fatigue", focus: "Speed" },
  { week: 12, phase: "Speed and Race", theme: "Race week: Montreal", rate: "69", focus: "Speed" },
  { week: 13, phase: "Reset", theme: "Post-Montreal reset", rate: "54 to 62", focus: "Technique" },
  { week: 14, phase: "Rebuild", theme: "Power endurance and race rhythm", rate: "58 to 64; race rhythm at 69", focus: "Power" },
  { week: 15, phase: "Speed and Race", theme: "Race simulation and sharpening", rate: "69", focus: "Speed" },
  { week: 16, phase: "Speed and Race", theme: "Race week: Cornwall Waterfest (tentative)", rate: "69", focus: "Speed" },
  { week: 17, phase: "Recovery", theme: "Easy week after Cornwall", rate: "54 to 60", focus: "Technique" },
  { week: 18, phase: "Rebuild", theme: "Power endurance", rate: "58 to 64; race rhythm at 69", focus: "Power" },
  { week: 19, phase: "Speed and Race", theme: "Race simulation and sharpening", rate: "69", focus: "Speed" },
  { week: 20, phase: "Speed and Race", theme: "Race week: Carleton Place (tentative)", rate: "69", focus: "Speed" },
];

const DAY_MS = 86_400_000;

function toUtcDay(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function daysBetween(from: string, to: string) {
  const a = toUtcDay(from);
  const b = toUtcDay(to);
  if (a === null || b === null) return null;
  return Math.round((b - a) / DAY_MS);
}

export type NextFestival = Festival & { daysAway: number; weeksAway: number; underway: boolean };

export type SeasonContext =
  | { stage: "invalid" }
  | { stage: "pre-season"; daysToFoundation: number; nextFestival: NextFestival | null }
  | { stage: "foundation"; week: number; block: FoundationBlock; testWeek: boolean; daysToWater: number; nextFestival: NextFestival | null }
  | { stage: "water"; week: number; plan: WaterWeek; nextFestival: NextFestival | null }
  | { stage: "post-season" };

export function nextFestival(date: string): NextFestival | null {
  for (const festival of FESTIVALS) {
    const toStart = daysBetween(date, festival.start);
    const toEnd = daysBetween(date, festival.end);
    if (toStart === null || toEnd === null) return null;
    if (toEnd < 0) continue;
    const daysAway = Math.max(0, toStart);
    return { ...festival, daysAway, weeksAway: Math.floor(daysAway / 7), underway: toStart <= 0 };
  }
  return null;
}

export function seasonContext(date: string): SeasonContext {
  const toFoundation = daysBetween(date, FOUNDATION_START);
  const sinceWater = daysBetween(WATER_START, date);
  const toEnd = daysBetween(date, SEASON_END);
  if (toFoundation === null || sinceWater === null || toEnd === null) return { stage: "invalid" };
  const upcoming = nextFestival(date);
  if (toFoundation > 0) return { stage: "pre-season", daysToFoundation: toFoundation, nextFestival: upcoming };
  if (sinceWater < 0) {
    const week = Math.floor(-toFoundation / 7) + 1;
    const block = FOUNDATION_BLOCKS.find((item) => week >= item.firstWeek && week <= item.lastWeek) ?? FOUNDATION_BLOCKS[FOUNDATION_BLOCKS.length - 1];
    const testWeek = FITNESS_TEST_WEEKS.some((start) => {
      const offset = daysBetween(start, date);
      return offset !== null && offset >= 0 && offset < 7;
    });
    return { stage: "foundation", week, block, testWeek, daysToWater: -sinceWater, nextFestival: upcoming };
  }
  if (toEnd < 0) return { stage: "post-season" };
  const week = Math.min(WATER_WEEKS.length, Math.floor(sinceWater / 7) + 1);
  return { stage: "water", week, plan: WATER_WEEKS[week - 1], nextFestival: upcoming };
}

// Snap real weeks-to-festival onto the Festival proximity slider steps.
export function snapFestivalWeeks(weeksAway: number, steps: number[]) {
  const sorted = [...steps].sort((a, b) => b - a);
  let best = sorted[0];
  for (const step of sorted) {
    if (Math.abs(step - weeksAway) < Math.abs(best - weeksAway)) best = step;
  }
  return best;
}

export function formatFestivalDates(festival: Festival) {
  const month = (value: string) => new Date(`${value}T12:00:00Z`).toLocaleDateString("en-CA", { month: "short", timeZone: "UTC" });
  const day = (value: string) => Number(value.slice(8, 10));
  if (festival.start === festival.end) return `${day(festival.start)} ${month(festival.start)}`;
  if (festival.start.slice(0, 7) === festival.end.slice(0, 7)) return `${day(festival.start)} to ${day(festival.end)} ${month(festival.end)}`;
  return `${day(festival.start)} ${month(festival.start)} to ${day(festival.end)} ${month(festival.end)}`;
}
