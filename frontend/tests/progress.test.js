import assert from "node:assert/strict";
import test from "node:test";
import { createProgressWriter, waitForProgress } from "../src/reader/progress.js";

test("flush coalesces quick turns, including returning to the stored page", async () => {
  const saves = [];
  const initial = { location: "pdf:1", percentage: 0.1 };
  const writer = createProgressWriter("one", initial, value => saves.push(value), () => {});
  writer.update("pdf:2", 0.2);
  writer.update("pdf:1", 0.1);
  await writer.flush();
  assert.equal(saves.length, 0);
  writer.update("pdf:3", 0.3);
  writer.update("pdf:4", 0.4);
  await writer.flush();
  writer.update("pdf:4", 0.4);
  await writer.flush();
  assert.deepEqual(saves, [{ location: "pdf:4", percentage: 0.4 }]);
});

test("later progress cannot be overwritten by a slow earlier request", async () => {
  const saves = [];
  const first = Promise.withResolvers();
  const writer = createProgressWriter("two", null, async ({ location }) => {
    if (location === "a") await first.promise;
    saves.push(location);
  }, () => {});
  writer.update("a", 0.1);
  writer.flush();
  writer.update("b", 0.2);
  writer.update("c", 0.3);
  writer.flush();
  assert.deepEqual(saves, []);
  first.resolve();
  await waitForProgress("two");
  assert.deepEqual(saves, ["a", "c"]);
});

test("failed saves remain retryable and other books progress independently", async () => {
  const statuses = [];
  let attempts = 0;
  const failed = createProgressWriter("three", null, () => {
    if (!attempts++) throw new Error("Offline");
  }, value => statuses.push(value));
  const saves = [];
  const other = createProgressWriter("four", null, value => saves.push(value), () => {});
  failed.update("first", 0.5);
  other.update("second", 1.05);
  await Promise.all([failed.flush(), other.flush()]);
  assert.deepEqual(statuses, [true]);
  assert.deepEqual(saves, [{ location: "second", percentage: 1 }]);
  await failed.flush();
  assert.deepEqual(statuses, [true, false]);
});
