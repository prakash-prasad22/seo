export const CONTENT_STATUSES = ['DRAFT', 'IN_REVIEW', 'PUBLISHED', 'UNPUBLISHED', 'ARCHIVED'] as const;
export const LEAD_STATUSES = ['NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL_SENT', 'NEGOTIATION', 'WON', 'LOST', 'SPAM'] as const;
export const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const;
export const CLIENT_STATUSES = ['PROSPECT', 'ACTIVE', 'ON_HOLD', 'INACTIVE', 'CHURNED'] as const;
export const PROJECT_STATUSES = ['PLANNING', 'IN_PROGRESS', 'CLIENT_REVIEW', 'ON_HOLD', 'COMPLETED', 'CANCELLED'] as const;
export const TASK_STATUSES = ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'REVISION_REQUESTED', 'DONE', 'CANCELLED'] as const;
export const MILESTONE_STATUSES = ['PENDING', 'IN_PROGRESS', 'COMPLETED'] as const;
export const REPORT_TYPES = ['SEO', 'KEYWORD', 'WEBSITE_AUDIT', 'ADS', 'SOCIAL_MEDIA', 'ANALYTICS', 'OTHER'] as const;
export const BILLING_PERIODS = ['ONE_TIME', 'MONTHLY', 'QUARTERLY', 'YEARLY', 'CUSTOM'] as const;
export const CLIENT_SERVICE_STATUSES = ['PENDING_CONFIRMATION', 'ACTIVE', 'PAUSED', 'CANCELLED', 'COMPLETED'] as const;
export const AVAILABILITY = ['FULL_TIME', 'PART_TIME', 'HOURLY', 'NOT_AVAILABLE'] as const;
export const RATE_UNITS = ['HOURLY', 'DAILY', 'PROJECT', 'MONTHLY'] as const;
export const SKILL_LEVELS = ['BEGINNER', 'INTERMEDIATE', 'EXPERT'] as const;
export const JOB_STATUSES = ['DRAFT', 'OPEN', 'CLOSED', 'FILLED', 'CANCELLED'] as const;
export const APPLICATION_STATUSES = ['SUBMITTED', 'UNDER_REVIEW', 'SHORTLISTED', 'REJECTED', 'SELECTED', 'WITHDRAWN'] as const;
export const ASSIGNMENT_STATUSES = ['ASSIGNED', 'IN_PROGRESS', 'SUBMITTED', 'REVISION_REQUESTED', 'COMPLETED', 'CANCELLED'] as const;
export const INVOICE_STATUSES = ['DRAFT', 'ISSUED', 'PARTIALLY_PAID', 'PAID', 'OVERDUE', 'VOID', 'PARTIALLY_REFUNDED', 'REFUNDED'] as const;
export const PAYOUT_STATUSES = ['PENDING', 'APPROVED', 'PAID', 'FAILED', 'CANCELLED'] as const;
export const PAYOUT_METHODS = ['BANK_TRANSFER', 'UPI', 'PAYPAL', 'WISE', 'OTHER'] as const;
export const TICKET_CATEGORIES = ['GENERAL', 'TECHNICAL', 'BILLING', 'PROJECT', 'ACCOUNT'] as const;
export const TICKET_STATUSES = ['OPEN', 'IN_PROGRESS', 'WAITING_ON_CUSTOMER', 'RESOLVED', 'CLOSED'] as const;
export const SUPPORTED_CURRENCIES = ['INR', 'USD', 'GBP', 'AED', 'EUR', 'AUD', 'CAD', 'SGD'] as const;
export const FILE_CATEGORIES = ['PROJECT_FILE', 'REPORT', 'SUBMISSION', 'AVATAR', 'RESUME', 'PORTFOLIO', 'MEDIA', 'INVOICE', 'TICKET_ATTACHMENT', 'OTHER'] as const;

export const JOB_CATEGORY_NAMES = [
  'SEO Executive', 'Technical SEO Specialist', 'Content Writer', 'Blog Writer', 'Social Media Manager',
  'Graphic Designer', 'Video Editor', 'WordPress Developer', 'React Developer', 'Google Ads Specialist',
  'Meta Ads Specialist', 'Data Entry Executive', 'Lead Generation Executive', 'Website Designer',
] as const;

export const humanize = (v: string) =>
  v.toLowerCase().replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
