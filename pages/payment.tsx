import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import { Alert, Button, CircularProgress } from "@mui/material";
import { BankLayout } from "@/components/BankLayout";
import { useApplication } from "@/contexts/Application";
import { useApi } from "@/contexts/Api";
import type { Payment } from "@/lib/api";
import styles from "@/components/BankUI.module.css";

export default function PaymentPage() {
  const router = useRouter();
  const api = useApi();
  const app = useApplication();
  const [payment, setPayment] = useState<Payment | null>(null);
  const [error, setError] = useState("");
  const [paying, setPaying] = useState(false);
  const id = typeof router.query.id === "string" ? router.query.id : null;
  // 連携サービスが小窓で開いたときは、支払い後に自動で閉じて元の画面へ戻す。
  const popup = router.query.popup === "1";
  const contextKey = useRef("");
  contextKey.current = `${id}:${app.ownerInfo?.id ?? ""}`;
  useEffect(() => {
    setPayment(null);
    setError("");
    setPaying(false);
    if (!app.loggedIn || !id) return;
    let active = true;
    api
      .getPayment(id)
      .then((value) => {
        if (active) {
          setPayment(value);
          setError("");
        }
      })
      .catch((e) => {
        if (active)
          setError(
            e instanceof Error ? e.message : "支払い情報を取得できませんでした",
          );
      });
    return () => {
      active = false;
    };
  }, [api, app.loggedIn, app.ownerInfo?.id, id]);
  async function approve() {
    if (!payment || payment.id !== id || !app.userInfo || paying) return;
    setPaying(true);
    setError("");
    const requestKey = contextKey.current;
    try {
      const updated = await api.approvePayment(payment.id, app.userInfo.id);
      if (contextKey.current !== requestKey) return;
      setPayment(updated);
      // スクリプトで開かれた窓でなければ閉じられないので、その場合は通常の完了表示が残る。
      if (popup) window.close();
      await app.reloadUserInfo();
    } catch (e) {
      if (contextKey.current !== requestKey) return;
      setError(
        e instanceof Error
          ? e.message
          : "支払いを確認できませんでした。同じボタンで再確認できます。",
      );
    } finally {
      if (contextKey.current === requestKey) setPaying(false);
    }
  }
  const expired = payment && Date.parse(payment.expiresAt) <= Date.now();
  const bonusPercent = payment?.bonusPercent ?? 0;
  const bonusUnit = payment
    ? [1, 5].includes(bonusPercent)
      ? Math.floor((payment.stake * bonusPercent) / 100)
      : (payment.stake * bonusPercent) / 100
    : 0;
  return (
    <BankLayout
      title="支払いの確認"
      description="支払先・金額・内容を確認してください。"
    >
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      {!payment && !error && (
        <CircularProgress aria-label="支払い情報を取得中" />
      )}
      {payment && payment.id === id && (
        <section className={`${styles.panel} ${styles.narrow}`}>
          <div className={styles.panelHeading}>
            <h2>{payment.title ?? payment.applicationName}</h2>
          </div>
          <div style={{ padding: 24 }}>
            <p>支払先：{payment.applicationName}</p>
            {payment.description && (
              <p style={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>
                {payment.description}
              </p>
            )}
            <p>
              支払額 <strong>{payment.stake.toLocaleString()}🐘</strong>
            </p>
            <p>
              基本報酬の上限は {payment.rewardLimit.toLocaleString()}🐘です。
              報酬は支払元と同じ口座へ入金されます。
            </p>
            {bonusPercent > 0 && (
              <p>
                追加報酬は1単位につき {bonusUnit.toLocaleString()}🐘です。
                単位数は連携サービスが結果に応じて確定します。
              </p>
            )}
            {payment.status === "PENDING" ? (
              <>
                <p>
                  支払いボタンを押すと、選択中の口座から引き落とされます。
                  報酬が支払額を下回る場合があります。
                </p>
                {expired && (
                  <Alert severity="warning">
                    支払いの有効期限が切れました。連携サービスからやり直してください。
                  </Alert>
                )}
                <Button
                  variant="contained"
                  onClick={() => void approve()}
                  disabled={paying || !!expired || !app.userInfo}
                  sx={{ mt: 2, mr: 2 }}
                >
                  {paying
                    ? "支払いを確認中…"
                    : `${payment.stake.toLocaleString()}🐘を支払う`}
                </Button>
                {popup ? (
                  <Button
                    onClick={() => window.close()}
                    disabled={paying}
                    sx={{ mt: 2 }}
                  >
                    支払わずに閉じる
                  </Button>
                ) : (
                  <Button
                    href={payment.returnUrl}
                    disabled={paying}
                    sx={{ mt: 2 }}
                  >
                    支払わずに戻る
                  </Button>
                )}
              </>
            ) : (
              <>
                <Alert
                  severity={payment.status === "CANCELLED" ? "info" : "success"}
                >
                  {payment.status === "CANCELLED"
                    ? "この支払い依頼は取り消されました。引き落としはありません。"
                    : payment.status === "REFUNDED"
                      ? "支払額を返金しました。"
                      : payment.status === "SETTLED"
                        ? "精算が完了しました。"
                        : "支払いを確認しました。"}
                </Alert>
                <Button
                  variant="contained"
                  href={payment.returnUrl}
                  sx={{ mt: 2 }}
                >
                  サービスに戻る
                </Button>
              </>
            )}
          </div>
        </section>
      )}
    </BankLayout>
  );
}
