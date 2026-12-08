import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
} from "@mui/material";
import { BankLayout } from "@/components/BankLayout";
import { CopyButton } from "@/components/CopyButton";
import { WalletProfileLine } from "@/components/WalletProfileLine";
import { useWalletProfiles } from "@/lib/useWalletProfiles";
import { requestStatus } from "@/components/AccountAccess";
import { useApi } from "@/contexts/Api";
import { useApplication } from "@/contexts/Application";
import type { AdminAccount, BankAdminAction, BotRoleRequest } from "@/lib/api";
import { accountName, formatAmount } from "@/lib/bank";
import styles from "@/components/BankUI.module.css";
import access from "@/components/AccountAccess.module.css";

type Review = { mode: "approve" | "reject"; request: BotRoleRequest };
type AccountAction = { mode: "fund" | "demote"; account: AdminAccount };
type Action = Review | AccountAction;
export const adminActionName = (kind: string) =>
  ({
    FUND: "入金",
    APPROVE_BOT: "BOTを承認",
    REJECT_BOT: "BOT申請を却下",
    DEMOTE_BOT: "通常口座へ変更",
    BURN_BALANCE: "BOT残高を焼却",
  })[kind] ?? kind;

export default function BankAdminPage() {
  const router = useRouter();
  const api = useApi();
  const app = useApplication();
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [tab, setTab] = useState<"requests" | "accounts" | "history">(
    "requests",
  );
  useEffect(() => {
    if (router.query.tab === "accounts") setTab("accounts");
  }, [router.query.tab]);
  const [requests, setRequests] = useState<BotRoleRequest[]>([]);
  const [accounts, setAccounts] = useState<AdminAccount[]>([]);
  const profiles = useWalletProfiles(
    accounts.map((account) => account.id),
    null,
  );
  const [actions, setActions] = useState<BankAdminAction[]>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [action, setAction] = useState<Action | null>(null);
  const [note, setNote] = useState("");
  const [amount, setAmount] = useState("");
  const [requestId, setRequestId] = useState("");
  const actor = useRef(app.ownerInfo?.id);
  actor.current = app.ownerInfo?.id;
  const refresh = useCallback(
    async (search = "") => {
      const id = actor.current;
      const [r, a, h] = await Promise.all([
        api.getAdminBotRequests(),
        api.getAdminAccounts(search),
        api.getAdminActions(),
      ]);
      if (actor.current === id) {
        setRequests(r);
        setAccounts(a);
        setActions(h);
      }
    },
    [api],
  );
  useEffect(() => {
    let active = true;
    setAuthorized(null);
    setRequests([]);
    setAccounts([]);
    setActions([]);
    setAction(null);
    setBusy(false);
    setMessage("");
    setError("");
    if (!app.loggedIn) return;
    api
      .getAdminStatus()
      .then(async (result) => {
        if (!active) return;
        setAuthorized(result.isAdmin);
        if (result.isAdmin) await refresh();
      })
      .catch((e) => {
        if (active)
          setError(
            e instanceof Error ? e.message : "管理情報を取得できませんでした",
          );
      });
    return () => {
      active = false;
    };
  }, [api, app.loggedIn, app.ownerInfo?.id, refresh]);
  function open(value: Action) {
    setAction(value);
    setNote("");
    setAmount("");
    setRequestId(crypto.randomUUID());
    setError("");
    setMessage("");
  }
  async function apply() {
    if (!action || busy) return;
    const id = actor.current;
    setBusy(true);
    setError("");
    try {
      if (action.mode === "approve" || action.mode === "reject") {
        await api.reviewBotRequest(action.request.id, action.mode, note);
        if (actor.current === id)
          setMessage(
            action.mode === "approve"
              ? "BOT権限を承認しました"
              : "申請を却下しました",
          );
      } else if (action.mode === "demote") {
        await api.demoteBot(action.account.id);
        if (actor.current === id) setMessage("通常口座へ変更しました");
      } else if (action.mode === "fund") {
        const result = await api.fundAccount(action.account.id, {
          requestId,
          amount,
          note,
        });
        if (actor.current === id)
          setMessage(`入金しました。取引ID：${result.transactionId}`);
      }
      if (actor.current !== id) return;
      setAction(null);
      await refresh(query);
    } catch (e) {
      if (actor.current === id)
        setError(e instanceof Error ? e.message : "処理できませんでした");
    } finally {
      if (actor.current === id) setBusy(false);
    }
  }
  async function search(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      await refresh(query);
    } catch (e) {
      setError(e instanceof Error ? e.message : "検索できませんでした");
    }
  }
  const pending = requests.filter((request) => request.status === "PENDING");
  const target =
    action && ("account" in action ? action.account : action.request.account);
  return (
    <BankLayout
      title="銀行管理"
      description="BOT権限の審査と、口座への入金を管理します。"
      showAccountSelector={false}
    >
      {error && !action && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      {message && (
        <Alert severity="success" sx={{ mb: 2 }}>
          {message}
        </Alert>
      )}
      {authorized === null && !error && (
        <p role="status">管理権限を確認しています…</p>
      )}
      {authorized === false && (
        <Alert severity="info">
          このページを利用するには銀行の管理権限が必要です。
          <Link href="/">口座ホームへ戻る</Link>
        </Alert>
      )}
      {authorized && (
        <>
          <div className={access.tabs} role="group" aria-label="管理する項目">
            {(
              [
                ["requests", `BOT申請 (${pending.length})`],
                ["accounts", "口座・入金"],
                ["history", "管理履歴"],
              ] as const
            ).map(([key, label]) => (
              <Button
                key={key}
                variant={tab === key ? "contained" : "outlined"}
                onClick={() => setTab(key)}
              >
                {label}
              </Button>
            ))}
          </div>
          {tab === "requests" && (
            <section className={styles.panel}>
              <div className={styles.panelHeading}>
                <h2>BOT権限の申請</h2>
              </div>
              {requests.length === 0 && (
                <p className={access.body}>申請はありません。</p>
              )}
              {requests.map((request) => (
                <article key={request.id} className={access.request}>
                  <h3>
                    {request.account
                      ? accountName(request.account)
                      : request.accountId}{" "}
                    <small>— {requestStatus(request.status)}</small>
                  </h3>
                  <p className={styles.help}>
                    {request.account?.branchName} /{" "}
                    {request.account?.accountNumber} /
                    {new Date(request.createdAt).toLocaleString("ja-JP")}
                  </p>
                  <p className={access.reason}>{request.reason}</p>
                  <p className={styles.help}>
                    申請者：
                    {request.requester
                      ? accountName(request.requester)
                      : request.requestedById}{" "}
                    <CopyButton
                      value={request.requestedById}
                      label="申請者の口座ID"
                    />
                  </p>
                  {request.reviewNote && (
                    <p>審査コメント：{request.reviewNote}</p>
                  )}
                  {request.status === "PENDING" && (
                    <div className={access.actions}>
                      <Button
                        variant="contained"
                        onClick={() => open({ mode: "approve", request })}
                      >
                        承認
                      </Button>
                      <Button
                        variant="outlined"
                        onClick={() => open({ mode: "reject", request })}
                      >
                        却下
                      </Button>
                    </div>
                  )}
                </article>
              ))}
            </section>
          )}
          {tab === "accounts" && (
            <section className={styles.panel}>
              <div className={styles.panelHeading}>
                <h2>口座・入金</h2>
              </div>
              <div className={access.body}>
                <form className={access.search} onSubmit={search}>
                  <TextField
                    fullWidth
                    label="口座名義・支店・口座番号・口座ID"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    inputProps={{ maxLength: 100 }}
                  />
                  <Button type="submit" variant="outlined">
                    検索
                  </Button>
                </form>
                <p className={styles.help}>
                  通常口座へ一定額を入金し、その残高の範囲内でBotを動かせます。最大50件を表示します。
                </p>
              </div>
              <div className={access.tableWrap}>
                <table className={access.table}>
                  <thead>
                    <tr>
                      <th>口座</th>
                      <th>タイプ</th>
                      <th>残高</th>
                      <th>操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {accounts.map((account) => (
                      <tr key={account.id}>
                        <td>
                          <Link
                            href={`/_admin/accounts/${encodeURIComponent(account.id)}`}
                            className={styles.textLink}
                            aria-label={`${accountName(account)}の口座詳細`}
                          >
                            <strong>{accountName(account)}</strong>
                          </Link>
                          <WalletProfileLine profile={profiles[account.id]} />
                          <p>
                            {account.branchName} / {account.accountNumber}
                          </p>
                          <code>{account.id}</code>{" "}
                          <CopyButton value={account.id} label="口座ID" />
                        </td>
                        <td>{account.role}</td>
                        <td>
                          {account.role === "BOT"
                            ? "残高なし（発行用）"
                            : `${formatAmount(account.balance)}🐘`}
                        </td>
                        <td>
                          {account.role === "USER" && (
                            <Button
                              onClick={() => open({ mode: "fund", account })}
                            >
                              入金
                            </Button>
                          )}
                          {account.role === "BOT" && (
                            <Button
                              color="error"
                              onClick={() => open({ mode: "demote", account })}
                            >
                              通常口座へ
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {accounts.length === 0 && (
                <p className={access.body}>該当する口座はありません。</p>
              )}
            </section>
          )}
          {tab === "history" && (
            <section className={styles.panel}>
              <div className={styles.panelHeading}>
                <h2>管理履歴</h2>
              </div>
              <div className={access.tableWrap}>
                <table className={access.table}>
                  <thead>
                    <tr>
                      <th>日時</th>
                      <th>操作</th>
                      <th>口座</th>
                      <th>内容</th>
                    </tr>
                  </thead>
                  <tbody>
                    {actions.map((item) => (
                      <tr key={item.id}>
                        <td>
                          {new Date(item.createdAt).toLocaleString("ja-JP")}
                        </td>
                        <td>{adminActionName(item.kind)}</td>
                        <td>
                          <code>{item.accountId}</code>
                        </td>
                        <td>
                          {item.details.amount && (
                            <p>{formatAmount(item.details.amount)}🐘</p>
                          )}
                          {item.details.note && <p>{item.details.note}</p>}
                          {item.transactionId && (
                            <p>取引ID：{item.transactionId}</p>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {actions.length === 0 && (
                <p className={access.body}>管理操作はまだありません。</p>
              )}
            </section>
          )}
        </>
      )}
      <Dialog
        open={!!action}
        onClose={() => {
          if (!busy) setAction(null);
        }}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>
          {action?.mode === "approve"
            ? "BOT権限を承認"
            : action?.mode === "reject"
              ? "申請を却下"
              : action?.mode === "demote"
                ? "通常口座へ変更"
                : "口座へ入金"}
        </DialogTitle>
        <DialogContent>
          <div className={access.body}>
            {target && (
              <p>
                <strong>{accountName(target)}</strong>
                <br />
                {target.branchName} / {target.accountNumber}
              </p>
            )}
            {action?.mode === "approve" && (
              <Alert severity="warning">
                この口座と、そのAPIキーから無制限に🐘を発行できるようになります。
                現在の残高 {formatAmount(target?.balance ?? "0")}🐘
                は焼却され、履歴に記録されます。
              </Alert>
            )}
            {action?.mode === "demote" && (
              <p>
                発行権限を取り消します。今後の送金は口座残高から差し引かれます。
              </p>
            )}
            {action?.mode === "fund" && (
              <>
                <p>管理口座から指定額の🐘を発行して入金します。</p>
                <TextField
                  label="入金額（🐘）"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  inputProps={{ inputMode: "decimal" }}
                />
              </>
            )}
            {action?.mode !== "demote" && (
              <TextField
                label={
                  action?.mode === "fund" ? "入金理由" : "審査コメント（任意）"
                }
                value={note}
                multiline
                minRows={3}
                onChange={(e) => setNote(e.target.value)}
                inputProps={{ maxLength: 1000 }}
              />
            )}
            {error && <Alert severity="error">{error}</Alert>}
          </div>
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={() => setAction(null)}>
            キャンセル
          </Button>
          <Button
            variant="contained"
            color={action?.mode === "demote" ? "error" : "primary"}
            disabled={
              busy ||
              (action?.mode === "fund" &&
                (!/^\d+(?:\.\d+)?$/.test(amount) || !note.trim()))
            }
            onClick={() => void apply()}
          >
            {busy
              ? "処理中…"
              : action?.mode === "fund"
                ? "入金する"
                : action?.mode === "approve"
                  ? "承認する"
                  : action?.mode === "reject"
                    ? "却下する"
                    : "変更する"}
          </Button>
        </DialogActions>
      </Dialog>
    </BankLayout>
  );
}
