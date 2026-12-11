import { requireAccountPage } from "@/lib/account-pages";
import { z } from "zod";
import { AccountEntry } from "@/components/auth/account-entry";
export const metadata = { title: "Two-factor authentication" };
export default function TwoFactorPage() {
  requireAccountPage();
  const contact = z.email().safeParse(process.env.ACCOUNT_OWNER_CONTACT);
  return (
    <AccountEntry
      mode="twofactor"
      ownerContact={contact.success ? contact.data : ""}
    />
  );
}
