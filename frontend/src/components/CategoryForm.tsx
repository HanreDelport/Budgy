import { useState, type FormEvent } from "react";
import type { Category, CategoryKind } from "../services/categories";
import { useCreateCategory, useUpdateCategoryDetails } from "../hooks/useCategories";

const inputClass =
  "w-full rounded-lg bg-surface-raised px-3 py-2 text-foreground placeholder:text-muted outline-none focus:ring-2 focus:ring-primary";

interface Props {
  category?: Category; // present = edit mode
  onClose: () => void;
}

export default function CategoryForm({ category, onClose }: Props) {
  const create = useCreateCategory();
  const update = useUpdateCategoryDetails();

  const [name, setName] = useState(category?.name ?? "");
  const [kind, setKind] = useState<CategoryKind>(category?.kind ?? "expense");
  const [color, setColor] = useState(category?.color ?? "#64748b");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (category) {
        await update.mutateAsync({
          id: category.id,
          name: name.trim(),
          color,
          icon: category.icon, // icon picker comes later; keep the existing one
        });
      } else {
        await create.mutateAsync({ name: name.trim(), kind, color, icon: "tag" });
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
        {category ? "Edit category" : "New category"}
      </h2>
      <input
        required
        maxLength={100}
        placeholder="Category name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        className={inputClass}
      />
      {category ? (
        <p className="text-sm text-muted">
          Kind: <span className="capitalize text-foreground">{category.kind}</span> (can't be
          changed)
        </p>
      ) : (
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value as CategoryKind)}
          className={`${inputClass} capitalize`}
        >
          <option value="expense">expense</option>
          <option value="income">income</option>
        </select>
      )}
      <div>
        <label className="mb-1 block text-sm text-muted">Colour</label>
        <input
          type="color"
          value={color}
          onChange={(e) => setColor(e.target.value)}
          className="h-10 w-16 cursor-pointer rounded-lg bg-surface-raised p-1"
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