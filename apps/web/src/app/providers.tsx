import { QueryClientProvider } from '@tanstack/react-query';
// import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import type { ReactNode } from 'react';
import { queryClient } from './query-client';

/** App-wide providers. i18n needs none: it is initialized when src/app/i18n.ts is imported. */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      {children}
      {/* Development only: the package renders nothing in production builds. */}
      {/* <ReactQueryDevtools /> */}
    </QueryClientProvider>
  );
}
