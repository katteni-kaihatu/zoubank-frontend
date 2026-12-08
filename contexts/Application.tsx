import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useApi } from "@/contexts/Api";
import { ApiError, type RecipientAddress } from "@/lib/api";

export type UserInfo = {
  id: string;
  accountNumber: string;
  accountName?: string | null;
  ownerId?: string | null;
  balance: string;
  branchName: string;
  resoniteUserId: string | null;
  authUserId?: string | null;
  displayName?: string | null;
  role: string;
  incomingTransfers?: Transaction[];
  outgoingTransfers?: Transaction[];
};
export type TransactionParty = Pick<
  UserInfo,
  | "id"
  | "accountName"
  | "displayName"
  | "branchName"
  | "accountNumber"
  | "resoniteUserId"
>;
export type Transaction = {
  id: number;
  amount: string;
  createdAt: string;
  senderUserId: string | null;
  recipientUserId: string | null;
  sender: TransactionParty | null;
  recipient: TransactionParty | null;
  kind?: "TRANSFER" | "REFUND" | "BURN";
  issuedAmount?: string;
  burnedAmount?: string;
  externalData?: unknown;
};
type ApplicationContextType = {
  appReady: boolean;
  loggedIn: boolean;
  loading: boolean;
  transferring: boolean;
  error: string;
  userInfo: UserInfo | null;
  ownerInfo: UserInfo | null;
  accounts: UserInfo[];
  logout: () => void;
  reloadUserInfo: (preferredId?: string) => Promise<void>;
  selectAccount: (id: string) => Promise<void>;
  sendTransaction: (
    recipient: string | RecipientAddress,
    amount: string | number,
    memo?: string,
    customData?: Record<string, unknown>,
    senderId?: string,
  ) => Promise<boolean>;
};
const ApplicationContext = createContext<ApplicationContextType | undefined>(
  undefined,
);
export const ApplicationProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const api = useApi();
  const [appReady, setAppReady] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [loading, setLoading] = useState(false);
  const [transferring, setTransferring] = useState(false);
  const [error, setError] = useState("");
  const [accounts, setAccounts] = useState<UserInfo[]>([]);
  const [ownerInfo, setOwnerInfo] = useState<UserInfo | null>(null);
  const [userInfo, setUserInfo] = useState<UserInfo | null>(null);
  const selected = useRef("");
  const generation = useRef(0);
  const reloadUserInfo = useCallback(
    async (preferredId?: string) => {
      const version = ++generation.current;
      setLoading(true);
      try {
        const list = await api.getAccounts();
        const owner = list.find((account) => !account.ownerId);
        if (!owner) throw new Error("口座情報が見つかりません");
        const candidate = preferredId ?? selected.current ?? "";
        const saved =
          candidate || localStorage.getItem(`zoubank-account:${owner.id}`);
        const id = list.some((account) => account.id === saved)
          ? saved!
          : owner.id;
        const account = await api.getAccount(id);
        if (generation.current !== version) return;
        selected.current = id;
        localStorage.setItem(`zoubank-account:${owner.id}`, id);
        setAccounts(list);
        setOwnerInfo(owner);
        setUserInfo(account);
        setLoggedIn(true);
        setError("");
      } catch (error) {
        if (generation.current !== version) return;
        if (error instanceof ApiError && error.status === 401) {
          setError("");
          setLoggedIn(false);
          setUserInfo(null);
          setAccounts([]);
        } else
          setError(
            error instanceof Error
              ? error.message
              : "口座情報を取得できませんでした",
          );
      } finally {
        if (generation.current === version) {
          setAppReady(true);
          setLoading(false);
        }
      }
    },
    [api],
  );
  useEffect(() => {
    void reloadUserInfo();
  }, [reloadUserInfo]);
  const selectAccount = useCallback(
    async (id: string) => {
      if (!transferring) await reloadUserInfo(id);
    },
    [reloadUserInfo, transferring],
  );
  const logout = useCallback(() => {
    void api.logout().then((ok) => {
      if (ok) {
        generation.current++;
        setLoggedIn(false);
        setUserInfo(null);
        setAccounts([]);
      }
    });
  }, [api]);
  const sendTransaction = useCallback(
    async (
      recipient: string | RecipientAddress,
      amount: string | number,
      memo?: string,
      customData: Record<string, unknown> = {},
      senderId?: string,
    ) => {
      const source = senderId ?? selected.current;
      if (!source || transferring) return false;
      setTransferring(true);
      try {
        await api.sendTransfer({
          senderId: source,
          ...(typeof recipient === "string"
            ? { recipientId: recipient }
            : { recipient }),
          amount,
          memo,
          customData,
        });
        await reloadUserInfo(source);
        return true;
      } finally {
        setTransferring(false);
      }
    },
    [api, reloadUserInfo, transferring],
  );
  const value = useMemo(
    () => ({
      appReady,
      loggedIn,
      loading,
      transferring,
      error,
      userInfo,
      ownerInfo,
      accounts,
      logout,
      reloadUserInfo,
      selectAccount,
      sendTransaction,
    }),
    [
      appReady,
      loggedIn,
      loading,
      transferring,
      error,
      userInfo,
      ownerInfo,
      accounts,
      logout,
      reloadUserInfo,
      selectAccount,
      sendTransaction,
    ],
  );
  return (
    <ApplicationContext.Provider value={value}>
      {children}
    </ApplicationContext.Provider>
  );
};
export const useApplication = () => {
  const context = useContext(ApplicationContext);
  if (!context) throw new Error("ApplicationProvider is required");
  return context;
};
