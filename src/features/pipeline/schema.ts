import { z } from 'zod';

export const LeadSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1, 'Lead / Contact name is required'),
  company: z.string().optional(),
  website: z.string().optional(),
  youtube: z.string().optional(),
  linkedin: z.string().optional(),
  email: z.string().optional(),
  episode: z.string().optional(),
  episode_link: z.string().optional(),
  confidence: z.enum(['High', 'Medium', 'Low']).optional(),
  icp_tier: z.string().optional(),
  outreach_channel: z.string().optional(),
  role: z.string().optional(),
  status: z.string().optional(),
  linkedin_status: z.string().optional(),
  potential: z.enum(['unmapped', 'good', 'special_case', 'bad']).optional(),
  touches: z.array(z.string()).optional(),
  linkedin_touches: z.array(z.string()).optional(),
  notes: z.string().optional(),
  mail_body: z.string().optional(),
  set_id: z.string().nullable().optional(),
  set_name: z.string().optional(),
  set_number: z.number().nullable().optional(),
  raw_data: z.record(z.string(), z.string()).optional(),
});

export type LeadFormValues = z.input<typeof LeadSchema>;

export const LeadSetSchema = z.object({
  id: z.string().optional(),
  set_name: z.string().min(1, 'Set name is required'),
  creator_name: z.string().optional(),
  pipeline_type: z.enum(['lead', 'yt_sorting', 'client_lead']).optional(),
});

export type LeadSetFormValues = z.input<typeof LeadSetSchema>;
