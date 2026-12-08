import { useEffect, useRef, useState } from "react";
import { useApi } from "@/contexts/Api";
import { useApplication, type UserInfo } from "@/contexts/Application";
import type { TransactionDirection, TransactionPage } from "./api";

type View = TransactionPage & {
  account: UserInfo | null;
  direction: TransactionDirection;
  loading: boolean;
  error: string;
};

export function useAccountTransactions(
  direction: TransactionDirection = "all",
  limit = 20,
) {
  const api = useApi();
  const { userInfo } = useApplication();
  const [retry, setRetry] = useState(0);
  const [view, setView] = useState<View | null>(null);
  const request = useRef<AbortController | null>(null);
  const loadingMore = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    request.current = controller;
    loadingMore.current = false;
    setView(null);
    if (userInfo) {
      api
        .getAccountTransactions(
          userInfo.id,
          { direction, limit },
          controller.signal,
        )
        .then((data) => {
          if (!controller.signal.aborted)
            setView({
              ...data,
              account: userInfo,
              direction,
              loading: false,
              error: "",
            });
        })
        .catch((error: unknown) => {
          if (!controller.signal.aborted)
            setView({
              transactions: [],
              nextCursor: null,
              account: userInfo,
              direction,
              loading: false,
              error:
                error instanceof Error
                  ? error.message
                  : "取引を取得できませんでした。",
            });
        });
    }
    return () => controller.abort();
  }, [api, userInfo, direction, limit, retry]);
  const current =
    view?.account === userInfo && view?.direction === direction ? view : null;
  async function loadMore() {
    const controller = request.current;
    if (
      !current?.nextCursor ||
      !userInfo ||
      !controller ||
      controller.signal.aborted ||
      loadingMore.current
    )
      return;
    loadingMore.current = true;
    setView((prev) => (prev ? { ...prev, loading: true, error: "" } : prev));
    try {
      const next = await api.getAccountTransactions(
        userInfo.id,
        { direction, limit, cursor: current.nextCursor },
        controller.signal,
      );
      if (!controller.signal.aborted)
        setView((prev) =>
          prev
            ? {
                ...prev,
                ...next,
                transactions: [
                  ...new Map(
                    [...prev.transactions, ...next.transactions].map((row) => [
                      row.id,
                      row,
                    ]),
                  ).values(),
                ],
                loading: false,
                error: "",
              }
            : prev,
        );
    } catch (error) {
      if (!controller.signal.aborted)
        setView((prev) =>
          prev
            ? {
                ...prev,
                loading: false,
                error:
                  error instanceof Error
                    ? error.message
                    : "続きを取得できませんでした。",
              }
            : prev,
        );
    } finally {
      if (request.current === controller) loadingMore.current = false;
    }
  }
  return {
    transactions: current?.transactions ?? [],
    nextCursor: current?.nextCursor ?? null,
    loading: current?.loading ?? true,
    error: current?.error ?? "",
    loadMore,
    retry: () => setRetry((value) => value + 1),
  };
}
