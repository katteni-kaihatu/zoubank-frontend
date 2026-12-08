import { useMemo, useState } from "react";
import Link from "next/link";
import { Button } from "@mui/material";
import ArrowForward from "@mui/icons-material/ArrowForward";
import { type Transaction, useApplication } from "@/contexts/Application";
import { accountName, formatAmount, sortedTransactions } from "@/lib/bank";
import type { AdminAccount, TransactionDirection } from "@/lib/api";
import { CopyButton } from "./CopyButton";
import { useWalletProfiles } from "@/lib/useWalletProfiles";
import { WalletProfileLine } from "./WalletProfileLine";
import styles from "./BankUI.module.css";

const RECENT_TRANSACTION_COUNT = 10;

export type TransactionListProps = {
  incomingTransfers: Transaction[];
  outgoingTransfers: Transaction[];
  full?: boolean;
  loading?: boolean;
  account?: AdminAccount;
  pagination?: {
    direction: TransactionDirection;
    onDirectionChange: (direction: TransactionDirection) => void;
    hasMore: boolean;
    onLoadMore: () => void;
    loading: boolean;
  };
};

export default function TransactionList({
  incomingTransfers,
  outgoingTransfers,
  full = false,
  loading = false,
  account,
  pagination,
}: TransactionListProps) {
  const { userInfo } = useApplication();
  const viewedAccount = account ?? userInfo;
  const bot = viewedAccount?.role === "BOT";
  const [filter, setFilter] = useState("all");
  const [viewSize, setViewSize] = useState(20);
  const transactions = useMemo(() => {
    const entries = sortedTransactions(incomingTransfers, outgoingTransfers);
    return pagination ? entries.sort((a, b) => b.id - a.id) : entries;
  }, [incomingTransfers, outgoingTransfers, pagination]);
  const filtered = transactions.filter(
    (item) =>
      (pagination?.direction ?? filter) === "all" ||
      ((pagination?.direction ?? filter) === "outgoing"
        ? item.senderUserId === viewedAccount?.id
        : item.recipientUserId === viewedAccount?.id),
  );
  const visible = pagination
    ? filtered
    : filtered.slice(0, full ? viewSize : RECENT_TRANSACTION_COUNT);
  const profiles = useWalletProfiles(
    visible.flatMap((item) => {
      const id =
        item.senderUserId === viewedAccount?.id
          ? item.recipientUserId
          : item.senderUserId;
      return id ? [id] : [];
    }),
    account ? null : viewedAccount?.id ?? "",
  );

  return (
    <section
      className={styles.panel}
      aria-label={full ? (bot ? "取引履歴" : "入出金明細") : "最近の取引"}
    >
      <div className={styles.panelHeading}>
        <div>
          <h2>{full ? (bot ? "取引履歴" : "入出金明細") : "最近の取引"}</h2>
          {full && (
            <p>
              {filtered.length}件{pagination ? "を表示" : "の取引"}
            </p>
          )}
        </div>
        {full ? (
          <div className={styles.filters} role="group" aria-label="取引の種類">
            {[
              ["all", "すべて"],
              ["incoming", bot ? "受取" : "入金"],
              ["outgoing", bot ? "払い出し・返金・焼却" : "出金"],
            ].map(([value, label]) => (
              <button
                key={value}
                className={styles.filter}
                aria-pressed={(pagination?.direction ?? filter) === value}
                onClick={() => {
                  if (pagination) {
                    pagination.onDirectionChange(value as TransactionDirection);
                    return;
                  }
                  setFilter(value);
                  setViewSize(20);
                }}
              >
                {label}
              </button>
            ))}
          </div>
        ) : (
          <Link href="/passbook" className={styles.textLink}>
            通帳を見る
            <ArrowForward sx={{ fontSize: 15 }} />
          </Link>
        )}
      </div>
      {loading ? (
        <div className={styles.empty} role="status">
          取引を読み込んでいます…
        </div>
      ) : visible.length ? (
        <table className={styles.ledger}>
          <caption className={styles.srOnly}>
            {full
              ? bot
                ? "取引履歴"
                : "入出金明細"
              : `最近${RECENT_TRANSACTION_COUNT}件の取引`}
          </caption>
          <thead>
            <tr>
              <th scope="col">取引日時</th>
              <th scope="col">お取引先</th>
              <th scope="col">摘要</th>
              <th scope="col" style={{ textAlign: "right" }}>
                {bot ? "金額" : "入出金額"}
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.map((item) => {
              const outgoing = item.senderUserId === viewedAccount?.id;
              const peer = outgoing ? item.recipient : item.sender;
              const label =
                item.kind === "BURN"
                  ? "焼却"
                  : item.kind === "REFUND"
                    ? "返金"
                    : outgoing
                      ? bot
                        ? "払い出し"
                        : "送金"
                      : "受取";
              const date = new Date(item.createdAt);
              const memo =
                item.externalData &&
                typeof item.externalData === "object" &&
                "memo" in item.externalData &&
                typeof item.externalData.memo === "string"
                  ? item.externalData.memo
                  : "";
              return (
                <tr
                  key={item.id}
                  className={outgoing ? undefined : styles.incoming}
                >
                  <td className={styles.date}>
                    <time dateTime={item.createdAt}>
                      {date.toLocaleDateString("ja-JP", {
                        year: "numeric",
                        month: "2-digit",
                        day: "2-digit",
                      })}
                      <small>
                        {date.toLocaleTimeString("ja-JP", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </small>
                    </time>
                  </td>
                  <td>
                    <div className={styles.counterparty}>
                      <div className={styles.counterpartyText}>
                        <strong>
                          <WalletProfileLine
                            profile={peer ? profiles[peer.id] : null}
                            label={
                              peer
                                ? `${accountName(peer)}の所有者プロフィール`
                                : undefined
                            }
                          >
                            {peer
                              ? accountName(peer)
                              : item.kind === "BURN"
                                ? "焼却"
                                : "不明な口座"}
                          </WalletProfileLine>
                        </strong>
                        <small>
                          {label}
                          {bot && !outgoing && Number(item.burnedAmount) > 0
                            ? "・焼却済み"
                            : ""}
                        </small>
                        {account && peer && (
                          <Link
                            href={`/_admin/accounts/${encodeURIComponent(peer.id)}`}
                            className={styles.textLink}
                          >
                            {peer.branchName} / {peer.accountNumber}
                          </Link>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className={styles.memo}>
                    {memo || <span aria-label="摘要なし">—</span>}
                    {account && (
                      <details className={styles.transactionDetails}>
                        <summary>取引の詳細</summary>
                        <p>
                          取引ID：<code>{item.id}</code>{" "}
                          <CopyButton value={String(item.id)} label="取引ID" />
                        </p>
                        {Number(item.issuedAmount) > 0 && (
                          <p>発行：{formatAmount(item.issuedAmount!)}🐘</p>
                        )}
                        {Number(item.burnedAmount) > 0 && (
                          <p>焼却：{formatAmount(item.burnedAmount!)}🐘</p>
                        )}
                        <pre>
                          {JSON.stringify(item.externalData ?? {}, null, 2)}
                        </pre>
                      </details>
                    )}
                  </td>
                  <td className={styles.transactionAmount}>
                    {bot ? "" : outgoing ? "−" : "+"}
                    {formatAmount(item.amount)}
                    <small>🐘</small>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : (
        <div className={styles.empty}>
          <strong>
            {transactions.length ||
            (pagination && pagination.direction !== "all")
              ? "該当する取引はありません"
              : "まだ取引はありません"}
          </strong>
          {!transactions.length &&
            !account &&
            (!pagination || pagination.direction === "all") && (
              <p>
                <Link href="/receive" className={styles.textLink}>
                  受取情報を確認する
                </Link>
              </p>
            )}
        </div>
      )}
      {full &&
        (pagination ? pagination.hasMore : filtered.length > viewSize) && (
          <div className={styles.panelFooter}>
            <Button
              disabled={pagination?.loading}
              onClick={
                pagination?.onLoadMore ??
                (() => setViewSize((size) => size + 20))
              }
            >
              {pagination?.loading ? "読み込み中…" : "さらに20件表示"}
            </Button>
          </div>
        )}
    </section>
  );
}
