import 'dotenv/config';
import { z } from 'zod';

const configSchema = z.object({
  DATABASE_URL: z.string().url(),
  WEB_ORIGIN: z.string().url().default('http://localhost:5173'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  AWS_ENDPOINT_URL_S3: z.string().url().optional(),
  AWS_REGION: z.string().optional(),
  AWS_ACCESS_KEY_ID: z.string().optional(),
  AWS_SECRET_ACCESS_KEY: z.string().optional(),
  NEON_STORAGE_BUCKET: z.string().optional(),
}).superRefine((value, context) => {
  const storageValues = [
    value.AWS_ENDPOINT_URL_S3,
    value.AWS_REGION,
    value.AWS_ACCESS_KEY_ID,
    value.AWS_SECRET_ACCESS_KEY,
    value.NEON_STORAGE_BUCKET,
  ];
  if (storageValues.some(Boolean) && storageValues.some(item => !item)) {
    context.addIssue({ code: 'custom', message: 'Set all Neon Object Storage settings to enable private photo sync.' });
  }
});

const parsedConfig = configSchema.safeParse(process.env);

if (!parsedConfig.success) {
  const problems = parsedConfig.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
  throw new Error(`Server configuration is invalid:\n${problems.join('\n')}`);
}

const {
  AWS_ENDPOINT_URL_S3,
  AWS_REGION,
  AWS_ACCESS_KEY_ID,
  AWS_SECRET_ACCESS_KEY,
  NEON_STORAGE_BUCKET,
} = parsedConfig.data;
const objectStorage = AWS_ENDPOINT_URL_S3 && AWS_REGION && AWS_ACCESS_KEY_ID &&
  AWS_SECRET_ACCESS_KEY && NEON_STORAGE_BUCKET
  ? {
    endpoint: AWS_ENDPOINT_URL_S3,
    region: AWS_REGION,
    accessKeyId: AWS_ACCESS_KEY_ID,
    secretAccessKey: AWS_SECRET_ACCESS_KEY,
    bucketName: NEON_STORAGE_BUCKET,
  }
  : undefined;

export const config = {
  databaseUrl: parsedConfig.data.DATABASE_URL,
  webOrigin: parsedConfig.data.WEB_ORIGIN,
  port: parsedConfig.data.PORT,
  isProduction: parsedConfig.data.NODE_ENV === 'production' || process.env.VERCEL === '1',
  objectStorage,
};
