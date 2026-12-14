import { useMutation } from '@tanstack/react-query';
import { http } from '@/shared/lib/http/http-client';
import type { LookupRequest, LookupResponse } from './advisor.types';

/** POST /asesoras/consultas. Answers 200 with the state of the person. */
export function lookupAdvisor(request: LookupRequest): Promise<LookupResponse> {
  return http.post<LookupResponse>('/asesoras/consultas', request, {
    envelope: false,
  });
}

/**
 * A mutation, not a query, on purpose: the request carries a document number. A query would
 * put it in the query key and keep the answer in the shared cache of a computer that several
 * leaders use. A mutation keeps neither once the component unmounts (gcTime 0).
 */
export function useLookupAdvisor() {
  return useMutation({ mutationFn: lookupAdvisor, gcTime: 0 });
}
