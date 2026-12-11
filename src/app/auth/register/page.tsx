import { requireAccountPage } from "@/lib/account-pages";
import { AccountEntry } from "@/components/auth/account-entry";
export const metadata = { title: "Create account" };
export default function RegisterPage() {
  requireAccountPage();
  return <AccountEntry mode="register" />;
}
