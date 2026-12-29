import { clearAuthSession, getAuthToken } from './session';

const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
export const AUTH_EXPIRED_EVENT = 'e26-auth-expired';

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getAuthToken();
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers || {}),
    },
  });

  const text = await response.text();
  let body: { data?: T; message?: string } = {};
  if (text) {
    try {
      body = JSON.parse(text) as { data?: T; message?: string };
    } catch {
      body = { message: response.ok ? undefined : `Request failed (${response.status}).` };
    }
  }

  if (response.status === 401 && path !== '/api/auth/login' && token) {
    clearAuthSession();
    window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT));
  }

  if (!response.ok) {
    throw new Error(body.message || `API request failed (${response.status}).`);
  }
  return body.data as T;
}

export async function downloadFile(path: string, fallbackName: string): Promise<void> {
  const token = getAuthToken();
  const response = await fetch(`${API_URL}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (!response.ok) {
    let message = `Download failed (${response.status}).`;
    try {
      const body = await response.json() as { message?: string };
      message = body.message || message;
    } catch {
      // Preserve the status-based error message for non-JSON responses.
    }
    throw new Error(message);
  }
  const blob = await response.blob();
  const disposition = response.headers.get('content-disposition') || '';
  const match = disposition.match(/filename="?([^";]+)"?/i);
  const filename = match?.[1] || fallbackName;
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export { API_URL };
