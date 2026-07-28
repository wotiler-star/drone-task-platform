import { z } from 'zod';

/**
 * 校验 schema（Web 表单与后端 DTO 共享同一份规则），
 * 保证前后端契约一致，并为未来 App 复用。
 */

export const locationSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const industrySchema = z.enum([
  'mapping',
  'inspection',
  'agriculture',
  'realestate',
  'cinema',
  'security',
  'logistics',
  'environment',
]);

export const createTaskSchema = z.object({
  title: z.string().min(4).max(80),
  description: z.string().min(10).max(2000),
  industry: industrySchema,
  city: z.string().min(1),
  region: z.string().min(1),
  country: z.string().min(1),
  location: locationSchema,
  deadline: z.string().datetime().optional(),
  budget: z.number().positive(),
  budgetType: z.enum(['fixed', 'hourly']),
  requiredDeliverables: z.array(z.string()).min(1),
  radiusMeters: z.number().positive().optional(),
  posterId: z.string().min(1),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;

export const createPilotSchema = z.object({
  name: z.string().min(2).max(40),
  city: z.string().min(1),
  region: z.string().min(1),
  country: z.string().min(1),
  location: locationSchema,
  industries: z.array(industrySchema).min(1),
  fleet: z.array(z.string()),
  hourlyRate: z.number().nonnegative(),
  bio: z.string().max(1000),
});

export type CreatePilotInput = z.infer<typeof createPilotSchema>;

export const reviewSchema = z.object({
  taskId: z.string().min(1),
  pilotId: z.string().min(1),
  authorName: z.string().min(1),
  rating: z.number().min(0).max(5),
  comment: z.string().min(1).max(1000),
});

export type ReviewInput = z.infer<typeof reviewSchema>;
