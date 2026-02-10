import { z } from 'zod';

const RESERVED_SUBDOMAINS = [
  'www', 'admin', 'api', 'app', 'mail', 'ftp', 'localhost',
  'platform-admin', 'superadmin', 'support', 'help', 'docs',
  'blog', 'status', 'cdn', 'assets', 'static'
];

export const createOrganizationSchema = z.object({
  name: z.string()
    .min(2, 'Organization name must be at least 2 characters')
    .max(100, 'Organization name must be less than 100 characters')
    .trim(),
  
  subdomain: z.string()
    .min(3, 'Subdomain must be at least 3 characters')
    .max(63, 'Subdomain must be less than 63 characters')
    .regex(/^[a-z0-9-]+$/, 'Subdomain can only contain lowercase letters, numbers, and hyphens')
    .regex(/^[a-z0-9]/, 'Subdomain must start with a letter or number')
    .regex(/[a-z0-9]$/, 'Subdomain must end with a letter or number')
    .refine((val) => !RESERVED_SUBDOMAINS.includes(val), {
      message: 'This subdomain is reserved and cannot be used'
    })
    .transform((val) => val.toLowerCase()),
  
  ownerEmail: z.string()
    .email('Please enter a valid email address')
    .toLowerCase(),
  
  ownerPassword: z.string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number')
});

export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;

export const createJobSchema = z.object({
  title: z.string()
    .min(2, 'Job title must be at least 2 characters')
    .max(150, 'Job title must be less than 150 characters')
    .trim(),

  description: z.string()
    .max(10000, 'Description must be less than 10,000 characters')
    .optional()
    .or(z.literal('')),

  department: z.string()
    .max(100)
    .optional()
    .or(z.literal('')),

  location: z.string()
    .max(200)
    .optional()
    .or(z.literal('')),

  employment_type: z.enum(['full_time', 'part_time', 'contract', 'internship', 'freelance'])
    .default('full_time'),

  experience_level: z.enum(['entry', 'mid', 'senior', 'lead', 'executive'])
    .default('mid'),

  skills: z.string()
    .optional()
    .or(z.literal('')),

  salary_min: z.preprocess(
    (v) => (v === '' || v === undefined || v === null ? undefined : Number(v)),
    z.number().int().positive().optional()
  ),
  salary_max: z.preprocess(
    (v) => (v === '' || v === undefined || v === null ? undefined : Number(v)),
    z.number().int().positive().optional()
  ),
  salary_currency: z.string().default('USD'),
});

export type CreateJobInput = z.infer<typeof createJobSchema>;
