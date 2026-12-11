import { requireAccountPage } from "@/lib/account-pages";
import { AccountEntry } from "@/components/auth/account-entry";
import { requireAccount } from "@/lib/deferred-account-session";
export const metadata = { title: "Verify your email" };
export default async function VerifyPage() {
  requireAccountPage();
  const { user } = await requireAccount();
  return <AccountEntry mode="verify" email={user.email} />;
}
