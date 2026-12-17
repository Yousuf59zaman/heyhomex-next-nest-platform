import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, RoleSlug, UserStatus } from '@prisma/client';
import { hash } from 'bcryptjs';
import { paginationMeta } from '../common/pagination';
import { PrismaService } from '../prisma/prisma.service';
import type { AdminListDto } from './dto/admin-list.dto';
import type { AuthClientMutationDto } from './dto/auth-client.dto';

const authClientSelect = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  status: true,
  deletedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

type AuthClientRecord = Prisma.UserGetPayload<{
  select: typeof authClientSelect;
}>;

const permissions = { add: true, edit: true, delete: true };

@Injectable()
export class AdminAuthClientsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: AdminListDto) {
    const searchTerms = query.search?.trim().split(/\s+/).filter(Boolean) ?? [];
    const where: Prisma.UserWhereInput = {
      roles: {
        some: { role: RoleSlug.CMS_MANAGER },
        none: { role: RoleSlug.ADMIN },
      },
      deletedAt: query.trashed === 'only' ? { not: null } : null,
      ...(query.status !== undefined && {
        status:
          query.status === 1 ? UserStatus.ACTIVE : { not: UserStatus.ACTIVE },
      }),
      ...(searchTerms.length > 0 && {
        AND: searchTerms.map((term) => ({
          OR: [
            {
              firstName: {
                contains: term,
                mode: 'insensitive',
              },
            },
            {
              lastName: {
                contains: term,
                mode: 'insensitive',
              },
            },
            {
              email: {
                contains: term,
                mode: 'insensitive',
              },
            },
          ],
        })),
      }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        select: authClientSelect,
        orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.user.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: items.map((item) => this.clientDto(item)),
        meta: paginationMeta(query.page, query.length, total),
        permissions,
      },
    };
  }

  async create(actorId: string, dto: AuthClientMutationDto) {
    this.validatePasswords(dto);
    const email = dto.email.trim().toLowerCase();
    await this.ensureUniqueEmail(email);
    const name = this.nameParts(dto.name);
    const passwordHash = await hash(dto.password, 12);
    const adminRole = await this.prisma.adminRole.findFirst({
      where: {
        normalizedName: 'cms manager',
        active: true,
        deletedAt: null,
      },
      select: { id: true },
    });
    const item = await this.prisma.$transaction(async (transaction) => {
      const user = await transaction.user.create({
        data: {
          email,
          passwordHash,
          firstName: name.firstName,
          lastName: name.lastName,
          currentRole: RoleSlug.CMS_MANAGER,
          adminRoleId: adminRole?.id,
          status: UserStatus.ACTIVE,
          onboardingComplete: true,
          emailVerifiedAt: new Date(),
          roles: { create: { role: RoleSlug.CMS_MANAGER } },
        },
        select: authClientSelect,
      });
      await transaction.auditLog.create({
        data: {
          userId: actorId,
          action: 'create',
          entityType: 'CmsAuthClient',
          entityId: user.id,
        },
      });
      return user;
    });
    return { status: true, data: this.clientDto(item) };
  }

  async update(actorId: string, id: string, dto: AuthClientMutationDto) {
    await this.ensureClient(id, false);
    this.validatePasswords(dto);
    const email = dto.email.trim().toLowerCase();
    await this.ensureUniqueEmail(email, id);
    const name = this.nameParts(dto.name);
    const passwordHash = await hash(dto.password, 12);
    const item = await this.prisma.$transaction(async (transaction) => {
      const user = await transaction.user.update({
        where: { id },
        data: {
          email,
          passwordHash,
          firstName: name.firstName,
          lastName: name.lastName,
          currentRole: RoleSlug.CMS_MANAGER,
          status: UserStatus.ACTIVE,
        },
        select: authClientSelect,
      });
      await transaction.auditLog.create({
        data: {
          userId: actorId,
          action: 'update',
          entityType: 'CmsAuthClient',
          entityId: id,
        },
      });
      return user;
    });
    return { status: true, data: this.clientDto(item) };
  }

  async remove(actorId: string, id: string) {
    if (actorId === id) {
      throw new ConflictException('You cannot delete your own auth client');
    }
    await this.ensureClient(id, false);
    await this.prisma.$transaction(async (transaction) => {
      await transaction.user.update({
        where: { id },
        data: { status: UserStatus.SUSPENDED, deletedAt: new Date() },
      });
      await transaction.auditLog.create({
        data: {
          userId: actorId,
          action: 'delete',
          entityType: 'CmsAuthClient',
          entityId: id,
        },
      });
    });
    return { status: true, message: 'Auth client moved to trash' };
  }

  async restore(actorId: string, id: string) {
    await this.ensureClient(id, true);
    const item = await this.prisma.$transaction(async (transaction) => {
      const user = await transaction.user.update({
        where: { id },
        data: {
          status: UserStatus.ACTIVE,
          deletedAt: null,
          currentRole: RoleSlug.CMS_MANAGER,
        },
        select: authClientSelect,
      });
      await transaction.auditLog.create({
        data: {
          userId: actorId,
          action: 'restore',
          entityType: 'CmsAuthClient',
          entityId: id,
        },
      });
      return user;
    });
    return { status: true, data: this.clientDto(item) };
  }

  private validatePasswords(dto: AuthClientMutationDto) {
    if (dto.password !== dto.password_confirmation) {
      throw new BadRequestException(
        'Password and confirmation password must match',
      );
    }
  }

  private nameParts(value: string) {
    const name = value.trim().replace(/\s+/g, ' ');
    if (name.length < 2) throw new BadRequestException('Name is required');
    const [firstName, ...lastParts] = name.split(' ');
    return { firstName, lastName: lastParts.join(' ') };
  }

  private async ensureUniqueEmail(email: string, exceptId?: string) {
    const existing = await this.prisma.user.findFirst({
      where: { email, ...(exceptId && { id: { not: exceptId } }) },
      select: { id: true, deletedAt: true },
    });
    if (existing) {
      throw new ConflictException(
        existing.deletedAt
          ? 'Email belongs to a deleted account; restore it instead'
          : 'Email has already been taken',
      );
    }
  }

  private async ensureClient(id: string, deleted: boolean) {
    const item = await this.prisma.user.findFirst({
      where: {
        id,
        deletedAt: deleted ? { not: null } : null,
        roles: {
          some: { role: RoleSlug.CMS_MANAGER },
          none: { role: RoleSlug.ADMIN },
        },
      },
      select: { id: true },
    });
    if (!item) throw new NotFoundException('CMS auth client not found');
  }

  private clientDto(item: AuthClientRecord) {
    return {
      id: item.id,
      name: [item.firstName, item.lastName].filter(Boolean).join(' '),
      email: item.email,
      status: item.status === UserStatus.ACTIVE ? 1 : 0,
      created_at: item.createdAt,
      updated_at: item.updatedAt,
      deleted_at: item.deletedAt,
    };
  }
}
