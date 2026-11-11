/**
 * Learn search themes from the seed channels and plan the searches for a discovery run.
 * Pure and deterministic: no AI, no network.
 */

export interface SeedText {
  title: string | null;
  description: string | null;
  keywords: string | null;
  videoTitles: string[];
}

export interface SeedTheme {
  term: string;
  /** How many seed channels use this term. */
  channels: number;
  weight: number;
}

export type SearchType = 'seed_theme' | 'industry';

export interface PlannedSearch {
  query: string;
  type: SearchType;
}

/** Built-in B2B searches, used after the seed themes (editable in ICP Settings later). */
export const DEFAULT_INDUSTRY_QUERIES = [
  'B2B sales podcast',
  'SaaS founder podcast',
  'marketing agency podcast',
  'founder interview business podcast',
  'recruitment agency podcast',
  'business consulting podcast',
  'startup CEO interview',
  'B2B marketing podcast',
  'professional services podcast',
  'software company founder',
];

const STOPWORDS = new Set(
  (
    'a an the and or but if of to in on at by for from with without into onto over under about as is are was were be been being ' +
    'it its this that these those there here we our ours you your yours i me my mine he she they them their his her ' +
    'who whom what which when where why how all any each every some more most much many few new latest weekly daily ' +
    'episode episodes ep eps video videos channel channels subscribe subscribed watch watching like follow join ' +
    'today week month year years day days time part full official live link links click below above check out get ' +
    'can will just also not no yes do does did so than then too very via vs one two three first next best top ' +
    'http https www com io co net org youtube instagram linkedin twitter facebook tiktok spotify apple'
  ).split(/\s+/)
);

/**
 * Business vocabulary: a theme must contain at least one of these words, so everyday words from video
 * titles ("think", "home", "interesting people") never become searches.
 */
const BUSINESS_WORDS = new Set(
  (
    'b2b b2c saas software tech technology ai startup founder cofounder ceo cfo cmo cto coo executive leader leadership entrepreneur ' +
    'entrepreneurship business company companies agency agencie marketing sale sales selling seller closing prospecting pipeline revenue ' +
    'growth scale scaling strategy brand branding advertising seo content podcast consulting consultant advisory coaching coach ' +
    'recruiting recruitment recruiter hiring talent staffing hr finance financial accounting cpa tax legal law lawyer investor investing ' +
    'investment wealth fundraising venture vc product ecommerce commerce retail operation operations customer client partnership ' +
    'enterprise industry manufacturing logistic logistics healthcare biotech science pharma medtech insurance estate property ' +
    'construction fintech data analytics cybersecurity cloud platform automation lead generation demand media social'
  ).split(/\s+/)
);
const isBusinessTerm = (term: string) => term.split(' ').some((w) => BUSINESS_WORDS.has(w));

/** Single words too broad to search on their own. */
const GENERIC_SINGLE = new Set(['podcast', 'podcasts', 'show', 'interview', 'interviews', 'talk', 'talks', 'host', 'hosted', 'guest', 'guests', 'conversation', 'conversations']);

/** Words ending in "s" that are not plurals. */
const NOT_PLURAL = new Set(['sales', 'business', 'news', 'analytics', 'logistics', 'ops', 'saas', 'devops', 'economics', 'aws', 'chaos', 'success', 'process', 'access', 'boss', 'class']);

function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[^a-z0-9&+\s-]/g, ' ')
    .split(/[\s-]+/)
    // Filler words go first, so "this" is never trimmed to "thi".
    .filter((w) => w.length > 0 && !STOPWORDS.has(w))
    .map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') && !NOT_PLURAL.has(w) ? w.slice(0, -1) : w))
    .filter((w) => w.length > 0);
}

/** Unigrams and adjacent-word bigrams that aren't filler, from one piece of text. */
function termsOf(text: string): Set<string> {
  const out = new Set<string>();
  const words = tokens(text);
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const useful = (x: string) => !STOPWORDS.has(x) && !/^\d+$/.test(x) && (x.length > 2 || x === 'ai');
    if (!useful(w)) continue;
    if (!GENERIC_SINGLE.has(w)) out.add(w);
    const next = words[i + 1];
    if (next && useful(next)) out.add(`${w} ${next}`);
  }
  return out;
}

/**
 * Themes shared by the seeds: terms used by at least two seed channels (or by the only seed),
 * strongest first. Two-word phrases weigh more because they make better searches.
 */
export function buildSeedThemes(seeds: SeedText[]): SeedTheme[] {
  if (seeds.length === 0) return [];
  const counts = new Map<string, number>();
  for (const seed of seeds) {
    const text = [seed.title, seed.description, seed.keywords, ...seed.videoTitles].filter(Boolean).join(' . ');
    for (const term of termsOf(text)) counts.set(term, (counts.get(term) || 0) + 1);
  }
  const minChannels = seeds.length === 1 ? 1 : 2;
  return [...counts.entries()]
    .filter(([term, n]) => n >= minChannels && isBusinessTerm(term))
    .map(([term, n]) => ({ term, channels: n, weight: n * (term.includes(' ') ? 1.5 : 1) }))
    .sort((a, b) => b.weight - a.weight || a.term.localeCompare(b.term));
}

/**
 * The searches for one run: seed-theme phrases first (what your seeds have in common), then the
 * industry list. Anything searched recently is skipped so each run explores new ground.
 */
export function planSearches(
  themes: SeedTheme[],
  opts: { industryQueries: string[]; recentQueries: string[]; limit: number; formatWord?: string | null }
): PlannedSearch[] {
  const recent = new Set(opts.recentQueries.map((q) => q.trim().toLowerCase()));
  const plan: PlannedSearch[] = [];
  const add = (query: string, type: SearchType) => {
    const key = query.trim().toLowerCase();
    if (!key || recent.has(key) || plan.some((p) => p.query.toLowerCase() === key)) return;
    plan.push({ query: query.trim(), type });
  };

  // Seed searches carry the seeds' format (e.g. "podcast") so results look like the seeds.
  const withFormat = (q: string) => (opts.formatWord && !q.includes(opts.formatWord) ? `${q} ${opts.formatWord}` : q);
  const addSeed = (q: string) => add(withFormat(q), 'seed_theme');
  const phrases = themes.filter((t) => t.term.includes(' '));
  const singles = themes.filter((t) => !t.term.includes(' '));
  for (const t of phrases) addSeed(t.term);
  // Pair the strongest single words when the seeds share few phrases (e.g. "founder" + "b2b").
  for (let i = 0; i < Math.min(singles.length, 4); i++) {
    for (let j = i + 1; j < Math.min(singles.length, 4); j++) addSeed(`${singles[i].term} ${singles[j].term}`);
  }
  // Interleave: seed themes stay first, but industry searches keep the run broad.
  const seedPart = plan.splice(0, plan.length).slice(0, Math.ceil(opts.limit * 0.6) || opts.limit);
  for (const p of seedPart) add(p.query, p.type);
  for (const q of opts.industryQueries) add(q, 'industry');
  return plan.slice(0, opts.limit);
}

/** The seeds' common format, when most of them share one (e.g. "podcast"), to add to seed searches. */
export function seedFormatWord(seeds: SeedText[]): string | null {
  if (seeds.length === 0) return null;
  const formats = ['podcast', 'interview', 'webinar'];
  for (const word of formats) {
    const n = seeds.filter((s) => new RegExp(`\\b${word}s?\\b`, 'i').test([s.title, s.description, ...s.videoTitles].join(' '))).length;
    if (n / seeds.length >= 0.4) return word;
  }
  return null;
}
