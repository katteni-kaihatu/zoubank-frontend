export type StatisticsPeriod = "1" | "30" | "90" | "365" | "all";
export type StatisticsDay = {
  date: string;
  circulatingAmount: string | null;
  accountCount: number | null;
  openedAccountCount: number | null;
  transactionCount: number;
  transactionAmount: string;
  issuedAmount: string | null;
  burnedAmount: string | null;
};
export type PublicStatistics = {
  asOf: string;
  startDate: string;
  endDate: string;
  ledgerStartDate: string | null;
  accountHistoryStartDate: string | null;
  totals: Omit<StatisticsDay, "date" | "openedAccountCount">;
  days: StatisticsDay[];
};
export type StatisticsMetric = Exclude<keyof StatisticsDay, "date">;

export function statisticsPaths(
  days: StatisticsDay[],
  metric: StatisticsMetric,
  y: (value: string) => number,
) {
  let previous = false;
  return days
    .map((day, i) => {
      const value = day[metric];
      if (value === null) {
        previous = false;
        return "";
      }
      const command = previous ? "L" : "M";
      previous = true;
      return `${command}${((i + 0.5) / days.length) * 800},${y(String(value)) * 1.8}`;
    })
    .join(" ");
}
