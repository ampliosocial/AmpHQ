/**
 * Oppora MCP client (Streamable HTTP, JSON-RPC). Server only: it reads OPPORA_API_KEY.
 * Find People (`find_leads_for_companies`, 1 credit per person on Standard) is only offered over MCP,
 * not the REST API. Tool replies are TOON text, decoded to plain objects.
 * Reference: https://oppora.ai/docs/mcp
 */
import { decodeOpporaToon } from './toon';
import { OpporaError } from './client';

const MCP_URL = 'https://api.oppora.ai/mcp';
const TIMEOUT_MS = 120_000;

let sessionId: string | null = null;
let rpcId = 0;

function apiKey(): string {
  const key = process.env.OPPORA_API_KEY;
  if (!key) throw new OpporaError('Oppora API key is missing. Add OPPORA_API_KEY to the environment.', 'missing_api_key', 0);
  return key;
}

async function post(body: Record<string, unknown>): Promise<{ status: number; json: Record<string, unknown> | null }> {
  const res = await fetch(MCP_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey()}`,
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      ...(sessionId ? { 'Mcp-Session-Id': sessionId } : {}),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: 'no-store',
  });
  sessionId = res.headers.get('mcp-session-id') || sessionId;
  const text = await res.text();
  if (!('id' in body)) return { status: res.status, json: null };
  // Streamable HTTP may answer as an SSE stream; the reply is the last `data:` line.
  const payload = text.includes('data:')
    ? text
        .split('\n')
        .filter((l) => l.startsWith('data:'))
        .map((l) => l.slice(5).trim())
        .pop() || ''
    : text;
  try {
    return { status: res.status, json: JSON.parse(payload) };
  } catch {
    return { status: res.status, json: null };
  }
}

async function openSession() {
  sessionId = null;
  const init = await post({
    jsonrpc: '2.0',
    id: ++rpcId,
    method: 'initialize',
    params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'amphq', version: '1.0' } },
  });
  if (init.status === 401 || init.status === 403) throw new OpporaError('Oppora rejected the API key.', 'invalid_api_key', init.status);
  if (!init.json || init.json.error) throw new OpporaError('Could not connect to Oppora.', 'mcp_init_failed', init.status);
  await post({ jsonrpc: '2.0', method: 'notifications/initialized' });
}

/** Call an Oppora MCP tool and return its decoded result. Opens (or reopens) the session as needed. */
export async function callOpporaTool<T = Record<string, unknown>>(name: string, args: Record<string, unknown>): Promise<T> {
  for (let attempt = 0; attempt < 2; attempt++) {
    if (!sessionId) await openSession();
    const res = await post({ jsonrpc: '2.0', id: ++rpcId, method: 'tools/call', params: { name, arguments: args } });

    // Expired or unknown session: reconnect once.
    if ((res.status === 404 || res.status === 400) && attempt === 0) {
      sessionId = null;
      continue;
    }
    if (res.status === 429) throw new OpporaError('Oppora rate limit reached. Try again in a minute.', 'rate_limit_exceeded', 429);
    if (!res.json) throw new OpporaError(`Oppora returned an unreadable reply (${res.status}).`, 'mcp_bad_reply', res.status);

    const rpcError = res.json.error as { message?: string } | undefined;
    if (rpcError) throw new OpporaError(rpcError.message || 'Oppora request failed.', 'mcp_error', res.status);

    const result = res.json.result as { content?: { type: string; text?: string }[]; isError?: boolean } | undefined;
    const text = result?.content?.find((c) => c.type === 'text')?.text ?? '';
    if (result?.isError) {
      const code = /credit/i.test(text) ? 'insufficient_credits' : 'mcp_tool_error';
      throw new OpporaError(text.slice(0, 300) || `Oppora tool ${name} failed.`, code, res.status);
    }
    try {
      return decodeOpporaToon(text) as T;
    } catch {
      throw new OpporaError(`Could not read Oppora's reply to ${name}.`, 'mcp_bad_reply', res.status);
    }
  }
  throw new OpporaError('Could not connect to Oppora.', 'mcp_init_failed', 0);
}
