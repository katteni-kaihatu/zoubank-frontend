import { useEffect, useState } from "react";
import { useApi } from "@/contexts/Api";
import { useApplication } from "@/contexts/Application";
import type { WalletProfile } from "./api";

export function useWalletProfiles(
  accountIds: string[],
  sourceAccountId: string | null,
) {
  const api = useApi();
  const { loggedIn, ownerInfo } = useApplication();
  const ids = [...new Set(accountIds)].sort().join("\n");
  const key = `${ownerInfo?.id}:${sourceAccountId ?? "admin"}:${ids}`;
  const [state, setState] = useState<{
    key: string;
    profiles: Record<string, WalletProfile | null>;
  }>({ key: "", profiles: {} });
  useEffect(() => {
    const controller = new AbortController();
    if (!loggedIn || !ids) return () => controller.abort();
    const list = ids.split("\n");
    const batches = Array.from(
      { length: Math.ceil(list.length / 50) },
      (_, index) => list.slice(index * 50, index * 50 + 50),
    );
    void Promise.all(
      batches.map((batch) =>
        api.getWalletProfiles(batch, sourceAccountId, controller.signal),
      ),
    )
      .then((results) => {
        if (!controller.signal.aborted)
          setState({
            key,
            profiles: Object.assign(
              {},
              ...results.map((result) => result.profiles),
            ),
          });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ key, profiles: {} });
      });
    return () => controller.abort();
  }, [api, loggedIn, ids, sourceAccountId, key]);
  return state.key === key ? state.profiles : {};
}
