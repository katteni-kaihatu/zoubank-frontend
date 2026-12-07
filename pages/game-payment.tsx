import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import { Alert, Button, CircularProgress } from "@mui/material";
import { BankLayout } from "@/components/BankLayout";
import { useApplication } from "@/contexts/Application";
import { useApi } from "@/contexts/Api";
import type { GamePayment } from "@/lib/api";
import styles from "@/components/BankUI.module.css";

export default function GamePaymentPage() {
  const router = useRouter();
  const api = useApi();
  const app = useApplication();
  const [payment, setPayment] = useState<GamePayment | null>(null);
  const [error, setError] = useState("");
  const [paying, setPaying] = useState(false);
  const id = typeof router.query.id === "string" ? router.query.id : null;
  const contextKey = useRef("");
  contextKey.current = `${id}:${app.ownerInfo?.id ?? ""}`;
  useEffect(() => {
    setPayment(null);
    setError("");
    setPaying(false);
    if (!app.loggedIn || !id) return;
    let active = true;
    api
      .getGamePayment(id)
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
      const updated = await api.approveGamePayment(payment.id, app.userInfo.id);
      if (contextKey.current !== requestKey) return;
      setPayment(updated);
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
  return (
    <BankLayout
      title="ゲーム参加費の支払い"
      description="支払先と参加費を確認してください。"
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
            <h2>{payment.applicationName}</h2>
          </div>
          <div style={{ padding: 24 }}>
            <p>
              参加費 <strong>{payment.stake.toLocaleString()}🐘</strong>
            </p>
            <p>
              {payment.bonusPercent
                ? "対消滅報酬の上限は "
                : "この試合の報酬上限は "}
              {payment.rewardLimit.toLocaleString()}
              🐘です。報酬はゲームの結果に応じて、この支払いに使った口座へ入金されます。
            </p>
            {payment.bonusPercent === 1 || payment.bonusPercent === 5 ? (
              <p>
                🐘が最初に当たったバブルを消し、大きさに応じて
                {Math.floor((payment.stake * payment.bonusPercent) / 100)}〜
                {Math.floor((payment.stake * payment.bonusPercent) / 100) * 10}
                🐘を受け取れます。🐘は使うと消えます。回数上限はありません。
              </p>
            ) : (
              !!payment.bonusPercent && (
                <p>
                  🐘を2個合体させるごとに、参加費の{payment.bonusPercent}
                  ％を追加で受け取れます。このボーナスの回数に上限はありません。
                </p>
              )
            )}
            {payment.status === "PENDING" ? (
              <>
                <p>
                  参加費は開始時に支払います。獲得額が参加費を下回る場合があります。
                </p>
                {expired && (
                  <Alert severity="warning">
                    支払いの有効期限が切れました。ゲームの参加画面からやり直してください。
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
                <Button
                  href={payment.returnUrl}
                  disabled={paying}
                  sx={{ mt: 2 }}
                >
                  支払わずに戻る
                </Button>
              </>
            ) : (
              <>
                <Alert
                  severity={payment.status === "CANCELLED" ? "info" : "success"}
                >
                  {payment.status === "CANCELLED"
                    ? "この参加確認は終了しました。参加費は引き落とされていません。"
                    : payment.status === "REFUNDED"
                      ? "参加費を返金しました。"
                      : "参加費の支払いを確認しました。"}
                </Alert>
                <Button
                  variant="contained"
                  href={payment.returnUrl}
                  sx={{ mt: 2 }}
                >
                  ゲームに戻る
                </Button>
              </>
            )}
          </div>
        </section>
      )}
    </BankLayout>
  );
}
