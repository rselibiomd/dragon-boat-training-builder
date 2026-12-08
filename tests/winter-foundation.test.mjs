import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

const dataSource = await readFile(new URL("../public/winter/winter-data.js", import.meta.url), "utf8");
const pageSource = await readFile(new URL("../public/winter/winter.js", import.meta.url), "utf8");
const html = await readFile(new URL("../public/winter/index.html", import.meta.url), "utf8");
const sandbox = { window: {} };
vm.runInNewContext(dataSource, sandbox);
const plan = sandbox.window.KDBC_WINTER;

test("winter foundation matches the season plan dates and blocks", () => {
  assert.equal(plan.start, "2027-02-01");
  assert.equal(plan.weeks, 12);
  assert.deepEqual([...plan.testWeeks], [1, 6, 12]);
  assert.deepEqual([...plan.blocks.map((b) => b.id)], ["A", "B", "C"]);
  assert.deepEqual([...plan.blocks.flatMap((b) => [...b.weeks])], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
});

test("every block has two strength and two aerobic sessions with a lighter fourth week", () => {
  for (const block of plan.blocks) {
    assert.equal(block.strength.length, 2);
    assert.equal(block.aerobic.length, 2);
    assert.ok(block.volume.sets[3] < block.volume.sets[2], `block ${block.id} week 4 is lighter`);
    for (const a of block.aerobic) {
      assert.equal(a.minutes.length, 4);
      assert.ok(a.minutes[3] < a.minutes[2]);
      assert.match(a.text(a.minutes[0], 0), /min/);
    }
  }
});

test("test day uses the club fitness tests", () => {
  const items = plan.test.items.join(" ");
  assert.match(items, /plank/i);
  assert.match(items, /Push-ups in 60 seconds/);
  assert.match(items, /erg/i);
});

test("log stays on the device and pain rules are present", () => {
  assert.match(pageSource, /localStorage/);
  assert.doesNotMatch(pageSource, /fetch\(|XMLHttpRequest|sendBeacon/);
  assert.match(html, /Saved only on this phone/);
  assert.match(html, /Pain and safety rules/);
  assert.doesNotMatch(html + dataSource, /—/, "no em dashes");
});
