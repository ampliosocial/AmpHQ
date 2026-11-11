/**
 * Oppora REST API client. Server only: it reads OPPORA_API_KEY, which must never reach the browser.
 * Only the credit balance is read over REST; Find People and Find Emails go through MCP (./mcp.ts).
 * Reference: https://oppora.ai/docs/api/ (OpenAPI document at https://oppora.ai/oppora-openapi.yaml).
 */

const BASE_URL = 'https://api.oppora.ai/api/v1/public';
/** Email lookups can take about 90 seconds while Oppora checks its sources. */
const TIMEOUT_MS = 120_000;
const MAX_RATE_LIMIT_RETRIES = 3;

export class OpporaError extends Error {
  constructor(
    message: string,
    /** Oppora's machine code, e.g. insufficient_credits, rate_limit_exceeded, invalid_api_key. */
    public code: string,
    public status: number
  ) {
    super(message);
    this.name = 'OpporaError';
  }
}

async function request<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  const key = process.env.OPPORA_API_KEY;
  if (!key) throw new OpporaError('Oppora API key is missing. Add OPPORA_API_KEY to the environment.', 'missing_api_key', 0);

  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'no-store',
    });

    if (res.status === 429 && attempt < MAX_RATE_LIMIT_RETRIES) {
      const wait = Number(res.headers.get('retry-after')) || 2 ** attempt * 2;
      await new Promise((r) => setTimeout(r, Math.min(wait, 30) * 1000));
      continue;
    }

    const json = await res.json().catch(() => null);
    if (!res.ok) {
      const err = json?.error;
      throw new OpporaError(err?.message || `Oppora request failed (${res.status})`, err?.code || 'http_error', res.status);
    }
    return json as T;
  }
}

/* ── Endpoints ─────────────────────────────────────────────────────────────── */

export async function getCredits(): Promise<number | null> {
  const res = await request<{ data_credits?: { remaining?: number; unlimited?: boolean } }>('GET', '/credits');
  if (res.data_credits?.unlimited) return Infinity;
  return res.data_credits?.remaining ?? null;
}

export type EmailStatus = 'valid' | 'risky' | 'invalid' | 'unknown' | null;

/**
 * A person's work email from their name and the company's website domain (REST /email/search).
 * 1 data credit only when the result is valid or risky; misses are free.
 */
export async function findWorkEmail(person: { firstName: string; lastName: string }, domain: string) {
  const identity = person.lastName
    ? { first_name: person.firstName, last_name: person.lastName }
    : { full_name: person.firstName };
  const res = await request<{ email?: string | null; status?: EmailStatus; credit_charged?: number; credits_remaining?: number | null }>(
    'POST',
    '/email/search',
    { ...identity, domain }
  );
  return {
    email: res.email ?? null,
    status: res.status ?? null,
    creditsCharged: res.credit_charged ?? 0,
    creditsRemaining: res.credits_remaining ?? null,
  };
}
