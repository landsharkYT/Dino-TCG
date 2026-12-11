import { accountsAvailable, deferredAccountResponse } from "@/lib/account-capabilities";
import { getAuth } from "@/lib/deferred-account-session";
import { canonicalAccountRequest } from "@/lib/account-request";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
function handler(request: Request) {
  const url = process.env.ACCOUNT_APP_URL;
  if (!url)
    return Response.json(
      { error: "Something went wrong. Try again." },
      { status: 503 },
    );
  return getAuth().handler(canonicalAccountRequest(request, url));
}
export async function GET(request: Request) {
  if (!accountsAvailable()) return deferredAccountResponse();
  return handler(request);
}
export async function POST(request: Request) {
  if (!accountsAvailable()) return deferredAccountResponse();
  return handler(request);
}
