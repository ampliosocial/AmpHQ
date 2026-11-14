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

describe('Sorting library import: classification columns', () => {
  const csv = `company_name,youtube,Tier,Verdict,Subscribers,Total Videos,Long Videos,Shorts,Upload Rhythm,Days Since Last Upload,Uploads Last 30d,Median Minutes,Sample Titles
Alpha Show,https://youtube.com/@alpha,Tier A Podcast,podcast,"12,300",240,18,2,weekly,3,4,48.5,Ep 1 || Ep 2
Beta Co,https://youtube.com/@beta,C,,1.2K,35,1,30,sporadic,90,0,6,
Gamma,https://youtube.com/@gamma,,,,,,,,,,,`;

  it('captures the tier, counts and rhythm from the sheet', async () => {
    const result = await parseLeadFile(new File([csv], 'sorted.csv', { type: 'text/csv' }), 'yt_sorting');
    expect(result.leads).toHaveLength(3);
    const alpha = result.leads[0].yt_classification!;
    expect(alpha).toMatchObject({
      tier: 'A', verdict: 'podcast', subscribers: 12300, videoCount: 240, longVideoCount: 18, shortVideoCount: 2,
      uploadRhythm: 'weekly', daysSinceLastUpload: 3, uploadsLast30d: 4, medianMinutes: 48.5, sampleTitles: 'Ep 1 || Ep 2',
    });
    const beta = result.leads[1].yt_classification!;
    expect(beta).toMatchObject({ tier: 'C', verdict: 'other', subscribers: 1200, longVideoCount: 1, shortVideoCount: 30 });
  });

  it('leaves a row unclassified when the sheet has nothing for it, and keeps every column in raw_data', async () => {
    const result = await parseLeadFile(new File([csv], 'sorted.csv', { type: 'text/csv' }), 'yt_sorting');
    expect(result.leads[2].yt_classification).toBeUndefined();
    expect(result.leads[0].raw_data?.Tier).toBe('Tier A Podcast');
    expect(result.leads[0].raw_data?.Subscribers).toBe('12,300');
  });

  it('works without any classification columns', async () => {
    const plain = 'company_name,youtube\nDelta,https://youtube.com/@delta';
    const result = await parseLeadFile(new File([plain], 'plain.csv', { type: 'text/csv' }), 'yt_sorting');
    expect(result.leads[0].yt_classification).toBeUndefined();
  });
});
