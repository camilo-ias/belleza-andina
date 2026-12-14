// Global styles first, so component styles (CSS Modules) come later in the cascade.
import '@/shared/styles/global.css';
// Before any module that parses with Zod (src/shared/config/env.ts parses at import time).
import '@/shared/config/zod';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '@/app/app';
import { installGlobalErrorHandlers } from '@/shared/lib/logger';

installGlobalErrorHandlers();

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Root element #root not found in index.html');

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
