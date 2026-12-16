import { api } from '@workspace/api-client';
import type { Paginated } from '@/lib/types';

export interface IconAsset {
  id: string;
  originalName: string;
  mimeType: string;
  size: number;
  width: number | null;
  height: number | null;
  createdAt: string;
  url: string;
}

export interface IconsResponse extends Paginated<IconAsset> {
  limits: { maxBytes: number; allowedMimeTypes: string[] };
  notice: string;
}

export function listIcons(params: { search?: string } = {}): Promise<IconsResponse> {
  return api.get('/icons', {
    page: 1,
    pageSize: 100,
    search: params.search || undefined,
  });
}

export function uploadIcon(file: File): Promise<IconAsset> {
  const formData = new FormData();
  formData.append('file', file);
  return api.post('/icons', formData);
}

export function deleteIcon(id: string): Promise<void> {
  return api.delete(`/icons/${id}`);
}
