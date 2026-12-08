import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/router";
import Link from "next/link";
import { Alert, Button, CircularProgress, TextField } from "@mui/material";
import ArrowForward from "@mui/icons-material/ArrowForward";
import Check from "@mui/icons-material/Check";
import { BankLayout } from "@/components/BankLayout";
import {
  RecipientField,
  type RecipientResolution,
} from "@/components/RecipientField";
import { useApplication } from "@/contexts/Application";
import type { RecipientInfo } from "@/lib/api";
import { accountName, formatAmount, transferAmountError } from "@/lib/bank";
import { recipientFromLink } from "@/lib/recipient";
import styles from "@/components/BankUI.module.css";

type Transfer = {
  recipient: RecipientInfo;
  amount: string;
  memo: string;
  senderId: string;
  senderName: string;
  customTransactionId?: string;
};
type Step = "input" | "confirm" | "complete";

export default function SendPage() {
  const app = useApplication();
  const router = useRouter();
  const [recipientInput, setRecipientInput] = useState("");
  const [resolution, setResolution] = useState<RecipientResolution>({
    status: "idle",
    input: "",
  });
  const [amount, setAmount] = useState("");
  const [memo, setMemo] = useState("");
  const [step, setStep] = useState<Step>("input");
  const [transfer, setTransfer] = useState<Transfer | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const stepTitle = useRef<HTMLHeadingElement>(null);
  const activeId = app.userInfo?.id;
  const isBot = app.userInfo?.role === "BOT";
  const activeIdRef = useRef(activeId);
  const {
    amount: queryAmount,
    memo: queryMemo,
    customTransactionId,
  } = router.query;

  useEffect(() => {
    if (!router.isReady) return;
    setRecipientInput(recipientFromLink(router.asPath, location.origin));
    setAmount(typeof queryAmount === "string" ? queryAmount : "");
    setMemo(typeof queryMemo === "string" ? queryMemo : "");
    setStep("input");
    setError("");
    setAttempted(false);
  }, [
    router.isReady,
    router.asPath,
    queryAmount,
    queryMemo,
    customTransactionId,
  ]);
  useEffect(() => {
    activeIdRef.current = activeId;
    setStep("input");
    setTransfer(null);
    setError("");
  }, [activeId]);
  useEffect(() => {
    if (step !== "input") stepTitle.current?.focus();
  }, [step]);

  const recipient =
    resolution.status === "resolved" &&
    resolution.input === recipientInput.trim()
      ? resolution.recipient
      : null;
  const sameAccount = !!recipient && recipient.id === activeId;
  const amountError = transferAmountError(
    amount,
    app.userInfo?.balance ?? "0",
    isBot,
  );
  const confirm = (event: FormEvent) => {
    event.preventDefault();
    setAttempted(true);
    setError("");
    if (!app.userInfo || !recipient || sameAccount || amountError) return;
    setTransfer({
      recipient,
      amount,
      memo,
      senderId: app.userInfo.id,
      senderName: accountName(app.userInfo),
      customTransactionId:
        typeof customTransactionId === "string"
          ? customTransactionId
          : undefined,
    });
    setStep("confirm");
  };
  const submit = async () => {
    if (pending.current || !transfer) return;
    if (transfer.senderId !== activeIdRef.current) {
      setError("送金元が変わりました。もう一度確認してください");
      setStep("input");
      return;
    }
    const currentError = transferAmountError(
      transfer.amount,
      app.userInfo?.balance ?? "0",
      isBot,
    );
    if (currentError) {
      setError(currentError);
      return;
    }
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const sent = await app.sendTransaction(
        transfer.recipient.id,
        transfer.amount,
        transfer.memo,
        transfer.customTransactionId
          ? { customTransactionId: transfer.customTransactionId }
          : {},
        transfer.senderId,
      );
      if (sent) setStep("complete");
      else
        setError(
          "送金結果を確認できませんでした。通帳で結果を確認してから、必要に応じてもう一度お試しください",
        );
    } catch {
      setError(
        "送金結果を確認できませんでした。通帳で結果を確認してから、必要に応じてもう一度お試しください",
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  return (
    <BankLayout
      title={isBot ? "払い出し" : "送金"}
      description="送金先を貼り付けると、口座情報を確認できます。"
    >
      <div className={styles.narrow}>
        <ol className={styles.steps} aria-label="送金の手順">
          {(["input", "confirm", "complete"] as const).map((value, index) => (
            <li key={value} aria-current={step === value ? "step" : undefined}>
              {["入力", "確認", "完了"][index]}
            </li>
          ))}
        </ol>
        <section className={styles.panel} aria-label="送金手続き">
          {step === "input" && (
            <form onSubmit={confirm} noValidate>
              <div className={styles.panelHeading}>
                <h2>{isBot ? "払い出し内容" : "送金内容"}</h2>
                <p>
                  {isBot
                    ? "BOT口座から新しく🐘を発行します"
                    : `口座残高 ${formatAmount(app.userInfo?.balance ?? "0")} 🐘`}
                </p>
              </div>
              <div className={styles.formBody}>
                <RecipientField
                  value={recipientInput}
                  onChange={setRecipientInput}
                  resolution={resolution}
                  onResolve={setResolution}
                  disabled={busy}
                />
                {sameAccount && (
                  <Alert severity="info">
                    送金元と同じ口座です。別の口座を指定するか、送金元を切り替えてください。
                  </Alert>
                )}
                <TextField
                  label={isBot ? "払い出し額" : "送金額"}
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  fullWidth
                  required
                  disabled={busy}
                  error={(attempted || !!amount) && !!amountError}
                  helperText={
                    (attempted || !!amount) && amountError
                      ? amountError
                      : "単位：🐘"
                  }
                  inputProps={{ inputMode: "decimal", autoComplete: "off" }}
                />
                <TextField
                  label="メモ（任意）"
                  value={memo}
                  onChange={(event) => setMemo(event.target.value)}
                  fullWidth
                  multiline
                  minRows={2}
                  disabled={busy}
                  helperText="相手の取引履歴にも表示されます"
                />
                {error && <Alert severity="error">{error}</Alert>}
                <div className={styles.formActions}>
                  <Button
                    type="submit"
                    variant="contained"
                    disabled={
                      busy || !recipient || sameAccount || !!amountError
                    }
                    endIcon={<ArrowForward />}
                  >
                    確認画面へ
                  </Button>
                </div>
              </div>
            </form>
          )}
          {step === "confirm" && transfer && (
            <>
              <div className={styles.panelHeading}>
                <h2 ref={stepTitle} tabIndex={-1}>
                  {isBot ? "払い出し内容の確認" : "送金内容の確認"}
                </h2>
              </div>
              <div className={styles.formBody}>
                <div>
                  <p className={styles.formLabel}>
                    {isBot ? "払い出し額" : "送金額"}
                  </p>
                  <p className={styles.confirmAmount}>
                    {formatAmount(transfer.amount)} <small>🐘</small>
                  </p>
                </div>
                <dl className={styles.confirmDetails}>
                  <dt>送金元</dt>
                  <dd>{transfer.senderName}</dd>
                  <dt>口座名義</dt>
                  <dd>
                    <strong>{transfer.recipient.accountName}</strong>
                  </dd>
                  <dt>支店名</dt>
                  <dd>{transfer.recipient.branchName}</dd>
                  <dt>口座番号</dt>
                  <dd>{transfer.recipient.accountNumber}</dd>
                  <dt>メモ</dt>
                  <dd>{transfer.memo || "なし"}</dd>
                </dl>
                <p className={styles.help}>
                  {isBot
                    ? "送金先と金額をご確認ください。「払い出す」を押すと新しく🐘を発行します。"
                    : "送金先と金額をご確認ください。「送金する」を押すと実行されます。"}
                </p>
                {error && (
                  <Alert severity="error">
                    {error} <Link href="/passbook">通帳を見る</Link>
                  </Alert>
                )}
                <div className={styles.formActions}>
                  <Button
                    variant="outlined"
                    disabled={busy}
                    onClick={() => {
                      setError("");
                      setStep("input");
                    }}
                  >
                    入力に戻る
                  </Button>
                  <Button
                    variant="contained"
                    onClick={submit}
                    disabled={busy}
                    endIcon={
                      busy ? (
                        <CircularProgress size={16} color="inherit" />
                      ) : (
                        <ArrowForward />
                      )
                    }
                  >
                    {busy
                      ? isBot
                        ? "払い出し中…"
                        : "送金中…"
                      : isBot
                        ? "払い出す"
                        : "送金する"}
                  </Button>
                </div>
              </div>
            </>
          )}
          {step === "complete" && transfer && (
            <div className={styles.success}>
              <span className={styles.successIcon}>
                <Check sx={{ fontSize: 32 }} />
              </span>
              <h2 ref={stepTitle} tabIndex={-1}>
                {isBot ? "払い出しが完了しました" : "送金が完了しました"}
              </h2>
              <p>{transfer.recipient.accountName} さんへ送金しました。</p>
              <div className={styles.confirmAmount}>
                {formatAmount(transfer.amount)} <small>🐘</small>
              </div>
              <div
                className={styles.formActions}
                style={{ justifyContent: "flex-start", marginTop: 24 }}
              >
                <Button component={Link} href="/" variant="outlined">
                  ホームへ
                </Button>
                <Button component={Link} href="/passbook" variant="contained">
                  通帳を見る
                </Button>
              </div>
            </div>
          )}
        </section>
      </div>
    </BankLayout>
  );
}
