import assert from "node:assert/strict";
import test from "node:test";
import {
  formatAmount,
  sortedTransactions,
  transferAmountError,
  sumAmounts,
  botActivity,
} from "../lib/bank.ts";

test("BOT issuance skips only the balance limit, retaining amount validation", () => {
  assert.equal(transferAmountError("1000", "0", true), null);
  assert.ok(transferAmountError("1000", "0", false));
  for (const amount of ["0", "-1", "NaN", "1e3", "1".repeat(36)]) {
    assert.ok(transferAmountError(amount, "0", true));
  }
});

test("BOT activity uses the Tokyo month and separates receipts, refunds and burns exactly", () => {
  assert.equal(sumAmounts(["999999999999999999.99", "0.01"]), "1000000000000000000");
  const entry = (id, amount, senderUserId, recipientUserId, kind="TRANSFER", burnedAmount="0", createdAt="2026-11-30T15:00:00Z") => ({id,amount,senderUserId,recipientUserId,kind,burnedAmount,createdAt});
  const received = entry(1,"100","user","bot","TRANSFER","100");
  const user = {id:"bot",incomingTransfers:[received],outgoingTransfers:[
    entry(2,"25.1","bot","user"), entry(3,"100","bot","user","REFUND"),
    entry(4,"5700","bot",null,"BURN","5700"),
    entry(5,"800","bot","user","TRANSFER","0","2026-11-30T14:59:59Z"),
  ]};
  assert.deepEqual(botActivity(user,new Date("2026-12-02T00:00:00Z")), {paid:"25.1",paidCount:1,received:"100",refunded:"100",burned:"5800"});
});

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
