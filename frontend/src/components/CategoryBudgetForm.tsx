import { useState, type FormEvent } from "react";
import { useSetCategoryBudget } from "../hooks/useBudgets";
import { useCategories } from "../hooks/useCategories";
import { formatMonth } from "../lib/months";
import type { CategoryBudget } from "../services/budgets";

const AMOUNT_RE = /^\d{1,12}(\.\d{1,2})?$/;

const inputClass =
  "w-full rounded-lg bg-surface-raised px-3 py-2 text-foreground placeholder:text-muted outline-none focus:ring-2 focus:ring-primary";

interface Props {
  month: string;
  budgetedIds: string[]; // categories that already have a budget this month
  category?: CategoryBudget; // present = edit mode
  onClose: (notice?: string | null) => void;
}

export default function CategoryBudgetForm({ month, budgetedIds, category, onClose }: Props) {
  const { data: categories } = useCategories();
  const setBudget = useSetCategoryBudget();

  const [categoryId, setCategoryId] = useState(category?.category_id ?? "");
  const [amount, setAmount] = useState(category?.amount ?? "");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const options = (categories ?? []).filter(
    (c) => c.kind === "expense" && !budgetedIds.includes(c.id)
  );

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!categoryId) {
      setError("Choose a category");
      return;
    }
    const clean = amount.trim();
    if (!AMOUNT_RE.test(clean) || Number(clean) <= 0) {
      setError("Enter an amount greater than 0, with at most 2 decimals");
      return;
    }
    setSubmitting(true);
    try {
      const result = await setBudget.mutateAsync({ month, categoryId, amount: clean });
      onClose(result.notice);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-xl bg-surface p-6">
      <h2 className="text-lg font-semibold text-accent">
        {category ? "Edit" : "New"} category budget: {formatMonth(month)}
      </h2>

      {category ? (
        <p className="text-sm text-muted">
          Category: <span className="text-foreground">{category.name}</span>
        </p>
      ) : (
        <select
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className={inputClass}
        >
          <option value="">Select category…</option>
          {options.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      )}

      <div>
        <label className="mb-1 block text-sm text-muted">Spending limit for the month</label>
        <input
          inputMode="decimal"
          placeholder="Amount"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className={inputClass}
        />
        <p className="mt-1 text-sm text-muted">
          If your category budgets add up to more than your overall budget, the overall budget is
          raised automatically.
        </p>
      </div>

      {error && <p className="text-sm text-danger-text">{error}</p>}
      <div className="flex gap-3">
        <button
          type="submit"
          disabled={submitting}
          className="rounded-lg bg-primary px-4 py-2 font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-50"
        >
          {submitting ? "Saving..." : "Save"}
        </button>
        <button
          type="button"
          onClick={() => onClose()}
          className="rounded-lg bg-surface-raised px-4 py-2 hover:brightness-125"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}