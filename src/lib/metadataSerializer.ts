export function extractGuestMetadata(row: Record<string, unknown> = {}): {
  linkedin_status: string;
  linkedin_touches: string[];
  pipeline_type: 'lead' | 'yt_sorting' | string;
  potential: 'good' | 'special_case' | 'bad' | string;
  yt_classification?: import('@/types/crm').YtClassificationResult;
  raw_data?: Record<string, string>;
  cleanNotes: string;
} {
  let linkedin_status = typeof row.linkedin_status === 'string' ? row.linkedin_status : 'new';
  let linkedin_touches: string[] = Array.isArray(row.linkedin_touches) ? row.linkedin_touches : [];
  let pipeline_type = typeof row.pipeline_type === 'string' ? row.pipeline_type : 'lead';
  let potential = typeof row.potential === 'string' ? row.potential : 'unmapped';
  let yt_classification = row.yt_classification && typeof row.yt_classification === 'object'
    ? (row.yt_classification as import('@/types/crm').YtClassificationResult)
    : undefined;
  let raw_data = row.raw_data && typeof row.raw_data === 'object' ? (row.raw_data as Record<string, string>) : undefined;
  let cleanNotes = typeof row.notes === 'string' ? row.notes : '';

  if (cleanNotes && cleanNotes.indexOf('<!--__GR_META__:') !== -1) {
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
        if (meta.yt_classification && !row.yt_classification) {
          yt_classification = meta.yt_classification;
        }
        if (meta.raw_data && !row.raw_data) {
          raw_data = meta.raw_data;
        }
        cleanNotes = (cleanNotes.substring(0, startIdx) + cleanNotes.substring(endIdx + 3)).replace(/^\n+/, '');
      }
    } catch {
      // Fallback
    }
  }

  return { linkedin_status, linkedin_touches, pipeline_type, potential, yt_classification, raw_data, cleanNotes };
}

export function injectGuestMetadata(
  notes: string | undefined,
  currentLinkedinStatus: string | undefined,
  currentLinkedinTouches: string[] | undefined,
  currentPipelineType: string | undefined,
  currentPotential: string | undefined,
  currentRawData: Record<string, string> | undefined,
  currentYtClassification?: import('@/types/crm').YtClassificationResult
): string {
  let baseNotes = notes || '';
  let meta: {
    linkedin_status?: string;
    linkedin_touches?: string[];
    pipeline_type?: string;
    potential?: string;
    yt_classification?: import('@/types/crm').YtClassificationResult;
    raw_data?: Record<string, string>;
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
  if (currentYtClassification !== undefined) {
    meta.yt_classification = currentYtClassification;
  }
  if (currentRawData !== undefined) {
    meta.raw_data = currentRawData;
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
