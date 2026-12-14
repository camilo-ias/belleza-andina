import { z } from 'zod';

const EnvSchema = z.object({
  VITE_API_BASE_URL: z
    .string()
    .refine((value) => value.startsWith('/') || /^https?:\/\//.test(value), {
      message: 'Must be a path such as /api or an absolute http(s) URL',
    })
    .default('/api'),
});

/**
 * Validates the raw Vite environment. Exported for tests: the app uses `env`.
 * Throws with a readable report when a variable is invalid, so misconfiguration fails at startup.
 */
export function parseEnv(source: unknown) {
  const result = EnvSchema.safeParse(source);
  if (!result.success) {
    throw new Error(
      `Invalid environment configuration:\n${z.prettifyError(result.error)}`,
    );
  }
  return {
    /** Base URL of the API as seen by the browser, without a trailing slash (default "/api"). */
    apiBaseUrl: result.data.VITE_API_BASE_URL.replace(/\/+$/, ''),
  };
}

/**
 * Validated configuration. This is the only module that reads `import.meta.env`.
 * Remember that every VITE_* variable ends up in the bundle: never put secrets in them.
 */
export const env = {
  ...parseEnv(import.meta.env),
  isDev: import.meta.env.DEV,
};
