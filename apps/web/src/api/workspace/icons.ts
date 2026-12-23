import { api } from '@/api/client';
import type { Paginated } from '@/types';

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

export function listIcons(
  params: { search?: string; page?: number; pageSize?: number } = {},
  signal?: AbortSignal,
): Promise<IconsResponse> {
  return api.get(
    '/icons',
    {
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 100,
      search: params.search || undefined,
    },
    signal,
  );
}

export function uploadIcon(file: File): Promise<IconAsset> {
  const formData = new FormData();
  formData.append('file', file);
  return api.post('/icons', formData);
}

export function deleteIcon(id: string): Promise<void> {
  return api.delete(`/icons/${id}`);
}
