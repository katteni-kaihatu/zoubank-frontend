import { useEffect } from "react";
import { CircularProgress, TextField } from "@mui/material";
import { useApi } from "@/contexts/Api";
import type { RecipientInfo } from "@/lib/api";
import styles from "./BankUI.module.css";

export type RecipientResolution =
  | { status: "idle" | "loading"; input: string }
  | { status: "resolved"; input: string; recipient: RecipientInfo }
  | { status: "error"; input: string; message: string };
const sourceLabels = {
  account: "口座IDで指定",
  address: "支店名・口座番号で指定",
  kokoauth: "KokoAuth IDで指定",
  resonite: "Resonite IDで指定",
  misskey: "Misskeyのアドレスで指定",
};

export function RecipientField({
  value,
  onChange,
  resolution,
  onResolve,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  resolution: RecipientResolution;
  onResolve: (value: RecipientResolution) => void;
  disabled: boolean;
}) {
  const api = useApi();
  useEffect(() => {
    const input = value.trim();
    if (!input) {
      onResolve({ status: "idle", input });
      return;
    }
    const abort = new AbortController();
    onResolve({ status: "loading", input });
    const timer = setTimeout(async () => {
      try {
        const recipient = await api.resolveRecipient(
          { recipient: input },
          abort.signal,
        );
        if (!abort.signal.aborted)
          onResolve({ status: "resolved", input, recipient });
      } catch (error) {
        if (!abort.signal.aborted)
          onResolve({
            status: "error",
            input,
            message:
              error instanceof Error
                ? error.message
                : "送金先を確認できませんでした",
          });
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [api, value, onResolve]);

  const current = resolution.input === value.trim();
  return (
    <div>
      <TextField
        label="送金先"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        fullWidth
        required
        multiline
        minRows={2}
        maxRows={4}
        disabled={disabled}
        error={current && resolution.status === "error"}
        placeholder="@kokoa@misskey.grid-space.io、または 本店 / 1234567"
        helperText={
          current && resolution.status === "error"
            ? resolution.message
            : "受取リンク、支店名 / 口座番号、口座ID、KokoAuth ID（koko_…）、Resonite ID、Misskeyのアドレスを貼り付けられます"
        }
        inputProps={{
          autoCapitalize: "none",
          autoComplete: "off",
          spellCheck: false,
          maxLength: 2048,
        }}
      />
      {current && resolution.status === "loading" && (
        <p className={styles.recipientStatus} role="status">
          <CircularProgress size={14} color="inherit" /> 送金先を確認中…
        </p>
      )}
      {current && resolution.status === "resolved" && (
        <section
          className={styles.recipientPreview}
          aria-label="読み取った送金先"
          aria-live="polite"
        >
          <p className={styles.help}>
            {sourceLabels[resolution.recipient.matchedBy]}
            {resolution.recipient.isMainAccount ? "・メイン口座" : ""}
          </p>
          <dl className={styles.recipientDetails}>
            <dt>口座名義</dt>
            <dd>{resolution.recipient.accountName}</dd>
            <dt>支店名</dt>
            <dd>{resolution.recipient.branchName}</dd>
            <dt>口座番号</dt>
            <dd>{resolution.recipient.accountNumber}</dd>
          </dl>
        </section>
      )}
    </div>
  );
}
