import type { TransactionParty } from "../contexts/Application";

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

export type ActivityDay = {
  date: string;
  endDate?: string;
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
type ActivityTotals = {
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
export type AccountActivityData = Omit<ActivityTotals, "days"> & {
  asOf: string;
  startDate: string;
  endDate: string;
  granularity: "day" | "week" | "month";
  step: number;
  buckets: ActivityDay[];
  burned: string;
  paid: string;
  paidCount: number;
};

export function activityDate(date: string, year = false): string {
  return `${year ? date.slice(0, 4) + "/" : ""}${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;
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
