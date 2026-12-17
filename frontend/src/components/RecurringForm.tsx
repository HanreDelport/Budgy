import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAccounts } from "../hooks/useAccounts";
import { useCategories } from "../hooks/useCategories";
import { useCreateRecurring, useUpdateRecurring } from "../hooks/useRecurring";
import type { Recurring, RecurringDetails } from "../services/recurring";

const AMOUNT_RE = /^\d{1,12}(\.\d{1,2})?$/;

const inputClass =
  "w-full rounded-lg bg-surface-raised px-3 py-2 text-foreground placeholder:text-muted outline-none focus:ring-2 focus:ring-primary";

interface Props {
  template?: Recurring; // present = edit mode
  onClose: () => void;
}

export default function RecurringForm({ template, onClose }: Props) {
  const { data: accounts } = useAccounts();
  const { data: categories } = useCategories();
  const create = useCreateRecurring();
  const update = useUpdateRecurring();

  const now = new Date();
  const today = now.toLocaleDateString("en-CA");
  const earliest = new Date(
    now.getFullYear() - 1,
    now.getMonth(),
    now.getDate()
  ).toLocaleDateString("en-CA");

  const [type, setType] = useState<"income" | "expense">(template?.type ?? "expense");
  const [accountId, setAccountId] = useState(template?.account_id ?? "");
  const [categoryId, setCategoryId] = useState(template?.category_id ?? "");
  const [amount, setAmount] = useState(template?.amount ?? "");
  const [day, setDay] = useState(String(template?.day_of_month ?? now.getDate()));
  const [startDate, setStartDate] = useState(template?.start_date ?? today);
  const [endDate, setEndDate] = useState(template?.end_date ?? "");
  const [note, setNote] = useState(template?.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const categoryOptions = (categories ?? []).filter((c) => c.kind === type);

  function changeType(next: "income" | "expense") {
    setType(next);
    setCategoryId("");
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const cleanAmount = amount.trim();
    if (!accountId) return setError("Choose an account");
    if (!AMOUNT_RE.test(cleanAmount) || Number(cleanAmount) <= 0) {
      return setError("Enter an amount greater than 0, with at most 2 decimals");
    }
    if (endDate && endDate < startDate) {
      return setError("End date can't be before the start date");
    }

    const details: RecurringDetails = {
      account_id: accountId,
      category_id: categoryId || null,
      amount: cleanAmount,
      type,
      day_of_month: Number(day),
      end_date: endDate || null,
      note: note.trim() || null,
    };

    setSubmitting(true);
    try {
      if (template) {
        await update.mutateAsync({ id: template.id, data: details });
      } else {
        await create.mutateAsync({ ...details, start_date: startDate });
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
        <button onClick={onClose} className="rounded-lg bg-surface-raised px-4 py-2">
          Back
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-xl bg-surface p-6">
      <h2 className="text-lg font-semibold text-accent">
        {template ? "Edit recurring payment" : "New recurring payment"}
      </h2>
      {template && (
        <p className="text-sm text-muted">Changes only affect future transactions.</p>
      )}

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

      <input
        maxLength={255}
        placeholder="Name or note, e.g. Netflix"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        className={inputClass}
      />

      <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className={inputClass}>
        <option value="">Select account…</option>
        {accounts?.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
          </option>
        ))}
      </select>

      <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={inputClass}>
        <option value="">Uncategorised</option>
        {categoryOptions.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>

      <input
        inputMode="decimal"
        placeholder="Amount"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        className={inputClass}
      />

      <label className="block text-sm text-muted">
        Day of the month (short months use their last day)
        <select value={day} onChange={(e) => setDay(e.target.value)} className={`${inputClass} mt-1`}>
          {Array.from({ length: 31 }, (_, i) => (
            <option key={i + 1} value={i + 1}>
              {i + 1}
            </option>
          ))}
        </select>
      </label>

      <div className="grid gap-3 sm:grid-cols-2">
        {!template && (
          <label className="block text-sm text-muted">
            Start date (past dates fill in missed months)
            <input
              type="date"
              required
              min={earliest}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className={`${inputClass} mt-1`}
            />
          </label>
        )}
        <label className="block text-sm text-muted">
          End date (optional)
          <input
            type="date"
            min={startDate}
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className={`${inputClass} mt-1`}
          />
        </label>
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