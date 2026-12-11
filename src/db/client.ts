import { drizzle } from "drizzle-orm/node-postgres";
import { pool } from "./pool";
import { databaseErrorCode } from "@/lib/database-errors";

export const db = drizzle(pool);

// Own the lease outside Drizzle: its BEGIN currently precedes its release finally block.
db.transaction = async (action, config) => {
  const client = await pool.connect();
  let failed = false;
  const connectionError = (error: Error) => {
    failed = true;
    console.error({ event: "database_transaction_connection_error", code: databaseErrorCode(error) });
  };
  client.on("error", connectionError);
  try {
    return await drizzle(client).transaction(action, config);
  } catch (error) {
    failed = true;
    throw error;
  } finally {
    client.removeListener("error", connectionError);
    client.release(failed || client.getTransactionStatus() !== "I");
  }
};
