import { describe, it, expect } from 'vitest';
import { parseLeadFile, parseCsvText } from './leadFileImporter';

describe('leadFileImporter', () => {
  it('correctly maps lead_job_title to role in POC import mode', async () => {
    const csvContent = `lead_name,company_name,lead_email,lead_job_title,lead_linkedin
Jane Doe,Acme Corp,jane@acme.com,VP of Growth,https://linkedin.com/in/janedoe`;

    const file = new File([csvContent], 'pocs.csv', { type: 'text/csv' });
    const result = await parseLeadFile(file, {
      pipelineType: 'lead',
      isPocImport: true,
    });

    expect(result.leads).toHaveLength(1);
    const lead = result.leads[0];
    expect(lead.name).toBe('Jane Doe');
    expect(lead.company).toBe('Acme Corp');
    expect(lead.email).toBe('jane@acme.com');
    expect(lead.role).toBe('VP of Growth');
    expect(lead.linkedin).toBe('https://linkedin.com/in/janedoe');
  });

  it('correctly maps various designation headers including lead_job_title with mixed case/spaces', async () => {
    const csvContent = `Name,Company,Email,Lead Job Title
Alex Smith,Tech Co,alex@tech.co,Head of Marketing`;

    const file = new File([csvContent], 'pocs_custom.csv', { type: 'text/csv' });
    const result = await parseLeadFile(file, {
      pipelineType: 'lead',
      isPocImport: true,
    });

    expect(result.leads).toHaveLength(1);
    expect(result.leads[0].role).toBe('Head of Marketing');
  });
});
