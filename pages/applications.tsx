import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from "@mui/material";
import { BankLayout } from "@/components/BankLayout";
import { useApplication } from "@/contexts/Application";
import { creatorRequest, type CreatorApplication } from "@/lib/creator-api";
import styles from "@/components/BankUI.module.css";

export default function ApplicationsPage() {
  const app = useApplication();
  const [items, setItems] = useState<CreatorApplication[]>([]);
  const [name, setName] = useState("");
  const [returnUrl, setReturnUrl] = useState("");
  const [walletId, setWalletId] = useState("");
  const [key, setKey] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const owner = app.loggedIn ? app.ownerInfo?.id ?? "" : "";
  const context = useRef(owner);
  context.current = owner;
  const [dataOwner, setDataOwner] = useState("");
  useEffect(() => {
    const expectedOwner = owner;
    let active = true;
    setKey("");
    setItems([]);
    setWalletId("");
    setError("");
    setBusy(false);
    setDataOwner(owner);
    if (app.loggedIn)
      creatorRequest<CreatorApplication[]>("/applications")
        .then((value) => {
          if (active && context.current === expectedOwner) setItems(value);
        })
        .catch((e) => {
          if (active && context.current === expectedOwner) setError(e.message);
        });
    return () => {
      active = false;
    };
  }, [app.loggedIn, owner]);
  async function register() {
    const expectedOwner = context.current;
    setBusy(true);
    setError("");
    setKey("");
    try {
      const result = await creatorRequest<{
        application: CreatorApplication;
        apiKey: string;
      }>("/applications", "POST", { name, walletId, returnUrl });
      if (context.current !== expectedOwner) return;
      setItems((old) => [result.application, ...old]);
      setKey(result.apiKey);
      setName("");
    } catch (e) {
      if (context.current === expectedOwner)
        setError(e instanceof Error ? e.message : "登録できませんでした");
    } finally {
      if (context.current === expectedOwner) setBusy(false);
    }
  }
  async function disable(id: string) {
    const expectedOwner = context.current;
    setBusy(true);
    setError("");
    try {
      const result = await creatorRequest<CreatorApplication>(
        `/applications/${id}`,
        "DELETE",
      );
      if (context.current !== expectedOwner) return;
      setItems((old) => old.map((item) => (item.id === id ? result : item)));
    } catch (e) {
      if (context.current === expectedOwner)
        setError(e instanceof Error ? e.message : "停止できませんでした");
    } finally {
      if (context.current === expectedOwner) setBusy(false);
    }
  }
  return (
    <BankLayout
      title="アプリ"
      description="自分のサービスから参加費を受け取り、報酬を支払えます。"
      showAccountSelector={false}
    >
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      <section
        className={styles.panel}
        style={{ padding: 24, marginBottom: 24 }}
      >
        <h2>アプリを登録</h2>
        <p>
          USER口座は残高から報酬を支払います。進行中の利用に必要な額は確保され、送金には使えません。発行できるBOT口座は管理者の承認が必要です。
        </p>
        <div style={{ display: "grid", gap: 20, maxWidth: 640 }}>
          <TextField
            label="アプリ名"
            value={name}
            onChange={(e) => setName(e.target.value)}
            inputProps={{ maxLength: 80 }}
          />
          <FormControl>
            <InputLabel id="app-wallet">利用する口座</InputLabel>
            <Select
              labelId="app-wallet"
              label="利用する口座"
              value={walletId}
              onChange={(e) => setWalletId(e.target.value)}
            >
              {app.accounts
                .filter((a) => a.role !== "ADMIN")
                .map((a) => (
                  <MenuItem key={a.id} value={a.id}>
                    {a.accountName} / {a.branchName} {a.accountNumber}（{a.role}
                    ）
                  </MenuItem>
                ))}
            </Select>
          </FormControl>
          <TextField
            label="戻り先URL"
            value={returnUrl}
            onChange={(e) => setReturnUrl(e.target.value)}
            helperText="HTTPSのURL。ローカル開発ではlocalhost・127.0.0.1のHTTPも使えます。"
          />
          <Button
            variant="contained"
            disabled={busy || !name.trim() || !walletId || !returnUrl}
            onClick={() => void register()}
          >
            登録してAPIキーを発行
          </Button>
        </div>
        {key && dataOwner === owner && (
          <Alert severity="success" sx={{ mt: 3 }}>
            登録しました。APIキーはこの画面で一度だけ表示します。サーバー側で保管してください。
            <TextField
              fullWidth
              value={key}
              label="APIキー"
              sx={{ mt: 2 }}
              InputProps={{ readOnly: true }}
            />
            <Button onClick={() => void navigator.clipboard.writeText(key)}>
              コピー
            </Button>
          </Alert>
        )}
      </section>
      <section className={styles.panel} style={{ padding: 24 }}>
        <h2>登録したアプリ</h2>
        {!items.length && <p>登録したアプリはありません。</p>}
        {(dataOwner === owner ? items : []).map((item) => (
          <div
            key={item.id}
            style={{ padding: "16px 0", borderBottom: "1px solid #dce3e8" }}
          >
            <strong>{item.name}</strong>
            <p>{item.returnUrl}</p>
            <p>{item.enabled ? "有効" : "停止中"}</p>
            <Button
              disabled={busy || !item.enabled}
              onClick={() => void disable(item.id)}
            >
              停止する
            </Button>
          </div>
        ))}
      </section>
    </BankLayout>
  );
}
