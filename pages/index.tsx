import { BankLayout } from "@/components/BankLayout";
import { AccountSummary } from "@/components/AccountSummary";
import { AccountActivity } from "@/components/AccountActivity";
import TransactionList from "@/components/TransactionList";
import { useApplication } from "@/contexts/Application";

export default function IndexPage() {
  const { userInfo } = useApplication();
  return (
    <BankLayout title="口座ホーム">
      <AccountSummary />
      <AccountActivity />
      <TransactionList
        incomingTransfers={userInfo?.incomingTransfers ?? []}
        outgoingTransfers={userInfo?.outgoingTransfers ?? []}
      />
    </BankLayout>
  );
}
