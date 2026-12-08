import { BankLayout } from "@/components/BankLayout";
import { AccountSummary } from "@/components/AccountSummary";
import { AccountActivity } from "@/components/AccountActivity";
import { AccountTransactions } from "@/components/AccountTransactions";

export default function IndexPage() {
  return (
    <BankLayout title="口座ホーム">
      <AccountSummary />
      <AccountActivity />
      <AccountTransactions />
    </BankLayout>
  );
}
