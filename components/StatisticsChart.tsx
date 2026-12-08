import { useId, useMemo, useState } from "react";
import { activityDate, activityScale } from "@/lib/activity";
import { formatAmount } from "@/lib/bank";
import {
  statisticsPaths,
  type StatisticsDay,
  type StatisticsMetric,
} from "@/lib/statistics";
import styles from "./Statistics.module.css";

type Series = { metric: StatisticsMetric; label: string; color: string };
const tick = (value: string) =>
  new Intl.NumberFormat("ja-JP", {
    notation: Math.abs(Number(value)) >= 10000 ? "compact" : "standard",
    maximumFractionDigits: Number.isInteger(Number(value)) ? 0 : 2,
  }).format(Number(value));

export function StatisticsChart({
  title,
  days,
  series,
  kind = "line",
  unit = "🐘",
}: {
  title: string;
  days: StatisticsDay[];
  series: Series[];
  kind?: "line" | "bar";
  unit?: string;
}) {
  const id = useId();
  const [selected, setSelected] = useState<number | null>(null);
  const index = Math.min(selected ?? days.length - 1, days.length - 1);
  const day = days[index];
  const { values, scale } = useMemo(() => {
    const values = days
      .flatMap((point) => series.map((s) => point[s.metric]))
      .filter((v) => v !== null);
    return {
      values,
      scale: activityScale(
        (values.length ? values : ["0"]).map((value) => ({
          date: "",
          balance: String(value),
          incoming: "0",
          outgoing: "0",
          count: 0,
        })),
        true,
      ),
    };
  }, [days, series]);
  const labels = [
    ...new Set([0, Math.floor((days.length - 1) / 2), days.length - 1]),
  ];
  const withYear = days[0]?.date.slice(0, 4) !== days.at(-1)?.date.slice(0, 4);
  const width = 800 / days.length;
  if (!day) return null;
  return (
    <section className={styles.panel} aria-labelledby={id}>
      <div className={styles.panelHeading}>
        <h2 id={id}>{title}</h2>
        <span>日別</span>
      </div>
      <div className={styles.legend}>
        {series.map((s) => (
          <span key={s.metric}>
            <i style={{ background: s.color }} />
            {s.label}
          </span>
        ))}
      </div>
      <div className={styles.readout} aria-live="polite">
        <time dateTime={day.date}>{activityDate(day.date, true)}</time>
        {series.map((s) => (
          <span key={s.metric}>
            {s.label}{" "}
            <strong>
              {day[s.metric] === null
                ? "記録なし"
                : formatAmount(String(day[s.metric]))}
            </strong>
            {day[s.metric] !== null && <small>{unit}</small>}
          </span>
        ))}
      </div>
      {values.length ? (
        <div className={styles.chart}>
          <div className={styles.axis} aria-hidden="true">
            {scale.ticks.map((value, i) => (
              <span key={i} style={{ top: `${i * 25}%` }}>
                {tick(value)}
              </span>
            ))}
          </div>
          <div
            className={styles.plot}
            role="slider"
            tabIndex={0}
            aria-label={`${title}。左右キーで日付を選択`}
            aria-valuemin={0}
            aria-valuemax={days.length - 1}
            aria-valuenow={index}
            aria-valuetext={`${activityDate(day.date, true)} ${series.map((s) => `${s.label} ${day[s.metric] === null ? "記録なし" : formatAmount(String(day[s.metric])) + unit}`).join("、")}`}
            onPointerMove={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              setSelected(
                Math.max(
                  0,
                  Math.min(
                    days.length - 1,
                    Math.floor(
                      ((event.clientX - rect.left) / rect.width) * days.length,
                    ),
                  ),
                ),
              );
            }}
            onPointerLeave={() => setSelected(null)}
            onKeyDown={(event) => {
              if (
                !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)
              )
                return;
              event.preventDefault();
              setSelected(
                event.key === "Home"
                  ? 0
                  : event.key === "End"
                    ? days.length - 1
                    : Math.max(
                        0,
                        Math.min(
                          days.length - 1,
                          index + (event.key === "ArrowLeft" ? -1 : 1),
                        ),
                      ),
              );
            }}
          >
            <svg
              viewBox="0 0 800 180"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {[0, 45, 90, 135, 180].map((y) => (
                <line
                  key={y}
                  x1="0"
                  x2="800"
                  y1={y}
                  y2={y}
                  className={styles.gridLine}
                />
              ))}
              {series.map((s, n) =>
                kind === "line" ? (
                  <g key={s.metric}>
                    <path
                      d={statisticsPaths(days, s.metric, scale.y)}
                      stroke={s.color}
                      fill="none"
                      strokeWidth="2"
                      vectorEffect="non-scaling-stroke"
                    />
                    {day[s.metric] !== null && (
                      <circle
                        cx={(index + 0.5) * width}
                        cy={scale.y(String(day[s.metric])) * 1.8}
                        r="3"
                        fill={s.color}
                      />
                    )}
                  </g>
                ) : (
                  <g key={s.metric}>
                    {days.map((point, i) =>
                      point[s.metric] === null ? null : (
                        <rect
                          key={point.date}
                          x={
                            i * width +
                            width * 0.12 +
                            (n * width * 0.76) / series.length
                          }
                          y={scale.y(String(point[s.metric])) * 1.8}
                          width={Math.max(0.2, (width * 0.76) / series.length)}
                          height={Math.max(
                            0,
                            (100 - scale.y(String(point[s.metric]))) * 1.8,
                          )}
                          fill={s.color}
                        />
                      ),
                    )}
                  </g>
                ),
              )}
              <line
                x1={(index + 0.5) * width}
                x2={(index + 0.5) * width}
                y1="0"
                y2="180"
                className={styles.cursor}
              />
            </svg>
          </div>
          <div className={styles.dates} aria-hidden="true">
            {labels.map((i) => (
              <span key={i}>{activityDate(days[i].date, withYear)}</span>
            ))}
          </div>
        </div>
      ) : (
        <div className={styles.noHistory}>この期間の記録はありません。</div>
      )}
    </section>
  );
}
