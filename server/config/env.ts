import { z } from 'zod';
import crypto from 'crypto';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().optional(),
  JWT_SECRET: z.string().min(16).optional(),
  JWT_EXPIRES_IN: z.string().default('8h'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  FORECAST_JOB_INTERVAL_MS: z.coerce.number().int().positive().default(300000),
});

const parsed = envSchema.parse(process.env);

// Use explicit JWT_SECRET from environment when provided; otherwise generate a secure per-process fallback
if (!parsed.JWT_SECRET && parsed.NODE_ENV === 'production') {
  console.warn(
    'WARNING: JWT_SECRET not set in environment; using ephemeral per-process secret.'
  );
}
const ephemeralDevSecret =
  parsed.JWT_SECRET ?? crypto.randomBytes(32).toString('hex');

export const env = {
  ...parsed,
  JWT_SECRET: ephemeralDevSecret,
};
