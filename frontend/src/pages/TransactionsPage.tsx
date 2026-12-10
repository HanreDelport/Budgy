import { useState } from "react";
import { Link } from "react-router-dom";
import { useAccounts } from "../hooks/useAccounts";
import { useCategories } from "../hooks/useCategories";
import { PAGE_SIZE, useTransactions } from "../hooks/useTransactions";
import { formatMoney } from "../lib/money";
import type { TransactionFilters, TransactionType } from "../services/transactions";

const inputClass =
  "w-full rounded-lg bg-surface-raised px-3 py-2 text-foreground outline-none focus:ring-2 focus:ring-primary";

export default function TransactionsPage() {
  const [filters, setFilters] = useState<TransactionFilters>({});
  const [page, setPage] = useState(0);

  const { data, isLoading, error } = useTransactions(filters, page);
  const { data: accounts } = useAccounts();
  const { data: categories } = useCategories();

  const accountName = new Map(accounts?.map((a) => [a.id, a.name]));
  const categoryById = new Map(categories?.map((c) => [c.id, c]));

  const rows = data?.slice(0, PAGE_SIZE) ?? [];
  const hasNext = (data?.length ?? 0) > PAGE_SIZE;
  const hasFilters = Object.values(filters).some(Boolean);

  function setFilter(patch: Partial<TransactionFilters>) {
    setFilters((f) => ({ ...f, ...patch }));
    setPage(0); // any filter change goes back to the first page
  }

  // Only offer categories that can match the chosen type
  const categoryOptions = (categories ?? []).filter(
    (c) => !filters.type || c.kind === filters.type
  );

  return (
    <div className="min-h-screen bg-background p-6 text-foreground">
      <div className="mx-auto max-w-4xl">
        <div className="mb-6">
          <Link to="/" className="text-sm text-muted hover:text-foreground">
            ← Dashboard
          </Link>
          <h1 className="text-2xl font-bold">Transactions</h1>
        </div>

        <div className="mb-6 grid grid-cols-2 gap-3 rounded-xl bg-surface p-4 md:grid-cols-5">
          <select
            value={filters.account_id ?? ""}
            onChange={(e) => setFilter({ account_id: e.target.value || undefined })}
            className={inputClass}
          >
            <option value="">All accounts</option>
            {accounts?.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          <select
            value={filters.type ?? ""}
            onChange={(e) =>
              // changing type clears the category, which might not match any more
              setFilter({
                type: (e.target.value || undefined) as TransactionType | undefined,
                category_id: undefined,
              })
            }
            className={inputClass}
          >
            <option value="">All types</option>
            <option value="income">Income</option>
            <option value="expense">Expense</option>
          </select>
          <select
            value={filters.category_id ?? ""}
            onChange={(e) => setFilter({ category_id: e.target.value || undefined })}
            className={inputClass}
          >
            <option value="">All categories</option>
            {categoryOptions.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {filters.type ? "" : ` (${c.kind})`}
              </option>
            ))}
          </select>
          <input
            type="date"
            aria-label="From date"
            value={filters.date_from ?? ""}
            onChange={(e) => setFilter({ date_from: e.target.value || undefined })}
            className={inputClass}
          />
          <input
            type="date"
            aria-label="To date"
            value={filters.date_to ?? ""}
            onChange={(e) => setFilter({ date_to: e.target.value || undefined })}
            className={inputClass}
          />
          {hasFilters && (
            <button
              onClick={() => {
                setFilters({});
                setPage(0);
              }}
              className="col-span-2 text-left text-sm text-accent hover:underline md:col-span-5"
            >
              Clear filters
            </button>
          )}
        </div>

        {isLoading && <p className="text-muted">Loading...</p>}
        {error && <p className="text-danger-text">{error.message}</p>}

        {data && rows.length === 0 && (
          <div className="rounded-xl bg-surface p-6 text-center text-muted">
            {hasFilters ? "No transactions match these filters." : "No transactions yet."}
          </div>
        )}

        {rows.length > 0 && (
          <>
            <div className="overflow-x-auto rounded-xl bg-surface">
              <table className="w-full text-left">
                <thead className="text-sm text-muted">
                  <tr>
                    <th className="px-4 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">Account</th>
                    <th className="px-4 py-3 font-medium">Category</th>
                    <th className="px-4 py-3 font-medium">Note</th>
                    <th className="px-4 py-3 text-right font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((t) => {
                    const category = t.category_id ? categoryById.get(t.category_id) : undefined;
                    const isExpense = t.type === "expense";
                    return (
                      <tr key={t.id} className="border-t border-surface-raised">
                        <td className="whitespace-nowrap px-4 py-3">{t.date}</td>
                        <td className="px-4 py-3">{accountName.get(t.account_id) ?? "…"}</td>
                        <td className="px-4 py-3">
                          {category ? (
                            <span className="inline-flex items-center gap-2">
                              <span
                                className="inline-block h-3 w-3 rounded-full"
                                style={{ backgroundColor: category.color }}
                              />
                              {category.name}
                            </span>
                          ) : (
                            <span className="text-muted">Uncategorised</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-muted">{t.note}</td>
                        <td
                          className={`whitespace-nowrap px-4 py-3 text-right ${
                            isExpense ? "text-danger-text" : "text-primary"
                          }`}
                        >
                          {formatMoney(isExpense ? `-${t.amount}` : t.amount)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex items-center justify-between text-sm">
              <button
                disabled={page === 0}
                onClick={() => setPage((p) => p - 1)}
                className="rounded-lg bg-surface-raised px-4 py-2 hover:brightness-125 disabled:opacity-40"
              >
                ← Previous
              </button>
              <span className="text-muted">Page {page + 1}</span>
              <button
                disabled={!hasNext}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg bg-surface-raised px-4 py-2 hover:brightness-125 disabled:opacity-40"
              >
                Next →
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}