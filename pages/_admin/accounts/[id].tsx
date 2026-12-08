import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { Alert, Button } from "@mui/material";
import { BankLayout } from "@/components/BankLayout";
import { CopyButton } from "@/components/CopyButton";
import { WalletProfileLine } from "@/components/WalletProfileLine";
import { useWalletProfiles } from "@/lib/useWalletProfiles";
import TransactionList from "@/components/TransactionList";
import { useApi } from "@/contexts/Api";
import { useApplication } from "@/contexts/Application";
import {
  ApiError,
  type AdminAccountDetail,
  type TransactionDirection,
} from "@/lib/api";
import { accountName, formatAmount } from "@/lib/bank";
import styles from "@/components/BankUI.module.css";
import access from "@/components/AccountAccess.module.css";

type View = {
  key: string;
  data: AdminAccountDetail | null;
  loading: boolean;
  error: string;
};
const errorMessage = (error: unknown) =>
  error instanceof ApiError && error.status === 403
    ? "この口座を閲覧するには銀行の管理権限が必要です。"
    : error instanceof ApiError && error.status === 404
      ? "口座が見つかりません。"
      : error instanceof Error
        ? error.message
        : "口座情報を取得できませんでした。";

export default function AdminAccountPage() {
  const api = useApi();
  const router = useRouter();
  const { loggedIn, ownerInfo } = useApplication();
  const accountId = typeof router.query.id === "string" ? router.query.id : "";
  const [direction, setDirection] = useState<TransactionDirection>("all");
  const [retry, setRetry] = useState(0);
  const key = `${ownerInfo?.id}:${accountId}:${direction}:${retry}`;
  const [view, setView] = useState<View>({
    key: "",
    data: null,
    loading: true,
    error: "",
  });
  const request = useRef<AbortController | null>(null);
  const loadingMore = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    request.current = controller;
    loadingMore.current = false;
    setView({ key, data: null, loading: true, error: "" });
    if (loggedIn && accountId) {
      api
        .getAdminAccount(accountId, { direction }, controller.signal)
        .then((data) => {
          if (!controller.signal.aborted)
            setView({ key, data, loading: false, error: "" });
        })
        .catch((error) => {
          if (!controller.signal.aborted)
            setView({
              key,
              data: null,
              loading: false,
              error: errorMessage(error),
            });
        });
    }
    return () => controller.abort();
  }, [api, loggedIn, accountId, direction, key]);
  const current = view.key === key ? view : null;
  const data = current?.data;
  const profiles = useWalletProfiles(data ? [data.account.id] : [], null);
  async function loadMore() {
    const controller = request.current;
    if (
      !data?.nextCursor ||
      !controller ||
      controller.signal.aborted ||
      loadingMore.current
    )
      return;
    loadingMore.current = true;
    setView((previous) => ({ ...previous, loading: true, error: "" }));
    try {
      const next = await api.getAdminAccount(
        accountId,
        { direction, cursor: data.nextCursor },
        controller.signal,
      );
      if (!controller.signal.aborted)
        setView((previous) => ({
          key,
          loading: false,
          error: "",
          data: {
            ...next,
            transactions: [
              ...(previous.data?.transactions ?? []),
              ...next.transactions,
            ],
          },
        }));
    } catch (error) {
      if (!controller.signal.aborted)
        setView((previous) => ({
          ...previous,
          loading: false,
          error: errorMessage(error),
        }));
    } finally {
      if (!controller.signal.aborted) loadingMore.current = false;
    }
  }
  return (
    <BankLayout
      title={data ? accountName(data.account) : "口座の詳細"}
      description="銀行管理 / 口座"
      showAccountSelector={false}
    >
      <Link href="/_admin?tab=accounts" className={styles.textLink}>
        口座一覧へ戻る
      </Link>
      {current?.error && (
        <Alert severity="error" sx={{ my: 2 }}>
          {current.error}
        </Alert>
      )}
      {!data &&
        (current?.error ? (
          <Button onClick={() => setRetry((value) => value + 1)}>
            再読み込み
          </Button>
        ) : (
          <p role="status">口座情報を読み込んでいます…</p>
        ))}
      {data && (
        <div className={access.sections}>
          <section className={styles.panel} aria-label="管理対象の口座情報">
            <div className={styles.panelHeading}>
              <h2>口座情報</h2>
              <span>{data.account.role}</span>
            </div>
            <dl className={access.accountFacts}>
              <div>
                <dt>口座名義</dt>
                <dd>
                  {accountName(data.account)}
                  <WalletProfileLine profile={profiles[data.account.id]} />
                </dd>
              </div>
              <div>
                <dt>支店・口座番号</dt>
                <dd>
                  {data.account.branchName} / {data.account.accountNumber}{" "}
                  <CopyButton
                    value={`${data.account.branchName} / ${data.account.accountNumber}`}
                    label="支店名・口座番号"
                  />
                </dd>
              </div>
              <div>
                <dt>口座ID</dt>
                <dd>
                  <code>{data.account.id}</code>{" "}
                  <CopyButton value={data.account.id} label="口座ID" />
                </dd>
              </div>
              <div>
                <dt>{data.account.role === "BOT" ? "発行権限" : "口座残高"}</dt>
                <dd>
                  {data.account.role === "BOT"
                    ? "残高なし（発行用）"
                    : `${formatAmount(data.account.balance)}🐘`}
                </dd>
              </div>
              {data.account.ownerId && (
                <div>
                  <dt>所有者の口座</dt>
                  <dd>
                    <Link
                      href={`/_admin/accounts/${encodeURIComponent(data.account.ownerId)}`}
                      className={styles.textLink}
                    >
                      {data.account.ownerId}
                    </Link>
                  </dd>
                </div>
              )}
            </dl>
          </section>
          <TransactionList
            key={`${accountId}:${direction}`}
            full
            account={data.account}
            incomingTransfers={data.transactions.filter(
              (item) => item.recipientUserId === accountId,
            )}
            outgoingTransfers={data.transactions.filter(
              (item) => item.senderUserId === accountId,
            )}
            pagination={{
              direction,
              onDirectionChange: setDirection,
              hasMore: data.nextCursor !== null,
              onLoadMore: () => void loadMore(),
              loading: current?.loading ?? false,
            }}
          />
        </div>
      )}
    </BankLayout>
  );
}
