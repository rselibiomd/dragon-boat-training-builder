import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";
import { localDay } from "../app/session-store.ts";

const source = await readFile(new URL("../public/stroke-review-bridge.js", import.meta.url), "utf8");
const page = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
const block = { id: "main", name: "Main set", detail: "", minutes: 60, icon: "", objective: "", set: "", cues: [] };
const day = (offset) => { const date = new Date(); date.setDate(date.getDate() + offset); return localDay(date); };

function importReview(active, drillCount = 3) {
  const values = new Map();
  if (active !== undefined) values.set("kdbc-active-session-v2", typeof active === "string" ? active : JSON.stringify(active));
  values.set("kdbc-stroke-review-transfer-v1", JSON.stringify({
    source: "kdbc-stroke-review",
    drills: Array.from({ length: drillCount }, (_, index) => ({ name: `Drill name ${index}`, cues: ["Cue"] })),
  }));
  const window = {
    location: { search: "?from=stroke-review", pathname: "/", hash: "" },
    history: { replaceState() {} },
    localStorage: { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: (key) => values.delete(key) },
  };
  vm.runInNewContext(source, { window, document: { title: "" }, URLSearchParams });
  return { plan: JSON.parse(values.get("kdbc-active-session-v2")), backups: JSON.parse(values.get("dragonboat-plans") ?? "[]") };
}

test("a Stroke Review import keeps the practice settings already in Training Builder", () => {
  const settings = { sessionDate: day(5), crew: "Mixed", festivalWeeks: 0 };
  for (const duration of [60, 75, 90, 120]) {
    for (const drillCount of [1, 2, 3]) {
      const { plan, backups } = importReview({ ...settings, duration, focus: "Power", title: "Power Practice", notes: "Mine", blocks: [block] }, drillCount);
      assert.deepEqual({ sessionDate: plan.sessionDate, crew: plan.crew, festivalWeeks: plan.festivalWeeks, duration: plan.duration }, { ...settings, duration });
      assert.equal(plan.focus, "Technique");
      assert.equal(plan.blocks.reduce((sum, item) => sum + item.minutes, 0), duration);
      assert.equal(plan.blocks.filter((item) => item.id.startsWith("drill-")).length, drillCount);
      assert.equal(backups[0].notes, "Mine");
      assert.equal(backups[0].focus, "Power");
    }
  }
});

test("a Stroke Review import moves a past practice date to today", () => {
  assert.equal(importReview({ sessionDate: day(-3), duration: 60, crew: "Mixed", festivalWeeks: 1, blocks: [block] }).plan.sessionDate, day(0));
});

test("a Stroke Review import uses the defaults when nothing usable is set", () => {
  for (const active of [undefined, "not json", { duration: 7, crew: "Other", festivalWeeks: 99, sessionDate: "soon" }]) {
    const { plan } = importReview(active);
    assert.deepEqual([plan.duration, plan.crew, plan.festivalWeeks, plan.sessionDate], [90, "Performance", 3, day(0)]);
  }
});

test("the import accepts the same choices as the Training Builder screen", () => {
  for (const [name, list] of [["DURATIONS", "[60, 75, 90, 120]"], ["WEEKS", "[12, 8, 6, 4, 3, 2, 1, 0]"]]) {
    assert.ok(page.includes(`const ${name} = ${list};`), name);
    assert.ok(source.includes(`${list}.includes(`), name);
  }
});
