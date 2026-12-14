import { RouterProvider } from 'react-router/dom';
import './i18n';
import { Providers } from './providers';
import { router } from './router';

/** Application root: the providers around the router. */
export function App() {
  return (
    <Providers>
      <RouterProvider router={router} />
    </Providers>
  );
}
