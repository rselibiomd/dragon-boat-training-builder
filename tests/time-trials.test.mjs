import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { SHEET_COLUMNS, formatTime, metresPerStroke, parseTime, parseTrials, per100, previousTrial, trialsAsCsv, trialsForPasting } from "../app/time-trials.ts";
import { localDay } from "../app/session-store.ts";

const trial = (patch = {}) => ({ id: "a", date: "2027-05-08", checkpoint: "Early", crew: "Performance", boat: "Full boat", distance: 200, seconds: 60, rate: 60, conditions: "Calm", coach: "Coach", notes: "", ...patch });

test("times are read as seconds or minutes and seconds", () => {
  assert.deepEqual(["58.4", "1:02.5", " 2:05 ", "58,4"].map(parseTime), [58.4, 62.5, 125, 58.4]);
  assert.deepEqual(["", "0", "abc", "1:75", "-5"].map(parseTime), [null, null, null, null, null]);
  assert.deepEqual([58.4, 62.5, 125, 59.999, 61.25].map(formatTime), ["58.4 s", "1:02.5", "2:05.0", "1:00.0", "1:01.25"]);
});

test("pace and distance per stroke come from the recorded numbers", () => {
  assert.equal(per100(trial()), 30);
  assert.equal(metresPerStroke(trial()), 200 / 60);
  assert.equal(metresPerStroke(trial({ rate: null })), null);
});

test("a trial is only compared with the same crew, boat and distance", () => {
  const now = trial({ id: "now", date: "2027-06-05" });
  const earlier = trial({ id: "earlier", crew: "performance " });
  const others = [trial({ id: "b", crew: "Novice" }), trial({ id: "c", distance: 500 }), trial({ id: "d", boat: "Seat 3" }), trial({ id: "e", date: "2027-07-01" })];
  assert.equal(previousTrial(now, [now, ...others]), null);
  assert.equal(previousTrial(now, [now, earlier, ...others]).id, "earlier");
});

test("export matches the club records sheet and cannot run formulas", () => {
  assert.equal(SHEET_COLUMNS.length, 10);
  const rows = [trial({ id: "b", date: "2027-06-05", rate: null, conditions: "Wind,\tgusts", notes: "=1+1" }), trial()];
  const pasted = trialsForPasting(rows).split("\n").map((row) => row.split("\t"));
  assert.deepEqual(pasted[0], ["2027-05-08", "Early", "Performance", "Full boat", "200", "60", "60", "Calm", "Coach", ""]);
  assert.equal(pasted[1].length, 10);
  assert.equal(pasted[1][6], "");
  assert.equal(pasted[1][9], "'=1+1");
  assert.match(trialsAsCsv(rows), /"Wind, gusts"/);
});

test("damaged saved data is ignored", () => {
  assert.deepEqual(parseTrials("not json"), []);
  assert.deepEqual(parseTrials(null), []);
  assert.equal(parseTrials(JSON.stringify([trial(), { id: "x" }, trial({ seconds: 0 })])).length, 1);
});

test("the default date is the local day", () => {
  assert.equal(localDay(new Date(2027, 4, 8, 22, 30)), "2027-05-08");
});

test("restoring an older backup keeps time trials and stroke reviews", async () => {
  const page = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  assert.match(page, /\[TIME_TRIALS_KEY, STROKE_REVIEWS_KEY\]\.filter\(\(key\) => !\(key in data\)\)/);
});

test("no default date is taken from UTC", async () => {
  for (const file of ["app/page.tsx", "app/boat-planner-core.tsx", "app/session-store.ts", "public/stroke-review-bridge.js"]) {
    assert.doesNotMatch(await readFile(new URL(`../${file}`, import.meta.url), "utf8"), /toISOString\(\)\.slice\(0, 10\)/, file);
  }
});
