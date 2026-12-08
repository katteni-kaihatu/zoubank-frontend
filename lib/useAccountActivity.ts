import { useEffect, useState } from "react";
import { useApi } from "@/contexts/Api";
import { useApplication, type UserInfo } from "@/contexts/Application";
import type { AccountActivityData } from "./activity";

export function useAccountActivity(period: string, enabled = true) {
  const api = useApi();
  const { userInfo } = useApplication();
  const [retry, setRetry] = useState(0);
  const [view, setView] = useState<{
    account: UserInfo;
    period: string;
    data: AccountActivityData | null;
    error: string;
  } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    setView(null);
    if (userInfo && enabled)
      api
        .getAccountActivity(userInfo.id, period, controller.signal)
        .then((data) => {
          if (!controller.signal.aborted)
            setView({ account: userInfo, period, data, error: "" });
        })
        .catch((error: unknown) => {
          if (!controller.signal.aborted)
            setView({
              account: userInfo,
              period,
              data: null,
              error:
                error instanceof Error
                  ? error.message
                  : "口座の集計を取得できませんでした。",
            });
        });
    return () => controller.abort();
  }, [api, userInfo, period, retry, enabled]);
  const current =
    view?.account === userInfo && view.period === period && enabled
      ? view
      : null;
  return {
    data: current?.data,
    error: current?.error ?? "",
    retry: () => setRetry((value) => value + 1),
  };
}
