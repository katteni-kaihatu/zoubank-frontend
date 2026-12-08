import { useState } from "react";
import { Alert, Button } from "@mui/material";
import { useApplication } from "@/contexts/Application";
import { useAccountTransactions } from "@/lib/useAccountTransactions";
import type { TransactionDirection } from "@/lib/api";
import TransactionList from "./TransactionList";

export function AccountTransactions({ full = false }: { full?: boolean }) {
  const { userInfo } = useApplication();
  const [direction, setDirection] = useState<TransactionDirection>("all");
  const { transactions, nextCursor, loading, error, loadMore, retry } =
    useAccountTransactions(direction, full ? 20 : 10);
  if (!userInfo) return null;
  return (
    <>
      {error && (
        <Alert
          severity="error"
          sx={{ mb: 2 }}
          action={<Button onClick={retry}>再試行</Button>}
        >
          {error}
        </Alert>
      )}
      <TransactionList
        full={full}
        loading={loading && transactions.length === 0}
        incomingTransfers={transactions.filter(
          (row) => row.recipientUserId === userInfo.id,
        )}
        outgoingTransfers={transactions.filter(
          (row) => row.senderUserId === userInfo.id,
        )}
        pagination={
          full
            ? {
                direction,
                onDirectionChange: setDirection,
                hasMore: nextCursor !== null,
                onLoadMore: () => void loadMore(),
                loading,
              }
            : undefined
        }
      />
    </>
  );
}
