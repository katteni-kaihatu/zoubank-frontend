import { useApplication } from "@/contexts/Application";
import { accountName, formatAmount } from "@/lib/bank";
import { useAccountActivity } from "@/lib/useAccountActivity";
import { CopyButton } from "./CopyButton";
import { Zou } from "./Zou";
import styles from "./BankUI.module.css";
import Link from "next/link";
import { Alert, Button } from "@mui/material";

export function AccountSummary() {
  const { userInfo: user } = useApplication();
  const {
    data: activity,
    error,
    retry,
  } = useAccountActivity("month", user?.role === "BOT");
  if (!user) return null;
  const bot = user.role === "BOT";
  return (
    <section className={styles.summary} aria-label="口座概要">
      <div className={styles.balance}>
        <p className={styles.balanceLabel}>
          {bot ? "今月の払い出し" : "口座残高"}
        </p>
        <p className={styles.balanceNumber}>
          <span>
            {bot
              ? activity
                ? formatAmount(activity.paid)
                : "—"
              : formatAmount(user.balance)}
          </span>
          <Zou width="32px" height="32px" />
        </p>
        {bot && error && (
          <Alert
            severity="error"
            action={<Button onClick={retry}>再試行</Button>}
          >
            今月の集計を取得できませんでした。
          </Alert>
        )}
        {bot && !activity && !error && (
          <p role="status" className={styles.help}>
            今月の集計を読み込んでいます…
          </p>
        )}
        {bot && activity && (
          <>
            <p className={styles.help}>
              BOT口座・発行権限あり / 今月 {activity.paidCount}件の払い出し
            </p>
            <dl className={styles.botActivity}>
              <div>
                <dt>今月の受取</dt>
                <dd>{formatAmount(activity.incoming)}🐘</dd>
              </div>
              <div>
                <dt>今月の返金</dt>
                <dd>{formatAmount(activity.refunded)}🐘</dd>
              </div>
              <div>
                <dt>今月の焼却</dt>
                <dd>{formatAmount(activity.burned)}🐘</dd>
              </div>
            </dl>
            <p className={styles.help}>
              受け取った🐘は焼却されます。払い出しと返金は新しく発行します。
            </p>
          </>
        )}
        <div className={styles.balanceActions}>
          <Button component={Link} href="/send" variant="contained">
            {bot ? "払い出す" : "送金する"}
          </Button>
          <Button
            component={Link}
            href={bot ? "/settings#api-keys" : "/receive"}
            variant="outlined"
          >
            {bot ? "APIキー" : "受け取る"}
          </Button>
        </div>
      </div>
      <div className={styles.details}>
        <h2 className={styles.detailsHeader}>口座情報</h2>
        <dl className={styles.detailList}>
          <dt>口座名義</dt>
          <dd>{accountName(user)}</dd>
          <dt>支店名</dt>
          <dd>{user.branchName}</dd>
          <dt>口座番号</dt>
          <dd className={styles.copyValue}>
            <code>{user.accountNumber}</code>
            <CopyButton
              value={`${user.branchName} / ${user.accountNumber}`}
              label="支店名・口座番号"
            />
          </dd>
        </dl>
        {bot && (
          <Link className={styles.textLink} href="/receive">
            受取情報を確認する
          </Link>
        )}
      </div>
    </section>
  );
}
