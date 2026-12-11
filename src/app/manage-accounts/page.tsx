import { requireAccountPage } from "@/lib/account-pages";
import { requireOwner } from "@/lib/deferred-account-session";
import { AccountAdministration } from "@/components/accounts/administration";
export const metadata = { title: "Manage accounts" };
export default async function ManageAccountsPage() {
  requireAccountPage();
  await requireOwner();
  return <AccountAdministration />;
}
