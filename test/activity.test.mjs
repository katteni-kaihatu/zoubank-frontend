import assert from "node:assert/strict";
import test from "node:test";
import { accountActivity, activityScale } from "../lib/activity.ts";

const now = new Date("2026-12-08T13:00:00Z");
const row = (
  id,
  amount,
  senderUserId,
  recipientUserId,
  createdAt,
  extra = {},
) => ({
  id,
  amount,
  senderUserId,
  recipientUserId,
  createdAt,
  sender: null,
  recipient: null,
  ...extra,
});
const wallet = (extra = {}) => ({
  id: "me",
  role: "USER",
  balance: "100",
  incomingTransfers: [],
  outgoingTransfers: [],
  ...extra,
});

test("daily balances reconcile to the current balance using Tokyo calendar boundaries", () => {
  const incoming = row(1, "0.2", "peer", "me", "2026-12-01T15:00:00Z");
  const outgoing = row(2, "0.1", "me", "peer", "2026-12-02T14:59:59Z");
  const data = accountActivity(
    wallet({
      balance: "100.1",
      incomingTransfers: [
        incoming,
        row(3, "50", "peer", "me", "2026-12-01T14:59:59Z"),
      ],
      outgoingTransfers: [outgoing],
    }),
    7,
    now,
  );
  assert.equal(data.days[0].date, "2026-12-02");
  assert.equal(data.openingBalance, "100");
  assert.equal(data.days[0].balance, "100.1");
  assert.equal(data.days.at(-1).balance, "100.1");
  assert.equal(data.incoming, "0.2");
  assert.equal(data.outgoing, "0.1");
  assert.equal(data.net, "0.1");
  assert.equal(data.count, 2);
  assert.equal(data.peers[0].count, 2);
});

test("duplicates, other accounts and future transactions do not distort totals", () => {
  const item = row(1, "12", "peer", "me", "2026-12-08T12:00:00Z");
  const data = accountActivity(
    wallet({
      incomingTransfers: [
        item,
        row(2, "15", "peer", "someone", "2026-12-08T12:00:00Z"),
      ],
      outgoingTransfers: [
        item,
        row(3, "10", "me", "peer", "2026-12-09T00:00:00Z"),
      ],
    }),
    30,
    now,
  );
  assert.equal(data.count, 1);
  assert.equal(data.incoming, "12");
  assert.equal(data.openingBalance, "88");
});

test("balance reconstruction respects issuance, burns and exact large fractional amounts", () => {
  const value = "9007199254740993.12345678901234567890123456789";
  const data = accountActivity(
    wallet({
      balance: value,
      outgoingTransfers: [
        row(1, "500", "me", "peer", "2026-12-08T10:00:00Z", {
          issuedAmount: "500",
        }),
        row(
          2,
          "0.000000000000000000000000000001",
          "me",
          null,
          "2026-12-08T11:00:00Z",
          { kind: "BURN", burnedAmount: "0.000000000000000000000000000001" },
        ),
      ],
    }),
    7,
    now,
  );
  assert.equal(
    data.openingBalance,
    "9007199254740993.123456789012345678901234567891",
  );
  assert.equal(data.days.at(-1).balance, value);
  assert.equal(data.outgoing, "0.000000000000000000000000000001");
});

test("BOT charts show gross receipts and payouts, separating refunds from old-balance burns", () => {
  const data = accountActivity(
    wallet({
      id: "bot",
      role: "BOT",
      balance: "0",
      incomingTransfers: [
        row(1, "100", "peer", "bot", "2026-12-08T10:00:00Z", {
          burnedAmount: "100",
        }),
      ],
      outgoingTransfers: [
        row(2, "25", "bot", "peer", "2026-12-08T11:00:00Z", {
          issuedAmount: "25",
        }),
        row(3, "5", "bot", "peer", "2026-12-08T12:00:00Z", {
          kind: "REFUND",
          issuedAmount: "5",
        }),
        row(4, "70", "bot", null, "2026-12-08T09:00:00Z", {
          kind: "BURN",
          burnedAmount: "70",
        }),
      ],
    }),
    7,
    now,
  );
  assert.equal(data.incoming, "100");
  assert.equal(data.outgoing, "30");
  assert.equal(data.refunded, "5");
  assert.equal(data.peers[0].count, 3);
  assert.equal(data.days.at(-1).balance, "0");
});

test("empty periods remain flat and all supported chart scales stay finite", () => {
  for (const length of [7, 30, 90]) {
    const data = accountActivity(wallet(), length, now);
    assert.equal(data.days.length, length);
    assert.equal(data.count, 0);
    assert.equal(data.net, "0");
    assert(data.days.every((day) => day.balance === "100"));
    for (const balance of [true, false]) {
      const scale = activityScale(data.days, balance);
      assert.equal(scale.ticks.length, 5);
      assert(Number.isFinite(scale.y(balance ? "100" : "0")));
      assert.equal(scale.ticks.at(-1), "0");
      assert.equal(scale.y("0"), 100);
    }
  }
  assert.throws(() => accountActivity(wallet({ balance: "invalid" }), 30, now));
  assert.throws(() => accountActivity(wallet(), 31, now));
});

test("balance charts start at zero and use readable intervals without clipping values", () => {
  const data = accountActivity(wallet({ balance: "17590.5" }), 30, now);
  const scale = activityScale(data.days, true);
  assert.deepEqual(scale.ticks, ["20000", "15000", "10000", "5000", "0"]);
  assert(scale.y("17590.5") > 0 && scale.y("17590.5") < 100);
  const negative = activityScale(
    [
      {
        date: "2026-12-08",
        balance: "-5",
        incoming: "0",
        outgoing: "0",
        count: 0,
      },
    ],
    true,
  );
  assert(negative.y("-5") > 0 && negative.y("-5") < 100);
  assert(negative.y("0") >= 0 && negative.y("0") <= 100);
});

test("zero baseline can be disabled for balance while cashflow bars retain their zero baseline", () => {
  const data = accountActivity(wallet({ balance: "17590.5" }), 30, now);
  const automatic = activityScale(data.days, true, false);
  assert(Number(automatic.ticks.at(-1)) > 0);
  assert(Number(automatic.ticks.at(-1)) < 17590.5);
  assert(Number(automatic.ticks[0]) > 17590.5);
  assert(automatic.y("17590.5") > 0 && automatic.y("17590.5") < 100);
  assert.equal(activityScale(data.days, false, false).ticks.at(-1), "0");
  const empty = activityScale(
    accountActivity(wallet({ balance: "0" }), 7, now).days,
    true,
    false,
  );
  assert.equal(empty.y("0"), 100);
});

test("Prisma decimal exponent notation retains all digits without rounding", () => {
  const data = accountActivity(
    wallet({
      balance: "1.000000000000000000000000000001e+0",
      incomingTransfers: [
        row(1, "1e-30", "peer", "me", "2026-12-08T12:00:00Z"),
      ],
    }),
    7,
    now,
  );
  assert.equal(data.openingBalance, "1");
  assert.equal(data.incoming, "0.000000000000000000000000000001");
  assert.equal(data.closingBalance, "1.000000000000000000000000000001");
  assert.equal(
    accountActivity(wallet({ balance: "9e+24" }), 7, now).closingBalance,
    "9000000000000000000000000",
  );
  assert.throws(() => accountActivity(wallet({ balance: "1e-31" }), 7, now));
  assert.throws(() =>
    accountActivity(wallet({ balance: "1e+999999999" }), 7, now),
  );
});
