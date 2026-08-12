import "dotenv/config";

import { db } from "./client";
import { users } from "./schema";
import { hashPassword } from "../lib/password";

async function main() {
  const [username, password] = process.argv.slice(2);

  if (!username || !password) {
    console.error("Usage: pnpm db:create-user <username> <password>");
    process.exit(1);
  }
  if (password.length < 8) {
    console.error("Password must be at least 8 characters");
    process.exit(1);
  }

  await db
    .insert(users)
    .values({ username, passwordHash: hashPassword(password) })
    .onConflictDoUpdate({
      target: users.username,
      set: { passwordHash: hashPassword(password) },
    });
  console.log(`Designer account ready: ${username}`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });