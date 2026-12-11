import { requireAccountPage } from "@/lib/account-pages";
import { requireAccount } from "@/lib/deferred-account-session";
import { getDeckCatalog } from "@/db/queries";
import { db } from "@/db/client";
import { accountDeckStore } from "@/db/account-decks";
import { AccountDeckLibrary } from "@/components/accounts/deck-library";
export const metadata = { title: "My decks" };
export default async function MyDecksPage() {
  requireAccountPage();
  const { user } = await requireAccount();
  const [decks, cards] = await Promise.all([
    accountDeckStore(db).list(user.id),
    getDeckCatalog(),
  ]);
  return (
    <AccountDeckLibrary
      userId={user.id}
      verified={user.emailVerified}
      cards={cards}
      initialDecks={decks.map((deck) => ({
        ...deck,
        updatedAt: deck.updatedAt.toISOString(),
      }))}
    />
  );
}
