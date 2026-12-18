import { api } from '@/api/client';
import type { SearchEngineDto } from '@/types';

export interface SearchEnginesResponse {
  items: SearchEngineDto[];
}

export interface SearchEngineInput {
  name: string;
  urlTemplate: string;
  icon?: string | null;
  isDefault?: boolean;
}

export function listSearchEngines(): Promise<SearchEnginesResponse> {
  return api.get('/search-engines');
}

export function createSearchEngine(input: SearchEngineInput): Promise<SearchEngineDto> {
  return api.post('/search-engines', input);
}

export function updateSearchEngine(
  id: string,
  input: Partial<SearchEngineInput>,
): Promise<SearchEngineDto> {
  return api.patch(`/search-engines/${id}`, input);
}

export function deleteSearchEngine(id: string): Promise<void> {
  return api.delete(`/search-engines/${id}`);
}
