import { describe, it, expect } from 'vitest';
import { LeadSchema, LeadSetSchema } from '@/features/pipeline/schema';

describe('Pipeline Schemas', () => {
  it('validates a valid lead object successfully', () => {
    const validLead = {
      name: 'Jane Smith',
      company: 'Acme Corp',
      email: 'jane@acme.com',
      icp_tier: 'ground-zero',
      potential: 'good',
    };

    const parsed = LeadSchema.safeParse(validLead);
    expect(parsed.success).toBe(true);
  });

  it('rejects an empty lead name', () => {
    const invalidLead = {
      name: '',
      email: 'jane@acme.com',
    };

    const parsed = LeadSchema.safeParse(invalidLead);
    expect(parsed.success).toBe(false);
  });

  it('validates a lead set schema', () => {
    const validSet = {
      set_name: 'Q1 Outreach List',
      pipeline_type: 'lead',
    };

    const parsed = LeadSetSchema.safeParse(validSet);
    expect(parsed.success).toBe(true);
  });
});
