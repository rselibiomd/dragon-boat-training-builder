import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import "../app/shared-drills.js";

const list = globalThis.KDBC_DRILL_LIST;
const drillsSource = await readFile(new URL("../app/drills.ts", import.meta.url), "utf8");
const usedNames = [...drillsSource.matchAll(/fromCard\(\{\s*name: "([^"]+)"/g)].map((match) => match[1]);

test("every drill has the details both apps show", () => {
  for (const drill of list.drills) {
    for (const key of ["name", "category", "useFor", "how"]) assert.ok(drill[key], `${drill.name} needs ${key}`);
    assert.ok(drill.cues.length, `${drill.name} needs a cue`);
  }
  const names = list.drills.flatMap((drill) => [drill.name, ...(drill.aliases ?? [])]);
  assert.equal(new Set(names).size, names.length, "a name or old name is used twice");
});

test("Training Builder uses every shared drill, and only shared drills", () => {
  assert.deepEqual([...new Set(usedNames)].sort(), list.drills.map((drill) => drill.name).sort());
});

test("drills kept by the club stay in the list", () => {
  for (const name of ["7-Up", "Frankenstein", "Pause Strokes", "Pause Before the Catch", "80/100 Rotation"]) assert.equal(list.find(name)?.name, name);
});

test("reviews saved under an older drill name still match", () => {
  assert.equal(list.canonicalName("Rotation — Lunging"), "Rotation - Lunging");
  assert.equal(list.canonicalName("¼, ½, ¾, Whole Paddle"), "1/4, 1/2, 3/4, Whole Paddle");
  assert.equal(list.canonicalName("Paddle Path Correction"), "Paddle Swings Away");
  assert.equal(list.canonicalName("Something else"), "Something else");
});

test("the copy in Stroke Review is not newer and does not differ", async (t) => {
  const url = "https://raw.githubusercontent.com/rselibiomd/dragonboat-stroke-coach/main/shared-drills.js";
  const response = await fetch(url).catch(() => null);
  if (!response?.ok) return t.skip("the other copy could not be read");
  const theirs = await response.text();
  const ours = await readFile(new URL("../app/shared-drills.js", import.meta.url), "utf8");
  const theirVersion = Number(theirs.match(/version: (\d+)/)[1]);
  assert.ok(list.version >= theirVersion, "Stroke Review has a newer drill list: copy its shared-drills.js here");
  if (list.version === theirVersion) assert.equal(ours, theirs, "the lists differ: raise the version and copy the file to the other repository");
});
