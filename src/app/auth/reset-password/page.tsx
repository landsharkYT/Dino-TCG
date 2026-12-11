import { requireAccountPage } from "@/lib/account-pages";
import { AccountEntry } from "@/components/auth/account-entry";
export const metadata = { title: "Reset password" };
export default async function ResetPage({
  searchParams,
}: PageProps<"/auth/reset-password">) {
  requireAccountPage();
  const query = await searchParams;
  return (
    <AccountEntry
      mode="reset"
      resetToken={typeof query.token === "string" ? query.token : ""}
    />
  );
}
