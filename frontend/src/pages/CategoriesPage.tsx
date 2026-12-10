import { useState } from "react";
import { Link } from "react-router-dom";
import CategoryForm from "../components/CategoryForm";
import { useCategories, useDeleteCategory } from "../hooks/useCategories";
import type { Category, CategoryKind } from "../services/categories";

type FormState = { mode: "closed" } | { mode: "create" } | { mode: "edit"; category: Category };

const SECTIONS: { kind: CategoryKind; title: string }[] = [
  { kind: "expense", title: "Expenses" },
  { kind: "income", title: "Income" },
];

export default function CategoriesPage() {
  const { data: categories, isLoading, error } = useCategories();
  const deleteCategory = useDeleteCategory();
  const [form, setForm] = useState<FormState>({ mode: "closed" });
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  return (
    <div className="min-h-screen bg-background p-6 text-foreground">
      <div className="mx-auto max-w-3xl">
        <div className="mb-6 flex items-end justify-between">
          <div>
            <Link to="/" className="text-sm text-muted hover:text-foreground">
              ← Dashboard
            </Link>
            <h1 className="text-2xl font-bold text-accent">Categories</h1>
          </div>
          {form.mode === "closed" && (
            <button
              onClick={() => setForm({ mode: "create" })}
              className="rounded-lg bg-primary px-4 py-2 font-semibold text-on-primary hover:bg-primary-hover"
            >
              Add category
            </button>
          )}
        </div>

        {form.mode !== "closed" ? (
          <CategoryForm
            key={form.mode === "edit" ? form.category.id : "new"}
            category={form.mode === "edit" ? form.category : undefined}
            onClose={() => setForm({ mode: "closed" })}
          />
        ) : (
          <>
            {isLoading && <p className="text-muted">Loading...</p>}
            {error && <p className="text-danger-text">{error.message}</p>}
            {deleteCategory.error && (
              <p className="mb-3 text-danger-text">{deleteCategory.error.message}</p>
            )}

            {categories &&
              SECTIONS.map(({ kind, title }) => {
                const rows = categories
                  .filter((c) => c.kind === kind)
                  .sort((a, b) => a.name.localeCompare(b.name));
                return (
                  <section key={kind} className="mb-6">
                    <h2 className="mb-2 text-sm font-medium uppercase tracking-wide text-muted">
                      {title}
                    </h2>
                    {rows.length === 0 ? (
                      <div className="rounded-xl bg-surface p-4 text-center text-muted">
                        No {kind} categories.
                      </div>
                    ) : (
                      <ul className="overflow-hidden rounded-xl bg-surface">
                        {rows.map((c) => (
                          <li
                            key={c.id}
                            className="flex items-center justify-between border-t border-surface-raised px-4 py-3 first:border-t-0"
                          >
                            <span className="flex items-center gap-3">
                              <span
                                className="inline-block h-3 w-3 rounded-full"
                                style={{ backgroundColor: c.color }}
                              />
                              {c.name}
                              {c.is_default && (
                                <span className="text-xs text-muted">default</span>
                              )}
                            </span>
                            <span className="text-sm">
                              {confirmingId === c.id ? (
                                <span className="inline-flex items-center gap-3">
                                  <span className="text-danger-text">Delete?</span>
                                  <button
                                    disabled={deleteCategory.isPending}
                                    onClick={() =>
                                      deleteCategory.mutate(c.id, {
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
                                  <button
                                    onClick={() => setForm({ mode: "edit", category: c })}
                                    className="text-accent hover:underline"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    onClick={() => {
                                      deleteCategory.reset();
                                      setConfirmingId(c.id);
                                    }}
                                    className="text-danger-text hover:underline"
                                  >
                                    Delete
                                  </button>
                                </span>
                              )}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                );
              })}
          </>
        )}
      </div>
    </div>
  );
}