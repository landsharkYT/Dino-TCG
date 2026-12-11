// Activation requires a reviewed migration and source change, never an environment flag.
export function accountsAvailable(): boolean { return false; }
export function requireAccountFeatures() {
  if (!accountsAvailable()) throw new Error("Coming soon");
}
export function deferredAccountResponse() {
  return Response.json({ error: "Coming soon" }, { status: 503, headers: { "Cache-Control": "no-store" } });
}
