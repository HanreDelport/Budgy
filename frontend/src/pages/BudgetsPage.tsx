import { useState } from "react";
import { Link } from "react-router-dom";
import BudgetBar from "../components/BudgetBar";
import BudgetForm from "../components/BudgetForm";
import { useBudgets, useRemoveOverallBudget } from "../hooks/useBudgets";
import { formatMoney } from "../lib/money";
import { currentMonth, formatMonth, shiftMonth } from "../lib/months";

const overBy = (remaining: string | null) => (remaining ?? "0").replace("-", "");

export default function BudgetsPage() {
  const [month, setMonth] = useState(currentMonth());
  const [formOpen, setFormOpen] = useState(false);
  const [confirmingRemove, setConfirmingRemove] = useState(false);

  const { data, isLoading, error } = useBudgets(month);
  const remove = useRemoveOverallBudget();

  const budget = data?.overall;
  const unallocated = data?.unallocated;

  function changeMonth(delta: number) {
    setMonth((m) => shiftMonth(m, delta));
    setConfirmingRemove(false);
    remove.reset();
  }

  return (
    <div className="min-h-screen bg-background p-6 text-foreground">
      <div className="mx-auto max-w-3xl">
        <div className="mb-6">
          <Link to="/" className="text-sm text-muted hover:text-foreground">
            ← Dashboard
          </Link>
          <h1 className="text-2xl font-bold text-accent">Budgets</h1>
        </div>

        {formOpen ? (
          <BudgetForm
            key={month}
            month={month}
            currentAmount={budget?.amount ?? null}
            onClose={() => setFormOpen(false)}
          />
        ) : (
          <>
            <div className="mb-4 flex items-center justify-between">
              <button
                onClick={() => changeMonth(-1)}
                className="rounded-lg bg-surface-raised px-4 py-2 hover:brightness-125"
              >
                ←
              </button>
              <span className="font-semibold">{formatMonth(month)}</span>
              <button
                onClick={() => changeMonth(1)}
                className="rounded-lg bg-surface-raised px-4 py-2 hover:brightness-125"
              >
                →
              </button>
            </div>

            {isLoading && <p className="text-muted">Loading...</p>}
            {error && <p className="text-danger-text">{error.message}</p>}
            {remove.error && <p className="mb-3 text-danger-text">{remove.error.message}</p>}

            {budget && (
              <div className="rounded-xl bg-surface p-6">
                <p className="text-sm text-muted">Overall budget</p>

                {budget.amount === null ? (
                  <>
                    <p className="mt-2 text-muted">No budget set for this month.</p>
                    <p className="mt-1 text-sm text-muted">
                      Spent so far: {formatMoney(budget.spent)}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="mt-1 text-3xl font-bold">{formatMoney(budget.amount)}</p>

                    <div className="mt-4">
                      <BudgetBar percent={budget.percent_used} over={budget.over_budget} />
                    </div>
                    <p className="mt-1 text-sm text-muted">{budget.percent_used}% used</p>

                    <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <p className="text-muted">Spent</p>
                        <p className="text-lg">{formatMoney(budget.spent)}</p>
                      </div>
                      <div>
                        <p className="text-muted">{budget.over_budget ? "Over by" : "Remaining"}</p>
                        <p
                          className={`text-lg ${budget.over_budget ? "text-danger-text" : ""}`}
                        >
                          {formatMoney(
                            budget.over_budget ? overBy(budget.remaining) : (budget.remaining ?? "0")
                          )}
                        </p>
                      </div>
                    </div>

                    {budget.over_budget && (
                      <p className="mt-4 rounded-lg bg-surface-raised px-3 py-2 text-sm text-danger-text">
                        You've gone over your budget for this month.
                      </p>
                    )}
                  </>
                )}

                <div className="mt-6 flex items-center gap-4 text-sm">
                  {confirmingRemove ? (
                    <span className="inline-flex items-center gap-3">
                      <span className="text-danger-text">Remove budget?</span>
                      <button
                        disabled={remove.isPending}
                        onClick={() =>
                          remove.mutate(month, { onSettled: () => setConfirmingRemove(false) })
                        }
                        className="font-semibold text-danger-text hover:underline disabled:opacity-50"
                      >
                        Yes
                      </button>
                      <button
                        onClick={() => setConfirmingRemove(false)}
                        className="text-muted hover:text-foreground"
                      >
                        Cancel
                      </button>
                    </span>
                  ) : (
                    <>
                      <button
                        onClick={() => setFormOpen(true)}
                        className="rounded-lg bg-primary px-4 py-2 font-semibold text-on-primary hover:bg-primary-hover"
                      >
                        {budget.amount === null ? "Set budget" : "Edit budget"}
                      </button>
                      {budget.amount !== null && (
                        <button
                          onClick={() => {
                            remove.reset();
                            setConfirmingRemove(true);
                          }}
                          className="text-danger-text hover:underline"
                        >
                          Remove
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}

            {data && data.categories.length > 0 && (
              <div className="mt-6 rounded-xl bg-surface p-6">
                <p className="text-sm text-muted">Category budgets</p>
                <ul className="mt-4 space-y-5">
                  {data.categories.map((c) => (
                    <li key={c.category_id}>
                      <div className="flex items-center justify-between gap-4">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="inline-block h-3 w-3 rounded-full"
                            style={{ backgroundColor: c.color }}
                          />
                          {c.name}
                        </span>
                        <span className={c.over_budget ? "text-danger-text" : "text-muted"}>
                          {formatMoney(c.spent)} / {formatMoney(c.amount)}
                        </span>
                      </div>
                      <div className="mt-2">
                        <BudgetBar percent={c.percent_used} over={c.over_budget} />
                      </div>
                      {c.over_budget && (
                        <p className="mt-1 text-sm text-danger-text">
                          Over by {formatMoney(overBy(c.remaining))}
                        </p>
                      )}
                    </li>
                  ))}

                  {unallocated && (
                    <li className="border-t border-surface-raised pt-5">
                      <div className="flex items-center justify-between gap-4">
                        <span>
                          Unallocated
                          <span className="ml-2 text-xs text-muted">
                            categories without a budget
                          </span>
                        </span>
                        <span className={unallocated.over_budget ? "text-danger-text" : "text-muted"}>
                          {formatMoney(unallocated.spent)} / {formatMoney(unallocated.amount)}
                        </span>
                      </div>
                      <div className="mt-2">
                        <BudgetBar
                          percent={unallocated.percent_used}
                          over={unallocated.over_budget}
                        />
                      </div>
                      {unallocated.over_budget && (
                        <p className="mt-1 text-sm text-danger-text">
                          Over by {formatMoney(overBy(unallocated.remaining))}
                        </p>
                      )}
                    </li>
                  )}
                </ul>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}