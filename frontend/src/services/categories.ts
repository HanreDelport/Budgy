import { apiFetch } from "./api";

export type CategoryKind = "income" | "expense";

export interface Category {
  id: string;
  name: string;
  kind: CategoryKind;
  color: string;
  icon: string;
  is_default: boolean;
  created_at: string;
}

export interface CategoryCreate {
  name: string;
  kind: CategoryKind;
  color: string;
  icon: string;
}

export const listCategories = () => apiFetch<Category[]>("/categories");

export const createCategory = (data: CategoryCreate) =>
  apiFetch<Category>("/categories", { method: "POST", body: JSON.stringify(data) });

export const updateCategoryDetails = (
  id: string,
  data: { name: string; color: string; icon: string }
) =>
  apiFetch<Category>(`/categories/${id}/details`, {
    method: "PUT",
    body: JSON.stringify(data),
  });

export const deleteCategory = (id: string) =>
  apiFetch<void>(`/categories/${id}`, { method: "DELETE" });