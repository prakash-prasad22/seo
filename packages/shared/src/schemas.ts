import { z } from 'zod';
import { AVAILABILITY, RATE_UNITS, SUPPORTED_CURRENCIES, TICKET_CATEGORIES, PRIORITIES } from './enums';

const trimmed = (max: number) => z.string().trim().max(max);
export const emailSchema = z.string().trim().toLowerCase().email('Enter a valid email address').max(191);
export const phoneSchema = z
  .string()
  .trim()
  .regex(/^[+0-9 ()-]{7,20}$/, 'Enter a valid phone number')
  .optional()
  .or(z.literal(''));

export const passwordSchema = z
  .string()
  .min(10, 'Use at least 10 characters')
  .max(128)
  .regex(/[a-z]/, 'Include a lowercase letter')
  .regex(/[A-Z]/, 'Include an uppercase letter')
  .regex(/[0-9]/, 'Include a number');

const mustAccept = z.literal(true, { errorMap: () => ({ message: 'You must accept the terms' }) });

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required').max(128),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const registerClientSchema = z.object({
  fullName: trimmed(160).min(2, 'Enter your full name'),
  email: emailSchema,
  phone: phoneSchema,
  password: passwordSchema,
  companyName: trimmed(200).min(2, 'Enter your company name'),
  website: z.string().trim().url('Enter a full URL (https://...)').max(255).optional().or(z.literal('')),
  countryCode: z.string().length(2).default('IN'),
  acceptTerms: mustAccept,
});
export type RegisterClientInput = z.infer<typeof registerClientSchema>;

export const registerFreelancerSchema = z.object({
  fullName: trimmed(160).min(2, 'Enter your full name'),
  email: emailSchema,
  phone: phoneSchema,
  password: passwordSchema,
  country: trimmed(100).min(2, 'Country is required'),
  city: trimmed(100).optional().or(z.literal('')),
  headline: trimmed(200).optional().or(z.literal('')),
  skills: z.array(z.string().trim().min(1).max(100)).min(1, 'Add at least one skill').max(20),
  experienceYears: z.coerce.number().int().min(0).max(60),
  portfolioUrl: z.string().trim().url('Enter a full URL').max(500).optional().or(z.literal('')),
  availability: z.enum(AVAILABILITY),
  expectedRate: z.coerce.number().min(0).max(100000000).optional(),
  rateUnit: z.enum(RATE_UNITS).default('HOURLY'),
  currencyCode: z.enum(SUPPORTED_CURRENCIES).default('INR'),
  introduction: trimmed(3000).min(30, 'Tell us a bit more (30+ characters)'),
  acceptTerms: mustAccept,
});
export type RegisterFreelancerInput = z.infer<typeof registerFreelancerSchema>;

export const forgotPasswordSchema = z.object({ email: emailSchema });
export const resetPasswordSchema = z.object({ token: z.string().min(20).max(200), password: passwordSchema });
export const verifyEmailSchema = z.object({ token: z.string().min(20).max(200) });
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: passwordSchema,
});

export const contactFormSchema = z.object({
  fullName: trimmed(160).min(2, 'Enter your name'),
  email: emailSchema,
  phone: phoneSchema,
  company: trimmed(160).optional().or(z.literal('')),
  website: z.string().trim().max(255).optional().or(z.literal('')),
  serviceInterest: trimmed(160).optional().or(z.literal('')),
  budget: trimmed(60).optional().or(z.literal('')),
  message: trimmed(5000).min(10, 'Please describe your requirements (10+ characters)'),
  formKey: trimmed(50).default('contact'),
  landingPage: trimmed(500).optional(),
  utmSource: trimmed(100).optional(),
  utmMedium: trimmed(100).optional(),
  utmCampaign: trimmed(100).optional(),
  turnstileToken: z.string().max(2048).optional(),
  // honeypot: must stay empty
  companyWebsite2: z.string().max(0).optional().or(z.literal('')),
});
export type ContactFormInput = z.infer<typeof contactFormSchema>;

export const jobApplicationSchema = z.object({
  coverLetter: trimmed(5000).min(50, 'Write at least 50 characters'),
  proposedRate: z.coerce.number().min(0).max(100000000).optional(),
  currencyCode: z.enum(SUPPORTED_CURRENCIES).default('INR'),
  estimatedDays: z.coerce.number().int().min(1).max(365).optional(),
});
export type JobApplicationInput = z.infer<typeof jobApplicationSchema>;

export const ticketCreateSchema = z.object({
  subject: trimmed(200).min(4, 'Subject is too short'),
  category: z.enum(TICKET_CATEGORIES).default('GENERAL'),
  priority: z.enum(PRIORITIES).default('MEDIUM'),
  projectId: z.string().uuid().optional().or(z.literal('')),
  message: trimmed(5000).min(10, 'Describe the issue (10+ characters)'),
});
export type TicketCreateInput = z.infer<typeof ticketCreateSchema>;

export const messageSchema = z.object({
  body: trimmed(5000).min(1, 'Message cannot be empty'),
  isInternal: z.boolean().optional(),
});

export const submissionSchema = z.object({
  notes: trimmed(5000).min(5, 'Describe what you delivered'),
  deliverableUrl: z.string().trim().url().max(500).optional().or(z.literal('')),
  taskId: z.string().uuid().optional(),
  fileIds: z.array(z.string().uuid()).max(20).default([]),
});
export type SubmissionInput = z.infer<typeof submissionSchema>;

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(200).optional(),
  sort: z.string().trim().max(60).optional(),
  order: z.enum(['asc', 'desc']).default('desc'),
});
export type PaginationQuery = z.infer<typeof paginationSchema>;

export interface Paginated<T> {
  data: T[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
}

export interface ApiErrorBody {
  error: { code: string; message: string; details?: unknown };
  correlationId?: string;
}

export interface SessionUser {
  id: string; // publicId
  email: string;
  fullName: string;
  userType: 'STAFF' | 'CLIENT' | 'FREELANCER';
  status: string;
  emailVerified: boolean;
  avatarUrl: string | null;
  roles: string[];
  permissions: string[];
}
