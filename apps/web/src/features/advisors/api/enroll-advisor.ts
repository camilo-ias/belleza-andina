import { useMutation } from '@tanstack/react-query';
import { http } from '@/shared/lib/http/http-client';
import type { EnrollRequest, EnrollResponse } from './advisor.types';

/**
 * Longer than the default: at the closing of a campaign the old app took up to 9 s. No
 * automatic retry anywhere (see the QueryClient defaults): a blind retry of a slow request is
 * what created two codes for one person.
 */
const ENROLL_TIMEOUT_MS = 30_000;

/** POST /asesoras. 201 with the assigned code. */
export function enrollAdvisor(request: EnrollRequest): Promise<EnrollResponse> {
  return http.post<EnrollResponse>('/asesoras', request, {
    envelope: false,
    timeoutMs: ENROLL_TIMEOUT_MS,
  });
}

/** See useLookupAdvisor for why this is a mutation with gcTime 0. */
export function useEnrollAdvisor() {
  return useMutation({ mutationFn: enrollAdvisor, gcTime: 0, retry: false });
}
