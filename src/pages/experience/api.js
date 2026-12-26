import { API_BASE_URL, authHeaders } from '@/lib/api';
import { getJson, sendJson } from '@/lib/useResource';

const BASE = '/admin/experience';

export const xp = {
  get: (path, signal) => getJson(`${BASE}${path}`, signal, { raw: true }),
  send: (method, path, body) => sendJson(method, `${BASE}${path}`, body),
  async upload(file) {
    const form = new FormData();
    form.append('file', file);
    // No Content-Type: the browser adds the multipart boundary itself.
    const res = await fetch(`${API_BASE_URL}${BASE}/assets`, { method: 'POST', headers: { Authorization: authHeaders().Authorization }, body: form });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.message || `Upload failed (${res.status})`);
    return data.asset;
  },
};
