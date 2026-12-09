import { Link } from "react-router-dom";
import { useAccounts } from "../hooks/useAccounts";
import { formatMoney } from "../lib/money";

export default function AccountsPage() {
  const { data: accounts, isLoading, error } = useAccounts();

  return (
    <div className="min-h-screen bg-background p-6 text-foreground">
      <div className="mx-auto max-w-3xl">
        <div className="mb-6">
          <Link to="/" className="text-sm text-muted hover:text-foreground">
            ← Dashboard
          </Link>
          <h1 className="text-2xl font-bold">Accounts</h1>
        </div>

        {isLoading && <p className="text-muted">Loading...</p>}
        {error && <p className="text-danger-text">{error.message}</p>}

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
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}