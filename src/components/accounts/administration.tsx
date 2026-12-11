"use client";
import { useEffect, useState } from "react";
import { z } from "zod";
import { withBasePath } from "@/lib/base-path";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { inputCls } from "@/components/auth/shared";
const schema = z.object({
  accounts: z.array(
    z.object({
      id: z.uuid(),
      username: z.string(),
      name: z.string(),
      isOwner: z.boolean(),
      isDesigner: z.boolean(),
      suspended: z.boolean(),
      createdAt: z.string(),
    }),
  ),
});
type Account = z.infer<typeof schema>["accounts"][number];
type Action = "suspend" | "restore" | "grant" | "remove" | "revoke";
export function AccountAdministration() {
  const [accounts, setAccounts] = useState<Account[]>([]),
    [query, setQuery] = useState(""),
    [message, setMessage] = useState(""),
    [pending, setPending] = useState<{ account: Account; op: Action } | null>(
      null,
    );
  async function load() {
    const response = await fetch(withBasePath("/api/accounts"));
    if (!response.ok) throw new Error();
    setAccounts(schema.parse(await response.json()).accounts);
  }
  useEffect(() => {
    void fetch(withBasePath("/api/accounts"))
      .then(async (response) => {
        if (!response.ok) throw new Error();
        setAccounts(schema.parse(await response.json()).accounts);
      })
      .catch(() => setMessage("Something went wrong. Try again."));
  }, []);
  const question = pending
    ? pending.op === "suspend"
      ? `Suspend ${pending.account.username}? They will be logged out and unable to sign in.`
      : pending.op === "restore"
        ? `Restore access for ${pending.account.username}?`
        : pending.op === "grant"
          ? `Grant designer access to ${pending.account.username}? They will be able to change the card catalog after enabling two-factor authentication.`
          : pending.op === "remove"
            ? `Remove designer access from ${pending.account.username}?`
            : `Log out all sessions for ${pending.account.username}?`
    : "";
  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="mb-6 text-2xl font-bold">Manage accounts</h1>
      <label className="block max-w-sm text-sm">
        Search username or display name
        <input
          className={inputCls}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      {message && (
        <p className="my-4 text-sm" role="status">
          {message}
        </p>
      )}
      <div className="mt-6 overflow-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr>
              {[
                "Username",
                "Display name",
                "Access",
                "Status",
                "Created",
                "Actions",
              ].map((t) => (
                <th key={t} className="border-b border-line p-3">
                  {t}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {accounts
              .filter((a) =>
                `${a.username} ${a.name}`
                  .toLowerCase()
                  .includes(query.toLowerCase()),
              )
              .map((account) => (
                <tr key={account.id}>
                  <td className="border-b border-line p-3">
                    {account.username}
                  </td>
                  <td className="border-b border-line p-3">{account.name}</td>
                  <td className="border-b border-line p-3">
                    {[
                      "Player",
                      ...(account.isDesigner ? ["Designer"] : []),
                      ...(account.isOwner ? ["Owner"] : []),
                    ].join(", ")}
                  </td>
                  <td className="border-b border-line p-3">
                    {account.suspended ? "Suspended" : "Active"}
                  </td>
                  <td className="border-b border-line p-3">
                    {new Date(account.createdAt).toLocaleDateString()}
                  </td>
                  <td className="border-b border-line p-3">
                    <div className="flex flex-wrap gap-3">
                      <button
                        onClick={() =>
                          setPending({
                            account,
                            op: account.suspended ? "restore" : "suspend",
                          })
                        }
                      >
                        {account.suspended ? "Restore access" : "Suspend"}
                      </button>
                      <button
                        onClick={() =>
                          setPending({
                            account,
                            op: account.isDesigner ? "remove" : "grant",
                          })
                        }
                      >
                        {account.isDesigner
                          ? "Remove designer access"
                          : "Grant designer access"}
                      </button>
                      <button
                        onClick={() => setPending({ account, op: "revoke" })}
                      >
                        Log out all sessions
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      <ConfirmDialog
        open={Boolean(pending)}
        title="Manage accounts"
        message={question}
        confirmLabel={
          pending?.op === "suspend"
            ? "Suspend account"
            : pending?.op === "restore"
              ? "Restore access"
              : pending?.op === "grant"
                ? "Grant designer access"
                : pending?.op === "remove"
                  ? "Remove designer access"
                  : "Log out everywhere"
        }
        onCancel={() => setPending(null)}
        onConfirm={async () => {
          if (!pending) return;
          try {
            const response = await fetch(withBasePath("/api/accounts"), {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ id: pending.account.id, op: pending.op }),
            });
            if (!response.ok) {
              const data = await response.json();
              setMessage(data.error);
            } else {
              setMessage("Account permissions updated.");
              await load();
            }
          } catch {
            setMessage("Something went wrong. Try again.");
          } finally {
            setPending(null);
          }
        }}
      />
    </div>
  );
}
