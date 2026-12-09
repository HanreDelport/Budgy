import { useState, type FormEvent } from "react";
import type { Account, AccountType } from "../services/accounts";
import {
  useCreateAccount,
  useSetStartingBalance,
  useUpdateAccountDetails,
} from "../hooks/useAccounts";

const TYPES: AccountType[] = ["checking", "savings", "wallet", "credit", "other"];
const MONEY_RE = /^-?\d{1,12}(\.\d{1,2})?$/;

const inputClass =
  "w-full rounded-lg bg-surface-raised px-3 py-2 text-foreground placeholder:text-muted outline-none focus:ring-2 focus:ring-primary";

interface Props {
  account?: Account; // present = edit mode
  onClose: () => void;
}

export default function AccountForm({ account, onClose }: Props) {
  const create = useCreateAccount();
  const updateDetails = useUpdateAccountDetails();
  const setBalance = useSetStartingBalance();

  const [name, setName] = useState(account?.name ?? "");
  const [type, setType] = useState<AccountType>(account?.type ?? "checking");
  const [balance, setBalance_] = useState(account?.starting_balance ?? "0.00");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!MONEY_RE.test(balance.trim())) {
      setError("Enter a valid amount, e.g. 1500.50 or -250");
      return;
    }
    const starting_balance = balance.trim();
    setSubmitting(true);
    try {
      if (account) {
        await updateDetails.mutateAsync({ id: account.id, name: name.trim(), type });
        if (Number(starting_balance) !== Number(account.starting_balance)) {
          await setBalance.mutateAsync({ id: account.id, starting_balance });
        }
      } else {
        await create.mutateAsync({ name: name.trim(), type, starting_balance });
      }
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
        {account ? "Edit account" : "New account"}
      </h2>
      <input
        required
        maxLength={100}
        placeholder="Account name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        className={inputClass}
      />
      <select
        value={type}
        onChange={(e) => setType(e.target.value as AccountType)}
        className={`${inputClass} capitalize`}
      >
        {TYPES.map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </select>
      <div>
        <label className="mb-1 block text-sm text-muted">Starting balance</label>
        <input
          inputMode="decimal"
          value={balance}
          onChange={(e) => setBalance_(e.target.value)}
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