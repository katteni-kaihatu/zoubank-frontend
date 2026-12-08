import type { Transaction, UserInfo } from "../contexts/Application";

export function formatAmount(value: string | number): string {
  const text = String(value);
  if (!/^-?\d+(?:\.\d+)?$/.test(text)) return text;
  const [integer, fraction] = text.split(".");
  const decimals = fraction?.replace(/0+$/, "");
  return (
    integer.replace(/\B(?=(\d{3})+(?!\d))/g, ",") +
    (decimals ? `.${decimals}` : "")
  );
}

export function accountName(
  user: Pick<
    UserInfo,
    "accountName" | "displayName" | "resoniteUserId" | "accountNumber"
  >,
): string {
  return (
    user.accountName ||
    user.displayName ||
    user.resoniteUserId ||
    `口座 ${user.accountNumber}`
  );
}

export function sortedTransactions(
  incoming: Transaction[],
  outgoing: Transaction[],
): Transaction[] {
  return [
    ...new Map(
      [...incoming, ...outgoing].map((item) => [item.id, item]),
    ).values(),
  ].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

function normalizeDecimal(value: string): string {
  const [integer, fraction = ""] = value.split(".");
  const whole = integer.replace(/^0+(?=\d)/, "");
  const decimals = fraction.replace(/0+$/, "");
  return whole + (decimals ? `.${decimals}` : "");
}

function compareDecimal(left: string, right: string): number {
  const [li, lf = ""] = normalizeDecimal(left).split(".");
  const [ri, rf = ""] = normalizeDecimal(right).split(".");
  if (li.length !== ri.length) return li.length - ri.length;
  if (li !== ri) return li > ri ? 1 : -1;
  const places = Math.max(lf.length, rf.length);
  const a = lf.padEnd(places, "0"),
    b = rf.padEnd(places, "0");
  return a === b ? 0 : a > b ? 1 : -1;
}

export function transferAmountError(
  value: string,
  balance: string,
  canIssue = false,
): string | null {
  if (
    !/^\d+(?:\.\d+)?$/.test(value) ||
    value.length > 256 ||
    Number(value) <= 0
  ) {
    return "0より大きい金額を入力してください";
  }
  if (!/^\d{1,35}(?:\.\d{1,30})?$/.test(value))
    return "金額は整数部35桁・小数部30桁までにしてください";
  if (
    !canIssue &&
    (!/^\d+(?:\.\d+)?$/.test(balance) || compareDecimal(value, balance) > 0)
  ) {
    return "口座残高を超えています";
  }
  return null;
}

export function sumAmounts(values: string[]): string {
  const places = values.reduce(
    (max, value) => Math.max(max, value.split(".")[1]?.length ?? 0),
    0,
  );
  const total = values.reduce((sum, value) => {
    const [whole, fraction = ""] = value.split(".");
    return sum + BigInt(whole + fraction.padEnd(places, "0"));
  }, BigInt(0));
  const digits = total.toString().padStart(places + 1, "0");
  return normalizeDecimal(
    places ? `${digits.slice(0, -places)}.${digits.slice(-places)}` : digits,
  );
}

export function botActivity(user: UserInfo, now = new Date()) {
  const monthFormat = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
  });
  const month = monthFormat.format(now);
  const entries = sortedTransactions(
    user.incomingTransfers ?? [],
    user.outgoingTransfers ?? [],
  ).filter((entry) => monthFormat.format(new Date(entry.createdAt)) === month);
  const outgoing = entries.filter((entry) => entry.senderUserId === user.id);
  const paid = outgoing.filter(
    (entry) => entry.kind !== "BURN" && entry.kind !== "REFUND",
  );
  return {
    paid: sumAmounts(paid.map((entry) => entry.amount)),
    paidCount: paid.length,
    received: sumAmounts(
      entries
        .filter((entry) => entry.recipientUserId === user.id)
        .map((entry) => entry.amount),
    ),
    refunded: sumAmounts(
      outgoing
        .filter((entry) => entry.kind === "REFUND")
        .map((entry) => entry.amount),
    ),
    burned: sumAmounts(entries.map((entry) => entry.burnedAmount ?? "0")),
  };
}
