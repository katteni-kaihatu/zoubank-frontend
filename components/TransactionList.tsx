import { useMemo, useState } from "react";
import Link from "next/link";
import { Button } from "@mui/material";
import ArrowForward from "@mui/icons-material/ArrowForward";
import { type Transaction, useApplication } from "@/contexts/Application";
import { accountName, formatAmount, sortedTransactions } from "@/lib/bank";
import styles from "./BankUI.module.css";

export type TransactionListProps = {
  incomingTransfers: Transaction[];
  outgoingTransfers: Transaction[];
  full?: boolean;
};

export default function TransactionList({
  incomingTransfers,
  outgoingTransfers,
  full = false,
}: TransactionListProps) {
  const { userInfo } = useApplication();
  const bot = userInfo?.role === "BOT";
  const [filter, setFilter] = useState("all");
  const [viewSize, setViewSize] = useState(20);
  const transactions = useMemo(
    () => sortedTransactions(incomingTransfers, outgoingTransfers),
    [incomingTransfers, outgoingTransfers],
  );
  const filtered = transactions.filter(
    (item) =>
      filter === "all" ||
      (filter === "outgoing"
        ? item.senderUserId === userInfo?.id
        : item.senderUserId !== userInfo?.id),
  );
  const visible = filtered.slice(0, full ? viewSize : 5);

  return (
    <section
      className={styles.panel}
      aria-label={full ? (bot ? "取引履歴" : "入出金明細") : "最近の取引"}
    >
      <div className={styles.panelHeading}>
        <div>
          <h2>{full ? (bot ? "取引履歴" : "入出金明細") : "最近の取引"}</h2>
          {full && <p>{filtered.length}件の取引</p>}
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
                aria-pressed={filter === value}
                onClick={() => {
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
      {visible.length ? (
        <table className={styles.ledger}>
          <caption className={styles.srOnly}>
            {full ? (bot ? "取引履歴" : "入出金明細") : "最近5件の取引"}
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
              const outgoing = item.senderUserId === userInfo?.id;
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
                          {peer
                            ? accountName(peer)
                            : item.kind === "BURN"
                              ? "焼却"
                              : "不明な口座"}
                        </strong>
                        <small>
                          {label}
                          {bot && !outgoing && Number(item.burnedAmount) > 0
                            ? "・焼却済み"
                            : ""}
                        </small>
                      </div>
                    </div>
                  </td>
                  <td className={styles.memo}>
                    {memo || <span aria-label="摘要なし">—</span>}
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
            {transactions.length
              ? "該当する取引はありません"
              : "まだ取引はありません"}
          </strong>
          {!transactions.length && (
            <p>
              <Link href="/receive" className={styles.textLink}>
                受取情報を確認する
              </Link>
            </p>
          )}
        </div>
      )}
      {full && filtered.length > viewSize && (
        <div className={styles.panelFooter}>
          <Button onClick={() => setViewSize((size) => size + 20)}>
            さらに20件表示
          </Button>
        </div>
      )}
    </section>
  );
}
