import { SetMetadata } from '@nestjs/common';
import type { RoleSlug } from '@prisma/client';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: RoleSlug[]) => SetMetadata(ROLES_KEY, roles);
