/**
 * ICP qualification engine: deterministic, rule-based scoring of a YouTube channel out of 100.
 * Pure and independent of the YouTube client, so it can be tested and re-run when settings change.
 *
 * It only claims what the public data shows. Founder, company and location are "Likely" at best
 * (never "Verified" from YouTube alone), and video production quality is always "not verified".
 */

export interface ChannelFacts {
  title: string | null;
  description: string | null;
  keywords: string | null;
  subscriberCount: number | null;
  videoCount: number | null;
  viewCount: number | null;
  publishedAt: string | null;
  declaredCountry: string | null;
  website: string | null;
  recentVideos: { title: string; published_at: string | null }[];
  /** Themes learned from the seed playlists (see seedThemes.ts). */
  seedThemes?: string[];
  /** Channels above this many subscribers are far bigger than the seeds (media brands, celebrities). */
  maxSubscribers?: number | null;
}

export type CriterionKey = 'business' | 'industry' | 'activity' | 'opportunity' | 'maturity' | 'geography';

export interface IcpSettings {
  weights: Record<CriterionKey, number>;
  thresholds: { high: number; potential: number; review: number };
  industries: { name: string; keywords: string[] }[];
  excludedKeywords: string[];
  targetCountries: string[];
}

export const DEFAULT_ICP_SETTINGS: IcpSettings = {
  weights: { business: 25, industry: 20, activity: 15, opportunity: 20, maturity: 10, geography: 10 },
  thresholds: { high: 80, potential: 65, review: 45 },
  industries: [
    { name: 'SaaS / Software', keywords: ['saas', 'software', 'crm', 'platform', 'app', 'api', 'cloud', 'b2b software', 'tech startup'] },
    {
      name: 'Marketing / Agency',
      keywords: ['marketing agency', 'agency', 'marketing', 'branding', 'seo', 'content marketing', 'advertising', 'ppc', 'lead generation', 'social media marketing'],
    },
    { name: 'Recruitment / Staffing', keywords: ['recruitment', 'recruiting', 'recruiter', 'staffing', 'hiring', 'talent acquisition'] },
    { name: 'Sales / B2B', keywords: ['b2b', 'sales', 'closing', 'prospecting', 'cold calling', 'sdr', 'account executive', 'revenue', 'pipeline'] },
    {
      name: 'Consulting / Professional services',
      keywords: ['consulting', 'consultant', 'consultancy', 'advisory', 'accounting', 'cpa', 'law firm', 'legal', 'financial advisor', 'wealth management', 'business coach'],
    },
    { name: 'Startup / Founder-led', keywords: ['founder', 'startup', 'entrepreneur', 'ceo', 'business owner', 'small business'] },
  ],
  excludedKeywords: [
    'vlog', 'travel vlog', 'makeup', 'beauty', 'gaming', 'gameplay', 'minecraft', 'fortnite', 'roblox', 'prank', 'asmr',
    'mukbang', 'lyrics', 'music video', 'reaction', 'unboxing', 'haul', 'kids', 'cartoon', 'nursery', 'anime', 'meme',
  ],
  targetCountries: ['US', 'GB'],
};

export type Status = 'Verified' | 'Likely' | 'Unverified' | 'Not Found';

export interface CriterionResult {
  key: CriterionKey;
  label: string;
  score: number;
  max: number;
  evidence: string[];
}

export interface IcpResult {
  score: number;
  category: 'high' | 'potential' | 'review' | 'rejected';
  breakdown: CriterionResult[];
  company: { name: string | null; website: string | null; status: Status };
  founder: { name: string | null; title: string | null; status: Status; evidence: string | null };
  industry: string;
  country: { value: string | null; status: 'Likely' | 'Unknown' };
  productionOpportunity: string;
  missing: string[];
  rejectionReasons: string[];
}

const LABELS: Record<CriterionKey, string> = {
  business: 'Business and decision-maker',
  industry: 'Industry and company relevance',
  activity: 'Content activity and consistency',
  opportunity: 'Video production opportunity',
  maturity: 'Business maturity',
  geography: 'Geographic fit (US/UK)',
};

/** Each criterion is scored on these internal scales, then scaled to its weight. */
const RAW_MAX: Record<CriterionKey, number> = { business: 25, industry: 20, activity: 15, opportunity: 20, maturity: 10, geography: 10 };

const BUSINESS_WORDS =
  /\b(inc\.?|llc|ltd|limited|gmbh|agency|company|firm|consultancy|our clients|clients|services|solutions|we help|book a (?:call|demo)|free (?:trial|consultation)|pricing)\b/gi;
const OFFERING_WORDS = /\b(book a (?:call|demo)|services|pricing|clients|demo|consultation|free trial|case stud(?:y|ies))\b/i;
const DECISION_MAKER_WORD = /\b(co-?founder|founder|ceo|owner|managing director|president)\b/i;
/** Channels that only repost other people's content. */
const CLIP_CHANNEL = /\b(clipping|clips? (?:channel|page)|fan (?:page|account|channel|clips?)|compilations?|unofficial|re-?uploads?|just clipping)\b/i;
const LONG_FORM = /\b(podcast|episode|ep\.?\s*#?\d+|interview|webinar|masterclass)\b/i;

const TITLE = "(Co-?[Ff]ounder|[Cc]ofounder|[Ff]ounder|CEO|[Cc]hief [Ee]xecutive [Oo]fficer|[Oo]wner|[Mm]anaging [Dd]irector|[Pp]resident|[Mm]anaging [Pp]artner)";
const NAME = '([A-Z][a-z]+(?: [A-Z][a-z]+){1,2})';
const FOUNDER_PATTERNS = [
  new RegExp(`(?:I'm|I am|[Mm]y name is|[Hh]osted by|[Pp]resented by|[Hh]ost)\\s+${NAME},?\\s+(?:the |a |our )?${TITLE}\\b`),
  new RegExp(`${NAME},\\s+(?:the |our )?${TITLE}\\s+(?:of|at|&)\\b`),
];

const US_UK_PLACES =
  /\b(united states|usa|u\.s\.|united kingdom|england|scotland|wales|london|manchester|new york|nyc|los angeles|san francisco|chicago|austin|texas|california|florida|boston|seattle|denver|atlanta|miami|dallas|houston)\b/i;

function normaliseTitle(t: string): string {
  const l = t.toLowerCase().replace(/\s+/g, ' ');
  if (/co-?founder|cofounder/.test(l)) return 'Co-Founder';
  if (l === 'founder') return 'Founder';
  if (l === 'ceo' || l === 'chief executive officer') return 'CEO';
  return l.replace(/\b\w/g, (c) => c.toUpperCase());
}

const keywordHit = (text: string, kw: string) => new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(text);
const daysBetween = (a: Date, b: Date) => Math.floor((a.getTime() - b.getTime()) / 86_400_000);
const fmt = (n: number) => n.toLocaleString('en-US');

export function scoreChannel(c: ChannelFacts, settings: IcpSettings = DEFAULT_ICP_SETTINGS, now: Date = new Date()): IcpResult {
  const description = c.description || '';
  const videoTitles = c.recentVideos.map((v) => v.title).join(' . ');
  const allText = [c.title, description, c.keywords, videoTitles].filter(Boolean).join(' . ');
  const evidence: Record<CriterionKey, string[]> = { business: [], industry: [], activity: [], opportunity: [], maturity: [], geography: [] };
  const raw: Record<CriterionKey, number> = { business: 0, industry: 0, activity: 0, opportunity: 0, maturity: 0, geography: 0 };
  const missing: string[] = [];
  const rejectionReasons: string[] = [];

  /* A. Business and decision-maker */
  if (c.website) {
    raw.business += 10;
    evidence.business.push(`Company website in the channel description: ${c.website}`);
  } else {
    missing.push('Company website');
  }
  const businessWords = [...new Set((description.match(BUSINESS_WORDS) || []).map((w) => w.toLowerCase()))];
  if (businessWords.length > 0) {
    raw.business += 5;
    evidence.business.push(`Business language in the description: ${businessWords.slice(0, 4).join(', ')}`);
  }
  let founder: IcpResult['founder'] = { name: null, title: null, status: 'Not Found', evidence: null };
  for (const pattern of FOUNDER_PATTERNS) {
    const m = description.match(pattern);
    if (m) {
      founder = { name: m[1], title: normaliseTitle(m[2]), status: 'Likely', evidence: `Channel description: "${m[0].trim()}"` };
      break;
    }
  }
  if (founder.name) {
    raw.business += 10;
    evidence.business.push(`Decision-maker named: ${founder.name} (${founder.title}), from the channel description`);
  } else {
    missing.push('Founder or decision-maker name');
    if (DECISION_MAKER_WORD.test(description)) {
      raw.business += 4;
      evidence.business.push('A founder or CEO is mentioned, but no name could be read');
    }
  }
  const company: IcpResult['company'] = {
    name: c.title,
    website: c.website,
    status: c.website ? (businessWords.length > 0 ? 'Likely' : 'Unverified') : 'Not Found',
  };

  /* Hard rules: these channels are never prospects, whatever else they score */
  const hardRejects: string[] = [];
  const clipMatch = `${c.title || ''} ${description}`.match(CLIP_CHANNEL);
  if (clipMatch) hardRejects.push(`Clip, fan or re-upload channel ("${clipMatch[0]}"), not the business itself`);
  if (c.maxSubscribers && c.subscriberCount !== null && c.subscriberCount > c.maxSubscribers) {
    hardRejects.push(
      `Far bigger than your seed channels (${fmt(c.subscriberCount)} subscribers vs a limit of ${fmt(c.maxSubscribers)}): likely a media brand or celebrity`
    );
  }

  /* B. Industry and company relevance */
  const excluded = settings.excludedKeywords.filter((kw) => keywordHit(allText, kw));
  let industry = 'Unknown';
  if (excluded.length > 0 && raw.business < 10) {
    evidence.industry.push(`Looks like a personal, entertainment or lifestyle channel: ${excluded.slice(0, 3).join(', ')}`);
    rejectionReasons.push(`Personal creator or entertainment/lifestyle content (${excluded.slice(0, 3).join(', ')}), no identifiable business`);
  } else {
    let best = { name: '', hits: [] as string[] };
    for (const group of settings.industries) {
      const hits = group.keywords.filter((kw) => keywordHit(allText, kw));
      if (hits.length > best.hits.length) best = { name: group.name, hits };
    }
    if (best.hits.length > 0) {
      industry = best.name;
      raw.industry += best.hits.length >= 3 ? 17 : best.hits.length === 2 ? 14 : 8;
      evidence.industry.push(`${best.name}: ${best.hits.slice(0, 4).join(', ')}`);
    } else {
      missing.push('Industry');
    }
    const themes = (c.seedThemes || []).filter((t) => keywordHit(allText, t));
    if (themes.length > 0) {
      raw.industry += themes.length >= 3 ? 6 : 3;
      evidence.industry.push(`Similar to your seeds: ${themes.slice(0, 4).join(', ')}`);
    }
    raw.industry = Math.min(raw.industry, RAW_MAX.industry);
  }

  /* C. Content activity and consistency (small channels are not penalised) */
  const uploadDates = c.recentVideos
    .map((v) => (v.published_at ? new Date(v.published_at) : null))
    .filter((d): d is Date => d !== null && !Number.isNaN(d.getTime()))
    .sort((a, b) => b.getTime() - a.getTime());
  if (uploadDates.length > 0) {
    const sinceLast = daysBetween(now, uploadDates[0]);
    raw.activity += sinceLast <= 14 ? 8 : sinceLast <= 45 ? 5 : sinceLast <= 120 ? 2 : 0;
    evidence.activity.push(`Last upload ${sinceLast} day${sinceLast === 1 ? '' : 's'} ago`);
    const last90 = uploadDates.filter((d) => daysBetween(now, d) <= 90).length;
    raw.activity += last90 >= 4 ? 7 : last90 >= 2 ? 4 : last90 === 1 ? 2 : 0;
    evidence.activity.push(`${last90} of the latest ${uploadDates.length} uploads were in the last 90 days`);
  } else {
    missing.push('Recent upload dates');
  }

  /* D. Video production opportunity (signals only; quality itself is never judged from metadata) */
  const signals: string[] = [];
  if (LONG_FORM.test(allText)) {
    raw.opportunity += 6;
    signals.push('Long-form episodes or interviews that could be repurposed into clips and shorts');
  }
  if ((c.videoCount ?? 0) >= 20 && c.subscriberCount !== null && c.subscriberCount <= 5000) {
    raw.opportunity += 6;
    signals.push(`${fmt(c.videoCount ?? 0)} videos but ${fmt(c.subscriberCount)} subscribers: the content may not be reaching its audience`);
  }
  if (c.viewCount !== null && c.videoCount && c.videoCount >= 5 && c.viewCount / c.videoCount < 300) {
    raw.opportunity += 4;
    signals.push(`About ${fmt(Math.round(c.viewCount / c.videoCount))} views per video on average`);
  }
  let longestGap = 0;
  for (let i = 1; i < uploadDates.length; i++) longestGap = Math.max(longestGap, daysBetween(uploadDates[i - 1], uploadDates[i]));
  if (longestGap > 30) {
    raw.opportunity += 4;
    signals.push(`A ${longestGap}-day gap between recent uploads (inconsistent publishing)`);
  }
  evidence.opportunity.push(...signals);
  const productionOpportunity = `${signals.length ? signals.join('. ') + '. ' : 'No clear signals from the public data. '}Video quality not verified (needs a manual look).`;

  /* E. Business maturity */
  if (c.website) {
    raw.maturity += 4;
    evidence.maturity.push('Has a company website');
  }
  if (c.publishedAt && daysBetween(now, new Date(c.publishedAt)) >= 365) {
    raw.maturity += 2;
    evidence.maturity.push(`Channel running for ${Math.floor(daysBetween(now, new Date(c.publishedAt)) / 365)}+ years`);
  }
  if ((c.videoCount ?? 0) >= 20) {
    raw.maturity += 2;
    evidence.maturity.push(`${fmt(c.videoCount ?? 0)} videos published`);
  }
  if (OFFERING_WORDS.test(description)) {
    raw.maturity += 2;
    evidence.maturity.push('Describes a product or service offering');
  }

  /* F. Geographic fit: "Likely" at most, since YouTube data can't verify where a business is */
  const declared = c.declaredCountry ? c.declaredCountry.toUpperCase() : null;
  let country: IcpResult['country'] = { value: null, status: 'Unknown' };
  if (declared && settings.targetCountries.includes(declared)) {
    raw.geography += 6;
    country = { value: declared, status: 'Likely' };
    evidence.geography.push(`Country set on YouTube: ${declared} (owner-declared, not proof of location)`);
  } else if (declared) {
    country = { value: declared, status: 'Likely' };
    evidence.geography.push(`Country set on YouTube: ${declared} (outside your target countries)`);
  }
  const place = description.match(US_UK_PLACES);
  if (place && (!declared || settings.targetCountries.includes(declared))) {
    raw.geography += 4;
    evidence.geography.push(`Mentions "${place[0]}" in the description`);
    if (!country.value) country = { value: /united kingdom|england|scotland|wales|london|manchester/i.test(place[0]) ? 'GB' : 'US', status: 'Likely' };
  }
  if (!country.value) missing.push('Business location');

  /* Scale each criterion to its weight and total it */
  const breakdown: CriterionResult[] = (Object.keys(LABELS) as CriterionKey[]).map((key) => {
    const max = Math.max(0, settings.weights[key] ?? 0);
    return {
      key,
      label: LABELS[key],
      max,
      score: Math.min(max, Math.round((max * raw[key]) / RAW_MAX[key])),
      evidence: evidence[key],
    };
  });
  const score = breakdown.reduce((n, b) => n + b.score, 0);
  const t = settings.thresholds;
  let category: IcpResult['category'] = score >= t.high ? 'high' : score >= t.potential ? 'potential' : score >= t.review ? 'review' : 'rejected';
  if (hardRejects.length) {
    category = 'rejected';
    rejectionReasons.unshift(...hardRejects);
  }

  if (category === 'rejected' && rejectionReasons.length === 0) {
    if (raw.business === 0) rejectionReasons.push('No evidence of a business behind the channel (no website, business description or decision-maker)');
    if (industry === 'Unknown') rejectionReasons.push('No sign of a target industry');
    rejectionReasons.push(`Score ${score} is below the review threshold of ${t.review}`);
  }

  return { score, category, breakdown, company, founder, industry, country, productionOpportunity, missing, rejectionReasons };
}

/** The prospect status shown in the CRM for a qualification category. */
export function statusForCategory(category: IcpResult['category']): 'qualified' | 'needs_review' | 'rejected' {
  return category === 'rejected' ? 'rejected' : category === 'review' ? 'needs_review' : 'qualified';
}
