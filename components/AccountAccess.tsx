import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  TextField,
} from "@mui/material";
import { useApi } from "@/contexts/Api";
import type { AccountApiKey, ApiKeyScope, BotRoleRequest } from "@/lib/api";
import { CopyButton } from "./CopyButton";
import styles from "./BankUI.module.css";
import access from "./AccountAccess.module.css";

export const scopeName = (scope: ApiKeyScope) =>
  scope === "account:read" ? "残高・取引履歴の参照" : "送金";
export const requestStatus = (status: string) =>
  ({ PENDING: "審査中", APPROVED: "承認済み", REJECTED: "却下" })[status] ??
  status;
const date = (value: string | null) =>
  value ? new Date(value).toLocaleString("ja-JP") : "なし";

export default function AccountAccess({
  accountId,
  role,
}: {
  accountId: string;
  role: string;
}) {
  const api = useApi();
  const current = useRef(accountId);
  current.current = accountId;
  const [keys, setKeys] = useState<AccountApiKey[]>([]);
  const [requests, setRequests] = useState<BotRoleRequest[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [read, setRead] = useState(true);
  const [transfer, setTransfer] = useState(false);
  const [days, setDays] = useState(90);
  const [secret, setSecret] = useState("");
  const [revoking, setRevoking] = useState<AccountApiKey | null>(null);
  const [applying, setApplying] = useState(false);
  const [reason, setReason] = useState("");
  useEffect(() => {
    let active = true;
    setKeys([]);
    setRequests([]);
    setError("");
    setSecret("");
    setLoaded(false);
    setCreating(false);
    setApplying(false);
    setRevoking(null);
    setBusy(false);
    setName("");
    setReason("");
    Promise.all([api.getAccountKeys(accountId), api.getBotRequests(accountId)])
      .then(([keyList, requestList]) => {
        if (active) {
          setKeys(keyList);
          setRequests(requestList);
          setLoaded(true);
        }
      })
      .catch((e) => {
        if (active)
          setError(
            e instanceof Error ? e.message : "情報を取得できませんでした",
          );
      });
    return () => {
      active = false;
    };
  }, [accountId, api]);
  async function perform(action: () => Promise<void>) {
    if (busy) return;
    const id = accountId;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      if (current.current === id)
        setError(e instanceof Error ? e.message : "処理できませんでした");
    } finally {
      if (current.current === id) setBusy(false);
    }
  }
  const pending = requests.some((request) => request.status === "PENDING");
  return (
    <div className={access.sections}>
      <section id="api-keys" className={styles.panel}>
        <div className={styles.panelHeading}>
          <div>
            <h2>APIキー</h2>
            <p>選択中の口座を、外部のアプリやBotから使うためのキーです。</p>
          </div>
          <Button
            variant="outlined"
            disabled={!loaded || busy}
            onClick={() => {
              setCreating(true);
              setSecret("");
            }}
          >
            キーを発行
          </Button>
        </div>
        <div className={access.body}>
          {error && <Alert severity="error">{error}</Alert>}
          {!loaded && !error && <p role="status">読み込み中…</p>}
          {loaded && keys.length === 0 && (
            <p className={styles.help}>
              APIキーはまだありません。通常口座でも発行できます。
            </p>
          )}
          {keys.map((key) => {
            const expired =
              !!key.expiresAt && Date.parse(key.expiresAt) <= Date.now();
            return (
              <article className={access.keyRow} key={key.id}>
                <div>
                  <strong>{key.name}</strong>
                  <p>
                    <code>{key.prefix}…</code>{" "}
                    <span className={styles.help}>
                      {key.revokedAt
                        ? "失効済み"
                        : expired
                          ? "期限切れ"
                          : "有効"}
                    </span>
                  </p>
                  <p>{key.scopes.map(scopeName).join(" / ")}</p>
                  <p className={styles.help}>
                    有効期限：{date(key.expiresAt)} / 最終利用：
                    {date(key.lastUsedAt)}
                  </p>
                </div>
                {!key.revokedAt && !expired && (
                  <Button
                    color="error"
                    disabled={busy}
                    onClick={() => setRevoking(key)}
                  >
                    失効する
                  </Button>
                )}
              </article>
            );
          })}
          <p className={styles.help}>
            キーで使えるのはこの口座だけです。口座の管理やBOTの承認には使えません。
          </p>
        </div>
      </section>
      <section className={styles.panel}>
        <div className={styles.panelHeading}>
          <h2>口座タイプ：{role}</h2>
        </div>
        <div className={access.body}>
          {role === "USER" ? (
            <>
              <p>
                残高の範囲内で送金する通常口座です。Bot用に使う場合も、入金してAPIキーを発行すれば利用できます。
              </p>
              <p>
                残高を減らさず🐘を発行するBOT権限は、管理者による承認が必要です。
              </p>
              <p>
                BOTへの変更時に残高は焼却されます。残しておきたい🐘は、申請前に別の通常口座へ移してください。
              </p>
              <Button
                variant="outlined"
                disabled={!loaded || pending || busy}
                onClick={() => setApplying(true)}
              >
                {pending ? "BOT権限を申請中" : "BOT権限を申請"}
              </Button>
            </>
          ) : (
            <p>
              {role === "BOT"
                ? "管理者が許可した発行用口座です。残高は持たず、受取は焼却され、払い出しと返金では🐘を新しく発行します。"
                : "管理用の口座です。"}
            </p>
          )}
          {requests.map((request) => (
            <article className={access.keyRow} key={request.id}>
              <div>
                <strong>{requestStatus(request.status)}</strong>
                <p className={access.reason}>{request.reason}</p>
                {request.reviewNote && <p>管理者から：{request.reviewNote}</p>}
                <small>{date(request.createdAt)}</small>
              </div>
            </article>
          ))}
        </div>
      </section>
      <Dialog
        open={creating}
        onClose={() => {
          if (!busy) {
            setCreating(false);
            setSecret("");
          }
        }}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>
          {secret ? "APIキーを発行しました" : "APIキーを発行"}
        </DialogTitle>
        <DialogContent>
          {secret ? (
            <div className={access.body}>
              <Alert severity="warning">
                キー全体を表示できるのは今回だけです。安全な場所に保存してください。
              </Alert>
              <div className={styles.copyBox}>
                <code className={access.secret}>{secret}</code>
                <CopyButton value={secret} label="APIキー" />
              </div>
            </div>
          ) : (
            <div className={access.body}>
              <TextField
                autoFocus
                label="キーの名前"
                value={name}
                onChange={(e) => setName(e.target.value)}
                inputProps={{ maxLength: 80 }}
                helperText="用途が分かる名前を付けてください"
              />
              <FormControlLabel
                control={
                  <Checkbox
                    checked={read}
                    onChange={(e) => setRead(e.target.checked)}
                  />
                }
                label="残高・取引履歴の参照"
              />
              <FormControlLabel
                control={
                  <Checkbox
                    checked={transfer}
                    onChange={(e) => setTransfer(e.target.checked)}
                  />
                }
                label="送金"
              />
              <TextField
                select
                label="有効期限"
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
              >
                {[30, 90, 365, 0].map((value) => (
                  <MenuItem key={value} value={value}>
                    {value ? `${value}日` : "期限なし"}
                  </MenuItem>
                ))}
              </TextField>
              {transfer && (
                <Alert severity="warning">
                  {role === "BOT" || role === "ADMIN"
                    ? "このキーを持つアプリは、残高を減らさずに🐘を発行できます。"
                    : "このキーを持つアプリは、選択中の口座から送金できます。"}
                </Alert>
              )}
            </div>
          )}
          {error && <Alert severity="error">{error}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button
            disabled={busy}
            onClick={() => {
              setCreating(false);
              setSecret("");
            }}
          >
            {secret ? "閉じる" : "キャンセル"}
          </Button>
          {!secret && (
            <Button
              variant="contained"
              disabled={busy || !name.trim() || (!read && !transfer)}
              onClick={() =>
                void perform(async () => {
                  const id = accountId;
                  const scopes: ApiKeyScope[] = [
                    ...(read ? ["account:read" as const] : []),
                    ...(transfer ? ["transfer:write" as const] : []),
                  ];
                  const result = await api.createAccountKey(id, {
                    name,
                    scopes,
                    expiresAt: days
                      ? new Date(Date.now() + days * 86400000).toISOString()
                      : null,
                  });
                  if (current.current === id) {
                    const { secret: token, ...metadata } = result;
                    setSecret(token);
                    setKeys((previous) => [metadata, ...previous]);
                    setName("");
                  }
                })
              }
            >
              {busy ? "発行中…" : "発行する"}
            </Button>
          )}
        </DialogActions>
      </Dialog>
      <Dialog
        open={!!revoking}
        onClose={() => {
          if (!busy) setRevoking(null);
        }}
      >
        <DialogTitle>APIキーを失効しますか？</DialogTitle>
        <DialogContent>
          「{revoking?.name}」を使うアプリから、この口座を操作できなくなります。
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={() => setRevoking(null)}>
            キャンセル
          </Button>
          <Button
            color="error"
            disabled={busy}
            onClick={() =>
              void perform(async () => {
                if (!revoking) return;
                const id = accountId;
                const result = await api.revokeAccountKey(id, revoking.id);
                if (current.current === id) {
                  setKeys((previous) =>
                    previous.map((key) =>
                      key.id === result.id ? result : key,
                    ),
                  );
                  setRevoking(null);
                }
              })
            }
          >
            失効する
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={applying}
        onClose={() => {
          if (!busy) setApplying(false);
        }}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>BOT権限を申請</DialogTitle>
        <DialogContent>
          <div className={access.body}>
            <p>
              🐘を新しく発行する用途と、運用方法を管理者に伝えてください。残高内で送金するだけなら申請は不要です。
            </p>
            <TextField
              label="申請理由"
              multiline
              minRows={4}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              inputProps={{ maxLength: 1000 }}
            />
            {error && <Alert severity="error">{error}</Alert>}
          </div>
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={() => setApplying(false)}>
            キャンセル
          </Button>
          <Button
            variant="contained"
            disabled={busy || !reason.trim()}
            onClick={() =>
              void perform(async () => {
                const id = accountId;
                const result = await api.requestBotRole(id, reason);
                if (current.current === id) {
                  setRequests((previous) => [result, ...previous]);
                  setApplying(false);
                  setReason("");
                }
              })
            }
          >
            申請する
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}
