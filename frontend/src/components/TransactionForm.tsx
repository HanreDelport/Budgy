import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAccounts } from "../hooks/useAccounts";
import { useCategories } from "../hooks/useCategories";
import { useCreateTransaction, useUpdateTransaction } from "../hooks/useTransactions";
import type { Transaction, TransactionInput } from "../services/transactions";

const AMOUNT_RE = /^\d{1,12}(\.\d{1,2})?$/;

const inputClass =
  "w-full rounded-lg bg-surface-raised px-3 py-2 text-foreground placeholder:text-muted outline-none focus:ring-2 focus:ring-primary";

interface Props {
  transaction?: Transaction; // present = edit mode
  onClose: () => void;
}

export default function TransactionForm({ transaction, onClose }: Props) {
  const { data: accounts } = useAccounts();
  const { data: categories } = useCategories();
  const create = useCreateTransaction();
  const update = useUpdateTransaction();

  const today = new Date().toLocaleDateString("en-CA");

  const [type, setType] = useState<"income" | "expense">(
    transaction?.type === "income" ? "income" : "expense"
  );
  const [accountId, setAccountId] = useState(transaction?.account_id ?? "");
  const [categoryId, setCategoryId] = useState(transaction?.category_id ?? "");
  const [amount, setAmount] = useState(transaction?.amount ?? "");
  const [date, setDate] = useState(transaction?.date ?? today);
  const [note, setNote] = useState(transaction?.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const categoryOptions = (categories ?? []).filter((c) => c.kind === type);

  function changeType(next: "income" | "expense") {
    setType(next);
    setCategoryId(""); // the old category can't match the new type
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!accountId) {
      setError("Choose an account");
      return;
    }
    const cleanAmount = amount.trim();
    if (!AMOUNT_RE.test(cleanAmount) || Number(cleanAmount) <= 0) {
      setError("Enter an amount greater than 0, with at most 2 decimals");
      return;
    }
    const data: TransactionInput = {
      account_id: accountId,
      category_id: categoryId || null,
      amount: cleanAmount,
      type,
      date,
      note: note.trim() || null,
    };
    if (date > today) {
      setError("Date can't be in the future");
      return;
    }
    setSubmitting(true);
    try {
      if (transaction) {
        await update.mutateAsync({ id: transaction.id, data });
      } else {
        await create.mutateAsync(data);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }

  if (accounts && accounts.length === 0) {
    return (
      <div className="space-y-4 rounded-xl bg-surface p-6">
        <p className="text-muted">
          You need an account first.{" "}
          <Link to="/accounts" className="text-accent hover:underline">
            Create one
          </Link>
        </p>
        <button
          onClick={onClose}
          className="rounded-lg bg-surface-raised px-4 py-2 hover:brightness-125"
        >
          Back
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-xl bg-surface p-6">
      <h2 className="text-lg font-semibold text-accent">
        {transaction ? "Edit transaction" : "New transaction"}
      </h2>

      <div className="flex gap-2">
        {(["expense", "income"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => changeType(t)}
            className={`flex-1 rounded-lg px-4 py-2 capitalize ${
              type === t
                ? "bg-primary font-semibold text-on-primary"
                : "bg-surface-raised hover:brightness-125"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <select
        value={accountId}
        onChange={(e) => setAccountId(e.target.value)}
        className={inputClass}
      >
        <option value="">Select account…</option>
        {accounts?.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
          </option>
        ))}
      </select>

      <select
        value={categoryId}
        onChange={(e) => setCategoryId(e.target.value)}
        className={inputClass}
      >
        <option value="">Uncategorised</option>
        {categoryOptions.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>

      <div className="grid grid-cols-2 gap-3">
        <input
          inputMode="decimal"
          placeholder="Amount"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className={inputClass}
        />
        <input
          type="date"
          required
          max = {today}
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className={inputClass}
        />
      </div>

      <input
        maxLength={255}
        placeholder="Note (optional)"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        className={inputClass}
      />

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