import type { RoleSlug } from '@prisma/client';

export interface AuthenticatedUser {
  id: string;
  email: string;
  currentRole: RoleSlug;
  roles: RoleSlug[];
}

export interface AccessTokenPayload {
  sub: string;
  email: string;
  role: RoleSlug;
}
