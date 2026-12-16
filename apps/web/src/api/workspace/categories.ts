import { api } from '@workspace/api-client';
import type { CategoriesResponse } from '@/lib/types';

export interface CategoryMutationResult {
  id: string;
  name: string;
  color?: string | null;
  sortOrder: number;
}

export function listCategories(): Promise<CategoriesResponse> {
  return api.get('/categories');
}

export function createCategory(name: string): Promise<CategoryMutationResult> {
  return api.post('/categories', { name });
}

export function deleteCategory(id: string): Promise<void> {
  return api.delete(`/categories/${id}`);
}
