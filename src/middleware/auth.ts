import type { Request, Response, NextFunction } from 'express';

export type AppRole = 'user' | 'volunteer' | 'trainer' | 'admin';

export interface DbUserProfile {
  id: number;
  uid: string;
  name: string;
  email: string;
  role: AppRole;
}

export interface RolePreset {
  uid: string;
  name: string;
  email: string;
  role: AppRole;
}

export const ROLE_PRESETS: Record<AppRole, RolePreset> = {
  user: {
    uid: 'guest-user',
    name: 'Visually Impaired User',
    email: 'user@seebeyond.app',
    role: 'user',
  },
  volunteer: {
    uid: 'guest-volunteer',
    name: 'Volunteer',
    email: 'volunteer@seebeyond.app',
    role: 'volunteer',
  },
  trainer: {
    uid: 'guest-trainer',
    name: 'Trainer',
    email: 'trainer@seebeyond.app',
    role: 'trainer',
  },
  admin: {
    uid: 'guest-admin',
    name: 'Administrator',
    email: 'admin@seebeyond.app',
    role: 'admin',
  },
};

export function normalizeRole(raw: unknown): AppRole {
  const value = String(raw || '').trim().toLowerCase();
  if (
    value === 'user' ||
    value === 'volunteer' ||
    value === 'trainer' ||
    value === 'admin'
  ) {
    return value;
  }
  return 'user';
}

export interface AuthRequest extends Request {
  sessionAuth?: RolePreset;
  dbUser?: DbUserProfile;
}

export const requireAuth = (
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
): void => {
  const headerRole = req.headers['x-seebeyond-role'];
  const bodyRole =
    req.body && typeof req.body === 'object' ? (req.body as { role?: unknown; requestedRole?: unknown }).role || (req.body as { requestedRole?: unknown }).requestedRole : undefined;
  const activeRole = normalizeRole(headerRole || bodyRole);
  req.sessionAuth = ROLE_PRESETS[activeRole];
  next();
};
