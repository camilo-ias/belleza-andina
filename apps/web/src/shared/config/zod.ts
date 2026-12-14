import { z } from 'zod';

// The production Content-Security-Policy (security-headers.conf) forbids eval. To parse objects
// faster, Zod probes once with `new Function`; when the CSP blocks it Zod still works, but the
// browser reports a CSP violation. `jitless` skips the probe and that optimization.
// Imported first in src/main.tsx, before any schema is parsed.
z.config({ jitless: true });
