import { useEffect, useState } from "react";
import Link from "next/link";
import { Alert, Button } from "@mui/material";
import { BankLayout } from "@/components/BankLayout";
import { StatisticsChart } from "@/components/StatisticsChart";
import { useApi } from "@/contexts/Api";
import { useApplication } from "@/contexts/Application";
import { activityDate } from "@/lib/activity";
import { formatAmount } from "@/lib/bank";
import type { PublicStatistics, StatisticsPeriod } from "@/lib/statistics";
import styles from "@/components/Statistics.module.css";

const periods: { value: StatisticsPeriod; label: string }[] = [
  { value: "1", label: "1日" },
  { value: "30", label: "30日" },
  { value: "90", label: "90日" },
  { value: "365", label: "1年" },
  { value: "all", label: "全期間" },
];
const display = (value: string | number | null) =>
  value === null ? "記録なし" : formatAmount(String(value));

export default function StatisticsPage() {
  const api = useApi();
  const app = useApplication();
  const [period, setPeriod] = useState<StatisticsPeriod>("30");
  const [data, setData] = useState<PublicStatistics | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setFailed(false);
    void api
      .getPublicStatistics(period, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setData(value);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [api, period, retry]);
  return (
    <BankLayout
      title="全体統計"
      description="🐘銀行全体のお金の動きと、口座数の推移です。"
      publicPage
      showAccountSelector={false}
      action={
        !app.loggedIn ? (
          <Link href="/login" className={styles.loginLink}>
            ログイン
          </Link>
        ) : undefined
      }
    >
      <div className={styles.toolbar}>
        <div className={styles.periods} role="group" aria-label="集計期間">
          {periods.map((p) => (
            <button
              key={p.value}
              type="button"
              aria-pressed={period === p.value}
              onClick={() => setPeriod(p.value)}
            >
              {p.label}
            </button>
          ))}
        </div>
        <p>
          {data
            ? `${activityDate(data.endDate, true)}まで · 日本時間`
            : "前日までのデータを日別に集計"}
        </p>
      </div>
      {failed ? (
        <Alert
          severity="error"
          action={
            <Button color="inherit" onClick={() => setRetry((n) => n + 1)}>
              再読み込み
            </Button>
          }
        >
          統計を取得できませんでした。
        </Alert>
      ) : !data ? (
        <div className={styles.loading} role="status">
          統計を読み込んでいます…
        </div>
      ) : (
        <>
          <dl className={styles.totals}>
            <div>
              <dt>流通している🐘</dt>
              <dd>
                {display(data.totals.circulatingAmount)}
                {data.totals.circulatingAmount !== null && <small>🐘</small>}
              </dd>
              <p>前日の終了時点</p>
            </div>
            <div>
              <dt>通常口座数</dt>
              <dd>
                {display(data.totals.accountCount)}
                {data.totals.accountCount !== null && <small>口座</small>}
              </dd>
              <p>BOT・管理口座を除く</p>
            </div>
            <div>
              <dt>期間内の取引額</dt>
              <dd>
                {display(data.totals.transactionAmount)}
                <small>🐘</small>
              </dd>
              <p>送金・支払い・返金の合計</p>
            </div>
            <div>
              <dt>期間内の取引件数</dt>
              <dd>
                {display(data.totals.transactionCount)}
                <small>件</small>
              </dd>
              <p>1回の取引を1件として集計</p>
            </div>
          </dl>
          <div className={styles.charts}>
            <StatisticsChart
              title="取引額の推移"
              days={data.days}
              kind="bar"
              series={[
                {
                  metric: "transactionAmount",
                  label: "取引額",
                  color: "var(--accent)",
                },
              ]}
            />
            <StatisticsChart
              title="流通量の推移"
              days={data.days}
              series={[
                {
                  metric: "circulatingAmount",
                  label: "流通量",
                  color: "var(--accent)",
                },
              ]}
            />
            <section className={styles.flowPanel}>
              <StatisticsChart
                title="発行と焼却"
                days={data.days}
                kind="bar"
                series={[
                  { metric: "issuedAmount", label: "発行", color: "#39796b" },
                  { metric: "burnedAmount", label: "焼却", color: "#b17b48" },
                ]}
              />
              <div className={styles.flowTotals}>
                <span>
                  期間内の発行{" "}
                  <strong>{display(data.totals.issuedAmount)}</strong>
                  {data.totals.issuedAmount !== null && " 🐘"}
                </span>
                <span>
                  期間内の焼却{" "}
                  <strong>{display(data.totals.burnedAmount)}</strong>
                  {data.totals.burnedAmount !== null && " 🐘"}
                </span>
              </div>
            </section>
            <StatisticsChart
              title="通常口座数の推移"
              days={data.days}
              unit="口座"
              series={[
                {
                  metric: "accountCount",
                  label: "口座数",
                  color: "var(--accent)",
                },
              ]}
            />
          </div>
          <section className={styles.notes} aria-labelledby="statistics-notes">
            <h2 id="statistics-notes">集計について</h2>
            <p>
              当日の取引は含みません。個人の口座情報や取引明細は公開していません。
            </p>
            <p>
              発行・焼却・流通量の推移は、取引履歴と当時の口座タイプから復元しています。判定できない部分は「記録なし」と表示します。
            </p>
            <p>
              BOTが残高を持っていた期間の入金は、焼却として数えません。「1日」は昨日の集計です。
            </p>
            <p>
              通常口座数は現在の口座タイプに基づきます。1人が複数口座を持つ場合は、それぞれ1口座として数えます。
            </p>
            {data.accountHistoryStartDate && (
              <p>
                口座数の推移は{activityDate(data.accountHistoryStartDate, true)}
                以降を表示しています。それ以前の口座作成日は記録されていません。
              </p>
            )}
          </section>
          <details className={styles.tableDetails}>
            <summary>日別の数値を見る</summary>
            <div className={styles.tableScroll}>
              <table>
                <thead>
                  <tr>
                    <th>日付</th>
                    <th>取引額（🐘）</th>
                    <th>取引件数</th>
                    <th>流通量（🐘）</th>
                    <th>発行（🐘）</th>
                    <th>焼却（🐘）</th>
                    <th>通常口座数</th>
                  </tr>
                </thead>
                <tbody>
                  {[...data.days].reverse().map((day) => (
                    <tr key={day.date}>
                      <th scope="row">{activityDate(day.date, true)}</th>
                      <td>{display(day.transactionAmount)}</td>
                      <td>{display(day.transactionCount)}</td>
                      <td>{display(day.circulatingAmount)}</td>
                      <td>{display(day.issuedAmount)}</td>
                      <td>{display(day.burnedAmount)}</td>
                      <td>{display(day.accountCount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </BankLayout>
  );
}
