import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { FESTIVALS, RACE_PACE_SPM, WATER_WEEKS, WINTER_PROGRAM, formatFestivalDates, nextFestival, plannedRateCap, seasonContext, snapFestivalWeeks } from "../app/season-calendar.ts";

const page = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
const WEEKS = [12, 8, 6, 4, 3, 2, 1, 0];

test("2027 calendar lists the four confirmed festivals and no Peterborough", () => {
  assert.deepEqual(FESTIVALS.map((item) => item.name), ["Ottawa", "Montreal", "Cornwall Waterfest", "Carleton Place"]);
  assert.equal(FESTIVALS.some((item) => /Peterborough|Toronto/.test(item.name)), false);
  assert.equal(RACE_PACE_SPM, 69);
  assert.equal(WATER_WEEKS.length, 20);
});

test("dates before 1 Feb 2027 are pre-season", () => {
  const ctx = seasonContext("2026-12-08");
  assert.equal(ctx.stage, "pre-season");
  assert.equal(ctx.nextFestival.name, "Ottawa");
});

test("winter weeks point to the Sagwan Training Hub and flag club test weeks", () => {
  assert.equal(WINTER_PROGRAM.url, "https://sagwanathletics.com/training");
  const first = seasonContext("2027-02-01");
  assert.equal(first.stage, "foundation");
  assert.equal(first.week, 1);
  assert.equal(first.testWeek, true);
  assert.equal("block" in first, false);
  assert.equal(seasonContext("2027-03-10").testWeek, true);
  const last = seasonContext("2027-04-25");
  assert.equal(last.week, 12);
  assert.equal(last.testWeek, true);
  assert.equal(seasonContext("2027-04-12").testWeek, false);
  assert.match(page, /WINTER_PROGRAM\.url/);
});

test("water weeks follow the season plan", () => {
  const wk1 = seasonContext("2027-04-26");
  assert.equal(wk1.stage, "water");
  assert.equal(wk1.week, 1);
  assert.equal(wk1.plan.focus, "Technique");
  const ottawaWeek = seasonContext("2027-06-15");
  assert.equal(ottawaWeek.week, 8);
  assert.equal(ottawaWeek.plan.focus, "Speed");
  assert.equal(ottawaWeek.nextFestival.name, "Ottawa");
  assert.equal(ottawaWeek.nextFestival.weeksAway, 0);
  assert.equal(seasonContext("2027-09-06").week, 20);
  assert.equal(seasonContext("2027-09-13").stage, "post-season");
  assert.equal(seasonContext("not a date").stage, "invalid");
});

test("festival countdown rolls over once a festival ends", () => {
  assert.equal(nextFestival("2027-06-19").name, "Ottawa");
  assert.equal(nextFestival("2027-06-19").underway, true);
  assert.equal(nextFestival("2027-06-21").name, "Montreal");
  assert.equal(nextFestival("2027-06-21").weeksAway, 3);
  assert.equal(nextFestival("2027-09-12"), null);
});

test("real weeks snap onto the festival proximity slider", () => {
  assert.equal(snapFestivalWeeks(0, WEEKS), 0);
  assert.equal(snapFestivalWeeks(5, WEEKS), 6);
  assert.equal(snapFestivalWeeks(7, WEEKS), 8);
  assert.equal(snapFestivalWeeks(10, WEEKS), 12);
  assert.equal(snapFestivalWeeks(30, WEEKS), 12);
});

test("Training Builder shows the season card and only applies it on explicit action", () => {
  assert.match(page, /season calendar<\/h2>/);
  assert.match(page, /onClick=\{applySeasonCalendar\}/);
  assert.match(page, /seasonContext\(sessionDate\)/);
});

test("festival dates read day first", () => {
  assert.equal(formatFestivalDates(FESTIVALS[0]), "18 to 20 Jun");
  assert.equal(formatFestivalDates(FESTIVALS[2]), "14 Aug");
});

test("each water week gives a rate the plan allows", () => {
  const caps = WATER_WEEKS.map((week) => plannedRateCap(week.rate));
  assert.deepEqual(caps, [58, 60, 62, 62, 64, 69, 69, 69, 62, 64, 69, 69, 62, 64, 69, 69, 60, 64, 69, 69]);
  assert.match(page, /Math\.min\(defaultRate, rateCap\)/);
});

test("a Coach Tools update only clears its own offline copies", async () => {
  const worker = await readFile(new URL("../public/sw.js", import.meta.url), "utf8");
  assert.match(worker, /key\.startsWith\('kdbc-coach-tools-'\) && key !== CACHE_NAME/);
  assert.match(worker, /const CACHE_NAME = 'kdbc-coach-tools-/);
});
