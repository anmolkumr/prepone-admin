// src/lib/pyApi.js
// Client for the local Python service (AI generation, jobs, status). It runs on the admin's own machine, so it is
// reached through the dev server's /py proxy (vite.config.ts) rather than the hosted API, and it verifies the same
// admin token. These calls deliberately do not go through installHttpGuards: a 401 from Python must not sign the
// admin out of the portal.
import { getToken } from './session';

export const PY_BASE_URL = import.meta.env.VITE_PY_URL || '/py/api/v1';

export class PyServiceError extends Error {
  constructor(message, { status = 0, offline = false } = {}) {
    super(message);
    this.name = 'PyServiceError';
    this.status = status;
    this.offline = offline;
  }
}

const OFFLINE = "The Python service isn't running. Start it on this computer, then try again.";

// FastAPI sends `detail` as a string, or as a list of validation problems.
function detailOf(data) {
  const d = data?.detail;
  if (typeof d === 'string') return d;
  if (Array.isArray(d) && d[0]) return `${(d[0].loc || []).slice(1).join('.') || 'request'}: ${d[0].msg}`;
  return '';
}

async function request(method, path, body, signal) {
  let res;
  try {
    res = await fetch(`${PY_BASE_URL}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new PyServiceError(OFFLINE, { offline: true });
  }

  const data = await res.json().catch(() => null);
  if (res.ok) return data;

  const detail = detailOf(data);
  // The dev proxy answers with a bodyless 5xx when nothing is listening on the Python port.
  if (!detail && res.status >= 500) throw new PyServiceError(OFFLINE, { status: res.status, offline: true });
  if (res.status === 401) {
    throw new PyServiceError('The Python service did not accept your admin session. Sign in again; if it keeps happening, check that JWT_SECRET is the same for the API and the Python service.', { status: 401 });
  }
  throw new PyServiceError(detail || `Request failed (${res.status})`, { status: res.status });
}

export const pyGet = (path, signal) => request('GET', path, undefined, signal);
export const pyPost = (path, body, signal) => request('POST', path, body, signal);

const sleep = (ms, signal) => new Promise((resolve, reject) => {
  const t = setTimeout(resolve, ms);
  signal?.addEventListener('abort', () => { clearTimeout(t); reject(new DOMException('Aborted', 'AbortError')); }, { once: true });
});

// Polls a job until it is done or failed, calling onUpdate with each snapshot. The Python jobs register themselves a
// moment after the POST returns, so a 404 right after starting is "not started yet", not an error.
export async function pollJob(path, { signal, onUpdate, intervalMs = 2500, startGraceMs = 20000 } = {}) {
  const startedAt = Date.now();
  for (;;) {
    let job = null;
    try {
      job = await pyGet(path, signal);
    } catch (err) {
      if (!(err instanceof PyServiceError && err.status === 404 && Date.now() - startedAt < startGraceMs)) throw err;
    }
    if (job) {
      onUpdate?.(job);
      if (job.status === 'done' || job.status === 'failed') return job;
    }
    await sleep(intervalMs, signal);
  }
}
