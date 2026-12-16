import { api } from '@workspace/api-client';
import type { Paginated } from '@/lib/types';

export interface JobExecution {
  id: string;
  jobName: string;
  status: 'PENDING' | 'RUNNING' | 'SUCCESS' | 'FAILURE';
  startedAt: string;
  finishedAt: string | null;
  errorSummary: string | null;
  resultSummary: string | null;
  createdAt: string;
}

export interface JobDefinition {
  id: string;
  name: string;
  description: string;
  trigger: string;
  lastExecution: JobExecution | null;
}

export interface JobsResponse {
  definitions: JobDefinition[];
  items: JobExecution[];
  pagination: Paginated<JobExecution>['pagination'];
}

export function listJobs(params: { page: number; pageSize: number }): Promise<JobsResponse> {
  return api.get('/jobs', params);
}

export function runJob(id: string): Promise<{ resultSummary: string }> {
  return api.post(`/jobs/${id}/run`);
}
