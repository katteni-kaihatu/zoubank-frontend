import { BankLayout } from "@/components/BankLayout";
import TransactionList from "@/components/TransactionList";
import { useApplication } from "@/contexts/Application";

export default function PassbookPage() {
  const { userInfo } = useApplication();
  return (
    <BankLayout title="通帳" description="これまでの送金と受取を確認できます。">
      <TransactionList
        full
        incomingTransfers={userInfo?.incomingTransfers ?? []}
        outgoingTransfers={userInfo?.outgoingTransfers ?? []}
      />
    </BankLayout>
  );
}
