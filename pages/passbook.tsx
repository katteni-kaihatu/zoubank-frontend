import { BankLayout } from "@/components/BankLayout";
import { AccountTransactions } from "@/components/AccountTransactions";

export default function PassbookPage() {
  return (
    <BankLayout title="通帳" description="これまでの送金と受取を確認できます。">
      <AccountTransactions full />
    </BankLayout>
  );
}
