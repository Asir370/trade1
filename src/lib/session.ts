export const SESSION_STORAGE_KEY = 'e26_trade_session_v1';
export const TOKEN_STORAGE_KEY = 'e26_trade_api_token';
const ACTIVE_TAB_SESSIONS_KEY = 'e26_trade_active_tab_sessions_v1';
const TAB_ID_KEY = 'e26_trade_tab_id_v1';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

type ActiveTabSession = { tabId: string; role: string; email: string; updatedAt: number };

function getTabId(): string {
  let tabId = sessionStorage.getItem(TAB_ID_KEY);
  if (!tabId) {
    tabId = crypto.randomUUID();
    sessionStorage.setItem(TAB_ID_KEY, tabId);
  }
  return tabId;
}

function readActiveTabs(): ActiveTabSession[] {
  try {
    const rows = JSON.parse(localStorage.getItem(ACTIVE_TAB_SESSIONS_KEY) || '[]') as ActiveTabSession[];
    return rows.filter((row) => row.updatedAt > Date.now() - SESSION_TTL_MS);
  } catch {
    return [];
  }
}

export function claimBrowserRole(role: string, email: string): { allowed: boolean; activeRole?: string } {
  const tabId = getTabId();
  const active = readActiveTabs().filter((row) => row.tabId !== tabId);
  const conflict = active.find((row) => row.role !== role);
  if (conflict) {
    localStorage.setItem(ACTIVE_TAB_SESSIONS_KEY, JSON.stringify(active));
    return { allowed: false, activeRole: conflict.role };
  }
  localStorage.setItem(
    ACTIVE_TAB_SESSIONS_KEY,
    JSON.stringify([...active, { tabId, role, email, updatedAt: Date.now() }])
  );
  return { allowed: true };
}

export function releaseBrowserRole(): void {
  const tabId = sessionStorage.getItem(TAB_ID_KEY);
  if (!tabId) return;
  localStorage.setItem(
    ACTIVE_TAB_SESSIONS_KEY,
    JSON.stringify(readActiveTabs().filter((row) => row.tabId !== tabId))
  );
}

// Auth is deliberately tab-scoped. localStorage is shared by every tab in a
// browser, which caused one role/login to overwrite another tab's session.
export function getAuthToken(): string | null {
  return sessionStorage.getItem(TOKEN_STORAGE_KEY);
}

export function clearAuthSession(): void {
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  sessionStorage.removeItem(SESSION_STORAGE_KEY);
}
