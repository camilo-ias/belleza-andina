import { NotFound } from '@/shared/components/feedback/not-found';

/** Catch-all route ("*"): any URL that matches no other route. */
function NotFoundPage() {
  return <NotFound />;
}

export { NotFoundPage as Component };
