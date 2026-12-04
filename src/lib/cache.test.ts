import assert from "node:assert/strict";
import test from "node:test";
import { createTtlCache } from "./cache";
import { getIntegrationStatus } from "./config";
import { estimateMoveDifference } from "./demo/compare";

test("cache expires and deduplicates in-flight loads", async () => {
  let clock = 0;
  let loads = 0;
  const cache = createTtlCache<number>(10, () => clock);
  const first = cache.get(async () => {
    loads += 1;
    await new Promise((resolve) => setTimeout(resolve, 10));
    return 1;
  });
  const second = cache.get(async () => {
    loads += 1;
    return 2;
  });
  assert.equal(await first, 1);
  assert.equal(await second, 1);
  assert.equal(loads, 1);
  clock = 11;
  assert.equal(
    await cache.get(() => 3),
    3,
  );
});

test("integration status never echoes secret values", () => {
  process.env.ESPN_S2 = "cookie-secret-value";
  process.env.ESPN_SWID = "swid-secret-value";
  process.env.OPENAI_API_KEY = "sk-test-secret";
  const serialized = JSON.stringify(getIntegrationStatus());
  assert.equal(serialized.includes("cookie-secret-value"), false);
  assert.equal(serialized.includes("swid-secret-value"), false);
  assert.equal(serialized.includes("sk-test-secret"), false);
  delete process.env.ESPN_S2;
  delete process.env.ESPN_SWID;
  delete process.env.OPENAI_API_KEY;
});

test("streaming comparison is a labeled estimate", () => {
  const result = estimateMoveDifference(18, 39);
  assert.equal(result.difference, 21);
  assert.match(result.label, /Estimate only/);
});
