export type CreatorApplication = {
  id: string;
  name: string;
  walletId: string;
  returnUrl: string;
  enabled: boolean;
};
export type PaymentAuthorization = {
  id: string;
  applicationId: string;
  accountId: string;
  totalLimit: number;
  used: number;
  remaining: number;
  perPaymentLimit: number;
  expiresAt: string;
  revokedAt: string | null;
  application?: { name: string };
  account?: {
    accountName: string | null;
    branchName: string;
    accountNumber: string;
  };
};
export type Consent = {
  request: {
    id: string;
    additionalAmount: number;
    perPaymentLimit: number;
    validDays: number;
    approvedAt: string | null;
    expiresAt: string;
  };
  payment: {
    applicationName: string;
    title: string;
    stake: number;
    status: string;
    returnUrl: string;
  };
  authorization: PaymentAuthorization | null;
  recipient: {
    id: string;
    accountName: string | null;
    branchName: string;
    accountNumber: string;
  };
  sourceAccount: {
    id: string;
    accountName: string | null;
    branchName: string;
    accountNumber: string;
  } | null;
};
export async function creatorRequest<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    credentials: "include",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const result = await response.json();
  if (!response.ok)
    throw new Error(
      typeof result.message === "string"
        ? result.message
        : "操作を完了できませんでした",
    );
  return result;
}
