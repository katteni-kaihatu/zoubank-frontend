import type { UserInfo } from "@/contexts/Application";
import type { ResoniteUser } from "./hooks";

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
  matchedBy: "account" | "address" | "kokoauth" | "resonite";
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
    return this.request<UserInfo>(`/accounts/${encodeURIComponent(id)}`);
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
