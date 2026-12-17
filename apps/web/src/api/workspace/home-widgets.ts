import { api } from '@/api/client';
import type { HomeWidgetItem, HomeWidgetType } from '@/types';

export interface HomeWidgetInput {
  type?: HomeWidgetType;
  title?: string;
  config?: Record<string, unknown>;
  enabled?: boolean;
  sortOrder?: number;
}

export interface HomeWidgetsResponse {
  items: HomeWidgetItem[];
}

export function listHomeWidgets(): Promise<HomeWidgetsResponse> {
  return api.get('/home-widgets');
}

export function createHomeWidget(input: HomeWidgetInput): Promise<HomeWidgetItem> {
  return api.post('/home-widgets', input);
}

export function updateHomeWidget(id: string, input: HomeWidgetInput): Promise<HomeWidgetItem> {
  return api.patch(`/home-widgets/${id}`, input);
}

export function deleteHomeWidget(id: string): Promise<void> {
  return api.delete(`/home-widgets/${id}`);
}
