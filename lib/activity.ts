import type { TransactionParty, UserInfo } from "../contexts/Application";

const DAY = 86_400_000;
const TOKYO_OFFSET = 9 * 60 * 60 * 1000;
const PLACES = 30;
const UNIT = BigInt("1" + "0".repeat(PLACES));

function money(value: string): bigint {
  const match = /^(-?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(value);
  if (!match || value.length > 256) throw new Error("Invalid amount");
  const [, sign, whole, fraction = "", power = "0"] = match;
  const exponent = Number(power);
  if (!Number.isSafeInteger(exponent) || Math.abs(exponent) > 100)
    throw new Error("Invalid amount");
  const shift = PLACES + exponent - fraction.length;
  const factor = BigInt("1" + "0".repeat(Math.abs(shift)));
  const digits = BigInt(whole + fraction);
  if (shift < 0 && digits % factor !== BigInt(0))
    throw new Error("Invalid precision");
  const result = shift >= 0 ? digits * factor : digits / factor;
  return sign ? -result : result;
}

function decimal(value: bigint): string {
  const negative = value < BigInt(0);
  const digits = (negative ? -value : value)
    .toString()
    .padStart(PLACES + 1, "0");
  const fraction = digits.slice(-PLACES).replace(/0+$/, "");
  return `${negative ? "-" : ""}${digits.slice(0, -PLACES)}${fraction ? "." + fraction : ""}`;
}

function dayKey(time: number): string {
  return new Date(time + TOKYO_OFFSET).toISOString().slice(0, 10);
}

export type ActivityDay = {
  date: string;
  balance: string;
  incoming: string;
  outgoing: string;
  count: number;
};
export type ActivityPeer = {
  id: string;
  account: TransactionParty | null;
  count: number;
  incoming: string;
  outgoing: string;
};
export type AccountActivityData = {
  days: ActivityDay[];
  openingBalance: string;
  closingBalance: string;
  incoming: string;
  outgoing: string;
  net: string;
  refunded: string;
  count: number;
  peers: ActivityPeer[];
};

/** Daily balances are reconstructed from the current balance and recorded ledger effects. */
export function accountActivity(
  user: UserInfo,
  length: number,
  now = new Date(),
): AccountActivityData {
  if (![7, 30, 90].includes(length) || !Number.isFinite(now.getTime()))
    throw new Error("Invalid period");
  const endDay = Date.parse(dayKey(now.getTime()) + "T00:00:00+09:00");
  const start = endDay - (length - 1) * DAY;
  const zero = BigInt(0);
  const days = Array.from({ length }, (_, index) => ({
    date: dayKey(start + index * DAY),
    incoming: zero,
    outgoing: zero,
    delta: zero,
    count: 0,
  }));
  const peers = new Map<
    string,
    {
      account: TransactionParty | null;
      count: number;
      incoming: bigint;
      outgoing: bigint;
    }
  >();
  let incoming = zero,
    outgoing = zero,
    refunded = zero,
    delta = zero,
    count = 0;
  const bot = user.role === "BOT";
  const entries = [
    ...new Map(
      [
        ...(user.incomingTransfers ?? []),
        ...(user.outgoingTransfers ?? []),
      ].map((entry) => [entry.id, entry]),
    ).values(),
  ];
  for (const entry of entries) {
    const at = Date.parse(entry.createdAt);
    if (!Number.isFinite(at)) throw new Error("Invalid transaction date");
    if (at < start || at > now.getTime()) continue;
    const isIncoming = entry.recipientUserId === user.id;
    const isOutgoing = entry.senderUserId === user.id;
    if (!isIncoming && !isOutgoing) continue;
    const amount = money(entry.amount);
    const issued = money(entry.issuedAmount ?? "0");
    const burned = money(entry.burnedAmount ?? "0");
    if (
      amount < zero ||
      issued < zero ||
      burned < zero ||
      issued > amount ||
      burned > amount
    )
      throw new Error("Invalid ledger effect");
    const credit = isIncoming ? amount - burned : zero;
    const debit = isOutgoing ? amount - issued : zero;
    const received = isIncoming ? (bot ? amount : credit) : zero;
    const sent = isOutgoing
      ? bot
        ? entry.kind === "BURN"
          ? zero
          : amount
        : debit
      : zero;
    const day = days[Math.floor((at - start) / DAY)];
    day.incoming += received;
    day.outgoing += sent;
    day.delta += credit - debit;
    day.count++;
    incoming += received;
    outgoing += sent;
    delta += credit - debit;
    count++;
    if (isOutgoing && entry.kind === "REFUND") refunded += amount;
    const peerId = isOutgoing ? entry.recipientUserId : entry.senderUserId;
    if (peerId && peerId !== user.id) {
      const peer = peers.get(peerId) ?? {
        account: isOutgoing ? entry.recipient : entry.sender,
        count: 0,
        incoming: zero,
        outgoing: zero,
      };
      peer.count++;
      peer.incoming += received;
      peer.outgoing += sent;
      peers.set(peerId, peer);
    }
  }
  const closing = money(user.balance);
  const opening = closing - delta;
  let balance = opening;
  return {
    days: days.map((day) => {
      balance += day.delta;
      return {
        date: day.date,
        balance: decimal(balance),
        incoming: decimal(day.incoming),
        outgoing: decimal(day.outgoing),
        count: day.count,
      };
    }),
    openingBalance: decimal(opening),
    closingBalance: decimal(closing),
    incoming: decimal(incoming),
    outgoing: decimal(outgoing),
    net: decimal(incoming - outgoing),
    refunded: decimal(refunded),
    count,
    peers: [...peers]
      .sort(
        ([leftId, left], [rightId, right]) =>
          right.count - left.count || leftId.localeCompare(rightId),
      )
      .slice(0, 4)
      .map(([id, peer]) => ({
        id,
        account: peer.account,
        count: peer.count,
        incoming: decimal(peer.incoming),
        outgoing: decimal(peer.outgoing),
      })),
  };
}

export function activityDate(date: string): string {
  return `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;
}

/** Chart positions may be approximate; amounts shown to users retain their decimal precision. */
export function activityScale(
  days: ActivityDay[],
  balance: boolean,
  startAtZero = true,
) {
  const values = days.flatMap((day) =>
    balance ? [money(day.balance)] : [money(day.incoming), money(day.outgoing)],
  );
  let low = values.reduce((a, b) => (a < b ? a : b));
  let high = values.reduce((a, b) => (a > b ? a : b));
  const spread = high - low;
  const padding =
    spread > BigInt(0)
      ? spread / BigInt(8)
      : high > UNIT
        ? high / BigInt(20)
        : UNIT;
  if (balance && !startAtZero) {
    const nonnegative = low >= BigInt(0);
    low -= padding;
    if (nonnegative && low < BigInt(0)) low = BigInt(0);
    high += padding;
  } else {
    low = low < BigInt(0) ? low - padding : BigInt(0);
    high = high < BigInt(0) ? BigInt(0) : high + padding;
  }
  if (high === low) high += UNIT;
  if (low === BigInt(0)) {
    const rawStep = (high + BigInt(3)) / BigInt(4);
    const magnitude = BigInt("1" + "0".repeat(rawStep.toString().length - 1));
    const step = [1, 2, 5, 10]
      .map((value) => magnitude * BigInt(value))
      .find((value) => value >= rawStep)!;
    high = step * BigInt(4);
  }
  return {
    y: (value: string) =>
      100 - (Number(money(value) - low) / Number(high - low)) * 100,
    ticks: Array.from({ length: 5 }, (_, i) =>
      decimal(high - ((high - low) * BigInt(i)) / BigInt(4)),
    ),
  };
}
