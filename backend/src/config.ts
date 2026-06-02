/**
 * Centralised, validated configuration. All values come from environment
 * variables — nothing sensitive is hardcoded. Fails fast at startup if a
 * required variable is missing so misconfiguration never reaches runtime.
 */

function required(name: string): string {
  const value = process.env[name];
  if (value === undefined || value === '') {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function optionalNumber(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const parsed = Number(raw);
  if (Number.isNaN(parsed)) {
    throw new Error(`Environment variable ${name} must be a number, got "${raw}"`);
  }
  return parsed;
}

export const config = {
  port: optionalNumber('BACKEND_PORT', 3000),
  db: {
    host: required('POSTGRES_HOST'),
    port: optionalNumber('POSTGRES_PORT', 5432),
    user: required('POSTGRES_USER'),
    password: required('POSTGRES_PASSWORD'),
    database: required('POSTGRES_DB'),
  },
  auth: {
    resellerToken: required('RESELLER_API_TOKEN'),
    adminToken: required('ADMIN_API_TOKEN'),
  },
} as const;
