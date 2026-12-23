import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { mergeSquadDraft, mergeSquadRoster } from "../app/squad-roster.ts";

const base = [
  { id: "a", name: "Alex", weightKg: 70, participating: true, sessionRole: "Paddler", eligibleRoles: ["Paddler"] },
  { id: "b", name: "Blair", weightKg: 80, participating: false, sessionRole: "Unavailable", eligibleRoles: ["Steer", "Paddler"] },
];

test("leaving Squad Mode keeps profile edits but restores attendance and session role", () => {
  const working = [
    { ...base[0], weightKg: 72, participating: false, sessionRole: "Drummer" },
    { ...base[1], name: "Blair R.", participating: true, sessionRole: "Steer" },
  ];
  const merged = mergeSquadRoster(base, working);
  assert.equal(merged[0].weightKg, 72);
  assert.equal(merged[0].participating, true);
  assert.equal(merged[0].sessionRole, "Paddler");
  assert.equal(merged[1].name, "Blair R.");
  assert.equal(merged[1].participating, false);
  assert.equal(merged[1].sessionRole, "Paddler", "Unavailable is repaired to the base role");
});

test("paddlers added during Squad Mode are kept", () => {
  const added = { id: "c", name: "Casey", participating: true, sessionRole: "Paddler", eligibleRoles: ["Paddler"] };
  const merged = mergeSquadRoster(base, [...base, added]);
  assert.deepEqual(merged.map((p) => p.id), ["a", "b", "c"]);
  assert.equal(merged[2].name, "Casey");
});

test("a missing or corrupt working roster falls back to the pre-Squad roster", () => {
  assert.deepEqual(mergeSquadRoster(base, null).map((p) => p.name), ["Alex", "Blair"]);
  assert.deepEqual(mergeSquadRoster(base, [null, "x", { name: "no id" }]).map((p) => p.id), ["a", "b"]);
});

test("the pre-Squad draft is flagged for rebuild only when the roster changed", () => {
  const draft = { version: 1, paddlers: base, boats: [], rebuildNeeded: false, savedAt: "before" };
  const unchanged = mergeSquadRoster(base, base);
  assert.equal(mergeSquadDraft(draft, base, unchanged), draft);

  const changed = mergeSquadRoster(base, [{ ...base[0], weightKg: 75 }, base[1]]);
  const next = mergeSquadDraft(draft, base, changed, "after");
  assert.equal(next.rebuildNeeded, true);
  assert.equal(next.savedAt, "after");
  assert.equal(next.paddlers[0].weightKg, 75);
  assert.equal(mergeSquadDraft(null, base, changed), null);
});

test("the planner merges Squad edits itself instead of patching localStorage", async () => {
  const wrapper = await readFile(new URL("../app/boat-planner.tsx", import.meta.url), "utf8");
  const layout = await readFile(new URL("../app/layout.tsx", import.meta.url), "utf8");
  assert.match(wrapper, /mergeSquadRoster\(baseRoster, readStorage<unknown>\(ROSTER_KEY, \[\]\)\)/);
  assert.doesNotMatch(layout, /roster-persistence-guard/);
});
