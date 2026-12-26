export type AppRole = 'user' | 'volunteer' | 'trainer' | 'admin';

export interface RoleUserProfile {
  id: number;
  uid: string;
  name: string;
  email: string;
  role: AppRole;
  offlineMode?: boolean;
}

export const ROLE_PROFILES: Record<AppRole, RoleUserProfile> = {
  user: {
    id: -1,
    uid: 'guest-user',
    name: 'Visually Impaired User',
    email: 'user@seebeyond.app',
    role: 'user',
    offlineMode: true,
  },
  volunteer: {
    id: -2,
    uid: 'guest-volunteer',
    name: 'Volunteer',
    email: 'volunteer@seebeyond.app',
    role: 'volunteer',
    offlineMode: true,
  },
  trainer: {
    id: -3,
    uid: 'guest-trainer',
    name: 'Trainer',
    email: 'trainer@seebeyond.app',
    role: 'trainer',
    offlineMode: true,
  },
  admin: {
    id: -4,
    uid: 'guest-admin',
    name: 'Administrator',
    email: 'admin@seebeyond.app',
    role: 'admin',
    offlineMode: true,
  },
};

const ROLE_STORAGE_KEY = 'seebeyond_active_role';
const VALID_ROLES: AppRole[] = ['user', 'volunteer', 'trainer', 'admin'];
const API_BASE_URL = String(import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export function resolveApiUrl(path: string): string {
  if (!path.startsWith('/') || !API_BASE_URL) return path;
  return `${API_BASE_URL}${path}`;
}

export async function readJsonResponse(res: Response) {
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return null;
  }
  return res.json();
}

function isValidRole(value: unknown): value is AppRole {
  return typeof value === 'string' && VALID_ROLES.includes(value as AppRole);
}

let inMemoryRole: AppRole | null = null;

export function getActiveRole(): AppRole | null {
  if (inMemoryRole) return inMemoryRole;
  try {
    const saved = window.localStorage.getItem(ROLE_STORAGE_KEY);
    if (isValidRole(saved)) {
      inMemoryRole = saved;
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function setActiveRole(role: AppRole | null) {
  inMemoryRole = role;
  try {
    if (role) {
      window.localStorage.setItem(ROLE_STORAGE_KEY, role);
    } else {
      window.localStorage.removeItem(ROLE_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function hasActiveSession(): boolean {
  return Boolean(getActiveRole());
}

export const logOut = async () => {
  setActiveRole(null);
};

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const role = getActiveRole() || 'user';
  const headers = new Headers(init.headers);
  headers.set('X-SeeBeyond-Role', role);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(resolveApiUrl(input), { ...init, headers });
}
