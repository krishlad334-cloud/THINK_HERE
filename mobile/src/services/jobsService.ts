import { JobApplication } from '@/types';
import { apiRequest } from './apiClient';

export async function getJobsState(): Promise<{
  savedJobIds: string[];
  applications: JobApplication[];
  applicantCounts: Record<string, number>;
}> {
  const res = await apiRequest<{
    savedJobIds?: string[];
    applications?: JobApplication[];
    applicantCounts?: Record<string, number>;
  }>('/jobs/state');

  return {
    savedJobIds: res.data?.savedJobIds || [],
    applications: res.data?.applications || [],
    applicantCounts: res.data?.applicantCounts || {},
  };
}

export async function toggleSavedJobOnServer(jobId: string) {
  const res = await apiRequest<{ isSaved?: boolean; savedJobIds?: string[] }>(
    `/jobs/${encodeURIComponent(jobId)}/save`,
    {
      method: 'POST',
      data: {},
    }
  );
  return {
    isSaved: Boolean(res.data?.isSaved),
    savedJobIds: res.data?.savedJobIds || [],
  };
}

export async function applyJobOnServer(jobId: string, payload: Record<string, any>) {
  const res = await apiRequest<{ application?: JobApplication; applicantsCount?: number }>(
    `/jobs/${encodeURIComponent(jobId)}/apply`,
    {
      method: 'POST',
      data: payload,
    }
  );
  return {
    application: res.data?.application || null,
    applicantsCount: res.data?.applicantsCount ?? null,
  };
}
