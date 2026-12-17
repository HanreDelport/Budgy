import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { formatMoney } from "../lib/money";
import { useAccounts } from "../hooks/useAccounts";
import SpendingDonut from "../components/SpendingDonut";
import { useNetWorth, useSpendingByCategory } from "../hooks/useDashboard";

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const netWorth = useNetWorth();
  const { data: accounts } = useAccounts();
  const spending = useSpendingByCategory();

  return (
    <div className="min-h-screen bg-background p-6 text-foreground">
      <div className="mx-auto max-w-4xl">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Welcome, {user?.name}</h1>
          <button
            onClick={logout}
            className="rounded-lg bg-surface-raised px-4 py-2 hover:brightness-125"
          >
            Log out
          </button>
        </div>

        <div className="mt-6 flex gap-6">
          <Link to="/accounts" className="text-accent hover:underline">
            Accounts →
          </Link>
          <Link to="/categories" className="text-accent hover:underline">
            Categories →
          </Link>
          <Link to="/transactions" className="text-accent hover:underline">
            Transactions →
          </Link>
          <Link to="/budgets" className="text-accent hover:underline">
            Budgets →
          </Link>
          <Link to="/recurring" className="text-accent hover:underline">
            Recurring →
          </Link>
        </div>

        <div className="mt-6 rounded-xl bg-surface p-6">
          <p className="text-sm text-muted">Net worth</p>
          {netWorth.isLoading && <p className="mt-1 text-muted">Loading...</p>}
          {netWorth.error && <p className="mt-1 text-danger-text">{netWorth.error.message}</p>}
          {netWorth.data && (
            <p
              className={`mt-1 text-3xl font-bold ${
                Number(netWorth.data.net_worth) < 0 ? "text-danger-text" : ""
              }`}
            >
              {formatMoney(netWorth.data.net_worth)}
            </p>
          )}

          {accounts && accounts.length === 0 && (
            <p className="mt-4 text-sm text-muted">
              No accounts yet.{" "}
              <Link to="/accounts" className="text-accent hover:underline">
                Add one
              </Link>
            </p>
          )}

          {accounts && accounts.length > 0 && (
            <ul className="mt-4 space-y-1 border-t border-surface-raised pt-4 text-sm">
              {[...accounts]
                .sort((a, b) => Number(b.balance) - Number(a.balance))
                .map((a) => (
                  <li key={a.id} className="flex justify-between">
                    <span className="text-muted">
                      {a.name} <span className="capitalize">({a.type})</span>
                    </span>
                    <span className={Number(a.balance) < 0 ? "text-danger-text" : ""}>
                      {formatMoney(a.balance)}
                    </span>
                  </li>
                ))}
            </ul>
          )}
        </div>

        <div className="mt-6 rounded-xl bg-surface p-6">
          <p className="mb-4 text-sm text-muted">Spending this month</p>
          {spending.isLoading && <p className="text-muted">Loading...</p>}
          {spending.error && <p className="text-danger-text">{spending.error.message}</p>}
          {spending.data && spending.data.length === 0 && (
            <p className="text-sm text-muted">No expenses this month.</p>
          )}
          {spending.data && spending.data.length > 0 && <SpendingDonut data={spending.data} />}
        </div>
        
      </div>
    </div>
  );
}