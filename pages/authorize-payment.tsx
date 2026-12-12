import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import {
  Alert,
  Button,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
} from "@mui/material";
import { BankLayout } from "@/components/BankLayout";
import { useApplication } from "@/contexts/Application";
import { creatorRequest, type Consent } from "@/lib/creator-api";
import styles from "@/components/BankUI.module.css";

export default function AuthorizePaymentPage() {
  const router = useRouter();
  const app = useApplication();
  const id = typeof router.query.id === "string" ? router.query.id : null;
  const [consent, setConsent] = useState<Consent | null>(null);
  const [accountId, setAccountId] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const context = useRef("");
  context.current = `${id}:${app.ownerInfo?.id ?? ""}:${app.loggedIn}`;
  const [loadedContext, setLoadedContext] = useState("");
  useEffect(() => {
    let active = true;
    const expectedContext = context.current;
    setLoadedContext("");
    setBusy(false);
    setConsent(null);
    setDone(false);
    setError("");
    setAccountId("");
    if (id && app.loggedIn)
      creatorRequest<Consent>(
        `/payment-authorizations/requests/${encodeURIComponent(id)}`,
      )
        .then((value) => {
          if (active && context.current === expectedContext) {
            setConsent(value);
            setLoadedContext(expectedContext);
            setDone(!!value.request.approvedAt);
          }
        })
        .catch((e) => {
          if (active) setError(e.message);
        });
    return () => {
      active = false;
    };
  }, [id, app.loggedIn, app.ownerInfo?.id]);
  async function approve() {
    if (!id || !consent) return;
    setBusy(true);
    setError("");
    const expectedContext = context.current;
    try {
      await creatorRequest(
        `/payment-authorizations/requests/${encodeURIComponent(id)}/approve`,
        "POST",
        { accountId: consent.authorization?.accountId ?? accountId },
      );
      if (context.current !== expectedContext) return;
      setDone(true);
      await app.reloadUserInfo();
      if (context.current !== expectedContext) return;
      if (router.query.popup === "1") window.close();
    } catch (e) {
      if (context.current !== expectedContext) return;
      setError(
        e instanceof Error
          ? e.message
          : "許可できませんでした。同じ操作で再確認できます。",
      );
    } finally {
      if (context.current === expectedContext) setBusy(false);
    }
  }
  return (
    <BankLayout title="かんたん払いの設定" showAccountSelector={false}>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      {consent && loadedContext === context.current && (
        <section
          className={`${styles.panel} ${styles.narrow}`}
          style={{ padding: 24 }}
        >
          <h2>{consent.payment.applicationName}</h2>
          <p>
            支払先：{consent.recipient.accountName} /{" "}
            {consent.recipient.branchName} {consent.recipient.accountNumber}
          </p>
          <p>支払先口座ID：{consent.recipient.id}</p>
          <p>{consent.payment.title}</p>
          {done ? (
            <Alert severity="success">
              かんたん払いを設定し、{consent.payment.stake.toLocaleString()}
              🐘の支払いを完了しました。
            </Alert>
          ) : (
            <>
              <p>
                今回の支払い：
                <strong>{consent.payment.stake.toLocaleString()}🐘</strong>
              </p>
              <p>
                {consent.authorization
                  ? "追加する上限額：＋"
                  : "かんたん払いの上限額："}
                <strong>
                  {consent.request.additionalAmount.toLocaleString()}🐘
                </strong>
              </p>
              <p>
                1回 {consent.request.perPaymentLimit.toLocaleString()}🐘まで。
                {consent.authorization
                  ? `期限は ${new Date(consent.authorization.expiresAt).toLocaleString("ja-JP")} のままです。`
                  : `有効期限は許可した時点から${consent.request.validDays}日です。`}
              </p>
              <p>
                このアプリが、指定した口座から支払先の口座へ、上限まで銀行の確認画面を省いて支払えるようになります。銀行の「かんたん払い」からいつでも解除できます。
              </p>
              <p>
                チャージではありません。今引き落とすのは今回の
                {consent.payment.stake.toLocaleString()}
                🐘だけで、この支払いも上限に含まれます。以降は支払いのたびに引き落とされます。
              </p>
              <p>
                今回の支払いを含め、あと
                {(
                  (consent.authorization?.remaining ?? 0) +
                  consent.request.additionalAmount
                ).toLocaleString()}
                🐘まで支払えます。
              </p>
              {consent.authorization ? (
                <p>
                  支払元：{consent.sourceAccount?.accountName} /{" "}
                  {consent.sourceAccount?.branchName}{" "}
                  {consent.sourceAccount?.accountNumber}。現在はあと{" "}
                  {consent.authorization.remaining.toLocaleString()}🐘
                  まで支払えます。追加する金額はこの上限に足されます。
                </p>
              ) : (
                <FormControl fullWidth sx={{ my: 2 }}>
                  <InputLabel id="consent-account">支払口座</InputLabel>
                  <Select
                    labelId="consent-account"
                    label="支払口座"
                    value={accountId}
                    onChange={(e) => setAccountId(e.target.value)}
                  >
                    {app.accounts
                      .filter(
                        (a) =>
                          a.role === "USER" && a.id !== consent.recipient.id,
                      )
                      .map((a) => (
                        <MenuItem key={a.id} value={a.id}>
                          {a.accountName} / {a.branchName} {a.accountNumber}
                        </MenuItem>
                      ))}
                  </Select>
                </FormControl>
              )}
              <Button
                variant="contained"
                disabled={
                  busy ||
                  (!consent.authorization && !accountId) ||
                  new Date(consent.request.expiresAt).getTime() <= Date.now()
                }
                onClick={() => void approve()}
              >
                {busy
                  ? "確認中…"
                  : `設定して今回の${consent.payment.stake.toLocaleString()}🐘を支払う`}
              </Button>
            </>
          )}
          <p>
            <Button href={consent.payment.returnUrl}>サービスに戻る</Button>
            {router.query.popup === "1" && (
              <Button onClick={() => window.close()}>閉じる</Button>
            )}
          </p>
        </section>
      )}
    </BankLayout>
  );
}
