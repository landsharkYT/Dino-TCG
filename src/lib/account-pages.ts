import "server-only";
import { notFound } from "next/navigation";
import { accountsAvailable } from "./account-capabilities";
export function requireAccountPage() {
  if (!accountsAvailable()) notFound();
}
