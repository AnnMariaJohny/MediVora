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

// In production, JWT_SECRET must be explicitly provided via environment variables.
// In development/test, generate an ephemeral per-process secret if not configured.
const ephemeralDevSecret =
  parsed.JWT_SECRET ??
  (parsed.NODE_ENV === 'production'
    ? (() => {
        throw new Error('JWT_SECRET environment variable is required in production.');
      })()
    : crypto.randomBytes(32).toString('hex'));

export const env = {
  ...parsed,
  JWT_SECRET: ephemeralDevSecret,
};
