import { z } from 'zod';

export const phoneSchema = z.string().max(48)
  .transform(value => value.replace(/[\s().-]/g, '').replace(/^00/, '+'))
  .pipe(z.string().regex(/^\+[1-9]\d{6,14}$/, 'Include the country code, for example +91 98765 43210.'));
