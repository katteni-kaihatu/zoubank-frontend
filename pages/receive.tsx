import { useEffect, useState } from "react";
import { BankLayout } from "@/components/BankLayout";
import { CopyButton } from "@/components/CopyButton";
import { useApplication } from "@/contexts/Application";
import { accountName } from "@/lib/bank";
import styles from "@/components/BankUI.module.css";
import { receiveLink } from "@/lib/recipient";

export default function ReceivePage() {
  const { userInfo: user } = useApplication();
  const [receiveUrl, setReceiveUrl] = useState("");
  useEffect(() => {
    if (!user) return;
    setReceiveUrl(receiveLink(location.origin, user.id));
  }, [user]);
  return (
    <BankLayout
      title="受け取る"
      description="受取用のリンク、または支店名と口座番号を相手に伝えてください。"
    >
      {user && (
        <section
          className={`${styles.panel} ${styles.narrow}`}
          aria-label="受取口座"
        >
          <div className={styles.receiveHero}>
            <h2>{accountName(user)}</h2>
            <p className={styles.help}>
              {user.branchName} / 口座番号 {user.accountNumber}{" "}
              <CopyButton
                value={`${user.branchName} / ${user.accountNumber}`}
                label="支店名・口座番号"
              />
            </p>
          </div>
          <div className={styles.formBody}>
            <div>
              <h3 className={styles.formLabel}>受取用リンク</h3>
              <p className={styles.help}>この口座を送金先に指定します。</p>
              <div className={styles.copyBox} style={{ marginTop: 12 }}>
                <code>{receiveUrl}</code>
                {receiveUrl && (
                  <CopyButton value={receiveUrl} label="受取用リンク" />
                )}
              </div>
            </div>
            <div>
              <h3 className={styles.formLabel}>支店名・口座番号</h3>
              <div className={styles.copyBox}>
                <code>
                  {user.branchName} / {user.accountNumber}
                </code>
                <CopyButton
                  value={`${user.branchName} / ${user.accountNumber}`}
                  label="支店名・口座番号"
                />
              </div>
            </div>
            <div>
              <h3 className={styles.formLabel}>口座ID</h3>
              <div className={styles.copyBox}>
                <code>{user.id}</code>
                <CopyButton key={user.id} value={user.id} label="口座ID" />
              </div>
            </div>
            <p className={styles.help}>
              口座番号が同じでも、支店が違うと別の口座です。支店名と口座番号をセットで伝えてください。
            </p>
          </div>
        </section>
      )}
    </BankLayout>
  );
}
