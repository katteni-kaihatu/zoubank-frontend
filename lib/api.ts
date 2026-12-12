import type { Transaction, UserInfo } from "@/contexts/Application";
import type { ResoniteUser } from "./hooks";
import type { AccountActivityData } from "./activity";
import type { PublicStatistics, StatisticsPeriod } from "./statistics";

export type AccountInput = {
  accountName: string;
  branchName: string;
  accountNumber?: string;
};
export type AccountUpdate = Partial<Pick<AccountInput, "accountName">>;
export type RecipientAddress = { branchName: string; accountNumber: string };
export type RecipientInfo = RecipientAddress & {
  id: string;
  accountName: string;
  matchedBy: "account" | "address" | "kokoauth" | "resonite" | "misskey";
  isMainAccount: boolean;
};
export type Payment = {
  id: string;
  reference: string;
  applicationName: string;
  title?: string;
  description?: string | null;
  stake: number;
  rewardLimit: number;
  status: "PENDING" | "PAID" | "STARTED" | "SETTLED" | "REFUNDED" | "CANCELLED";
  payout: number | null;
  bonusPercent?: number;
  bonusCount?: number;
  expiresAt: string;
  returnUrl: string;
};
/** @deprecated Use Payment. */
export type GamePayment = Payment;
export type ApiKeyScope = "account:read" | "transfer:write";
export type AccountApiKey = {
  id: string;
  accountId: string;
  name: string;
  prefix: string;
  scopes: ApiKeyScope[];
  createdAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
  lastUsedAt: string | null;
};
export type AdminAccount = Pick<
  UserInfo,
  | "id"
  | "accountName"
  | "displayName"
  | "branchName"
  | "accountNumber"
  | "balance"
  | "role"
  | "ownerId"
  | "resoniteUserId"
>;
export type BotRoleRequest = {
  id: string;
  accountId: string;
  requestedById: string;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  createdAt: string;
  reviewedAt: string | null;
  reviewedById: string | null;
  reviewNote: string | null;
  account?: AdminAccount;
  requester?: AdminAccount | null;
};
export type TransactionDirection = "all" | "incoming" | "outgoing";
export type WalletProfile = {
  displayName: string | null;
  avatarDataUrl: string | null;
};
export type WalletProfiles = {
  profiles: Record<string, WalletProfile | null>;
  available: boolean;
};
export type AdminAccountDetail = {
  account: AdminAccount;
  transactions: Transaction[];
  nextCursor: number | null;
};
export type TransactionPage = Pick<
  AdminAccountDetail,
  "transactions" | "nextCursor"
>;
export type BankAdminAction = {
  id: string;
  actorId: string;
  accountId: string;
  kind: string;
  transactionId: number | null;
  details: { note?: string; amount?: string };
  createdAt: string;
};
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
export class ApiClient {
  constructor(_endpoint?: string) {}
  getPublicStatistics(period: StatisticsPeriod, signal?: AbortSignal) {
    return this.request<PublicStatistics>(`/statistics?period=${period}`, {
      credentials: "omit",
      cache: "default",
      signal,
    });
  }
  private async request<T>(
    path: string,
    options: RequestInit = {},
  ): Promise<T> {
    const response = await fetch(`/api${path}`, {
      credentials: "include",
      cache: "no-store",
      ...options,
      headers: { "Content-Type": "application/json", ...options.headers },
    });
    const body = await response.json().catch(() => null);
    if (!response.ok)
      throw new ApiError(
        response.status,
        typeof body?.message === "string" ? body.message : "通信に失敗しました",
      );
    return body as T;
  }
  async getUserInfo(): Promise<UserInfo | null> {
    try {
      return await this.request<UserInfo>("/user");
    } catch {
      return null;
    }
  }
  async login(token: string) {
    try {
      return await this.request<UserInfo>("/auth", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      return null;
    }
  }
  async logout() {
    try {
      await this.request("/auth", { method: "DELETE" });
      return true;
    } catch {
      return false;
    }
  }
  getAccounts() {
    return this.request<UserInfo[]>("/accounts");
  }
  getAccountKeys(accountId: string) {
    return this.request<AccountApiKey[]>(
      `/accounts/${encodeURIComponent(accountId)}/api-keys`,
    );
  }
  createAccountKey(
    accountId: string,
    input: { name: string; scopes: ApiKeyScope[]; expiresAt: string | null },
  ) {
    return this.request<AccountApiKey & { secret: string }>(
      `/accounts/${encodeURIComponent(accountId)}/api-keys`,
      { method: "POST", body: JSON.stringify(input) },
    );
  }
  revokeAccountKey(accountId: string, keyId: string) {
    return this.request<AccountApiKey>(
      `/accounts/${encodeURIComponent(accountId)}/api-keys/${encodeURIComponent(keyId)}`,
      { method: "DELETE" },
    );
  }
  getBotRequests(accountId: string) {
    return this.request<BotRoleRequest[]>(
      `/accounts/${encodeURIComponent(accountId)}/bot-requests`,
    );
  }
  requestBotRole(accountId: string, reason: string) {
    return this.request<BotRoleRequest>(
      `/accounts/${encodeURIComponent(accountId)}/bot-requests`,
      { method: "POST", body: JSON.stringify({ reason }) },
    );
  }
  getAdminStatus() {
    return this.request<{ isAdmin: boolean }>("/admin/me");
  }
  getAdminAccounts(q = "") {
    return this.request<AdminAccount[]>(
      `/admin/accounts?${new URLSearchParams({ q })}`,
    );
  }
  getWalletProfiles(
    accountIds: string[],
    sourceAccountId: string | null,
    signal?: AbortSignal,
  ) {
    return this.request<WalletProfiles>(
      sourceAccountId
        ? `/accounts/${encodeURIComponent(sourceAccountId)}/profiles`
        : "/admin/profiles",
      { method: "POST", body: JSON.stringify({ accountIds }), signal },
    );
  }
  getAdminAccount(
    id: string,
    options: { direction?: TransactionDirection; cursor?: number } = {},
    signal?: AbortSignal,
  ) {
    const query = new URLSearchParams({
      direction: options.direction ?? "all",
    });
    if (options.cursor !== undefined)
      query.set("cursor", String(options.cursor));
    return this.request<AdminAccountDetail>(
      `/admin/accounts/${encodeURIComponent(id)}?${query}`,
      { signal },
    );
  }
  getAdminBotRequests() {
    return this.request<BotRoleRequest[]>("/admin/bot-requests");
  }
  getAdminActions() {
    return this.request<BankAdminAction[]>("/admin/actions");
  }
  reviewBotRequest(id: string, decision: "approve" | "reject", note: string) {
    return this.request<BotRoleRequest>(
      `/admin/bot-requests/${encodeURIComponent(id)}/${decision}`,
      { method: "POST", body: JSON.stringify({ note }) },
    );
  }
  demoteBot(id: string) {
    return this.request<AdminAccount>(
      `/admin/accounts/${encodeURIComponent(id)}/demote`,
      { method: "POST", body: "{}" },
    );
  }
  fundAccount(
    id: string,
    input: { requestId: string; amount: string; note: string },
  ) {
    return this.request<{
      accountId: string;
      transactionId: number;
      amount: string;
    }>(`/admin/accounts/${encodeURIComponent(id)}/fund`, {
      method: "POST",
      body: JSON.stringify(input),
    });
  }
  getPayment(id: string) {
    return this.request<Payment>(`/payments/${encodeURIComponent(id)}`);
  }
  approvePayment(id: string, accountId: string) {
    return this.request<Payment>(
      `/payments/${encodeURIComponent(id)}/approve`,
      {
        method: "POST",
        body: JSON.stringify({ accountId }),
      },
    );
  }
  getGamePayment(id: string) {
    return this.getPayment(id);
  }
  approveGamePayment(id: string, accountId: string) {
    return this.approvePayment(id, accountId);
  }
  getAccount(id: string) {
    return this.request<UserInfo>(
      `/accounts/${encodeURIComponent(id)}?includeHistory=false`,
    );
  }
  getAccountActivity(id: string, period: string, signal?: AbortSignal) {
    return this.request<AccountActivityData>(
      `/accounts/${encodeURIComponent(id)}/activity?${new URLSearchParams({ period })}`,
      { signal },
    );
  }
  getAccountTransactions(
    id: string,
    options: {
      direction?: TransactionDirection;
      cursor?: number;
      limit?: number;
    } = {},
    signal?: AbortSignal,
  ) {
    const query = new URLSearchParams({
      direction: options.direction ?? "all",
      limit: String(options.limit ?? 20),
    });
    if (options.cursor !== undefined)
      query.set("cursor", String(options.cursor));
    return this.request<TransactionPage>(
      `/accounts/${encodeURIComponent(id)}/transactions?${query}`,
      { signal },
    );
  }
  createAccount(input: AccountInput) {
    return this.request<UserInfo>("/accounts", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }
  updateAccount(id: string, input: AccountUpdate) {
    return this.request<UserInfo>(`/accounts/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  }
  resolveRecipient(
    input: RecipientAddress | { id: string } | { recipient: string },
    signal?: AbortSignal,
  ) {
    return this.request<RecipientInfo>(
      `/accounts/resolve?${new URLSearchParams(input).toString()}`,
      { signal },
    );
  }
  async updateUserInfo(input: AccountUpdate) {
    try {
      await this.request("/user", {
        method: "PUT",
        body: JSON.stringify(input),
      });
      return true;
    } catch {
      return false;
    }
  }
  async sendTransfer(data: {
    senderId: string;
    recipientId?: string;
    recipient?: RecipientAddress;
    amount: string | number;
    memo?: string;
    customData?: Record<string, unknown>;
  }) {
    await this.request("/transaction", {
      method: "POST",
      body: JSON.stringify(data),
    });
    return true;
  }
  async getResoniteUserDataFromUserId(id: string) {
    if (!id.startsWith("U-")) return null;
    try {
      return await this.request<ResoniteUser>(
        `/proxy/resonite/users/${encodeURIComponent(id)}`,
      );
    } catch {
      return null;
    }
  }
  async getZouBankUserFromUserId(id: string) {
    try {
      return await this.request<UserInfo>(`/user/${encodeURIComponent(id)}`);
    } catch {
      return null;
    }
  }
}
