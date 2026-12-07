import assert from "node:assert/strict";
import test from "node:test";
import {
  formatAmount,
  sortedTransactions,
  transferAmountError,
} from "../lib/bank.ts";

test("balances keep all significant decimal digits and group large amounts", () => {
  assert.equal(formatAmount("18051.5000"), "18,051.5");
  assert.equal(
    formatAmount("1234567890123456789.123456789"),
    "1,234,567,890,123,456,789.123456789",
  );
  assert.equal(formatAmount("-2500.25"), "-2,500.25");
  assert.equal(formatAmount("0"), "0");
});

test("send accepts a full balance and decimal amounts without rounding the balance", () => {
  assert.equal(transferAmountError("18051.5", "18051.5000"), null);
  assert.equal(transferAmountError("0.1", "0.10"), null);
  assert.equal(transferAmountError("0001.50", "1.5"), null);
  assert.equal(
    transferAmountError("10", "9.99999999999999999"),
    "口座残高を超えています",
  );
  assert.equal(
    transferAmountError("0.1", "0.099999999999999999"),
    "口座残高を超えています",
  );
});

test("invalid transfers and values beyond the database precision are rejected", () => {
  for (const amount of [
    "",
    "0",
    "0.0",
    "-1",
    "NaN",
    "Infinity",
    "1e3",
    "1,000",
    "1.2.3",
  ]) {
    assert.ok(transferAmountError(amount, "10000"), amount);
  }
  assert.equal(
    transferAmountError("9007199254740993", "9999999999999999"),
    null,
  );
  assert.equal(transferAmountError("0.10000000000000001", "1"), null);
  assert.ok(transferAmountError("1".repeat(36), "9".repeat(40)));
  assert.ok(transferAmountError("0." + "1".repeat(31), "1"));
  assert.ok(transferAmountError("1", "invalid"));
});

test("ledger deduplicates and orders mixed transfers without mutating API data", () => {
  const old = { id: 1, createdAt: "2026-12-01T00:00:00Z" };
  const recent = { id: 2, createdAt: "2026-12-08T00:00:00Z" };
  const newest = { id: 3, createdAt: "2026-12-08T01:00:00Z" };
  const incoming = [old, newest],
    outgoing = [recent, newest];
  assert.deepEqual(
    sortedTransactions(incoming, outgoing).map(({ id }) => id),
    [3, 2, 1],
  );
  assert.deepEqual(incoming, [old, newest]);
  assert.deepEqual(outgoing, [recent, newest]);
});

import { validAccountName, validAccountNumber } from "../lib/accountFields.ts";
test("account fields accept Japanese and reject emoji, controls and excess length", () => {
  for (const name of [
    "山田ここあ",
    "テスト口座（買い物）",
    "Account 2",
    "あ".repeat(40),
  ])
    assert.equal(validAccountName(name), true);
  for (const name of [
    "",
    " ",
    "象🐘",
    "改行\n口座",
    "偽装\u202e名義",
    "あ".repeat(41),
  ])
    assert.equal(validAccountName(name), false);
  assert.equal(validAccountNumber("００１２３４５"), true);
  assert.equal(validAccountNumber("123456"), false);
});
