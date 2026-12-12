import { useEffect, useRef, useState } from "react";
import { Alert, Button } from "@mui/material";
import { BankLayout } from "@/components/BankLayout";
import { useApplication } from "@/contexts/Application";
import { creatorRequest, type PaymentAuthorization } from "@/lib/creator-api";
import styles from "@/components/BankUI.module.css";

export default function AuthorizationsPage() {
  const app = useApplication();
  const [items, setItems] = useState<PaymentAuthorization[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const owner = app.loggedIn ? app.ownerInfo?.id ?? "" : "";
  const context = useRef(owner);
  context.current = owner;
  const [dataOwner, setDataOwner] = useState("");
  async function load(expectedOwner: string) {
    const value = await creatorRequest<PaymentAuthorization[]>(
      "/payment-authorizations",
    );
    if (context.current === expectedOwner) {
      setItems(value);
      setDataOwner(expectedOwner);
    }
  }
  useEffect(() => {
    const expectedOwner = owner;
    setItems([]);
    setError("");
    setBusy(false);
    if (app.loggedIn)
      load(expectedOwner).catch((e) => {
        if (context.current === expectedOwner) setError(e.message);
      });
  }, [app.loggedIn, owner]);
  async function revoke(id: string) {
    const expectedOwner = context.current;
    setBusy(true);
    setError("");
    try {
      await creatorRequest(`/payment-authorizations/${id}`, "DELETE");
      if (context.current === expectedOwner) await load(expectedOwner);
    } catch (e) {
      if (context.current === expectedOwner)
        setError(e instanceof Error ? e.message : "解除できませんでした");
    } finally {
      if (context.current === expectedOwner) setBusy(false);
    }
  }
  return (
    <BankLayout
      title="かんたん払い"
      description="銀行の確認画面を省いて支払えるサービスを確認・解除できます。上限額はチャージ残高ではありません。"
      showAccountSelector={false}
    >
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      {!items.length && (
        <p>
          かんたん払いの設定はありません。サービスの支払い画面から設定できます。
        </p>
      )}
      {(dataOwner === owner ? items : []).map((item) => (
        <section
          key={item.id}
          className={styles.panel}
          style={{ padding: 24, marginBottom: 20 }}
        >
          <h2>{item.application?.name ?? "アプリ"}</h2>
          <p>
            支払元：{item.account?.accountName} / {item.account?.branchName}{" "}
            {item.account?.accountNumber}
          </p>
          <p>
            あと <strong>{item.remaining.toLocaleString()}🐘</strong> まで /
            設定した上限額 {item.totalLimit.toLocaleString()}🐘
          </p>
          <p>
            1回 {item.perPaymentLimit.toLocaleString()}🐘まで · 期限{" "}
            {new Date(item.expiresAt).toLocaleString("ja-JP")}
          </p>
          <Button
            disabled={busy || !!item.revokedAt}
            onClick={() => void revoke(item.id)}
          >
            {item.revokedAt ? "解除済み" : "かんたん払いを解除"}
          </Button>
        </section>
      ))}
    </BankLayout>
  );
}
