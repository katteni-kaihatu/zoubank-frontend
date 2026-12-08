import { useId, useMemo, useState } from "react";
import { Alert, FormControlLabel, Switch } from "@mui/material";
import { useApplication } from "@/contexts/Application";
import {
  accountActivity,
  activityDate,
  activityScale,
  type AccountActivityData,
} from "@/lib/activity";
import { accountName, formatAmount } from "@/lib/bank";
import { useWalletProfiles } from "@/lib/useWalletProfiles";
import { WalletProfileLine } from "./WalletProfileLine";
import styles from "./AccountActivity.module.css";

const signed = (amount: string) =>
  `${amount !== "0" && !amount.startsWith("-") ? "+" : ""}${formatAmount(amount)}`;
const tick = (amount: string) =>
  new Intl.NumberFormat("ja-JP", {
    notation: Math.abs(Number(amount)) >= 1000000 ? "compact" : "standard",
    maximumFractionDigits:
      Math.abs(Number(amount)) >= 1000000 || Math.abs(Number(amount)) < 1
        ? 2
        : 0,
  }).format(Number(amount));

function ActivityGraph({
  data,
  balance,
  bot,
  zeroBaseline,
}: {
  data: AccountActivityData;
  balance: boolean;
  bot: boolean;
  zeroBaseline: boolean;
}) {
  const titleId = useId();
  const [selected, setSelected] = useState<number | null>(null);
  const index = selected ?? data.days.length - 1;
  const day = data.days[index];
  const scale = useMemo(
    () => activityScale(data.days, balance, zeroBaseline),
    [data.days, balance, zeroBaseline],
  );
  const flowScale = useMemo(() => activityScale(data.days, false), [data.days]);
  const columnWidth = 1000 / data.days.length;
  const points = data.days
    .map((day, i) => `${(i + 0.5) * columnWidth},${scale.y(day.balance) * 2.4}`)
    .join(" ");
  const labels = [
    0,
    Math.floor((data.days.length - 1) / 3),
    Math.floor(((data.days.length - 1) * 2) / 3),
    data.days.length - 1,
  ];
  const received = bot ? "受取" : "入金";
  const sent = bot ? "払い出し・返金" : "出金";
  return (
    <figure className={styles.figure} aria-labelledby={titleId}>
      <figcaption id={titleId} className={styles.readout} aria-live="polite">
        <time dateTime={day.date}>{activityDate(day.date)}</time>
        {balance ? (
          <span>
            残高 <strong>{formatAmount(day.balance)}</strong>
            <small>🐘</small>
          </span>
        ) : null}
        <span>
          <i className={styles.incomingKey} />
          {received} <strong>{formatAmount(day.incoming)}</strong>
          <small>🐘</small>
        </span>
        <span>
          <i className={styles.outgoingKey} />
          {sent} <strong>{formatAmount(day.outgoing)}</strong>
          <small>🐘</small>
        </span>
      </figcaption>
      {balance && (
        <div className={styles.legend} aria-label="グラフの凡例">
          <span>
            <i className={styles.balanceKey} />
            残高（左軸）
          </span>
          <span>
            <i className={styles.incomingKey} />
            入金（右軸）
          </span>
          <span>
            <i className={styles.outgoingKey} />
            出金（右軸）
          </span>
        </div>
      )}
      <div className={`${styles.chart} ${balance ? styles.combinedChart : ""}`}>
        <div className={styles.yAxis} aria-hidden="true">
          {scale.ticks.map((value, i) => (
            <span key={i} style={{ top: `${i * 25}%` }}>
              {tick(value)}
            </span>
          ))}
        </div>
        {balance && (
          <div
            className={`${styles.yAxis} ${styles.rightAxis}`}
            aria-hidden="true"
          >
            {flowScale.ticks.map((value, i) => (
              <span key={i} style={{ top: `${i * 25}%` }}>
                {tick(value)}
              </span>
            ))}
          </div>
        )}
        <div
          className={styles.plot}
          onPointerMove={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            setSelected(
              Math.max(
                0,
                Math.min(
                  data.days.length - 1,
                  Math.floor(
                    ((event.clientX - rect.left) / rect.width) *
                      data.days.length,
                  ),
                ),
              ),
            );
          }}
          onPointerLeave={() => setSelected(null)}
        >
          <svg
            viewBox="0 0 1000 240"
            preserveAspectRatio="none"
            role="img"
            aria-label={
              balance
                ? "残高の折れ線は左軸、日ごとの入金・出金の棒は右軸です。数値は下の日ごとのデータでも確認できます。"
                : "各日の入出金額。数値は下の日別データでも確認できます。"
            }
          >
            {[0, 60, 120, 180, 240].map((y) => (
              <line
                key={y}
                x1="0"
                x2="1000"
                y1={y}
                y2={y}
                className={styles.gridLine}
              />
            ))}
            {data.days.map((point, i) => {
              const step = columnWidth;
              const width = step * 0.3;
              return (
                <g key={point.date}>
                  <rect
                    x={i * step + step * 0.16}
                    y={flowScale.y(point.incoming) * 2.4}
                    width={width}
                    height={(100 - flowScale.y(point.incoming)) * 2.4}
                    className={styles.incomingBar}
                  />
                  <rect
                    x={i * step + step * 0.54}
                    y={flowScale.y(point.outgoing) * 2.4}
                    width={width}
                    height={(100 - flowScale.y(point.outgoing)) * 2.4}
                    className={styles.outgoingBar}
                  />
                </g>
              );
            })}
            {balance && (
              <polyline points={points} className={styles.balanceLine} />
            )}
            {selected !== null && (
              <line
                x1={(index + 0.5) * columnWidth}
                x2={(index + 0.5) * columnWidth}
                y1="0"
                y2="240"
                className={styles.cursor}
              />
            )}
          </svg>
        </div>
        <div className={styles.xAxis} aria-hidden="true">
          {labels.map((i) => (
            <span key={i}>{activityDate(data.days[i].date)}</span>
          ))}
        </div>
      </div>
      <p className={styles.note}>
        {balance
          ? "現在の残高と取引履歴から逆算した日末残高です。当日は現在の残高を表示しています。"
          : "日ごとの合計です。当日は現在までの合計を表示しています。"}
      </p>
      <details className={styles.dailyData}>
        <summary>日ごとの数値を見る</summary>
        <div className={styles.tableScroll}>
          <table>
            <caption className={styles.srOnly}>
              日別の口座の動き（単位：🐘）
            </caption>
            <thead>
              <tr>
                <th scope="col">日付</th>
                {!bot && <th scope="col">残高</th>}
                <th scope="col">{received}</th>
                <th scope="col">{sent}</th>
              </tr>
            </thead>
            <tbody>
              {data.days.map((point) => (
                <tr key={point.date}>
                  <th scope="row">{activityDate(point.date)}</th>
                  {!bot && <td>{formatAmount(point.balance)}</td>}
                  <td>{formatAmount(point.incoming)}</td>
                  <td>{formatAmount(point.outgoing)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

function PeriodSummary({
  data,
  bot,
}: {
  data: AccountActivityData;
  bot: boolean;
}) {
  const { userInfo } = useApplication();
  const profiles = useWalletProfiles(
    data.peers.map((peer) => peer.id),
    userInfo?.id ?? "",
  );
  return (
    <aside className={styles.aside}>
      <h3>{bot ? "この期間の取引" : "この期間の入出金"}</h3>
      <dl className={styles.totals}>
        <div>
          <dt>
            <i className={styles.incomingKey} />
            {bot ? "受取" : "入金"}
          </dt>
          <dd>
            {formatAmount(data.incoming)}
            <small>🐘</small>
          </dd>
        </div>
        <div>
          <dt>
            <i className={styles.outgoingKey} />
            {bot ? "払い出し・返金" : "出金"}
          </dt>
          <dd>
            {formatAmount(data.outgoing)}
            <small>🐘</small>
          </dd>
        </div>
        <div className={styles.net}>
          <dt>{bot ? "うち返金" : "差引"}</dt>
          <dd>
            {bot ? formatAmount(data.refunded) : signed(data.net)}
            <small>🐘</small>
          </dd>
        </div>
      </dl>
      <p className={styles.transactionCount}>
        {data.count}件の取引{bot ? " · 受け取った🐘は焼却されます" : ""}
      </p>
      <h3 className={styles.peersTitle}>よく取引する相手</h3>
      {data.peers.length ? (
        <ol className={styles.peers}>
          {data.peers.map((peer) => (
            <li key={peer.id}>
              <div className={styles.peerHeading}>
                <span>
                  <WalletProfileLine
                    profile={profiles[peer.id]}
                    label={`${peer.account ? accountName(peer.account) : "不明な口座"}の所有者プロフィール`}
                  >
                    {peer.account ? accountName(peer.account) : "不明な口座"}
                  </WalletProfileLine>
                </span>
                <small>{peer.count}件</small>
              </div>
              <div className={styles.peerTrack} aria-hidden="true">
                <span
                  style={{
                    width: `${(peer.count / data.peers[0].count) * 100}%`,
                  }}
                />
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className={styles.note}>この期間の取引はありません。</p>
      )}
    </aside>
  );
}

export function AccountActivity() {
  const { userInfo } = useApplication();
  const [period, setPeriod] = useState(30);
  const [zeroBaseline, setZeroBaseline] = useState(true);
  const data = useMemo(() => {
    if (!userInfo) return null;
    try {
      return accountActivity(userInfo, period);
    } catch {
      return null;
    }
  }, [userInfo, period]);
  if (!userInfo) return null;
  if (!data)
    return (
      <Alert severity="warning" sx={{ mb: 3 }}>
        口座の集計を表示できません。取引内容は通帳で確認してください。
      </Alert>
    );
  const bot = userInfo.role === "BOT";
  const balance = !bot;
  return (
    <section
      className={styles.activity}
      aria-labelledby="account-activity-title"
    >
      <header className={styles.heading}>
        <div>
          <h2 id="account-activity-title">口座の動き</h2>
          <p>
            {data.days[0].date.replaceAll("-", "/")} —{" "}
            {data.days[data.days.length - 1].date.replaceAll("-", "/")}
            <span>日本時間</span>
          </p>
        </div>
        <div className={styles.controls} role="group" aria-label="集計期間">
          {[7, 30, 90].map((days) => (
            <button
              key={days}
              type="button"
              aria-pressed={period === days}
              onClick={() => setPeriod(days)}
            >
              {days}日
            </button>
          ))}
        </div>
      </header>
      <div className={styles.body}>
        <div className={styles.mainChart}>
          <div className={styles.chartHeading}>
            <h3>{bot ? "日ごとの取引" : "残高の推移"}</h3>
            {!bot && (
              <FormControlLabel
                control={
                  <Switch
                    size="small"
                    checked={zeroBaseline}
                    onChange={(_event, checked) => setZeroBaseline(checked)}
                    inputProps={{ "aria-label": "残高の縦軸を0から表示" }}
                  />
                }
                label="0から表示"
                sx={{
                  m: 0,
                  gap: 0.5,
                  "& .MuiFormControlLabel-label": {
                    fontSize: 12,
                    color: "text.secondary",
                  },
                }}
              />
            )}
          </div>
          <ActivityGraph
            key={`${userInfo.id}-${period}-${zeroBaseline}`}
            data={data}
            balance={balance}
            bot={bot}
            zeroBaseline={zeroBaseline}
          />
        </div>
        <PeriodSummary data={data} bot={bot} />
      </div>
    </section>
  );
}
