export function receiveLink(origin: string, accountId: string): string {
  const url = new URL("/send", origin);
  url.searchParams.set("account", accountId);
  return url.href;
}

export function recipientFromLink(path: string, origin: string): string {
  const url = new URL(path, origin);
  return ["account", "sendTo", "branchName", "accountNumber"].some((key) =>
    url.searchParams.has(key),
  )
    ? url.href
    : "";
}
