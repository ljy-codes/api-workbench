import type { Pair, RequestDefinition, RequestHistoryEntry, Workspace } from '../types';
import { resolveRequest, updateEnvironmentRequest } from './environment';

/**
 * Request history is deliberately kept separate from the workspace database.
 * It is a local, recoverable timeline and must never be sent to a remote
 * service. Keeping a small persisted projection also prevents a large response
 * from inflating the workbench's React state after an app restart.
 */
export const HISTORY_STORAGE_KEY = 'envdock.request-history.v1';
const PERSISTED_HISTORY_LIMITS = { maxEntries: 50, maxBytes: 4 * 1024 * 1024 };

const credentialKey = /auth|cookie|token|secret|passw|passwd|credential|api.?key|access.?key|session|密码|密钥/i;
const variableReference = /^(?:(?:Bearer|Basic)\s+)?\{\{[^{}\r\n]+\}\}$/i;

function restorePairs(historical: Pair[], current: Pair[], apiKeys: Set<string>): Pair[] {
  const normalize = (key: string) => key.trim().toLowerCase();
  const protectedPair = (pair: Pair) => credentialKey.test(pair.key) || pair.key.includes('{{') || apiKeys.has(normalize(pair.key));
  const retained = current.filter(protectedPair);
  const next = historical.flatMap(pair => {
    if (retained.some(value => value.id === pair.id || normalize(value.key) === normalize(pair.key))) return [];
    if (!protectedPair(pair)) return [pair];
    // Variable references resolve against today's values. Unknown historical
    // literal credentials stay visible as disabled, empty fields for review.
    return [{ ...pair, ...(variableReference.test(pair.value) && !pair.key.includes('{{') ? {} : { value: '', enabled: false }) }];
  });
  return structuredClone([...next, ...retained]);
}

export function historyRequestSnapshot(request: RequestDefinition): RequestDefinition {
  // Other environments are unrelated to this execution and can be large.
  const { environmentConfigs: _otherEnvironments, ...snapshot } = request;
  return structuredClone(snapshot);
}

const serializedSizeCache = new WeakMap<RequestHistoryEntry, number>();
const textEncoder = new TextEncoder();

function entryBytes(value: RequestHistoryEntry): number {
  const cached = serializedSizeCache.get(value);
  if (cached !== undefined) return cached;
  const computed = textEncoder.encode(JSON.stringify(value)).byteLength;
  serializedSizeCache.set(value, computed);
  return computed;
}

/**
 * Trim a newest-first list to fit entry count and serialized JSON array UTF-8
 * byte budgets, deduplicating execution IDs while keeping the newest entries.
 */
function trimNewestFirst(
  entries: readonly RequestHistoryEntry[],
  limits: { maxEntries: number; maxBytes: number },
  skipOversizedHead = false,
): RequestHistoryEntry[] {
  if (limits.maxEntries < 1) return [];
  const next: RequestHistoryEntry[] = [];
  const seen = new Set<string>();
  let used = 2; // '[' and ']'
  for (const candidate of entries) {
    if (seen.has(candidate.id)) continue;
    const separator = next.length > 0 ? 1 : 0;
    const size = entryBytes(candidate) + separator;
    if (used + size > limits.maxBytes) {
      if (skipOversizedHead && candidate !== entries[entries.length - 1] && entryBytes(candidate) + 2 > limits.maxBytes) {
        // An oversized 16 MiB session entry (> 4 MiB storage cap) should not
        // prevent subsequent smaller recent entries from persisting.
        seen.add(candidate.id);
        continue;
      }
      break;
    }
    seen.add(candidate.id);
    next.push(candidate);
    used += size;
    if (next.length >= limits.maxEntries) break;
  }
  return next;
}

export function appendHistory(entries: RequestHistoryEntry[], entry: RequestHistoryEntry,
  limits = { maxEntries: 50, maxBytes: 16 * 1024 * 1024 }): RequestHistoryEntry[] {
  const headBytes = textEncoder.encode(JSON.stringify(entry)).byteLength;
  serializedSizeCache.set(entry, headBytes);
  let used = headBytes + 2; // Include JSON array brackets and separators in the budget.
  if (used > limits.maxBytes || limits.maxEntries < 1) return entries;
  const next = [entry];
  for (const previous of entries) {
    if (previous.id === entry.id) continue;
    const size = entryBytes(previous) + 1;
    if (next.length >= limits.maxEntries || used + size > limits.maxBytes) break;
    next.push(previous);
    used += size;
  }
  return next;
}

function browserStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    // Private browsing and locked-down WebViews can throw on localStorage
    // access. History remains available for the current session in that case.
    return null;
  }
}

/** Load the most recent valid history entries from the local WebView store. */
export function loadPersistedHistory(): RequestHistoryEntry[] {
  const storage = browserStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid: RequestHistoryEntry[] = [];
    for (const value of parsed) {
      if (!value || typeof value !== 'object') continue;
      const candidate = value as Partial<RequestHistoryEntry>;
      if (typeof candidate.id !== 'string' || typeof candidate.projectId !== 'string'
        || !candidate.request || typeof candidate.request !== 'object') continue;
      valid.push(candidate as RequestHistoryEntry);
    }
    return trimNewestFirst(valid, PERSISTED_HISTORY_LIMITS);
  } catch {
    return [];
  }
}

/** Persist only the bounded local projection; failures never block a request. */
export function persistHistory(entries: RequestHistoryEntry[]): void {
  const storage = browserStorage();
  if (!storage) return;
  try {
    const bounded = trimNewestFirst(entries, PERSISTED_HISTORY_LIMITS, true);
    storage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(bounded));
  } catch {
    // Quota and storage permission errors are intentionally non-fatal. The
    // in-memory timeline still remains available and can be exported.
  }
}

export function clearPersistedHistory(): void {
  const storage = browserStorage();
  if (!storage) return;
  try { storage.removeItem(HISTORY_STORAGE_KEY); } catch { /* best effort */ }
}

export function restoreHistoryDraft(workspace: Workspace, entry: RequestHistoryEntry): Workspace {
  const current = workspace.requests.find(request => request.id === entry.request.id);
  const project = workspace.projects.find(project => project.id === entry.projectId);
  const environment = workspace.environments.find(environment => environment.id === entry.environmentId && environment.projectId === entry.projectId);
  const service = workspace.services.find(service => service.id === entry.request.serviceId && service.projectId === entry.projectId);
  if (!current || !project || !environment || !service) throw new Error('原接口、项目或环境已不存在，无法恢复草稿。');
  if (current.serviceId !== service.id) throw new Error('接口所属服务已变化，无法恢复历史配置。');
  const snapshot = historyRequestSnapshot(entry.request);
  if (snapshot.form) snapshot.form = snapshot.form.map(field => field.kind === 'file' ? { ...field, value: '', enabled: false } : field);
  const effective = resolveRequest(current, entry.environmentId);
  const apiKeys = new Set([snapshot.auth, effective.auth]
    .filter(auth => auth?.kind === 'apiKey' && auth.key)
    .map(auth => auth!.key!.trim().toLowerCase()));
  const { method, path, bodyType, body, timeoutMs, form } = snapshot;
  const next = updateEnvironmentRequest(workspace, current.id, entry.environmentId,
    { method, path, query: restorePairs(snapshot.query, effective.query, apiKeys),
      headers: restorePairs(snapshot.headers, effective.headers, apiKeys),
      bodyType, body, timeoutMs, auth: effective.auth, form });
  return {
    ...next, activeProjectId: project.id,
    projects: next.projects.map(item => item.id === project.id ? { ...item, activeEnvironmentId: environment.id } : item),
  };
}
