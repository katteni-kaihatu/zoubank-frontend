import assert from "node:assert/strict";
import test from "node:test";
import { activityScale, activityDate } from "../lib/activity.ts";

const point = (balance, incoming = "0", outgoing = "0") => ({
  date: "2026-12-08",
  endDate: "2026-12-08",
  balance,
  incoming,
  outgoing,
  count: 0,
});

test("balance and cashflow chart scales start at zero and stay finite", () => {
  const days = [point("17590.5", "100", "250")];
  assert.deepEqual(activityScale(days, true).ticks, [
    "20000",
    "15000",
    "10000",
    "5000",
    "0",
  ]);
  for (const balance of [true, false]) {
    const scale = activityScale(days, balance);
    assert.equal(scale.ticks.at(-1), "0");
    assert.equal(scale.y("0"), 100);
    assert(Number.isFinite(scale.y(balance ? days[0].balance : "250")));
  }
});

test("automatic balance range zooms in but flow always remains zero based", () => {
  const days = [point("17590.5")];
  const scale = activityScale(days, true, false);
  assert(Number(scale.ticks.at(-1)) > 0);
  assert(scale.y("17590.5") > 0 && scale.y("17590.5") < 100);
  assert.equal(activityScale(days, false, false).ticks.at(-1), "0");
  assert.equal(activityScale([point("0")], true, false).y("0"), 100);
});

test("large precise amounts, negative balances and exponent notation remain renderable", () => {
  for (const value of [
    "-5",
    "9007199254740993.12345678901234567890123456789",
    "1e-30",
    "9e+24",
  ]) {
    const scale = activityScale([point(value)], true);
    assert(Number.isFinite(scale.y(value)));
    assert(scale.y(value) >= 0 && scale.y(value) <= 100);
  }
  assert.throws(() => activityScale([point("1e-31")], true));
});

test("all-time dates can identify the year across multi-year histories", () => {
  assert.equal(activityDate("2026-12-08"), "12/8");
  assert.equal(activityDate("2024-01-02", true), "2024/1/2");
});
