import { describe, it, expect } from 'vitest';
import { parseLeadFile } from './leadFileImporter';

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

  it('correctly maps and preserves Subject 1-3 and Email 1-5 columns during POC imports', async () => {
    const csvContent = `Name,Company,Email,Role,Subject 1,Subject 2,Subject 3,Email 1,Email 2,Email 3,Email 4,Email 5
Sarah Connor,Cyberdyne,sarah@cyberdyne.com,Director,Sub 1 Intro,Sub 2 Follow,Sub 3 Touch,Body 1,Body 2,Body 3,Body 4,Body 5`;

    const file = new File([csvContent], 'pocs_with_emails.csv', { type: 'text/csv' });
    const result = await parseLeadFile(file, {
      pipelineType: 'lead',
      isPocImport: true,
    });

    expect(result.leads).toHaveLength(1);
    const lead = result.leads[0];
    expect(lead.email).toBe('sarah@cyberdyne.com');
    expect(lead.raw_data?.['Subject 1']).toBe('Sub 1 Intro');
    expect(lead.raw_data?.['Subject 2']).toBe('Sub 2 Follow');
    expect(lead.raw_data?.['Subject 3']).toBe('Sub 3 Touch');
    expect(lead.raw_data?.['Email 1']).toBe('Body 1');
    expect(lead.raw_data?.['Email 2']).toBe('Body 2');
    expect(lead.raw_data?.['Email 3']).toBe('Body 3');
    expect(lead.raw_data?.['Email 4']).toBe('Body 4');
    expect(lead.raw_data?.['Email 5']).toBe('Body 5');
  });
});
