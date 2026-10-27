export function extractGuestMetadata(row: Record<string, unknown> = {}): {
  linkedin_status: string;
  linkedin_touches: string[];
  pipeline_type: 'lead' | 'yt_sorting' | string;
  potential: 'good' | 'special_case' | 'bad' | string;
  client_status?: 'active' | 'onboarding' | 'pending_payment' | 'paused' | 'churned' | string;
  client_services?: {
    podcast?: number;
    long_form?: number;
    short_form?: number;
    thumbnails?: number;
  };
  client_projects?: import('@/types/portal').ClientProject[];
  client_reviews?: import('@/types/portal').ClientReviewItem[];
  client_files?: import('@/types/portal').ClientFileItem[];
  package_amount?: string;
  yt_classification?: import('@/types/crm').YtClassificationResult;
  raw_data?: Record<string, string>;
  mail_body?: string;
  cleanNotes: string;
} {
  let linkedin_status = typeof row.linkedin_status === 'string' ? row.linkedin_status : 'new';
  let linkedin_touches: string[] = Array.isArray(row.linkedin_touches) ? row.linkedin_touches : [];
  let pipeline_type = typeof row.pipeline_type === 'string' ? row.pipeline_type : 'lead';
  let potential = typeof row.potential === 'string' ? row.potential : 'unmapped';
  let client_status = typeof row.client_status === 'string' ? (row.client_status as 'active' | 'onboarding' | 'pending_payment' | 'paused' | 'churned') : undefined;
  let client_services = row.client_services && typeof row.client_services === 'object' ? (row.client_services as { podcast?: number; long_form?: number; short_form?: number; thumbnails?: number }) : undefined;
  let client_projects = Array.isArray(row.client_projects) ? (row.client_projects as import('@/types/portal').ClientProject[]) : undefined;
  let client_reviews = Array.isArray(row.client_reviews) ? (row.client_reviews as import('@/types/portal').ClientReviewItem[]) : undefined;
  let client_files = Array.isArray(row.client_files) ? (row.client_files as import('@/types/portal').ClientFileItem[]) : undefined;
  let package_amount = typeof row.package_amount === 'string' ? row.package_amount : undefined;
  let yt_classification = row.yt_classification && typeof row.yt_classification === 'object'
    ? (row.yt_classification as import('@/types/crm').YtClassificationResult)
    : undefined;
  let raw_data = row.raw_data && typeof row.raw_data === 'object' ? (row.raw_data as Record<string, string>) : undefined;
  let mail_body = typeof row.mail_body === 'string' ? row.mail_body : undefined;
  let cleanNotes = typeof row.notes === 'string' ? row.notes : '';

  if (cleanNotes) {
    if (cleanNotes.indexOf('<!--__GR_META__:') !== -1) {
      try {
        const startIdx = cleanNotes.indexOf('<!--__GR_META__:');
        const endIdx = cleanNotes.indexOf('-->', startIdx);
        if (startIdx !== -1 && endIdx !== -1) {
          const jsonStr = cleanNotes.substring(startIdx + 16, endIdx);
          const meta = JSON.parse(jsonStr);
          if (meta.linkedin_status && !row.linkedin_status) {
            linkedin_status = String(meta.linkedin_status);
          }
          if (Array.isArray(meta.linkedin_touches) && (!row.linkedin_touches || (Array.isArray(row.linkedin_touches) && row.linkedin_touches.length === 0))) {
            linkedin_touches = meta.linkedin_touches;
          }
          if (meta.pipeline_type && !row.pipeline_type) {
            pipeline_type = String(meta.pipeline_type);
          }
          if (meta.potential && !row.potential) {
            potential = String(meta.potential);
          }
          if (meta.client_status && !row.client_status) {
            client_status = meta.client_status;
          }
          if (meta.client_services && !row.client_services) {
            client_services = meta.client_services;
          }
          if (Array.isArray(meta.client_projects) && !row.client_projects) {
            client_projects = meta.client_projects;
          }
          if (Array.isArray(meta.client_reviews) && !row.client_reviews) {
            client_reviews = meta.client_reviews;
          }
          if (Array.isArray(meta.client_files) && !row.client_files) {
            client_files = meta.client_files;
          }
          if (meta.package_amount && !row.package_amount) {
            package_amount = String(meta.package_amount);
          }
          if (meta.yt_classification && !row.yt_classification) {
            yt_classification = meta.yt_classification;
          }
          if (meta.raw_data && !row.raw_data) {
            raw_data = meta.raw_data;
          }
          if (meta.mail_body && !row.mail_body) {
            mail_body = String(meta.mail_body);
          }
          cleanNotes = (cleanNotes.substring(0, startIdx) + cleanNotes.substring(endIdx + 3)).replace(/^\n+/, '');
        }
      } catch {
        // Fallback
      }
    } else if (cleanNotes.trim().startsWith('{') && cleanNotes.trim().endsWith('}')) {
      // Handles cases where raw JSON was saved directly into the notes field
      try {
        const meta = JSON.parse(cleanNotes.trim());
        if (meta && typeof meta === 'object') {
          if (meta.linkedin_status && !row.linkedin_status) {
            linkedin_status = String(meta.linkedin_status);
          }
          if (Array.isArray(meta.linkedin_touches) && (!row.linkedin_touches || (Array.isArray(row.linkedin_touches) && row.linkedin_touches.length === 0))) {
            linkedin_touches = meta.linkedin_touches;
          }
          if (meta.pipeline_type && !row.pipeline_type) {
            pipeline_type = String(meta.pipeline_type);
          }
          if (meta.potential && !row.potential) {
            potential = String(meta.potential);
          }
          if (meta.client_status && !row.client_status) {
            client_status = meta.client_status;
          }
          if (meta.client_services && !row.client_services) {
            client_services = meta.client_services;
          }
          if (Array.isArray(meta.client_projects) && !row.client_projects) {
            client_projects = meta.client_projects;
          }
          if (Array.isArray(meta.client_reviews) && !row.client_reviews) {
            client_reviews = meta.client_reviews;
          }
          if (Array.isArray(meta.client_files) && !row.client_files) {
            client_files = meta.client_files;
          }
          if (meta.package_amount && !row.package_amount) {
            package_amount = String(meta.package_amount);
          }
          if (meta.yt_classification && !row.yt_classification) {
            yt_classification = meta.yt_classification;
          }
          if (meta.raw_data && !row.raw_data) {
            raw_data = meta.raw_data;
          }
          if (meta.mail_body && !row.mail_body) {
            mail_body = String(meta.mail_body);
          }
          cleanNotes = typeof meta.notes === 'string' ? meta.notes : '';
        }
      } catch {
        // Fallback
      }
    }
  }

  return {
    linkedin_status,
    linkedin_touches,
    pipeline_type,
    potential,
    client_status,
    client_services,
    client_projects,
    client_reviews,
    client_files,
    package_amount,
    yt_classification,
    raw_data,
    mail_body,
    cleanNotes: sanitizeNotesDisplay(cleanNotes),
  };
}

/**
 * Strips any metadata comments or serialized raw JSON strings from notes for UI display.
 */
export function sanitizeNotesDisplay(notes?: string | null): string {
  if (!notes) return '';
  let str = String(notes).trim();
  if (!str) return '';

  // Strip <!--__GR_META__:...-->
  if (str.includes('<!--__GR_META__:')) {
    str = str.replace(/<!--__GR_META__:[\s\S]*?-->/g, '').trim();
  }

  // Strip raw JSON object containing metadata fields like "pipeline_type", "notes", etc.
  if (str.startsWith('{') && str.endsWith('}')) {
    try {
      const parsed = JSON.parse(str);
      if (parsed && typeof parsed === 'object') {
        str = typeof parsed.notes === 'string' ? parsed.notes.trim() : '';
      }
    } catch {
      // Keep as is if not valid JSON
    }
  }

  return str;
}

export function injectGuestMetadata(
  notes: string | undefined,
  currentLinkedinStatus: string | undefined,
  currentLinkedinTouches: string[] | undefined,
  currentPipelineType: string | undefined,
  currentPotential: string | undefined,
  currentRawData: Record<string, string> | undefined,
  currentYtClassification?: import('@/types/crm').YtClassificationResult,
  currentClientStatus?: string,
  currentClientServices?: { podcast?: number; long_form?: number; short_form?: number; thumbnails?: number },
  currentPackageAmount?: string,
  currentClientProjects?: import('@/types/portal').ClientProject[],
  currentClientReviews?: import('@/types/portal').ClientReviewItem[],
  currentMailBody?: string,
  currentClientFiles?: import('@/types/portal').ClientFileItem[]
): string {
  let baseNotes = notes || '';
  let meta: {
    linkedin_status?: string;
    linkedin_touches?: string[];
    pipeline_type?: string;
    potential?: string;
    client_status?: string;
    client_services?: { podcast?: number; long_form?: number; short_form?: number; thumbnails?: number };
    client_projects?: import('@/types/portal').ClientProject[];
    client_reviews?: import('@/types/portal').ClientReviewItem[];
    client_files?: import('@/types/portal').ClientFileItem[];
    package_amount?: string;
    yt_classification?: import('@/types/crm').YtClassificationResult;
    raw_data?: Record<string, string>;
    mail_body?: string;
  } = {};

  if (baseNotes.includes('<!--__GR_META__:')) {
    try {
      const match = baseNotes.match(/<!--__GR_META__:([\s\S]*?)-->/);
      if (match && match[1]) {
        meta = JSON.parse(match[1]);
        baseNotes = baseNotes.replace(/<!--__GR_META__:[\s\S]*?-->\n?/, '');
      }
    } catch {
      // Ignore
    }
  } else if (baseNotes.trim().startsWith('{') && baseNotes.trim().endsWith('}')) {
    try {
      const parsed = JSON.parse(baseNotes.trim());
      if (parsed && typeof parsed === 'object') {
        meta = { ...parsed };
        baseNotes = typeof parsed.notes === 'string' ? parsed.notes : '';
      }
    } catch {
      // Ignore
    }
  }

  if (currentLinkedinStatus !== undefined) {
    meta.linkedin_status = currentLinkedinStatus;
  }
  if (currentLinkedinTouches !== undefined) {
    meta.linkedin_touches = currentLinkedinTouches;
  }
  if (currentPipelineType !== undefined) {
    meta.pipeline_type = currentPipelineType;
  }
  if (currentPotential !== undefined) {
    meta.potential = currentPotential;
  }
  if (currentClientStatus !== undefined) {
    meta.client_status = currentClientStatus;
  }
  if (currentClientServices !== undefined) {
    meta.client_services = currentClientServices;
  }
  if (currentClientProjects !== undefined) {
    meta.client_projects = currentClientProjects;
  }
  if (currentClientReviews !== undefined) {
    meta.client_reviews = currentClientReviews;
  }
  if (currentClientFiles !== undefined) {
    meta.client_files = currentClientFiles;
  }
  if (currentPackageAmount !== undefined) {
    meta.package_amount = currentPackageAmount;
  }
  if (currentYtClassification !== undefined) {
    meta.yt_classification = currentYtClassification;
  }
  if (currentRawData !== undefined) {
    meta.raw_data = currentRawData;
  }
  if (currentMailBody !== undefined) {
    meta.mail_body = currentMailBody;
  }

  const metaString = `<!--__GR_META__:${JSON.stringify(meta)}-->\n`;
  return `${metaString}${baseNotes}`;
}

export function extractLeadSetMetadata(row: Record<string, unknown> = {}): {
  pipeline_type: 'lead' | 'yt_sorting' | string;
  cleanCreatorName: string;
  allowed_user_ids: string[];
} {
  let pipeline_type = typeof row.pipeline_type === 'string' ? row.pipeline_type : 'lead';
  let cleanCreatorName = typeof row.creator_name === 'string' ? row.creator_name : '';
  let allowed_user_ids: string[] = Array.isArray(row.allowed_user_ids)
    ? (row.allowed_user_ids as string[])
    : [];

  if (cleanCreatorName && cleanCreatorName.indexOf('<!--__GR_SET_META__:') !== -1) {
    try {
      const startIdx = cleanCreatorName.indexOf('<!--__GR_SET_META__:');
      const endIdx = cleanCreatorName.indexOf('-->', startIdx);
      if (startIdx !== -1 && endIdx !== -1) {
        const jsonStr = cleanCreatorName.substring(startIdx + 20, endIdx);
        const meta = JSON.parse(jsonStr);
        if (meta.pipeline_type && !row.pipeline_type) {
          pipeline_type = String(meta.pipeline_type);
        }
        if (Array.isArray(meta.allowed_user_ids) && allowed_user_ids.length === 0) {
          allowed_user_ids = meta.allowed_user_ids;
        }
        cleanCreatorName = (cleanCreatorName.substring(0, startIdx) + cleanCreatorName.substring(endIdx + 3)).trim();
      }
    } catch {
      // Fallback
    }
  }

  return { pipeline_type, cleanCreatorName, allowed_user_ids };
}

export function injectLeadSetMetadata(
  creatorName: string | undefined,
  currentPipelineType: string | undefined,
  allowedUserIds?: string[]
): string {
  let baseCreator = (creatorName || '').trim();
  let meta: { pipeline_type?: string; allowed_user_ids?: string[] } = {};

  if (baseCreator.indexOf('<!--__GR_SET_META__:') !== -1) {
    try {
      const startIdx = baseCreator.indexOf('<!--__GR_SET_META__:');
      const endIdx = baseCreator.indexOf('-->', startIdx);
      if (startIdx !== -1 && endIdx !== -1) {
        meta = JSON.parse(baseCreator.substring(startIdx + 20, endIdx));
        baseCreator = (baseCreator.substring(0, startIdx) + baseCreator.substring(endIdx + 3)).trim();
      }
    } catch {
      // Ignore
    }
  }

  if (currentPipelineType !== undefined) {
    meta.pipeline_type = currentPipelineType;
  }
  if (allowedUserIds !== undefined) {
    meta.allowed_user_ids = allowedUserIds;
  }

  const metaString = `<!--__GR_SET_META__:${JSON.stringify(meta)}-->`;
  return `${metaString} ${baseCreator}`.trim();
}
