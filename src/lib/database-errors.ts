export function databaseErrorCode(error: unknown): string | null {
  for (let depth = 0; depth < 8 && typeof error === "object" && error !== null; depth++) {
    if ("code" in error && typeof error.code === "string") return error.code;
    error = "cause" in error ? error.cause : null;
  }
  return null;
}
export function isDatabaseBusy(error: unknown): boolean {
  for (let depth = 0; depth < 8 && typeof error === "object" && error !== null; depth++) {
    if ("code" in error && error.code === "53300") return true;
    if ("message" in error && typeof error.message === "string" && [
      "timeout exceeded when trying to connect",
      "Connection terminated due to connection timeout",
    ].includes(error.message)) return true;
    error = "cause" in error ? error.cause : null;
  }
  return false;
}
export const DATABASE_BUSY_MESSAGE = "The database is busy. Your draft is still here. Wait a moment, then try again.";
export const SAVE_UNCONFIRMED_MESSAGE = "The save result could not be confirmed. Your draft is still here. Check the saved card in another tab before saving again.";
