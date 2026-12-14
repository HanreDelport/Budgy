import { useState, type FormEvent } from "react";
import { useSetOverallBudget } from "../hooks/useBudgets";
import { formatMonth } from "../lib/months";

const AMOUNT_RE = /^\d{1,12}(\.\d{1,2})?$/;

const inputClass =
  "w-full rounded-lg bg-surface-raised px-3 py-2 text-foreground placeholder:text-muted outline-none focus:ring-2 focus:ring-primary";

interface Props {
  month: string;
  currentAmount: string | null;
  onClose: () => void;
}

export default function BudgetForm({ month, currentAmount, onClose }: Props) {
  const setBudget = useSetOverallBudget();
  const [amount, setAmount] = useState(currentAmount ?? "");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const clean = amount.trim();
    if (!AMOUNT_RE.test(clean) || Number(clean) <= 0) {
      setError("Enter an amount greater than 0, with at most 2 decimals");
      return;
    }
    setSubmitting(true);
    try {
      await setBudget.mutateAsync({ month, amount: clean });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-xl bg-surface p-6">
      <h2 className="text-lg font-semibold text-accent">
        {currentAmount ? "Edit" : "Set"} budget: {formatMonth(month)}
      </h2>
      <div>
        <label className="mb-1 block text-sm text-muted">Total spending limit for the month</label>
        <input
          inputMode="decimal"
          placeholder="Amount"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className={inputClass}
        />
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
          onClick={onClose}
          className="rounded-lg bg-surface-raised px-4 py-2 hover:brightness-125"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}