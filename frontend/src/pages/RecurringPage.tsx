import { useState } from "react";
import { Link } from "react-router-dom";
import RecurringForm from "../components/RecurringForm";
import { useAccounts } from "../hooks/useAccounts";
import { useCategories } from "../hooks/useCategories";
import {
  useDeleteRecurring,
  usePauseRecurring,
  useRecurring,
  useResumeRecurring,
} from "../hooks/useRecurring";
import { formatMoney } from "../lib/money";
import type { Recurring } from "../services/recurring";

type FormState = { mode: "closed" } | { mode: "create" } | { mode: "edit"; template: Recurring };

export default function RecurringPage() {
  const [form, setForm] = useState<FormState>({ mode: "closed" });
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  const { data: templates, isLoading, error } = useRecurring();
  const { data: accounts } = useAccounts();
  const { data: categories } = useCategories();
  const pause = usePauseRecurring();
  const resume = useResumeRecurring();
  const remove = useDeleteRecurring();

  const accountName = new Map(accounts?.map((a) => [a.id, a.name]));
  const categoryName = new Map(categories?.map((c) => [c.id, c.name]));
  const actionError = pause.error ?? resume.error ?? remove.error;

  function resetErrors() {
    pause.reset();
    resume.reset();
    remove.reset();
  }

  return (
    <div className="min-h-screen bg-background p-6 text-foreground">
      <div className="mx-auto max-w-4xl">
        <div className="mb-6 flex items-end justify-between">
          <div>
            <Link to="/" className="text-sm text-muted hover:text-foreground">
              ← Dashboard
            </Link>
            <h1 className="text-2xl font-bold text-accent">Recurring</h1>
          </div>
          {form.mode === "closed" && (
            <button
              onClick={() => setForm({ mode: "create" })}
              className="rounded-lg bg-primary px-4 py-2 font-semibold text-on-primary hover:bg-primary-hover"
            >
              Add recurring
            </button>
          )}
        </div>

        {form.mode !== "closed" ? (
          <RecurringForm
            key={form.mode === "edit" ? form.template.id : "new"}
            template={form.mode === "edit" ? form.template : undefined}
            onClose={() => setForm({ mode: "closed" })}
          />
        ) : (
          <>
            {isLoading && <p className="text-muted">Loading...</p>}
            {error && <p className="text-danger-text">{error.message}</p>}
            {actionError && <p className="mb-3 text-danger-text">{actionError.message}</p>}

            {templates && templates.length === 0 && (
              <div className="rounded-xl bg-surface p-6 text-center text-muted">
                No recurring payments yet.
              </div>
            )}

            {templates && templates.length > 0 && (
              <div className="overflow-x-auto rounded-xl bg-surface">
                <table className="w-full text-left">
                  <thead className="text-sm text-muted">
                    <tr>
                      <th className="px-4 py-3 font-medium">Name</th>
                      <th className="px-4 py-3 font-medium">Account</th>
                      <th className="px-4 py-3 font-medium">Next due</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 text-right font-medium">Amount</th>
                      <th className="px-4 py-3" />
                    </tr>
                  </thead>
                  <tbody>
                    {templates.map((t) => {
                      const finished = t.end_date !== null && t.next_due_date > t.end_date;
                      const status = finished ? "Finished" : t.active ? "Active" : "Paused";
                      const category = t.category_id
                        ? categoryName.get(t.category_id)
                        : "Uncategorised";
                      const isExpense = t.type === "expense";
                      return (
                        <tr key={t.id} className="border-t border-surface-raised">
                          <td className="px-4 py-3">
                            {t.note ?? category}
                            <span className="block text-xs text-muted">
                              {category} · day {t.day_of_month}
                            </span>
                          </td>
                          <td className="px-4 py-3">{accountName.get(t.account_id) ?? "…"}</td>
                          <td className="whitespace-nowrap px-4 py-3">
                            {status === "Active" ? t.next_due_date : "—"}
                          </td>
                          <td
                            className={`px-4 py-3 ${status === "Active" ? "" : "text-muted"}`}
                          >
                            {status}
                          </td>
                          <td
                            className={`whitespace-nowrap px-4 py-3 text-right ${
                              isExpense ? "text-danger-text" : "text-primary"
                            }`}
                          >
                            {formatMoney(isExpense ? `-${t.amount}` : t.amount)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right text-sm">
                            {confirmingId === t.id ? (
                              <span className="inline-flex items-center gap-3">
                                <span className="text-danger-text">Delete?</span>
                                <button
                                  disabled={remove.isPending}
                                  onClick={() =>
                                    remove.mutate(t.id, {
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
                                {!finished && (
                                  <button
                                    disabled={pause.isPending || resume.isPending}
                                    onClick={() => {
                                      resetErrors();
                                      (t.active ? pause : resume).mutate(t.id);
                                    }}
                                    className="hover:underline disabled:opacity-50"
                                  >
                                    {t.active ? "Pause" : "Resume"}
                                  </button>
                                )}
                                <button
                                  onClick={() => setForm({ mode: "edit", template: t })}
                                  className="text-accent hover:underline"
                                >
                                  Edit
                                </button>
                                <button
                                  onClick={() => {
                                    resetErrors();
                                    setConfirmingId(t.id);
                                  }}
                                  className="text-danger-text hover:underline"
                                >
                                  Delete
                                </button>
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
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