import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CmsOptionType,
  Prisma,
  RoleSlug,
  SubscriptionStatus,
  UserStatus,
} from '@prisma/client';
import { hash } from 'bcryptjs';
import { paginationMeta } from '../common/pagination';
import { PrismaService } from '../prisma/prisma.service';
import type { AdminListDto } from './dto/admin-list.dto';
import type {
  AdminPanelUserDuplicateDto,
  AdminPanelUserMutationDto,
} from './dto/admin-panel-user.dto';

const panelUserInclude = {
  roles: true,
  subscriptions: {
    include: { plan: { select: { name: true } } },
    orderBy: { createdAt: 'desc' as const },
  },
} satisfies Prisma.UserInclude;

type PanelUserRecord = Prisma.UserGetPayload<{
  include: typeof panelUserInclude;
}>;

const permissions = { add: true, edit: true, delete: true };

@Injectable()
export class AdminPanelUsersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userType: string, query: AdminListDto) {
    const role = this.roleFromPath(userType);
    const where: Prisma.UserWhereInput = {
      deletedAt: null,
      roles: { some: { role } },
      ...(query.search && {
        OR: [
          { firstName: { contains: query.search, mode: 'insensitive' } },
          { lastName: { contains: query.search, mode: 'insensitive' } },
          { email: { contains: query.search, mode: 'insensitive' } },
          { phone: { contains: query.search, mode: 'insensitive' } },
          { profession: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        include: panelUserInclude,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.user.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: items.map((item) => this.panelUserDto(item)),
        meta: paginationMeta(query.page, query.length, total),
        permissions,
      },
    };
  }

  async checkDuplicate(dto: AdminPanelUserDuplicateDto) {
    const role = dto.user_type === '4' ? RoleSlug.ADVERTISER : RoleSlug.AGENT;
    const email = dto.email.trim().toLocaleLowerCase('en-US');
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: panelUserInclude,
    });
    if (!user || user.deletedAt) {
      return {
        status: true,
        message: 'Email is available.',
        data: {
          user: null,
          has_requested_user_type: false,
          can_create: true,
        },
      };
    }
    const hasRole = user.roles.some((item) => item.role === role);
    return {
      status: true,
      message: hasRole
        ? `This account already has the ${this.roleLabel(role)} role.`
        : `This email belongs to an existing account. Add the ${this.roleLabel(role)} role instead.`,
      data: {
        user: this.panelUserDto(user),
        has_requested_user_type: hasRole,
        can_create: !hasRole,
      },
    };
  }

  async create(userId: string, dto: AdminPanelUserMutationDto) {
    const role = this.roleFromMutation(dto.user_type);
    const email = dto.email.trim().toLocaleLowerCase('en-US');
    const existing = await this.prisma.user.findUnique({
      where: { email },
      include: panelUserInclude,
    });
    if (existing?.deletedAt) {
      throw new ConflictException('This email belongs to a deleted account');
    }
    if (existing) {
      if (existing.roles.some((item) => item.role === role)) {
        throw new ConflictException(
          `This account already has the ${this.roleLabel(role)} role`,
        );
      }
      const updated = await this.prisma.$transaction(async (transaction) => {
        await transaction.userRole.create({
          data: { userId: existing.id, role },
        });
        await transaction.auditLog.create({
          data: {
            userId,
            action: 'add-role',
            entityType: 'PanelUser',
            entityId: existing.id,
            metadata: { role },
          },
        });
        return transaction.user.findUniqueOrThrow({
          where: { id: existing.id },
          include: panelUserInclude,
        });
      });
      return { status: true, data: this.panelUserDto(updated) };
    }

    const firstName = this.required(dto.first_name, 'first name');
    const lastName = this.required(dto.last_name, 'last name');
    const countryCode = this.required(dto.ccode, 'country code');
    const phone = this.required(dto.mobile, 'mobile');
    const password = this.required(dto.password, 'password');
    this.ensurePasswordConfirmation(password, dto.password_confirmation);
    const profession = await this.resolveProfession(dto);
    const created = await this.prisma.$transaction(async (transaction) => {
      const item = await transaction.user.create({
        data: {
          firstName,
          lastName,
          email,
          countryCode,
          phone,
          profession,
          passwordHash: await hash(password, 12),
          currentRole: role,
          status: UserStatus.ACTIVE,
          onboardingComplete: true,
          isRegisteredAgent: role === RoleSlug.AGENT,
          roles: { create: { role } },
        },
        include: panelUserInclude,
      });
      await transaction.auditLog.create({
        data: {
          userId,
          action: 'create',
          entityType: 'PanelUser',
          entityId: item.id,
          metadata: { role },
        },
      });
      return item;
    });
    return { status: true, data: this.panelUserDto(created) };
  }

  async update(userId: string, id: string, dto: AdminPanelUserMutationDto) {
    const current = await this.prisma.user.findFirst({
      where: {
        id,
        deletedAt: null,
        roles: {
          some: { role: { in: [RoleSlug.AGENT, RoleSlug.ADVERTISER] } },
        },
      },
      include: panelUserInclude,
    });
    if (!current) throw new NotFoundException('Agent or advertiser not found');
    const email = dto.email.trim().toLocaleLowerCase('en-US');
    const duplicate = await this.prisma.user.findUnique({ where: { email } });
    if (duplicate && duplicate.id !== id) {
      throw new ConflictException('Email address already exists');
    }
    if (dto.password) {
      this.ensurePasswordConfirmation(dto.password, dto.password_confirmation);
    }
    const role = this.roleFromMutation(dto.user_type);
    const profession = await this.resolveProfession(dto, current.profession);
    const updated = await this.prisma.$transaction(async (transaction) => {
      await transaction.userRole.upsert({
        where: { userId_role: { userId: id, role } },
        update: {},
        create: { userId: id, role },
      });
      const item = await transaction.user.update({
        where: { id },
        data: {
          firstName: this.required(dto.first_name, 'first name'),
          lastName: this.required(dto.last_name, 'last name'),
          email,
          countryCode: this.required(dto.ccode, 'country code'),
          phone: this.required(dto.mobile, 'mobile'),
          profession,
          currentRole: role,
          isRegisteredAgent:
            role === RoleSlug.AGENT ? true : current.isRegisteredAgent,
          ...(dto.password && { passwordHash: await hash(dto.password, 12) }),
        },
        include: panelUserInclude,
      });
      await transaction.auditLog.create({
        data: {
          userId,
          action: 'update',
          entityType: 'PanelUser',
          entityId: id,
          metadata: { role },
        },
      });
      return item;
    });
    return { status: true, data: this.panelUserDto(updated) };
  }

  async remove(userId: string, id: string) {
    const item = await this.prisma.user.findFirst({
      where: {
        id,
        deletedAt: null,
        roles: {
          some: { role: { in: [RoleSlug.AGENT, RoleSlug.ADVERTISER] } },
        },
      },
      select: { id: true },
    });
    if (!item) throw new NotFoundException('Agent or advertiser not found');
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id },
        data: { status: UserStatus.SUSPENDED, deletedAt: new Date() },
      }),
      this.prisma.auditLog.create({
        data: {
          userId,
          action: 'delete',
          entityType: 'PanelUser',
          entityId: id,
        },
      }),
    ]);
    return { status: true, message: 'Account deleted successfully' };
  }

  private roleFromPath(value: string) {
    const normalized = value.toLowerCase();
    if (normalized === '5' || normalized === 'agent') return RoleSlug.AGENT;
    if (normalized === '4' || normalized.startsWith('advertis')) {
      return RoleSlug.ADVERTISER;
    }
    throw new BadRequestException('User type must be agent or advertiser');
  }

  private roleFromMutation(value: AdminPanelUserMutationDto['user_type']) {
    return value === 'advertisers' ? RoleSlug.ADVERTISER : RoleSlug.AGENT;
  }

  private roleLabel(role: RoleSlug) {
    return role === RoleSlug.ADVERTISER ? 'Advertiser' : 'Agent';
  }

  private required(value: string | undefined, label: string) {
    const normalized = value?.trim();
    if (!normalized) throw new BadRequestException(`${label} is required`);
    return normalized;
  }

  private ensurePasswordConfirmation(password: string, confirmation?: string) {
    if (password !== confirmation) {
      throw new BadRequestException('Passwords do not match');
    }
  }

  private async resolveProfession(
    dto: AdminPanelUserMutationDto,
    fallback: string | null = null,
  ) {
    if (dto.profession_id) {
      const profession = await this.prisma.cmsOption.findFirst({
        where: {
          id: dto.profession_id,
          type: CmsOptionType.PROFESSION,
          active: true,
          deletedAt: null,
        },
        select: { value: true },
      });
      if (!profession)
        throw new BadRequestException('Active profession not found');
      return profession.value;
    }
    return dto.occupation?.trim() || fallback;
  }

  private panelUserDto(user: PanelUserRecord) {
    const activeSubscription = user.subscriptions.find(
      (subscription) =>
        (subscription.status === SubscriptionStatus.ACTIVE ||
          subscription.status === SubscriptionStatus.TRIALING) &&
        subscription.currentPeriodEnd > new Date(),
    );
    return {
      id: user.id,
      name: [user.firstName, user.middleName, user.lastName]
        .filter(Boolean)
        .join(' '),
      email: user.email,
      ccode: user.countryCode,
      mobile: user.phone,
      phone: user.phone,
      photo: user.avatarUrl,
      profile_pic: user.avatarUrl,
      rating: null,
      status: user.status === UserStatus.ACTIVE,
      is_verify: Boolean(user.emailVerifiedAt),
      subscription_status: Boolean(activeSubscription),
      active_subscription: activeSubscription
        ? { package: { title: activeSubscription.plan.name } }
        : null,
      user_type: user.roles.map(({ role }) => ({
        id: role,
        slug: role.toLowerCase(),
        name: role.replaceAll('_', ' '),
      })),
      user_info: {
        first_name: user.firstName,
        middle_name: user.middleName,
        last_name: user.lastName,
        mobile: user.phone,
        profession_id: null,
        occupation: user.profession,
        created_at: user.createdAt,
      },
      created_at: user.createdAt,
    };
  }
}
