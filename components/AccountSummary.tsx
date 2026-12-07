import { useApplication } from "@/contexts/Application";
import { accountName, formatAmount } from "@/lib/bank";
import { CopyButton } from "./CopyButton";
import { Zou } from "./Zou";
import styles from "./BankUI.module.css";
import Link from "next/link";
import { Button } from "@mui/material";

export function AccountSummary() {
  const { userInfo: user } = useApplication();
  if (!user) return null;
  return (
    <section className={styles.summary} aria-label="口座概要">
      <div className={styles.balance}>
        <p className={styles.balanceLabel}>口座残高</p>
        <p className={styles.balanceNumber}>
          <span>{formatAmount(user.balance)}</span>
          <Zou width="32px" height="32px" />
        </p>
        <div className={styles.balanceActions}>
          <Button component={Link} href="/send" variant="contained">
            送金する
          </Button>
          <Button component={Link} href="/receive" variant="outlined">
            受け取る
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
      </div>
    </section>
  );
}
