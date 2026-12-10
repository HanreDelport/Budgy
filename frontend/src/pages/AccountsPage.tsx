import { useState } from "react";
import { Link } from "react-router-dom";
import AccountForm from "../components/AccountForm";
import { useAccounts, useDeleteAccount } from "../hooks/useAccounts";
import { formatMoney } from "../lib/money";
import type { Account } from "../services/accounts";

type FormState = { mode: "closed" } | { mode: "create" } | { mode: "edit"; account: Account };

export default function AccountsPage() {
  const { data: accounts, isLoading, error } = useAccounts();
  const deleteAccount = useDeleteAccount();
  const [form, setForm] = useState<FormState>({ mode: "closed" });
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  const closeForm = () => setForm({ mode: "closed" });

  return (
    <div className="min-h-screen bg-background p-6 text-foreground">
      <div className="mx-auto max-w-3xl">
        <div className="mb-6 flex items-end justify-between">
          <div>
            <Link to="/" className="text-sm text-muted hover:text-foreground">
              ← Dashboard
            </Link>
            <h1 className="text-2xl font-bold text-accent">Accounts</h1>
          </div>
          {form.mode === "closed" && (
            <button
              onClick={() => setForm({ mode: "create" })}
              className="rounded-lg bg-primary px-4 py-2 font-semibold text-on-primary hover:bg-primary-hover"
            >
              Add account
            </button>
          )}
        </div>

        {form.mode !== "closed" ? (
          <AccountForm
            // key resets the form's state when switching between accounts
            key={form.mode === "edit" ? form.account.id : "new"}
            account={form.mode === "edit" ? form.account : undefined}
            onClose={closeForm}
          />
        ) : (
          <>
            {isLoading && <p className="text-muted">Loading...</p>}
            {error && <p className="text-danger-text">{error.message}</p>}
            {deleteAccount.error && (
              <p className="mb-3 text-danger-text">{deleteAccount.error.message}</p>
            )}

            {accounts && accounts.length === 0 && (
              <div className="rounded-xl bg-surface p-6 text-center text-muted">
                No accounts yet.
              </div>
            )}

            {accounts && accounts.length > 0 && (
              <div className="overflow-hidden rounded-xl bg-surface">
                <table className="w-full text-left">
                  <thead className="text-sm text-muted">
                    <tr>
                      <th className="px-4 py-3 font-medium">Name</th>
                      <th className="px-4 py-3 font-medium">Type</th>
                      <th className="px-4 py-3 text-right font-medium">Balance</th>
                      <th className="px-4 py-3" />
                    </tr>
                  </thead>
                  <tbody>
                    {accounts.map((a) => (
                      <tr key={a.id} className="border-t border-surface-raised">
                        <td className="px-4 py-3">{a.name}</td>
                        <td className="px-4 py-3 capitalize text-muted">{a.type}</td>
                        <td
                          className={`px-4 py-3 text-right ${
                            Number(a.balance) < 0 ? "text-danger-text" : ""
                          }`}
                        >
                          {formatMoney(a.balance)}
                        </td>
                        <td className="px-4 py-3 text-right text-sm">
                          {confirmingId === a.id ? (
                            <span className="inline-flex items-center gap-3">
                              <span className="text-danger-text">Delete?</span>
                              <button
                                disabled={deleteAccount.isPending}
                                onClick={() =>
                                  deleteAccount.mutate(a.id, {
                                    onSettled: () => setConfirmingId(null),
                                  })
                                }
                                className="font-semibold text-danger-text hover:underline disabled:opacity-50"
                              >
                                Yes
                              </button>
                              <button
                                onClick={() => setConfirmingId(null)}
                                className="text-muted hover:text-foreground"
                              >
                                Cancel
                              </button>
                            </span>
                          ) : (
                            <span className="inline-flex gap-3">
                              <button
                                onClick={() => setForm({ mode: "edit", account: a })}
                                className="text-accent hover:underline"
                              >
                                Edit
                              </button>
                              <button
                                onClick={() => {
                                  deleteAccount.reset();
                                  setConfirmingId(a.id);
                                }}
                                className="text-danger-text hover:underline"
                              >
                                Delete
                              </button>
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}