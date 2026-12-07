import { useState, type FormEvent } from "react";
import { useRouter } from "next/router";
import { Alert, Button, TextField } from "@mui/material";
import { BankLayout } from "@/components/BankLayout";
import { useApi } from "@/contexts/Api";
import { useApplication } from "@/contexts/Application";
import {
  accountNameHelp,
  validAccountName,
  validAccountNumber,
} from "@/lib/accountFields";
import styles from "@/components/BankUI.module.css";

export default function NewAccountPage() {
  const api = useApi();
  const app = useApplication();
  const router = useRouter();
  const [name, setName] = useState("");
  const [branch, setBranch] = useState("本店");
  const [number, setNumber] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const valid =
    validAccountName(name) &&
    validAccountName(branch) &&
    (!number || validAccountNumber(number));
  const create = async (event: FormEvent) => {
    event.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    setError("");
    try {
      const created = await api.createAccount({
        accountName: name,
        branchName: branch,
        ...(number ? { accountNumber: number } : {}),
      });
      await app.reloadUserInfo(created.id);
      await router.push("/");
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "口座を作れませんでした",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <BankLayout
      title="口座を作る"
      description="新しい口座の残高は0から始まります。"
    >
      <section className={`${styles.panel} ${styles.narrow}`}>
        <div className={styles.panelHeading}>
          <h2>新しい口座</h2>
        </div>
        <form className={styles.formBody} onSubmit={create}>
          <TextField
            label="口座名義"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            disabled={busy}
            error={!!name && !validAccountName(name)}
            helperText={accountNameHelp}
          />
          <TextField
            label="支店名"
            value={branch}
            onChange={(event) => setBranch(event.target.value)}
            required
            disabled={busy}
            error={!!branch && !validAccountName(branch)}
            helperText="40文字まで。作成後は変更できません。同じ支店内で口座番号は重複できません"
          />
          <TextField
            label="口座番号（任意）"
            value={number}
            onChange={(event) => setNumber(event.target.value)}
            disabled={busy}
            error={!!number && !validAccountNumber(number)}
            inputProps={{ inputMode: "numeric" }}
            helperText="7桁の数字。空欄なら自動で決めます。作成後は変更できません"
          />
          {error && <Alert severity="error">{error}</Alert>}
          <div className={styles.formActions}>
            <Button type="submit" variant="contained" disabled={!valid || busy}>
              {busy ? "作成中…" : "口座を作る"}
            </Button>
          </div>
        </form>
      </section>
    </BankLayout>
  );
}
