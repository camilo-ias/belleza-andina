import z from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  CORS_ORIGIN: z.string().min(1),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
  DB_HOST: z.string().min(1),
  DB_PORT: z.coerce.number().int().positive().default(5432),
  DB_USERNAME: z.string().min(1),
  DB_PASSWORD: z.string().min(1),
  DB_NAME: z.string().min(1),
  // Advisors: AES-256-GCM key (32 bytes, base64) for document and account numbers.
  ADVISOR_ENCRYPTION_KEY: z
    .string()
    .refine((value) => Buffer.from(value, 'base64').length === 32, {
      message: 'must be 32 bytes encoded in base64',
    }),
  // Advisors: secret mixed into the document hash used to look advisors up.
  ADVISOR_DOCUMENT_PEPPER: z.string().min(16),
  // Advisors: campaign configured as the current one, YYYY-CC (CC from 01 to 18).
  CURRENT_CAMPAIGN: z.string().regex(/^\d{4}-(0[1-9]|1[0-8])$/),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  return envSchema.parse(config);
}
