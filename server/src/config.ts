import 'dotenv/config';
import { z } from 'zod';

const configSchema = z.object({
  DATABASE_URL: z.string().url(),
  WEB_ORIGIN: z.string().url().default('http://localhost:5173'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
});

const parsedConfig = configSchema.safeParse(process.env);

if (!parsedConfig.success) {
  const problems = parsedConfig.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
  throw new Error(`Server configuration is invalid:\n${problems.join('\n')}`);
}

export const config = {
  databaseUrl: parsedConfig.data.DATABASE_URL,
  webOrigin: parsedConfig.data.WEB_ORIGIN,
  port: parsedConfig.data.PORT,
  isProduction: parsedConfig.data.NODE_ENV === 'production',
};
