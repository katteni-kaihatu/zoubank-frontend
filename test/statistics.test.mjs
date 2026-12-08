import test from "node:test";
import assert from "node:assert/strict";
import { statisticsPaths } from "../lib/statistics.ts";

test("unrecorded days interrupt the line rather than showing zero", () => {
  const days = [null, "12", null, "20", "25"].map((circulatingAmount) => ({
    circulatingAmount,
  }));
  assert.equal(
    statisticsPaths(days, "circulatingAmount", (x) => 100 - Number(x)),
    " M240,158.4  M560,144 L720,135",
  );
});
test("a genuine zero remains in the chart while fully unknown history is empty", () => {
  assert.equal(
    statisticsPaths([{ issuedAmount: null }], "issuedAmount", (x) => Number(x)),
    "",
  );
  assert.equal(
    statisticsPaths([{ issuedAmount: "0" }], "issuedAmount", (x) => Number(x)),
    "M400,0",
  );
});
