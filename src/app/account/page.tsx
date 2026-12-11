import { requireAccountPage } from "@/lib/account-pages";
import { requireAccount } from "@/lib/deferred-account-session";
import { AccountSettings } from "@/components/auth/account-settings";
export const metadata = { title: "Account" };
export default async function AccountPage() {
  requireAccountPage();
  const { user, session } = await requireAccount();
  return (
    <AccountSettings
      sessionId={session.id}
      user={{
        id: user.id,
        username: user.username ?? "",
        name: user.name,
        email: user.email,
        emailVerified: user.emailVerified,
        privileged: user.isDesigner || user.isOwner,
        twoFactorEnabled: user.twoFactorEnabled ?? false,
      }}
    />
  );
}
