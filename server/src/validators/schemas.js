import { z } from 'zod';

const urlSchema = z
  .string({ required_error: 'URL is required' })
  .trim()
  .url('URL must be a valid URL')
  .refine(
    (val) => {
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'URL must use http:// or https:// protocol' }
  );

export const createServiceSchema = z.object({
  name: z
    .string({ required_error: 'Service name is required' })
    .trim()
    .min(1, 'Service name cannot be empty')
    .max(120, 'Service name cannot exceed 120 characters'),
  url: urlSchema,
  environment: z
    .enum(['Production', 'Staging', 'Development'], {
      errorMap: () => ({ message: 'Environment must be Production, Staging, or Development' }),
    })
    .default('Production'),
  expectedStatus: z.coerce
    .number({ invalid_type_error: 'Expected status must be a number' })
    .int('Expected status must be an integer')
    .min(100, 'Expected status must be between 100 and 599')
    .max(599, 'Expected status must be between 100 and 599')
    .default(200),
  monitoringEnabled: z.boolean().default(true),
  checkIntervalMinutes: z.coerce
    .number({ invalid_type_error: 'Check interval must be a number' })
    .int('Check interval must be an integer')
    .min(1, 'Check interval must be at least 1 minute')
    .max(1440, 'Check interval cannot exceed 1440 minutes')
    .default(5),
  failureThreshold: z.coerce
    .number({ invalid_type_error: 'Failure threshold must be a number' })
    .int('Failure threshold must be an integer')
    .min(1, 'Failure threshold must be at least 1')
    .max(10, 'Failure threshold cannot exceed 10')
    .default(1),
});

export const updateServiceSchema = createServiceSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: 'At least one field must be provided for update' }
);

export const serviceQuerySchema = z.object({
  environment: z.enum(['Production', 'Staging', 'Development']).optional(),
  status: z.enum(['UP', 'DOWN', 'UNKNOWN']).optional(),
});

export const incidentQuerySchema = z.object({
  status: z.enum(['Investigating', 'Identified', 'Resolved']).optional(),
  severity: z.enum(['SEV-1', 'SEV-2', 'SEV-3']).optional(),
});

export const updateIncidentSchema = z.object({
  message: z
    .string({ required_error: 'Update message is required' })
    .trim()
    .min(1, 'Update message cannot be empty')
    .max(1000, 'Update message cannot exceed 1000 characters'),
  status: z
    .enum(['Investigating', 'Identified', 'Resolved'], {
      errorMap: () => ({ message: 'Status must be Investigating, Identified, or Resolved' }),
    })
    .optional(),
});
