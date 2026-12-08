import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Alert, Button, TextField } from "@mui/material";
import { BankLayout } from "@/components/BankLayout";
import { useApplication } from "@/contexts/Application";
import { useApi } from "@/contexts/Api";
import type { AccountUpdate } from "@/lib/api";
import { CopyButton } from "@/components/CopyButton";
import { accountNameHelp, validAccountName } from "@/lib/accountFields";
import { accountName } from "@/lib/bank";
import styles from "@/components/BankUI.module.css";
import AccountAccess from "@/components/AccountAccess";

export default function SettingsPage() {
  const { userInfo, reloadUserInfo } = useApplication();
  const api = useApi();
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null,
  );
  const id = userInfo?.id;
  const initialName = userInfo ? accountName(userInfo) : "";
  const initialBranch = userInfo?.branchName ?? "";
  const initialNumber = userInfo?.accountNumber ?? "";
  useEffect(() => {
    setName(initialName);
  }, [id, initialName]);
  useEffect(() => {
    setMessage(null);
  }, [id]);
  const changes: AccountUpdate = {
    ...(name !== initialName ? { accountName: name } : {}),
  };
  const valid =
    (!changes.accountName || validAccountName(name)) && !!name.trim();
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!id || !valid || !Object.keys(changes).length || saving) return;
    setSaving(true);
    setMessage(null);
    try {
      await api.updateAccount(id, changes);
      await reloadUserInfo(id);
      setMessage({ ok: true, text: "口座設定を保存しました" });
    } catch (error) {
      setMessage({
        ok: false,
        text: error instanceof Error ? error.message : "保存できませんでした",
      });
    } finally {
      setSaving(false);
    }
  };
  return (
    <BankLayout
      title="口座管理"
      action={
        <Button
          component={Link}
          href="/accounts/new"
          variant="outlined"
          disabled={saving}
        >
          口座を作る
        </Button>
      }
    >
      <section className={`${styles.panel} ${styles.narrow}`}>
        <div className={styles.panelHeading}>
          <h2>選択中の口座</h2>
        </div>
        <form className={styles.formBody} onSubmit={save}>
          <TextField
            label="口座名義"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            disabled={saving}
            error={name !== initialName && !validAccountName(name)}
            helperText={accountNameHelp}
          />
          {[
            {
              label: "支店名",
              value: initialBranch,
              copyValue: initialBranch,
              copyLabel: "支店名",
            },
            {
              label: "口座番号",
              value: initialNumber,
              copyValue: `${initialBranch} / ${initialNumber}`,
              copyLabel: "支店名・口座番号",
            },
          ].map((field) => (
            <div key={field.label}>
              <h3 className={styles.formLabel}>{field.label}</h3>
              <div className={styles.copyBox}>
                <code>{field.value}</code>
                <CopyButton
                  key={`${id}-${field.label}`}
                  value={field.copyValue}
                  label={field.copyLabel}
                />
              </div>
            </div>
          ))}
          {id && (
            <div>
              <h3 className={styles.formLabel}>口座ID</h3>
              <div className={styles.copyBox}>
                <code>{id}</code>
                <CopyButton key={id} value={id} label="口座ID" />
              </div>
            </div>
          )}
          <p className={styles.help}>
            支店名・口座番号は作成後に変更できません。口座名義はKokoAuthの表示名とは別に保存されます。
          </p>
          {message && (
            <Alert severity={message.ok ? "success" : "error"}>
              {message.text}
            </Alert>
          )}
          <div className={styles.formActions}>
            <Button
              variant="contained"
              type="submit"
              disabled={!valid || !Object.keys(changes).length || saving}
            >
              {saving ? "保存中…" : "変更を保存"}
            </Button>
          </div>
        </form>
      </section>
      {id && userInfo && <AccountAccess accountId={id} role={userInfo.role} />}
    </BankLayout>
  );
}
