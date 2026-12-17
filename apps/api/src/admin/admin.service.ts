import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  type AdminRole,
  type AdminRolePermission,
  AdvertisementStatus,
  CmsCategoryType,
  CmsOptionType,
  MessageTemplateType,
  Prisma,
  RoleSlug,
  UserStatus,
} from '@prisma/client';
import { hash } from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { paginationMeta } from '../common/pagination';
import { PrismaService } from '../prisma/prisma.service';
import type { AdminListDto } from './dto/admin-list.dto';
import type { AdminAdvertisementQueryDto } from './dto/admin-advertisement.dto';
import type { AdminCmsResourceDto } from './dto/admin-cms-resource.dto';
import type { CustomerReviewDto } from './dto/customer-review.dto';
import type { FaqCategoryDto } from './dto/faq-category.dto';
import type { FaqDto } from './dto/faq.dto';
import type { LanguageDto } from './dto/language.dto';
import type { LeadStatusDto } from './dto/lead-status.dto';
import type { QuestionGroupDto } from './dto/question-group.dto';
import type { FeatureDto, SocialLinkDto } from './dto/icon-content.dto';
import type {
  PartnerDto,
  ReleaseNoteDto,
  TrustedBrandDto,
} from './dto/brand-content.dto';
import type {
  EmailTemplateDto,
  SmsTemplateDto,
} from './dto/message-template.dto';
import type {
  AdPlacementDto,
  AdPlacementListDto,
  AdSettingsDto,
} from './dto/ad-administration.dto';
import type { FrontendMenuPositionDto } from './dto/frontend-menu-position.dto';
import type {
  ProfileQuestionDto,
  ProfileQuestionListDto,
} from './dto/profile-question.dto';
import type {
  VideoCategoryDto,
  VideoCategoryListDto,
} from './dto/video-category.dto';
import type { SeoMetaDto } from './dto/seo-meta.dto';
import type {
  AdminRoleDto,
  AdminRolePermissionRowDto,
} from './dto/admin-role.dto';
import type { AdminUserMutationDto } from './dto/admin-user.dto';

const permissions = { add: true, edit: true, delete: true };

const simpleCmsResources = {
  genders: {
    type: CmsOptionType.GENDER,
    field: 'gender_name',
    label: 'Gender',
    professionRoutes: false,
  },
  religions: {
    type: CmsOptionType.RELIGION,
    field: 'religion_name',
    label: 'Religion',
    professionRoutes: false,
  },
  tags: {
    type: CmsOptionType.TAG,
    field: 'tag_title',
    label: 'Tag',
    professionRoutes: false,
  },
  years: {
    type: CmsOptionType.YEAR,
    field: 'year',
    label: 'Year',
    professionRoutes: false,
  },
  professions: {
    type: CmsOptionType.PROFESSION,
    field: 'name',
    label: 'Profession',
    professionRoutes: true,
  },
} as const;

type SimpleCmsResource = keyof typeof simpleCmsResources;

const cmsCategoryResources = {
  'event-categories': {
    type: CmsCategoryType.EVENT,
    label: 'Event category',
    parentKey: 'parent',
    hasParent: true,
    hasDescription: false,
  },
  'news-categories': {
    type: CmsCategoryType.NEWS,
    label: 'News category',
    parentKey: 'category',
    hasParent: true,
    hasDescription: false,
  },
  'portfolio-categories': {
    type: CmsCategoryType.PORTFOLIO,
    label: 'Portfolio category',
    parentKey: null,
    hasParent: false,
    hasDescription: true,
  },
  'tutorial-categories': {
    type: CmsCategoryType.TUTORIAL,
    label: 'Tutorial category',
    parentKey: 'category',
    hasParent: true,
    hasDescription: false,
  },
} as const;

type CmsCategoryResource = keyof typeof cmsCategoryResources;
type CmsCategoryConfig = (typeof cmsCategoryResources)[CmsCategoryResource];

const referenceDataResources = {
  countries: { label: 'Country' },
  currencies: { label: 'Currency' },
} as const;

type ReferenceDataResource = keyof typeof referenceDataResources;

interface PermissionNodeDefinition {
  id: string;
  pid: 0 | string;
  nodeName: string;
  add?: boolean;
  edit?: boolean;
  delete?: boolean;
}

const adminPermissionNodes: PermissionNodeDefinition[] = [
  { id: 'dashboard', pid: 0, nodeName: 'Dashboard' },
  { id: 'user-management', pid: 0, nodeName: 'User management' },
  {
    id: 'users',
    pid: 'user-management',
    nodeName: 'Users',
    add: true,
    edit: true,
    delete: true,
  },
  {
    id: 'registrations',
    pid: 'user-management',
    nodeName: 'Registrations',
    edit: true,
  },
  {
    id: 'agent-advertiser',
    pid: 'user-management',
    nodeName: 'Agent and advertiser',
    add: true,
    edit: true,
    delete: true,
  },
  {
    id: 'roles',
    pid: 'user-management',
    nodeName: 'Roles and permissions',
    add: true,
    edit: true,
    delete: true,
  },
  { id: 'property-management', pid: 0, nodeName: 'Property management' },
  {
    id: 'properties',
    pid: 'property-management',
    nodeName: 'Properties',
    add: true,
    edit: true,
    delete: true,
  },
  { id: 'content-management', pid: 0, nodeName: 'Content management' },
  {
    id: 'videos',
    pid: 'content-management',
    nodeName: 'Videos',
    add: true,
    edit: true,
    delete: true,
  },
  {
    id: 'video-categories',
    pid: 'content-management',
    nodeName: 'Video categories',
    add: true,
    edit: true,
    delete: true,
  },
  {
    id: 'events',
    pid: 'content-management',
    nodeName: 'Events',
    add: true,
    edit: true,
    delete: true,
  },
  {
    id: 'news',
    pid: 'content-management',
    nodeName: 'News',
    add: true,
    edit: true,
    delete: true,
  },
  {
    id: 'portfolios',
    pid: 'content-management',
    nodeName: 'Portfolios',
    add: true,
    edit: true,
    delete: true,
  },
  {
    id: 'tutorials',
    pid: 'content-management',
    nodeName: 'Tutorials',
    add: true,
    edit: true,
    delete: true,
  },
  {
    id: 'faqs',
    pid: 'content-management',
    nodeName: 'FAQs',
    add: true,
    edit: true,
    delete: true,
  },
  {
    id: 'panel-questions',
    pid: 'content-management',
    nodeName: 'Panel questions',
    add: true,
    edit: true,
    delete: true,
  },
  { id: 'site-content', pid: 0, nodeName: 'Site content' },
  {
    id: 'features',
    pid: 'site-content',
    nodeName: 'Features',
    add: true,
    edit: true,
    delete: true,
  },
  {
    id: 'trusted-brands',
    pid: 'site-content',
    nodeName: 'Trusted brands',
    add: true,
    edit: true,
    delete: true,
  },
  {
    id: 'partners',
    pid: 'site-content',
    nodeName: 'Partners',
    add: true,
    edit: true,
    delete: true,
  },
  {
    id: 'release-notes',
    pid: 'site-content',
    nodeName: 'Release notes',
    add: true,
    edit: true,
    delete: true,
  },
  {
    id: 'social-links',
    pid: 'site-content',
    nodeName: 'Social links',
    add: true,
    edit: true,
    delete: true,
  },
  { id: 'billing', pid: 0, nodeName: 'Billing' },
  {
    id: 'packages',
    pid: 'billing',
    nodeName: 'Packages',
    add: true,
    edit: true,
    delete: true,
  },
  {
    id: 'plans',
    pid: 'billing',
    nodeName: 'Plans',
    add: true,
    edit: true,
    delete: true,
  },
  {
    id: 'subscriptions',
    pid: 'billing',
    nodeName: 'Subscriptions',
    edit: true,
  },
  { id: 'payments', pid: 'billing', nodeName: 'Payments', edit: true },
  {
    id: 'payment-gateways',
    pid: 'billing',
    nodeName: 'Payment gateways',
    edit: true,
  },
  { id: 'advertising', pid: 0, nodeName: 'Advertising' },
  {
    id: 'advertisements',
    pid: 'advertising',
    nodeName: 'Advertisements',
    edit: true,
    delete: true,
  },
  {
    id: 'ad-placements',
    pid: 'advertising',
    nodeName: 'Ad placements',
    add: true,
    edit: true,
    delete: true,
  },
  {
    id: 'ad-settings',
    pid: 'advertising',
    nodeName: 'Ad settings',
    edit: true,
  },
  { id: 'configuration', pid: 0, nodeName: 'Configuration' },
  {
    id: 'reference-data',
    pid: 'configuration',
    nodeName: 'Reference data',
    add: true,
    edit: true,
    delete: true,
  },
  {
    id: 'frontend-menu',
    pid: 'configuration',
    nodeName: 'Frontend menu',
    add: true,
    edit: true,
    delete: true,
  },
  {
    id: 'seo-metas',
    pid: 'configuration',
    nodeName: 'SEO metas',
    add: true,
    edit: true,
    delete: true,
  },
  {
    id: 'message-templates',
    pid: 'configuration',
    nodeName: 'Message templates',
    add: true,
    edit: true,
    delete: true,
  },
  { id: 'feedback', pid: 'configuration', nodeName: 'Feedback' },
  { id: 'subscribers', pid: 'configuration', nodeName: 'Subscribers' },
];

const adminPermissionNodeById = new Map(
  adminPermissionNodes.map((node) => [node.id, node]),
);

const adminUserInclude = {
  roles: true,
  adminRole: true,
  gender: true,
  religion: true,
  nationality: true,
  presentCountry: true,
  permanentCountry: true,
} satisfies Prisma.UserInclude;

type AdminUserRecord = Prisma.UserGetPayload<{
  include: typeof adminUserInclude;
}>;

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async userCounts() {
    const [totalUsers, roleGroups] = await Promise.all([
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.userRole.groupBy({
        by: ['role'],
        where: { user: { deletedAt: null } },
        orderBy: { role: 'asc' },
        _count: { _all: true },
      }),
    ]);
    const countFor = (role: RoleSlug) =>
      roleGroups.find((group) => group.role === role)?._count._all ?? 0;
    const category = (role: RoleSlug) => {
      const total = countFor(role);
      return {
        total,
        percentage: totalUsers
          ? Number(((total / totalUsers) * 100).toFixed(1))
          : 0,
      };
    };
    return {
      status: true,
      data: {
        total_users: totalUsers,
        counts: {
          kamaaina: category(RoleSlug.KAMAINA),
          military: category(RoleSlug.MILITARY),
          investor: category(RoleSlug.INVESTOR),
          agent: category(RoleSlug.AGENT),
          advertiser: category(RoleSlug.ADVERTISER),
          admin: category(RoleSlug.ADMIN),
        },
      },
    };
  }

  async dailyNewUsers(period: string) {
    const days = period === 'daily' ? 7 : period === 'weekly' ? 56 : 365;
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const users = await this.prisma.user.findMany({
      where: { createdAt: { gte: since }, deletedAt: null },
      select: { createdAt: true, roles: { select: { role: true } } },
      orderBy: { createdAt: 'desc' },
    });
    const groups = new Map<string, Record<string, number>>();
    for (const user of users) {
      const date = user.createdAt.toISOString().slice(0, 10);
      const counts = groups.get(date) ?? {};
      for (const { role } of user.roles) {
        const key = role.toLowerCase();
        counts[key] = (counts[key] ?? 0) + 1;
      }
      groups.set(date, counts);
    }
    return {
      status: true,
      data: {
        period,
        daily_counts: [...groups.entries()].map(([date, counts]) => ({
          date,
          counts: {
            kamaaina: { total: counts.kamaina ?? 0 },
            military: { total: counts.military ?? 0 },
            investor: { total: counts.investor ?? 0 },
            agent: { total: counts.agent ?? 0 },
            advertiser: { total: counts.advertiser ?? 0 },
          },
        })),
      },
    };
  }

  async recentUsers(limit: number) {
    const users = await this.prisma.user.findMany({
      where: { deletedAt: null },
      include: adminUserInclude,
      orderBy: { createdAt: 'desc' },
      take: Math.min(limit, 50),
    });
    return {
      status: true,
      data: {
        data: users.map((user) => this.userDto(user)),
        permissions,
      },
    };
  }

  async users(query: AdminListDto, role?: RoleSlug) {
    const where: Prisma.UserWhereInput = {
      deletedAt: query.trashed === 'only' ? { not: null } : null,
      ...(query.search && {
        OR: [
          { firstName: { contains: query.search, mode: 'insensitive' } },
          { lastName: { contains: query.search, mode: 'insensitive' } },
          { email: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
      ...(role && { roles: { some: { role } } }),
      ...(query.status !== undefined && {
        status: query.status === 1 ? 'ACTIVE' : 'SUSPENDED',
      }),
    };
    const [users, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        include: adminUserInclude,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.user.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: users.map((user) => this.userDto(user)),
        meta: paginationMeta(query.page, query.length, total),
        permissions,
      },
    };
  }

  async user(id: string) {
    const user = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      include: adminUserInclude,
    });
    if (!user) throw new NotFoundException('User not found');
    return { status: true, data: this.userDto(user) };
  }

  async usersSummary() {
    const where: Prisma.UserWhereInput = { deletedAt: null };
    const [total, verified, active, withTypes] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.count({
        where: { ...where, emailVerifiedAt: { not: null } },
      }),
      this.prisma.user.count({
        where: { ...where, status: 'ACTIVE' },
      }),
      this.prisma.user.count({
        where: {
          ...where,
          OR: [{ roles: { some: {} } }, { adminRoleId: { not: null } }],
        },
      }),
    ]);
    return {
      status: true,
      data: {
        total_users: total,
        total_verified_users: verified,
        total_active_users: active,
        total_users_with_user_types: withTypes,
      },
    };
  }

  async createAdminUser(userId: string, dto: AdminUserMutationDto) {
    const required = [
      ['first_name', dto.first_name],
      ['last_name', dto.last_name],
      ['email', dto.email],
      ['mobile', dto.mobile],
      ['dob', dto.dob],
      ['password', dto.password],
      ['password_confirmation', dto.password_confirmation],
    ] as const;
    const missing = required.find(([, value]) => !value?.trim());
    if (missing) {
      throw new BadRequestException(
        `${missing[0].replaceAll('_', ' ')} is required`,
      );
    }
    if (dto.password !== dto.password_confirmation) {
      throw new BadRequestException('Passwords do not match');
    }
    const email = dto.email!.trim().toLocaleLowerCase('en-US');
    await this.ensureUniqueAdminUserEmail(email);
    const references = await this.adminUserReferences(dto);
    const data = this.adminUserData(dto, references);
    const systemRoles = this.adminUserSystemRoles(dto, references.adminRole);
    const passwordHash = await hash(dto.password!, 12);
    const createdUserId = await this.prisma.$transaction(
      async (transaction) => {
        const created = await transaction.user.create({
          data: {
            ...data,
            firstName: this.requiredCmsField(dto.first_name, 'first_name'),
            lastName: this.requiredCmsField(dto.last_name, 'last_name'),
            email,
            passwordHash,
            currentRole: systemRoles[0] ?? null,
            onboardingComplete: true,
          } satisfies Prisma.UserUncheckedCreateInput,
          select: { id: true },
        });
        if (systemRoles.length > 0) {
          await transaction.userRole.createMany({
            data: systemRoles.map((role) => ({ userId: created.id, role })),
            skipDuplicates: true,
          });
        }
        return created.id;
      },
    );
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: createdUserId },
      include: adminUserInclude,
    });
    await this.audit(userId, 'create', 'User', user.id);
    return { status: true, data: this.userDto(user) };
  }

  async updateAdminUser(userId: string, id: string, dto: AdminUserMutationDto) {
    const existing = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      include: adminUserInclude,
    });
    if (!existing) throw new NotFoundException('User not found');
    if (dto.password && dto.password !== dto.password_confirmation) {
      throw new BadRequestException('Passwords do not match');
    }
    const email = dto.email?.trim().toLocaleLowerCase('en-US');
    if (email) await this.ensureUniqueAdminUserEmail(email, id);
    const references = await this.adminUserReferences(dto);
    const data = this.adminUserData(dto, references, existing);
    const systemRoles =
      dto.role_id !== undefined || dto.user_types !== undefined
        ? this.adminUserSystemRoles(dto, references.adminRole)
        : null;
    const user = await this.prisma.$transaction(async (transaction) => {
      if (systemRoles) {
        await transaction.userRole.deleteMany({
          where: {
            userId: id,
            role: { in: [RoleSlug.ADMIN, RoleSlug.CMS_MANAGER] },
          },
        });
        for (const role of systemRoles) {
          await transaction.userRole.upsert({
            where: { userId_role: { userId: id, role } },
            update: {},
            create: { userId: id, role },
          });
        }
      }
      return transaction.user.update({
        where: { id },
        data: {
          ...data,
          ...(email && { email }),
          ...(dto.password && {
            passwordHash: await hash(dto.password, 12),
          }),
          ...(systemRoles && { currentRole: systemRoles[0] ?? null }),
        },
        include: adminUserInclude,
      });
    });
    const statusOnly =
      Object.keys(dto).length === 1 && dto.status !== undefined;
    await this.audit(
      userId,
      statusOnly ? 'status-update' : 'update',
      'User',
      id,
      statusOnly ? { active: dto.status } : undefined,
    );
    return { status: true, data: this.userDto(user) };
  }

  async deleteAdminUser(userId: string, id: string) {
    if (userId === id) {
      throw new ConflictException('You cannot delete your own account');
    }
    const user = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: { id: true },
    });
    if (!user) throw new NotFoundException('User not found');
    await this.prisma.user.update({
      where: { id },
      data: { status: 'SUSPENDED', deletedAt: new Date() },
    });
    await this.audit(userId, 'delete', 'User', id);
    return { status: true, message: 'User moved to trash' };
  }

  async restoreAdminUser(userId: string, id: string) {
    const user = await this.prisma.user.findFirst({
      where: { id, deletedAt: { not: null } },
      select: { id: true },
    });
    if (!user) throw new NotFoundException('Trashed user not found');
    const restored = await this.prisma.user.update({
      where: { id },
      data: { deletedAt: null, status: 'ACTIVE' },
      include: adminUserInclude,
    });
    await this.audit(userId, 'restore', 'User', id);
    return { status: true, data: this.userDto(restored) };
  }

  async properties(query: AdminListDto) {
    const where: Prisma.PropertyWhereInput = {
      ...(query.search && {
        OR: [
          { name: { contains: query.search, mode: 'insensitive' } },
          { address: { contains: query.search, mode: 'insensitive' } },
          { city: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
      ...(query.status !== undefined && {
        status: query.status === 1 ? 'PUBLISHED' : { not: 'PUBLISHED' },
      }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.property.findMany({
        where,
        include: { agent: true, images: { orderBy: { sortOrder: 'asc' } } },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.property.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: items.map((item) => ({
          id: item.id,
          name: item.name,
          address: item.address,
          city: item.city,
          price: Number(item.price),
          status: item.status,
          image_url: item.images[0]?.url ?? null,
          agent: `${item.agent.firstName} ${item.agent.lastName}`,
          created_at: item.createdAt,
        })),
        meta: paginationMeta(query.page, query.length, total),
        permissions,
      },
    };
  }

  async advertisements(query: AdminAdvertisementQueryDto) {
    const statuses =
      query.approved_admin_status === 0
        ? [AdvertisementStatus.DRAFT, AdvertisementStatus.PENDING_REVIEW]
        : query.approved_admin_status === 1
          ? [
              AdvertisementStatus.ACTIVE,
              AdvertisementStatus.PAUSED,
              AdvertisementStatus.EXPIRED,
            ]
          : query.approved_admin_status === 2
            ? [AdvertisementStatus.REJECTED]
            : undefined;
    const where: Prisma.AdvertisementWhereInput = {
      deletedAt: null,
      ...(query.title && {
        title: { contains: query.title, mode: 'insensitive' },
      }),
      ...(statuses && { status: { in: statuses } }),
      ...(query.type !== undefined && { mediaType: query.type }),
      ...(query.start_date && {
        startsAt: { gte: new Date(query.start_date) },
      }),
      ...(query.end_date && { endsAt: { lte: new Date(query.end_date) } }),
    };
    const [items, total, setting] = await this.prisma.$transaction([
      this.prisma.advertisement.findMany({
        where,
        include: {
          advertiser: true,
          placement: true,
          events: { select: { type: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.advertisement.count({ where }),
      this.prisma.adSetting.findUnique({ where: { id: 'global' } }),
    ]);
    const rates = this.adRateValues(setting);
    return {
      status: 'success',
      data: {
        data: items.map((item) => this.advertisementDto(item, rates)),
        meta: paginationMeta(query.page, query.length, total),
      },
    };
  }

  async reviewAdvertisement(
    userId: string,
    id: string,
    approved: boolean,
    message?: string,
  ) {
    const existing = await this.prisma.advertisement.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) throw new NotFoundException('Advertisement not found');
    const item = await this.prisma.advertisement.update({
      where: { id },
      data: {
        status: approved
          ? AdvertisementStatus.ACTIVE
          : AdvertisementStatus.REJECTED,
      },
      include: {
        advertiser: true,
        placement: true,
        events: { select: { type: true } },
      },
    });
    await this.audit(
      userId,
      approved ? 'approve' : 'reject',
      'Advertisement',
      id,
      { message: message?.trim() || null },
    );
    const setting = await this.prisma.adSetting.findUnique({
      where: { id: 'global' },
    });
    return {
      status: 'success',
      data: this.advertisementDto(item, this.adRateValues(setting)),
    };
  }

  async adPlacements(query: AdPlacementListDto) {
    const where: Prisma.AdPlacementWhereInput = {
      deletedAt: null,
      ...(query.search && {
        OR: [
          { name: { contains: query.search, mode: 'insensitive' } },
          { slug: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.adPlacement.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.adPlacement.count({ where }),
    ]);
    return {
      status: 'success',
      data: {
        data: items.map((item) => this.adPlacementDto(item)),
        meta: paginationMeta(query.page, query.length, total),
        permissions,
      },
    };
  }

  async createAdPlacement(userId: string, dto: AdPlacementDto) {
    const input = this.adPlacementInput(dto);
    await this.ensureUniqueAdPlacementSlug(input.slug);
    const item = await this.prisma.adPlacement.create({
      data: {
        ...input,
        width: 1200,
        height: 320,
      },
    });
    await this.audit(userId, 'create', 'AdPlacement', item.id);
    return { status: 'success', data: this.adPlacementDto(item) };
  }

  async updateAdPlacement(userId: string, id: string, dto: AdPlacementDto) {
    await this.ensureAdPlacement(id);
    const input = this.adPlacementInput(dto);
    await this.ensureUniqueAdPlacementSlug(input.slug, id);
    const item = await this.prisma.adPlacement.update({
      where: { id },
      data: input,
    });
    await this.audit(userId, 'update', 'AdPlacement', id);
    return { status: 'success', data: this.adPlacementDto(item) };
  }

  async deleteAdPlacement(userId: string, id: string) {
    await this.ensureAdPlacement(id);
    await this.prisma.adPlacement.update({
      where: { id },
      data: { active: false, deletedAt: new Date() },
    });
    await this.audit(userId, 'delete', 'AdPlacement', id);
    return { status: 'success', message: 'Ad placement deleted' };
  }

  async adSettings() {
    const item = await this.prisma.adSetting.upsert({
      where: { id: 'global' },
      update: {},
      create: { id: 'global', cpcValue: 0.75, cpmValue: 8 },
    });
    return {
      status: 'success',
      data: {
        data: {
          cpc_value: Number(item.cpcValue),
          cpm_value: Number(item.cpmValue),
        },
        permissions: { edit: true },
      },
    };
  }

  async updateAdSettings(userId: string, dto: AdSettingsDto) {
    const item = await this.prisma.adSetting.upsert({
      where: { id: 'global' },
      update: { cpcValue: dto.cpc_value, cpmValue: dto.cpm_value },
      create: {
        id: 'global',
        cpcValue: dto.cpc_value,
        cpmValue: dto.cpm_value,
      },
    });
    await this.audit(userId, 'update', 'AdSetting', item.id, {
      cpc_value: dto.cpc_value,
      cpm_value: dto.cpm_value,
    });
    return {
      status: 'success',
      data: {
        cpc_value: Number(item.cpcValue),
        cpm_value: Number(item.cpmValue),
      },
    };
  }

  async frontendMenuPositions(query: AdminListDto) {
    const where: Prisma.FrontendMenuPositionWhereInput = {
      deletedAt: query.trashed === 'only' ? { not: null } : null,
      ...(query.search && {
        OR: [
          { name: { contains: query.search, mode: 'insensitive' } },
          { slug: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
      ...(query.status !== undefined && { active: query.status === 1 }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.frontendMenuPosition.findMany({
        where,
        orderBy: [{ serials: 'asc' }, { createdAt: 'desc' }],
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.frontendMenuPosition.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: items.map((item) => this.frontendMenuPositionDto(item)),
        meta: paginationMeta(query.page, query.length, total),
        permissions,
      },
    };
  }

  async createFrontendMenuPosition(
    userId: string,
    dto: FrontendMenuPositionDto,
  ) {
    const input = this.frontendMenuPositionInput(dto);
    await this.ensureUniqueFrontendMenuPositionSlug(input.slug);
    const item = await this.prisma.frontendMenuPosition.create({
      data: input,
    });
    await this.audit(userId, 'create', 'FrontendMenuPosition', item.id);
    return { status: true, data: this.frontendMenuPositionDto(item) };
  }

  async updateFrontendMenuPosition(
    userId: string,
    id: string,
    dto: FrontendMenuPositionDto,
  ) {
    await this.ensureFrontendMenuPosition(id);
    const input = this.frontendMenuPositionInput(dto);
    await this.ensureUniqueFrontendMenuPositionSlug(input.slug, id);
    const item = await this.prisma.frontendMenuPosition.update({
      where: { id },
      data: input,
    });
    await this.audit(userId, 'update', 'FrontendMenuPosition', id);
    return { status: true, data: this.frontendMenuPositionDto(item) };
  }

  async deleteFrontendMenuPosition(userId: string, id: string) {
    await this.ensureFrontendMenuPosition(id);
    await this.prisma.frontendMenuPosition.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    await this.audit(userId, 'delete', 'FrontendMenuPosition', id);
    return { status: true, message: 'Position moved to trash' };
  }

  async restoreFrontendMenuPosition(userId: string, id: string) {
    await this.ensureFrontendMenuPosition(id);
    const item = await this.prisma.frontendMenuPosition.update({
      where: { id },
      data: { deletedAt: null },
    });
    await this.audit(userId, 'restore', 'FrontendMenuPosition', id);
    return { status: true, data: this.frontendMenuPositionDto(item) };
  }

  async profileQuestions(query: ProfileQuestionListDto) {
    const where: Prisma.ProfileQuestionWhereInput = {
      deletedAt: null,
      ...(query.search && {
        OR: [
          { title: { contains: query.search, mode: 'insensitive' } },
          {
            answers: {
              some: {
                answerText: { contains: query.search, mode: 'insensitive' },
              },
            },
          },
        ],
      }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.profileQuestion.findMany({
        where,
        include: { answers: { orderBy: { sortOrder: 'asc' } } },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.profileQuestion.count({ where }),
    ]);
    return {
      status: 'success',
      data: {
        data: items.map((item) => this.profileQuestionDto(item)),
        meta: paginationMeta(query.page, query.length, total),
        permissions,
      },
    };
  }

  async createProfileQuestion(userId: string, dto: ProfileQuestionDto) {
    const input = this.profileQuestionInput(dto);
    const item = await this.prisma.profileQuestion.create({
      data: {
        title: input.title,
        active: input.active,
        answers: {
          create: input.answers.map((answerText, sortOrder) => ({
            answerText,
            sortOrder,
          })),
        },
      },
      include: { answers: { orderBy: { sortOrder: 'asc' } } },
    });
    await this.audit(userId, 'create', 'ProfileQuestion', item.id);
    return { status: 'success', data: this.profileQuestionDto(item) };
  }

  async updateProfileQuestion(
    userId: string,
    id: string,
    dto: ProfileQuestionDto,
  ) {
    await this.ensureProfileQuestion(id);
    const input = this.profileQuestionInput(dto);
    const item = await this.prisma.profileQuestion.update({
      where: { id },
      data: {
        title: input.title,
        active: input.active,
        answers: {
          deleteMany: {},
          create: input.answers.map((answerText, sortOrder) => ({
            answerText,
            sortOrder,
          })),
        },
      },
      include: { answers: { orderBy: { sortOrder: 'asc' } } },
    });
    await this.audit(userId, 'update', 'ProfileQuestion', id);
    return { status: 'success', data: this.profileQuestionDto(item) };
  }

  async deleteProfileQuestion(userId: string, id: string) {
    await this.ensureProfileQuestion(id);
    await this.prisma.profileQuestion.update({
      where: { id },
      data: { active: false, deletedAt: new Date() },
    });
    await this.audit(userId, 'delete', 'ProfileQuestion', id);
    return { status: 'success', message: 'Panel question deleted' };
  }

  async adminRoles(query: AdminListDto) {
    const where: Prisma.AdminRoleWhereInput = {
      deletedAt: query.trashed === 'only' ? { not: null } : null,
      ...(query.search && {
        roleName: { contains: query.search, mode: 'insensitive' },
      }),
      ...(query.status !== undefined && { active: query.status === 1 }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.adminRole.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.adminRole.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: items.map((item) => this.adminRoleDto(item)),
        permissions,
        meta: paginationMeta(query.page, query.length, total),
      },
    };
  }

  async adminRole(id: string) {
    const role = await this.ensureAdminRole(id);
    return { status: true, data: this.adminRoleDto(role) };
  }

  async createAdminRole(userId: string, dto: AdminRoleDto) {
    const input = this.adminRoleInput(dto);
    await this.ensureUniqueAdminRoleName(input.normalizedName);
    const role = await this.prisma.adminRole.create({ data: input });
    await this.audit(userId, 'create', 'AdminRole', role.id);
    return { status: true, data: this.adminRoleDto(role) };
  }

  async updateAdminRole(userId: string, id: string, dto: AdminRoleDto) {
    await this.ensureAdminRole(id);
    const input = this.adminRoleInput(dto);
    await this.ensureUniqueAdminRoleName(input.normalizedName, id);
    const role = await this.prisma.adminRole.update({
      where: { id },
      data: input,
    });
    await this.audit(userId, 'update', 'AdminRole', id);
    return { status: true, data: this.adminRoleDto(role) };
  }

  async deleteAdminRole(userId: string, id: string) {
    await this.ensureAdminRole(id);
    const assignedUsers = await this.prisma.user.count({
      where: { adminRoleId: id },
    });
    if (assignedUsers) {
      throw new ConflictException(
        'Role is assigned to users and cannot be deleted',
      );
    }
    await this.prisma.adminRole.update({
      where: { id },
      data: { active: false, deletedAt: new Date() },
    });
    await this.audit(userId, 'delete', 'AdminRole', id);
    return { status: true, message: 'Role moved to trash' };
  }

  async restoreAdminRole(userId: string, id: string) {
    const role = await this.prisma.adminRole.findFirst({
      where: { id, deletedAt: { not: null } },
    });
    if (!role) throw new NotFoundException('Trashed role not found');
    await this.ensureUniqueAdminRoleName(role.normalizedName, id);
    const restored = await this.prisma.adminRole.update({
      where: { id },
      data: { active: true, deletedAt: null },
    });
    await this.audit(userId, 'restore', 'AdminRole', id);
    return { status: true, data: this.adminRoleDto(restored) };
  }

  async adminRolePermissions(id: string) {
    const role = await this.prisma.adminRole.findFirst({
      where: { id, deletedAt: null },
      include: { permissions: true },
    });
    if (!role) throw new NotFoundException('Role not found');
    const assigned = new Map(
      role.permissions.map((permission) => [permission.nodeKey, permission]),
    );
    return {
      status: true,
      data: adminPermissionNodes.map((node) =>
        this.adminRolePermissionDto(node, assigned.get(node.id)),
      ),
    };
  }

  async updateAdminRolePermissions(
    userId: string,
    id: string,
    rows: AdminRolePermissionRowDto[],
  ) {
    await this.ensureAdminRole(id);
    const duplicateIds = rows.filter(
      (row, index) => rows.findIndex((item) => item.id === row.id) !== index,
    );
    if (duplicateIds.length) {
      throw new BadRequestException('Permission rows must be unique');
    }
    const assignments = rows.map((row) => {
      const node = adminPermissionNodeById.get(row.id);
      if (!node) throw new BadRequestException('Unknown permission node');
      const expected = this.adminRolePermissionKeys(node);
      for (const [key, value] of [
        ['viewp', row.viewp],
        ['addp', row.addp],
        ['editp', row.editp],
        ['deletep', row.deletep],
      ] as const) {
        const action = key.replace('p', '') as
          'view' | 'add' | 'edit' | 'delete';
        if (value != null && value !== expected[action]) {
          throw new BadRequestException('Invalid permission value');
        }
      }
      return {
        roleId: id,
        nodeKey: node.id,
        canView: row.viewp === expected.view,
        canAdd: Boolean(node.add && row.addp === expected.add),
        canEdit: Boolean(node.edit && row.editp === expected.edit),
        canDelete: Boolean(node.delete && row.deletep === expected.delete),
      };
    });
    await this.prisma.$transaction(async (transaction) => {
      await transaction.adminRolePermission.deleteMany({
        where: { roleId: id },
      });
      if (assignments.length) {
        await transaction.adminRolePermission.createMany({ data: assignments });
      }
    });
    await this.audit(userId, 'permissions-update', 'AdminRole', id, {
      selected: assignments.filter(
        (item) => item.canView || item.canAdd || item.canEdit || item.canDelete,
      ).length,
    });
    return { status: true, message: 'Role permissions updated' };
  }

  async videoCategories(query: VideoCategoryListDto) {
    const where: Prisma.VideoCategoryWhereInput = {
      deletedAt: null,
      ...(query.name && {
        OR: [
          { name: { contains: query.name, mode: 'insensitive' } },
          { slug: { contains: query.name, mode: 'insensitive' } },
          { description: { contains: query.name, mode: 'insensitive' } },
        ],
      }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.videoCategory.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.videoCategory.count({ where }),
    ]);
    return {
      status: 'success',
      data: {
        data: items.map((item) => this.videoCategoryDto(item)),
        meta: paginationMeta(query.page, query.length, total),
        permissions,
      },
    };
  }

  async createVideoCategory(userId: string, dto: VideoCategoryDto) {
    const input = this.videoCategoryInput(dto);
    await this.ensureUniqueVideoCategorySlug(input.slug);
    const item = await this.prisma.videoCategory.create({
      data: { ...input, image: dto.category_image?.trim() || null },
    });
    await this.audit(userId, 'create', 'VideoCategory', item.id);
    return { status: 'success', data: this.videoCategoryDto(item) };
  }

  async updateVideoCategory(userId: string, id: string, dto: VideoCategoryDto) {
    await this.ensureVideoCategory(id);
    const input = this.videoCategoryInput(dto);
    await this.ensureUniqueVideoCategorySlug(input.slug, id);
    const item = await this.prisma.videoCategory.update({
      where: { id },
      data: {
        ...input,
        ...(dto.category_image ? { image: dto.category_image.trim() } : {}),
      },
    });
    await this.audit(userId, 'update', 'VideoCategory', id);
    return { status: 'success', data: this.videoCategoryDto(item) };
  }

  async deleteVideoCategory(userId: string, id: string) {
    await this.ensureVideoCategory(id);
    await this.prisma.videoCategory.update({
      where: { id },
      data: { active: false, deletedAt: new Date() },
    });
    await this.audit(userId, 'delete', 'VideoCategory', id);
    return { status: 'success', message: 'Video category deleted' };
  }

  async seoMetas(query: AdminListDto) {
    const where: Prisma.SeoMetaWhereInput = {
      deletedAt: query.trashed === 'only' ? { not: null } : null,
      ...(query.search && {
        OR: [
          { title: { contains: query.search, mode: 'insensitive' } },
          { description: { contains: query.search, mode: 'insensitive' } },
          { slug: { contains: query.search, mode: 'insensitive' } },
          { keywords: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
      ...(query.status !== undefined && { active: query.status === 1 }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.seoMeta.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.seoMeta.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: items.map((item) => this.seoMetaDto(item)),
        meta: paginationMeta(query.page, query.length, total),
        permissions,
      },
    };
  }

  async createSeoMeta(userId: string, dto: SeoMetaDto) {
    const input = this.seoMetaInput(dto);
    await this.ensureUniqueSeoMetaSlug(input.slug);
    const item = await this.prisma.seoMeta.create({ data: input });
    await this.audit(userId, 'create', 'SeoMeta', item.id);
    return { status: true, data: this.seoMetaDto(item) };
  }

  async updateSeoMeta(userId: string, id: string, dto: SeoMetaDto) {
    const current = await this.ensureSeoMeta(id);
    const input = this.seoMetaInput(dto, current);
    await this.ensureUniqueSeoMetaSlug(input.slug, id);
    const item = await this.prisma.seoMeta.update({
      where: { id },
      data: input,
    });
    await this.audit(userId, 'update', 'SeoMeta', id);
    return { status: true, data: this.seoMetaDto(item) };
  }

  async deleteSeoMeta(userId: string, id: string) {
    await this.ensureSeoMeta(id);
    await this.prisma.seoMeta.update({
      where: { id },
      data: { active: false, deletedAt: new Date() },
    });
    await this.audit(userId, 'delete', 'SeoMeta', id);
    return { status: true, message: 'Meta moved to trash' };
  }

  async restoreSeoMeta(userId: string, id: string) {
    const item = await this.prisma.seoMeta.findFirst({
      where: { id, deletedAt: { not: null } },
      select: { id: true },
    });
    if (!item) throw new NotFoundException('Trashed meta not found');
    const restored = await this.prisma.seoMeta.update({
      where: { id },
      data: { active: true, deletedAt: null },
    });
    await this.audit(userId, 'restore', 'SeoMeta', id);
    return { status: true, data: this.seoMetaDto(restored) };
  }

  async emailSubscribers(query: AdminListDto) {
    const where: Prisma.EmailSubscriberWhereInput = {
      ...(query.search && {
        email: { contains: query.search, mode: 'insensitive' },
      }),
      ...(query.status !== undefined && { active: query.status === 1 }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.emailSubscriber.findMany({
        where,
        orderBy: { subscribedAt: 'desc' },
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.emailSubscriber.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: items.map((item) => ({
          id: item.id,
          email: item.email,
          subscribed_at: item.subscribedAt,
          expires_at: item.expiresAt,
          is_active: item.active ? 1 : 0,
        })),
        meta: paginationMeta(query.page, query.length, total),
      },
    };
  }

  menu() {
    return {
      status: true,
      data: [
        {
          label: 'Analytics',
          route: '/admin-panel/user-analytics',
          icon: 'analytics',
        },
        { label: 'Users', route: '/admin-panel/users', icon: 'users' },
        {
          label: 'Properties',
          route: '/admin-panel/properties',
          icon: 'building',
        },
        { label: 'Languages', route: '/admin-panel/languages', icon: 'file' },
        { label: 'Genders', route: '/admin-panel/genders', icon: 'file' },
        { label: 'Tags', route: '/admin-panel/tags', icon: 'file' },
        { label: 'Years', route: '/admin-panel/years', icon: 'file' },
        {
          label: 'Professions',
          route: '/admin-panel/professions',
          icon: 'file',
        },
        {
          label: 'Event categories',
          route: '/admin-panel/event-categories',
          icon: 'file',
        },
        {
          label: 'News categories',
          route: '/admin-panel/news-categories',
          icon: 'file',
        },
        {
          label: 'Portfolio categories',
          route: '/admin-panel/portfolio-categories',
          icon: 'file',
        },
        {
          label: 'Tutorial categories',
          route: '/admin-panel/tutorial-categories',
          icon: 'file',
        },
        { label: 'FAQ', route: '/admin-panel/faq', icon: 'file' },
        {
          label: 'Subscriptions',
          route: '/admin-panel/subscriptions',
          icon: 'analytics',
        },
        {
          label: 'Advertisements',
          route: '/admin-panel/advertisements',
          icon: 'megaphone',
        },
        {
          label: 'Ad placements',
          route: '/admin-panel/ads-places',
          icon: 'megaphone',
        },
        {
          label: 'Ad settings',
          route: '/admin-panel/ads-settings',
          icon: 'settings',
        },
        {
          label: 'Frontend menu positions',
          route: '/admin-panel/frontend-menu-position',
          icon: 'settings',
        },
        {
          label: 'Panel questions',
          route: '/admin-panel/panel-questions',
          icon: 'file',
        },
        {
          label: 'Video categories',
          route: '/admin-panel/categories',
          icon: 'file',
        },
        { label: 'Metas', route: '/admin-panel/metas', icon: 'file' },
        {
          label: 'Subscribers',
          route: '/admin-panel/subscribes',
          icon: 'users',
        },
      ],
    };
  }

  async languages(query: AdminListDto) {
    const where: Prisma.LanguageWhereInput = {
      deletedAt: query.trashed === 'only' ? { not: null } : null,
      ...(query.search && {
        name: { contains: query.search, mode: 'insensitive' },
      }),
      ...(query.status !== undefined && { active: query.status === 1 }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.language.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.language.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: items.map((item) => this.languageDto(item)),
        meta: paginationMeta(query.page, query.length, total),
        permissions,
      },
    };
  }

  async createLanguage(userId: string, dto: LanguageDto) {
    const base =
      dto.language_name
        .toLowerCase()
        .replace(/[^a-z]/g, '')
        .slice(0, 5) || 'lang';
    const existing = await this.prisma.language.findUnique({
      where: { code: base },
    });
    const language = await this.prisma.language.create({
      data: {
        name: dto.language_name,
        code: existing ? `${base}-${randomUUID().slice(0, 4)}` : base,
        active: dto.status === 1,
      },
    });
    await this.audit(userId, 'create', 'Language', language.id);
    return { status: true, data: this.languageDto(language) };
  }

  async updateLanguage(userId: string, id: string, dto: LanguageDto) {
    await this.ensureLanguage(id);
    const language = await this.prisma.language.update({
      where: { id },
      data: { name: dto.language_name, active: dto.status === 1 },
    });
    await this.audit(userId, 'update', 'Language', id);
    return { status: true, data: this.languageDto(language) };
  }

  async deleteLanguage(userId: string, id: string) {
    await this.ensureLanguage(id);
    await this.prisma.language.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    await this.audit(userId, 'delete', 'Language', id);
    return { status: true, message: 'Language moved to trash' };
  }

  async restoreLanguage(userId: string, id: string) {
    await this.ensureLanguage(id);
    const language = await this.prisma.language.update({
      where: { id },
      data: { deletedAt: null },
    });
    await this.audit(userId, 'restore', 'Language', id);
    return { status: true, data: this.languageDto(language) };
  }

  async customerReviews(query: AdminListDto) {
    const where: Prisma.CustomerReviewWhereInput = {
      deletedAt: query.trashed === 'only' ? { not: null } : null,
      ...(query.search && {
        OR: [
          { name: { contains: query.search, mode: 'insensitive' } },
          { review: { contains: query.search, mode: 'insensitive' } },
          {
            plan: {
              name: { contains: query.search, mode: 'insensitive' },
            },
          },
        ],
      }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.customerReview.findMany({
        where,
        include: { plan: true },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.customerReview.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: items.map((item) => this.customerReviewDto(item)),
        meta: paginationMeta(query.page, query.length, total),
        permissions,
      },
    };
  }

  async createCustomerReview(userId: string, dto: CustomerReviewDto) {
    await this.ensurePlan(dto.plan_id);
    const review = await this.prisma.customerReview.create({
      data: this.customerReviewInput(dto),
      include: { plan: true },
    });
    await this.audit(userId, 'create', 'CustomerReview', review.id);
    return { status: true, data: this.customerReviewDto(review) };
  }

  async updateCustomerReview(
    userId: string,
    id: string,
    dto: CustomerReviewDto,
  ) {
    await Promise.all([
      this.ensureCustomerReview(id),
      this.ensurePlan(dto.plan_id),
    ]);
    const review = await this.prisma.customerReview.update({
      where: { id },
      data: this.customerReviewInput(dto),
      include: { plan: true },
    });
    await this.audit(userId, 'update', 'CustomerReview', id);
    return { status: true, data: this.customerReviewDto(review) };
  }

  async deleteCustomerReview(userId: string, id: string) {
    await this.ensureCustomerReview(id);
    await this.prisma.customerReview.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    await this.audit(userId, 'delete', 'CustomerReview', id);
    return { status: true, message: 'Customer review moved to trash' };
  }

  async restoreCustomerReview(userId: string, id: string) {
    await this.ensureCustomerReview(id);
    const review = await this.prisma.customerReview.update({
      where: { id },
      data: { deletedAt: null },
      include: { plan: true },
    });
    await this.audit(userId, 'restore', 'CustomerReview', id);
    return { status: true, data: this.customerReviewDto(review) };
  }

  async leadStatuses(query: AdminListDto) {
    const where: Prisma.LeadStatusOptionWhereInput = {
      deletedAt: null,
      ...(query.search && {
        name: { contains: query.search, mode: 'insensitive' },
      }),
      ...(query.status !== undefined && { active: query.status === 1 }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.leadStatusOption.findMany({
        where,
        orderBy: { createdAt: 'asc' },
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.leadStatusOption.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: items.map((item) => this.leadStatusDto(item)),
        meta: paginationMeta(query.page, query.length, total),
        permissions,
      },
    };
  }

  async createLeadStatus(userId: string, dto: LeadStatusDto) {
    const input = this.leadStatusInput(dto);
    await this.ensureUniqueLeadStatus(input.normalizedName);
    const item = await this.prisma.leadStatusOption.create({ data: input });
    await this.audit(userId, 'create', 'LeadStatusOption', item.id);
    return { status: true, data: this.leadStatusDto(item) };
  }

  async updateLeadStatus(userId: string, id: string, dto: LeadStatusDto) {
    await this.ensureLeadStatus(id);
    const input = this.leadStatusInput(dto);
    await this.ensureUniqueLeadStatus(input.normalizedName, id);
    const item = await this.prisma.leadStatusOption.update({
      where: { id },
      data: input,
    });
    await this.audit(userId, 'update', 'LeadStatusOption', id);
    return { status: true, data: this.leadStatusDto(item) };
  }

  async deleteLeadStatus(userId: string, id: string) {
    await this.ensureLeadStatus(id);
    await this.prisma.leadStatusOption.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    await this.audit(userId, 'delete', 'LeadStatusOption', id);
    return { status: true, message: 'Lead status deleted' };
  }

  async questionGroups(query: AdminListDto) {
    const where: Prisma.QuestionGroupWhereInput = {
      deletedAt: query.trashed === 'only' ? { not: null } : null,
      ...(query.search && {
        name: { contains: query.search, mode: 'insensitive' },
      }),
      ...(query.status !== undefined && { active: query.status === 1 }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.questionGroup.findMany({
        where,
        orderBy: { createdAt: 'asc' },
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.questionGroup.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: items.map((item) => this.questionGroupDto(item)),
        meta: paginationMeta(query.page, query.length, total),
        permissions,
      },
    };
  }

  async createQuestionGroup(userId: string, dto: QuestionGroupDto) {
    const input = this.questionGroupInput(dto);
    await this.ensureUniqueQuestionGroup(input.normalizedName);
    const item = await this.prisma.questionGroup.create({ data: input });
    await this.audit(userId, 'create', 'QuestionGroup', item.id);
    return { status: true, data: this.questionGroupDto(item) };
  }

  async updateQuestionGroup(userId: string, id: string, dto: QuestionGroupDto) {
    await this.ensureQuestionGroup(id);
    const input = this.questionGroupInput(dto);
    await this.ensureUniqueQuestionGroup(input.normalizedName, id);
    const item = await this.prisma.questionGroup.update({
      where: { id },
      data: input,
    });
    await this.audit(userId, 'update', 'QuestionGroup', id);
    return { status: true, data: this.questionGroupDto(item) };
  }

  async deleteQuestionGroup(userId: string, id: string) {
    await this.ensureQuestionGroup(id);
    await this.prisma.questionGroup.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    await this.audit(userId, 'delete', 'QuestionGroup', id);
    return { status: true, message: 'Question group moved to trash' };
  }

  async restoreQuestionGroup(userId: string, id: string) {
    await this.ensureQuestionGroup(id);
    const item = await this.prisma.questionGroup.update({
      where: { id },
      data: { deletedAt: null },
    });
    await this.audit(userId, 'restore', 'QuestionGroup', id);
    return { status: true, data: this.questionGroupDto(item) };
  }

  async features(query: AdminListDto) {
    const where: Prisma.SiteFeatureWhereInput = {
      deletedAt: query.trashed === 'only' ? { not: null } : null,
      ...(query.search && {
        OR: [
          { name: { contains: query.search, mode: 'insensitive' } },
          { description: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
      ...(query.status !== undefined && { active: query.status === 1 }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.siteFeature.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.siteFeature.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: items.map((item) => this.featureDto(item)),
        meta: paginationMeta(query.page, query.length, total),
        permissions,
      },
    };
  }

  async createFeature(userId: string, dto: FeatureDto) {
    const input = this.featureInput(dto);
    await this.ensureUniqueFeature(input.normalizedName);
    const item = await this.prisma.siteFeature.create({ data: input });
    await this.audit(userId, 'create', 'SiteFeature', item.id);
    return { status: true, data: this.featureDto(item) };
  }

  async updateFeature(userId: string, id: string, dto: FeatureDto) {
    await this.ensureFeature(id);
    const input = this.featureInput(dto);
    await this.ensureUniqueFeature(input.normalizedName, id);
    const item = await this.prisma.siteFeature.update({
      where: { id },
      data: input,
    });
    await this.audit(userId, 'update', 'SiteFeature', id);
    return { status: true, data: this.featureDto(item) };
  }

  async deleteFeature(userId: string, id: string) {
    await this.ensureFeature(id);
    await this.prisma.siteFeature.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    await this.audit(userId, 'delete', 'SiteFeature', id);
    return { status: true, message: 'Feature moved to trash' };
  }

  async restoreFeature(userId: string, id: string) {
    await this.ensureFeature(id);
    const item = await this.prisma.siteFeature.update({
      where: { id },
      data: { deletedAt: null },
    });
    await this.audit(userId, 'restore', 'SiteFeature', id);
    return { status: true, data: this.featureDto(item) };
  }

  async socialLinks(query: AdminListDto) {
    const where: Prisma.SocialLinkWhereInput = {
      deletedAt: query.trashed === 'only' ? { not: null } : null,
      ...(query.search && {
        OR: [
          { socialTitle: { contains: query.search, mode: 'insensitive' } },
          { url: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
      ...(query.status !== undefined && { active: query.status === 1 }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.socialLink.findMany({
        where,
        orderBy: [{ hierarchy: 'asc' }, { createdAt: 'asc' }],
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.socialLink.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: items.map((item) => this.socialLinkDto(item)),
        meta: paginationMeta(query.page, query.length, total),
        permissions,
      },
    };
  }

  async createSocialLink(userId: string, dto: SocialLinkDto) {
    const item = await this.prisma.socialLink.create({
      data: this.socialLinkInput(dto),
    });
    await this.audit(userId, 'create', 'SocialLink', item.id);
    return { status: true, data: this.socialLinkDto(item) };
  }

  async updateSocialLink(userId: string, id: string, dto: SocialLinkDto) {
    await this.ensureSocialLink(id);
    const item = await this.prisma.socialLink.update({
      where: { id },
      data: this.socialLinkInput(dto),
    });
    await this.audit(userId, 'update', 'SocialLink', id);
    return { status: true, data: this.socialLinkDto(item) };
  }

  async deleteSocialLink(userId: string, id: string) {
    await this.ensureSocialLink(id);
    await this.prisma.socialLink.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    await this.audit(userId, 'delete', 'SocialLink', id);
    return { status: true, message: 'Social link moved to trash' };
  }

  async restoreSocialLink(userId: string, id: string) {
    await this.ensureSocialLink(id);
    const item = await this.prisma.socialLink.update({
      where: { id },
      data: { deletedAt: null },
    });
    await this.audit(userId, 'restore', 'SocialLink', id);
    return { status: true, data: this.socialLinkDto(item) };
  }

  async trustedBrands(query: AdminListDto) {
    const where: Prisma.TrustedBrandWhereInput = {
      deletedAt: query.trashed === 'only' ? { not: null } : null,
      ...(query.search && {
        OR: [
          { title: { contains: query.search, mode: 'insensitive' } },
          { slug: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
      ...(query.status !== undefined && { active: query.status === 1 }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.trustedBrand.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.trustedBrand.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: items.map((item) => this.trustedBrandDto(item)),
        meta: paginationMeta(query.page, query.length, total),
        permissions,
      },
    };
  }

  async createTrustedBrand(userId: string, dto: TrustedBrandDto) {
    const input = this.trustedBrandInput(dto);
    const photo = this.requiredCmsField(dto.photo, 'photo');
    await this.ensureUniqueTrustedBrandSlug(input.slug);
    const item = await this.prisma.trustedBrand.create({
      data: { ...input, photo },
    });
    await this.audit(userId, 'create', 'TrustedBrand', item.id);
    return { status: true, data: this.trustedBrandDto(item) };
  }

  async updateTrustedBrand(userId: string, id: string, dto: TrustedBrandDto) {
    await this.ensureTrustedBrand(id);
    const input = this.trustedBrandInput(dto);
    await this.ensureUniqueTrustedBrandSlug(input.slug, id);
    const item = await this.prisma.trustedBrand.update({
      where: { id },
      data: {
        ...input,
        ...(dto.photo
          ? { photo: this.requiredCmsField(dto.photo, 'photo') }
          : {}),
      },
    });
    await this.audit(userId, 'update', 'TrustedBrand', id);
    return { status: true, data: this.trustedBrandDto(item) };
  }

  async deleteTrustedBrand(userId: string, id: string) {
    await this.ensureTrustedBrand(id);
    await this.prisma.trustedBrand.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    await this.audit(userId, 'delete', 'TrustedBrand', id);
    return { status: true, message: 'Trusted brand moved to trash' };
  }

  async restoreTrustedBrand(userId: string, id: string) {
    await this.ensureTrustedBrand(id);
    const item = await this.prisma.trustedBrand.update({
      where: { id },
      data: { deletedAt: null },
    });
    await this.audit(userId, 'restore', 'TrustedBrand', id);
    return { status: true, data: this.trustedBrandDto(item) };
  }

  async partners(query: AdminListDto) {
    const where: Prisma.PartnerWhereInput = {
      deletedAt: query.trashed === 'only' ? { not: null } : null,
      ...(query.search && {
        OR: [
          { name: { contains: query.search, mode: 'insensitive' } },
          { shortDesc: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
      ...(query.status !== undefined && { active: query.status === 1 }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.partner.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.partner.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: items.map((item) => this.partnerDto(item)),
        meta: paginationMeta(query.page, query.length, total),
        permissions,
      },
    };
  }

  async createPartner(userId: string, dto: PartnerDto) {
    const input = this.partnerInput(dto);
    const logo = this.requiredCmsField(dto.logo, 'logo');
    await this.ensureUniquePartner(input.normalizedName);
    const item = await this.prisma.partner.create({
      data: { ...input, logo },
    });
    await this.audit(userId, 'create', 'Partner', item.id);
    return { status: true, data: this.partnerDto(item) };
  }

  async updatePartner(userId: string, id: string, dto: PartnerDto) {
    await this.ensurePartner(id);
    const input = this.partnerInput(dto);
    await this.ensureUniquePartner(input.normalizedName, id);
    const item = await this.prisma.partner.update({
      where: { id },
      data: {
        ...input,
        ...(dto.logo ? { logo: this.requiredCmsField(dto.logo, 'logo') } : {}),
      },
    });
    await this.audit(userId, 'update', 'Partner', id);
    return { status: true, data: this.partnerDto(item) };
  }

  async deletePartner(userId: string, id: string) {
    await this.ensurePartner(id);
    await this.prisma.partner.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    await this.audit(userId, 'delete', 'Partner', id);
    return { status: true, message: 'Partner moved to trash' };
  }

  async restorePartner(userId: string, id: string) {
    await this.ensurePartner(id);
    const item = await this.prisma.partner.update({
      where: { id },
      data: { deletedAt: null },
    });
    await this.audit(userId, 'restore', 'Partner', id);
    return { status: true, data: this.partnerDto(item) };
  }

  async releaseNotes(query: AdminListDto) {
    const where: Prisma.ReleaseNoteWhereInput = {
      deletedAt: query.trashed === 'only' ? { not: null } : null,
      ...(query.search && {
        OR: [
          { title: { contains: query.search, mode: 'insensitive' } },
          { versionName: { contains: query.search, mode: 'insensitive' } },
          { slug: { contains: query.search, mode: 'insensitive' } },
          { details: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
      ...(query.status !== undefined && { active: query.status === 1 }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.releaseNote.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.releaseNote.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: items.map((item) => this.releaseNoteDto(item)),
        meta: paginationMeta(query.page, query.length, total),
        permissions,
      },
    };
  }

  async createReleaseNote(userId: string, dto: ReleaseNoteDto) {
    const input = this.releaseNoteInput(dto);
    await this.ensureUniqueReleaseNoteSlug(input.slug);
    const item = await this.prisma.releaseNote.create({ data: input });
    await this.audit(userId, 'create', 'ReleaseNote', item.id);
    return { status: true, data: this.releaseNoteDto(item) };
  }

  async updateReleaseNote(userId: string, id: string, dto: ReleaseNoteDto) {
    await this.ensureReleaseNote(id);
    const input = this.releaseNoteInput(dto);
    await this.ensureUniqueReleaseNoteSlug(input.slug, id);
    const item = await this.prisma.releaseNote.update({
      where: { id },
      data: input,
    });
    await this.audit(userId, 'update', 'ReleaseNote', id);
    return { status: true, data: this.releaseNoteDto(item) };
  }

  async deleteReleaseNote(userId: string, id: string) {
    await this.ensureReleaseNote(id);
    await this.prisma.releaseNote.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    await this.audit(userId, 'delete', 'ReleaseNote', id);
    return { status: true, message: 'Release note moved to trash' };
  }

  async restoreReleaseNote(userId: string, id: string) {
    await this.ensureReleaseNote(id);
    const item = await this.prisma.releaseNote.update({
      where: { id },
      data: { deletedAt: null },
    });
    await this.audit(userId, 'restore', 'ReleaseNote', id);
    return { status: true, data: this.releaseNoteDto(item) };
  }

  async messageTemplates(type: MessageTemplateType, query: AdminListDto) {
    const where: Prisma.MessageTemplateWhereInput = {
      type,
      deletedAt: query.trashed === 'only' ? { not: null } : null,
      ...(query.search && {
        OR: [
          { name: { contains: query.search, mode: 'insensitive' } },
          { slug: { contains: query.search, mode: 'insensitive' } },
          { emailSubject: { contains: query.search, mode: 'insensitive' } },
          { body: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
      ...(query.status !== undefined && { active: query.status === 1 }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.messageTemplate.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.messageTemplate.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: items.map((item) => this.messageTemplateDto(item)),
        meta: paginationMeta(query.page, query.length, total),
        permissions,
      },
    };
  }

  createEmailTemplate(userId: string, dto: EmailTemplateDto) {
    return this.createMessageTemplate(
      userId,
      MessageTemplateType.EMAIL,
      this.emailTemplateInput(dto),
    );
  }

  updateEmailTemplate(userId: string, id: string, dto: EmailTemplateDto) {
    return this.updateMessageTemplate(
      userId,
      MessageTemplateType.EMAIL,
      id,
      this.emailTemplateInput(dto),
    );
  }

  createSmsTemplate(userId: string, dto: SmsTemplateDto) {
    return this.createMessageTemplate(
      userId,
      MessageTemplateType.SMS,
      this.smsTemplateInput(dto),
    );
  }

  updateSmsTemplate(userId: string, id: string, dto: SmsTemplateDto) {
    return this.updateMessageTemplate(
      userId,
      MessageTemplateType.SMS,
      id,
      this.smsTemplateInput(dto),
    );
  }

  async deleteMessageTemplate(
    userId: string,
    type: MessageTemplateType,
    id: string,
  ) {
    await this.ensureMessageTemplate(type, id);
    await this.prisma.messageTemplate.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    await this.audit(userId, 'delete', 'MessageTemplate', id, { type });
    return {
      status: true,
      message: `${this.messageTemplateLabel(type)} moved to trash`,
    };
  }

  async restoreMessageTemplate(
    userId: string,
    type: MessageTemplateType,
    id: string,
  ) {
    await this.ensureMessageTemplate(type, id);
    const item = await this.prisma.messageTemplate.update({
      where: { id },
      data: { deletedAt: null },
    });
    await this.audit(userId, 'restore', 'MessageTemplate', id, { type });
    return { status: true, data: this.messageTemplateDto(item) };
  }

  cmsResources(
    resource: string,
    query: AdminListDto,
    professionRoutes: boolean,
  ) {
    if (this.isReferenceDataResource(resource)) {
      if (professionRoutes) {
        throw new NotFoundException('CMS resource route not found');
      }
      return this.referenceData(resource, query);
    }
    if (this.isCmsCategoryResource(resource)) {
      if (professionRoutes) {
        throw new NotFoundException('CMS resource route not found');
      }
      return this.cmsCategories(resource, query);
    }
    return this.simpleCmsOptions(resource, query, professionRoutes);
  }

  createCmsResource(
    userId: string,
    resource: string,
    dto: AdminCmsResourceDto,
    professionRoutes: boolean,
  ) {
    if (this.isReferenceDataResource(resource)) {
      if (professionRoutes) {
        throw new NotFoundException('CMS resource route not found');
      }
      return this.createReferenceData(userId, resource, dto);
    }
    if (this.isCmsCategoryResource(resource)) {
      if (professionRoutes) {
        throw new NotFoundException('CMS resource route not found');
      }
      return this.createCmsCategory(userId, resource, dto);
    }
    return this.createSimpleCmsOption(userId, resource, dto, professionRoutes);
  }

  updateCmsResource(
    userId: string,
    resource: string,
    id: string,
    dto: AdminCmsResourceDto,
    professionRoutes: boolean,
  ) {
    if (this.isReferenceDataResource(resource)) {
      if (professionRoutes) {
        throw new NotFoundException('CMS resource route not found');
      }
      return this.updateReferenceData(userId, resource, id, dto);
    }
    if (this.isCmsCategoryResource(resource)) {
      if (professionRoutes) {
        throw new NotFoundException('CMS resource route not found');
      }
      return this.updateCmsCategory(userId, resource, id, dto);
    }
    return this.updateSimpleCmsOption(
      userId,
      resource,
      id,
      dto,
      professionRoutes,
    );
  }

  deleteCmsResource(
    userId: string,
    resource: string,
    id: string,
    professionRoutes: boolean,
  ) {
    if (this.isReferenceDataResource(resource)) {
      if (professionRoutes) {
        throw new NotFoundException('CMS resource route not found');
      }
      return this.deleteReferenceData(userId, resource, id);
    }
    if (this.isCmsCategoryResource(resource)) {
      if (professionRoutes) {
        throw new NotFoundException('CMS resource route not found');
      }
      return this.deleteCmsCategory(userId, resource, id);
    }
    return this.deleteSimpleCmsOption(userId, resource, id, professionRoutes);
  }

  restoreCmsResource(userId: string, resource: string, id: string) {
    if (this.isReferenceDataResource(resource)) {
      return this.restoreReferenceData(userId, resource, id);
    }
    if (this.isCmsCategoryResource(resource)) {
      return this.restoreCmsCategory(userId, resource, id);
    }
    return this.restoreSimpleCmsOption(userId, resource, id);
  }

  private referenceData(resource: ReferenceDataResource, query: AdminListDto) {
    return resource === 'countries'
      ? this.countries(query)
      : this.currencies(query);
  }

  private async countries(query: AdminListDto) {
    const numericSearch =
      query.search && /^\d{1,3}$/.test(query.search)
        ? Number(query.search)
        : undefined;
    const where: Prisma.CountryWhereInput = {
      deletedAt: query.trashed === 'only' ? { not: null } : null,
      ...(query.search && {
        OR: [
          { enShortName: { contains: query.search, mode: 'insensitive' } },
          { nationality: { contains: query.search, mode: 'insensitive' } },
          { alpha2Code: { contains: query.search, mode: 'insensitive' } },
          { alpha3Code: { contains: query.search, mode: 'insensitive' } },
          ...(numericSearch === undefined ? [] : [{ numCode: numericSearch }]),
        ],
      }),
      ...(query.status !== undefined && { active: query.status === 1 }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.country.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.country.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: items.map((item) => this.countryDto(item)),
        meta: paginationMeta(query.page, query.length, total),
        permissions,
      },
    };
  }

  private async currencies(query: AdminListDto) {
    const where: Prisma.CurrencyWhereInput = {
      deletedAt: query.trashed === 'only' ? { not: null } : null,
      ...(query.search && {
        OR: [
          { name: { contains: query.search, mode: 'insensitive' } },
          { code: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
      ...(query.status !== undefined && { active: query.status === 1 }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.currency.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.currency.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: items.map((item) => this.currencyDto(item)),
        meta: paginationMeta(query.page, query.length, total),
        permissions,
      },
    };
  }

  private createReferenceData(
    userId: string,
    resource: ReferenceDataResource,
    dto: AdminCmsResourceDto,
  ) {
    return resource === 'countries'
      ? this.createCountry(userId, dto)
      : this.createCurrency(userId, dto);
  }

  private updateReferenceData(
    userId: string,
    resource: ReferenceDataResource,
    id: string,
    dto: AdminCmsResourceDto,
  ) {
    return resource === 'countries'
      ? this.updateCountry(userId, id, dto)
      : this.updateCurrency(userId, id, dto);
  }

  private deleteReferenceData(
    userId: string,
    resource: ReferenceDataResource,
    id: string,
  ) {
    return resource === 'countries'
      ? this.deleteCountry(userId, id)
      : this.deleteCurrency(userId, id);
  }

  private restoreReferenceData(
    userId: string,
    resource: ReferenceDataResource,
    id: string,
  ) {
    return resource === 'countries'
      ? this.restoreCountry(userId, id)
      : this.restoreCurrency(userId, id);
  }

  private async createCountry(userId: string, dto: AdminCmsResourceDto) {
    const data = this.countryInput(dto);
    await this.ensureUniqueCountry(data);
    const item = await this.prisma.country.create({ data });
    await this.audit(userId, 'create', 'Country', item.id);
    return { status: true, data: this.countryDto(item) };
  }

  private async updateCountry(
    userId: string,
    id: string,
    dto: AdminCmsResourceDto,
  ) {
    await this.ensureCountry(id);
    const data = this.countryInput(dto);
    await this.ensureUniqueCountry(data, id);
    const item = await this.prisma.country.update({ where: { id }, data });
    await this.audit(userId, 'update', 'Country', id);
    return { status: true, data: this.countryDto(item) };
  }

  private async deleteCountry(userId: string, id: string) {
    await this.ensureCountry(id);
    await this.prisma.country.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    await this.audit(userId, 'delete', 'Country', id);
    return { status: true, message: 'Country moved to trash' };
  }

  private async restoreCountry(userId: string, id: string) {
    await this.ensureCountry(id);
    const item = await this.prisma.country.update({
      where: { id },
      data: { deletedAt: null },
    });
    await this.audit(userId, 'restore', 'Country', id);
    return { status: true, data: this.countryDto(item) };
  }

  private async createCurrency(userId: string, dto: AdminCmsResourceDto) {
    const data = this.currencyInput(dto);
    await this.ensureUniqueCurrency(data.code);
    const item = await this.prisma.currency.create({ data });
    await this.audit(userId, 'create', 'Currency', item.id);
    return { status: true, data: this.currencyDto(item) };
  }

  private async updateCurrency(
    userId: string,
    id: string,
    dto: AdminCmsResourceDto,
  ) {
    await this.ensureCurrency(id);
    const data = this.currencyInput(dto);
    await this.ensureUniqueCurrency(data.code, id);
    const item = await this.prisma.currency.update({ where: { id }, data });
    await this.audit(userId, 'update', 'Currency', id);
    return { status: true, data: this.currencyDto(item) };
  }

  private async deleteCurrency(userId: string, id: string) {
    await this.ensureCurrency(id);
    await this.prisma.currency.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    await this.audit(userId, 'delete', 'Currency', id);
    return { status: true, message: 'Currency moved to trash' };
  }

  private async restoreCurrency(userId: string, id: string) {
    await this.ensureCurrency(id);
    const item = await this.prisma.currency.update({
      where: { id },
      data: { deletedAt: null },
    });
    await this.audit(userId, 'restore', 'Currency', id);
    return { status: true, data: this.currencyDto(item) };
  }

  private async simpleCmsOptions(
    resource: string,
    query: AdminListDto,
    professionRoutes: boolean,
  ) {
    const config = this.simpleCmsResource(resource, professionRoutes);
    const where: Prisma.CmsOptionWhereInput = {
      type: config.type,
      deletedAt: query.trashed === 'only' ? { not: null } : null,
      ...(query.search && {
        value: { contains: query.search, mode: 'insensitive' },
      }),
      ...(query.status !== undefined && { active: query.status === 1 }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.cmsOption.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.cmsOption.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: items.map((item) => this.simpleCmsOptionDto(config.field, item)),
        meta: paginationMeta(query.page, query.length, total),
        permissions,
      },
    };
  }

  private async createSimpleCmsOption(
    userId: string,
    resource: string,
    dto: AdminCmsResourceDto,
    professionRoutes: boolean,
  ) {
    const config = this.simpleCmsResource(resource, professionRoutes);
    const value = this.simpleCmsValue(dto, config.field);
    const normalizedValue = this.normalizeCmsValue(value);
    const duplicate = await this.prisma.cmsOption.findUnique({
      where: {
        type_normalizedValue: { type: config.type, normalizedValue },
      },
    });
    if (duplicate) {
      throw new ConflictException(`${config.label} already exists`);
    }
    const item = await this.prisma.cmsOption.create({
      data: {
        type: config.type,
        value,
        normalizedValue,
        active: dto.status === 1,
      },
    });
    await this.audit(userId, 'create', `CmsOption:${resource}`, item.id);
    return {
      status: true,
      data: this.simpleCmsOptionDto(config.field, item),
    };
  }

  private async updateSimpleCmsOption(
    userId: string,
    resource: string,
    id: string,
    dto: AdminCmsResourceDto,
    professionRoutes: boolean,
  ) {
    const config = this.simpleCmsResource(resource, professionRoutes);
    await this.ensureSimpleCmsOption(id, config.type, config.label);
    const value = this.simpleCmsValue(dto, config.field);
    const normalizedValue = this.normalizeCmsValue(value);
    const duplicate = await this.prisma.cmsOption.findUnique({
      where: {
        type_normalizedValue: { type: config.type, normalizedValue },
      },
    });
    if (duplicate && duplicate.id !== id) {
      throw new ConflictException(`${config.label} already exists`);
    }
    const item = await this.prisma.cmsOption.update({
      where: { id },
      data: { value, normalizedValue, active: dto.status === 1 },
    });
    await this.audit(userId, 'update', `CmsOption:${resource}`, id);
    return {
      status: true,
      data: this.simpleCmsOptionDto(config.field, item),
    };
  }

  private async deleteSimpleCmsOption(
    userId: string,
    resource: string,
    id: string,
    professionRoutes: boolean,
  ) {
    const config = this.simpleCmsResource(resource, professionRoutes);
    await this.ensureSimpleCmsOption(id, config.type, config.label);
    await this.prisma.cmsOption.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    await this.audit(userId, 'delete', `CmsOption:${resource}`, id);
    return { status: true, message: `${config.label} moved to trash` };
  }

  private async restoreSimpleCmsOption(
    userId: string,
    resource: string,
    id: string,
  ) {
    const config = this.simpleCmsResource(resource);
    await this.ensureSimpleCmsOption(id, config.type, config.label);
    const item = await this.prisma.cmsOption.update({
      where: { id },
      data: { deletedAt: null },
    });
    await this.audit(userId, 'restore', `CmsOption:${resource}`, id);
    return {
      status: true,
      data: this.simpleCmsOptionDto(config.field, item),
    };
  }

  private async cmsCategories(
    resource: CmsCategoryResource,
    query: AdminListDto,
  ) {
    const config = cmsCategoryResources[resource];
    const where: Prisma.CmsCategoryWhereInput = {
      type: config.type,
      deletedAt: query.trashed === 'only' ? { not: null } : null,
      ...(query.search && {
        OR: [
          { title: { contains: query.search, mode: 'insensitive' } },
          { slug: { contains: query.search, mode: 'insensitive' } },
          { description: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
      ...(query.status !== undefined && { active: query.status === 1 }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.cmsCategory.findMany({
        where,
        include: { parent: true },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.cmsCategory.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: items.map((item) => this.cmsCategoryDto(config, item)),
        meta: paginationMeta(query.page, query.length, total),
        permissions,
      },
    };
  }

  private async createCmsCategory(
    userId: string,
    resource: CmsCategoryResource,
    dto: AdminCmsResourceDto,
  ) {
    const config = cmsCategoryResources[resource];
    const title = this.requiredCmsField(dto.title, 'title');
    const slug = this.requiredCmsField(dto.slug, 'slug');
    const description = config.hasDescription
      ? this.requiredCmsField(dto.description, 'description')
      : null;
    const parentId = config.hasParent ? dto.parent_id?.trim() || null : null;
    if (parentId) {
      await this.ensureCmsCategory(parentId, config.type, config.label);
    }
    await this.ensureCmsCategorySlug(config.type, slug);
    const item = await this.prisma.cmsCategory.create({
      data: {
        type: config.type,
        title,
        slug,
        description,
        parentId,
        active: dto.status === 1,
      },
      include: { parent: true },
    });
    await this.audit(userId, 'create', `CmsCategory:${resource}`, item.id);
    return { status: true, data: this.cmsCategoryDto(config, item) };
  }

  private async updateCmsCategory(
    userId: string,
    resource: CmsCategoryResource,
    id: string,
    dto: AdminCmsResourceDto,
  ) {
    const config = cmsCategoryResources[resource];
    await this.ensureCmsCategory(id, config.type, config.label);
    const title = this.requiredCmsField(dto.title, 'title');
    const slug = this.requiredCmsField(dto.slug, 'slug');
    const description = config.hasDescription
      ? this.requiredCmsField(dto.description, 'description')
      : null;
    const parentId = config.hasParent ? dto.parent_id?.trim() || null : null;
    if (parentId === id) {
      throw new BadRequestException(`${config.label} cannot be its own parent`);
    }
    if (parentId) {
      await this.ensureCmsCategory(parentId, config.type, config.label);
      await this.ensureNoCmsCategoryCycle(id, parentId, config.type);
    }
    await this.ensureCmsCategorySlug(config.type, slug, id);
    const item = await this.prisma.cmsCategory.update({
      where: { id },
      data: {
        title,
        slug,
        description,
        parentId,
        active: dto.status === 1,
      },
      include: { parent: true },
    });
    await this.audit(userId, 'update', `CmsCategory:${resource}`, id);
    return { status: true, data: this.cmsCategoryDto(config, item) };
  }

  private async deleteCmsCategory(
    userId: string,
    resource: CmsCategoryResource,
    id: string,
  ) {
    const config = cmsCategoryResources[resource];
    await this.ensureCmsCategory(id, config.type, config.label);
    await this.prisma.cmsCategory.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    await this.audit(userId, 'delete', `CmsCategory:${resource}`, id);
    return { status: true, message: `${config.label} moved to trash` };
  }

  private async restoreCmsCategory(
    userId: string,
    resource: CmsCategoryResource,
    id: string,
  ) {
    const config = cmsCategoryResources[resource];
    await this.ensureCmsCategory(id, config.type, config.label);
    const item = await this.prisma.cmsCategory.update({
      where: { id },
      data: { deletedAt: null },
      include: { parent: true },
    });
    await this.audit(userId, 'restore', `CmsCategory:${resource}`, id);
    return { status: true, data: this.cmsCategoryDto(config, item) };
  }

  async faqCategories() {
    const categories = await this.prisma.faqCategory.findMany({
      where: { deletedAt: null },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    return {
      status: true,
      data: {
        data: categories.map((item) => this.faqCategoryDto(item)),
      },
    };
  }

  async faqCategoriesList(query: AdminListDto) {
    const where: Prisma.FaqCategoryWhereInput = {
      deletedAt: query.trashed === 'only' ? { not: null } : null,
      ...(query.search && {
        OR: [
          { name: { contains: query.search, mode: 'insensitive' } },
          { slug: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
      ...(query.status !== undefined && { active: query.status === 1 }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.faqCategory.findMany({
        where,
        include: { parent: true },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.faqCategory.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: items.map((item) => this.faqCategoryDto(item)),
        meta: paginationMeta(query.page, query.length, total),
        permissions,
      },
    };
  }

  async createFaqCategory(userId: string, dto: FaqCategoryDto) {
    const parentId = dto.parent_id || null;
    if (parentId) await this.ensureFaqCategory(parentId);
    const category = await this.prisma.faqCategory.create({
      data: {
        name: dto.title,
        slug: dto.slug,
        parentId,
        active: dto.status === 1,
      },
      include: { parent: true },
    });
    await this.audit(userId, 'create', 'FaqCategory', category.id);
    return { status: true, data: this.faqCategoryDto(category) };
  }

  async updateFaqCategory(userId: string, id: string, dto: FaqCategoryDto) {
    await this.ensureFaqCategory(id);
    const parentId = dto.parent_id || null;
    if (parentId === id) {
      throw new NotFoundException('A FAQ category cannot be its own parent');
    }
    if (parentId) await this.ensureFaqCategory(parentId);
    const category = await this.prisma.faqCategory.update({
      where: { id },
      data: {
        name: dto.title,
        slug: dto.slug,
        parentId,
        active: dto.status === 1,
      },
      include: { parent: true },
    });
    await this.audit(userId, 'update', 'FaqCategory', id);
    return { status: true, data: this.faqCategoryDto(category) };
  }

  async deleteFaqCategory(userId: string, id: string) {
    await this.ensureFaqCategory(id);
    await this.prisma.faqCategory.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    await this.audit(userId, 'delete', 'FaqCategory', id);
    return { status: true, message: 'FAQ category moved to trash' };
  }

  async restoreFaqCategory(userId: string, id: string) {
    await this.ensureFaqCategory(id);
    const category = await this.prisma.faqCategory.update({
      where: { id },
      data: { deletedAt: null },
      include: { parent: true },
    });
    await this.audit(userId, 'restore', 'FaqCategory', id);
    return { status: true, data: this.faqCategoryDto(category) };
  }

  async faqs(query: AdminListDto) {
    const where: Prisma.FaqWhereInput = {
      deletedAt: query.trashed === 'only' ? { not: null } : null,
      ...(query.search && {
        OR: [
          { question: { contains: query.search, mode: 'insensitive' } },
          { answer: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
      ...(query.status !== undefined && { active: query.status === 1 }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.faq.findMany({
        where,
        include: { category: true },
        orderBy: [{ category: { sortOrder: 'asc' } }, { sortOrder: 'asc' }],
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.faq.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: items.map((item) => this.faqDto(item)),
        meta: paginationMeta(query.page, query.length, total),
        permissions,
      },
    };
  }

  async createFaq(userId: string, dto: FaqDto) {
    await this.ensureFaqCategory(dto.cat_id);
    const faq = await this.prisma.faq.create({
      data: {
        categoryId: dto.cat_id,
        question: dto.title,
        answer: dto.description ?? '',
        type: dto.type,
        embedUrl: dto.embed_url,
        attachment: dto.attachment,
        active: dto.status === 1,
      },
      include: { category: true },
    });
    await this.audit(userId, 'create', 'Faq', faq.id);
    return { status: true, data: this.faqDto(faq) };
  }

  async updateFaq(userId: string, id: string, dto: FaqDto) {
    await this.ensureFaq(id);
    await this.ensureFaqCategory(dto.cat_id);
    const faq = await this.prisma.faq.update({
      where: { id },
      data: {
        categoryId: dto.cat_id,
        question: dto.title,
        answer: dto.description ?? '',
        type: dto.type,
        embedUrl: dto.embed_url,
        attachment: dto.attachment,
        active: dto.status === 1,
      },
      include: { category: true },
    });
    await this.audit(userId, 'update', 'Faq', id);
    return { status: true, data: this.faqDto(faq) };
  }

  async deleteFaq(userId: string, id: string) {
    await this.ensureFaq(id);
    await this.prisma.faq.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    await this.audit(userId, 'delete', 'Faq', id);
    return { status: true, message: 'FAQ moved to trash' };
  }

  async restoreFaq(userId: string, id: string) {
    await this.ensureFaq(id);
    const faq = await this.prisma.faq.update({
      where: { id },
      data: { deletedAt: null },
      include: { category: true },
    });
    await this.audit(userId, 'restore', 'Faq', id);
    return { status: true, data: this.faqDto(faq) };
  }

  private async adminUserReferences(dto: AdminUserMutationDto) {
    const [adminRole, gender, religion, nationality, present, permanent] =
      await Promise.all([
        dto.role_id
          ? this.prisma.adminRole.findFirst({
              where: { id: dto.role_id, active: true, deletedAt: null },
            })
          : null,
        dto.gender
          ? this.adminUserCmsOption(dto.gender, CmsOptionType.GENDER, 'Gender')
          : null,
        dto.religion_id
          ? this.adminUserCmsOption(
              dto.religion_id,
              CmsOptionType.RELIGION,
              'Religion',
            )
          : null,
        dto.nationality_id
          ? this.adminUserCountry(dto.nationality_id, 'Nationality')
          : null,
        dto.pre_country
          ? this.adminUserCountry(dto.pre_country, 'Present country')
          : null,
        dto.per_country
          ? this.adminUserCountry(dto.per_country, 'Permanent country')
          : null,
      ]);
    if (dto.role_id && !adminRole) {
      throw new BadRequestException('Active user role not found');
    }
    return { adminRole, gender, religion, nationality, present, permanent };
  }

  private adminUserData(
    dto: AdminUserMutationDto,
    references: Awaited<ReturnType<AdminService['adminUserReferences']>>,
    existing?: AdminUserRecord,
  ) {
    const compact = (value: string | undefined) => value?.trim() || null;
    const data = {
      ...(dto.first_name !== undefined && {
        firstName: this.requiredCmsField(dto.first_name, 'first_name'),
      }),
      ...(dto.middle_name !== undefined && {
        middleName: compact(dto.middle_name),
      }),
      ...(dto.last_name !== undefined && {
        lastName: this.requiredCmsField(dto.last_name, 'last_name'),
      }),
      ...(dto.ccode !== undefined && { countryCode: dto.ccode.trim() }),
      ...(dto.mobile !== undefined && { phone: dto.mobile.trim() }),
      ...(dto.photo !== undefined && { avatarUrl: dto.photo.trim() }),
      ...(dto.occupation !== undefined && {
        profession: compact(dto.occupation),
      }),
      ...(dto.vulnerability_info !== undefined && {
        vulnerabilityInfo: compact(dto.vulnerability_info),
      }),
      ...(dto.role_id !== undefined && {
        adminRoleId: references.adminRole?.id ?? null,
      }),
      ...(dto.gender !== undefined && {
        genderId: references.gender?.id ?? null,
      }),
      ...(dto.religion_id !== undefined && {
        religionId: references.religion?.id ?? null,
      }),
      ...(dto.nationality_id !== undefined && {
        nationalityId: references.nationality?.id ?? null,
      }),
      ...(dto.is_verify !== undefined && {
        emailVerifiedAt: dto.is_verify
          ? (existing?.emailVerifiedAt ?? new Date())
          : null,
      }),
      ...(dto.status !== undefined && {
        status: dto.status ? UserStatus.ACTIVE : UserStatus.SUSPENDED,
      }),
    };

    if (dto.dob !== undefined) {
      const dateOfBirth = new Date(dto.dob);
      if (Number.isNaN(dateOfBirth.getTime()) || dateOfBirth > new Date()) {
        throw new BadRequestException(
          'Date of birth must be a valid past date',
        );
      }
      Object.assign(data, { dateOfBirth });
    }

    const addressFields = [
      'pre_country',
      'pre_srteet_address',
      'pre_city',
      'pre_provience',
      'pre_zip',
      'per_country',
      'per_srteet_address',
      'per_city',
      'per_provience',
      'per_zip',
      'same_as_present_address',
    ] as const;
    const addressTouched = addressFields.some(
      (field) => dto[field] !== undefined,
    );
    if (addressTouched) {
      const present = {
        country: dto.pre_country ?? existing?.presentCountryId ?? null,
        street:
          compact(dto.pre_srteet_address) ?? existing?.presentStreet ?? null,
        city: compact(dto.pre_city) ?? existing?.presentCity ?? null,
        province:
          compact(dto.pre_provience) ?? existing?.presentProvince ?? null,
        postal: compact(dto.pre_zip) ?? existing?.presentPostalCode ?? null,
      };
      const hasPresent = Object.values(present).some(Boolean);
      if (hasPresent && Object.values(present).some((value) => !value)) {
        throw new BadRequestException(
          'All present address fields are required when providing an address',
        );
      }
      const same =
        dto.same_as_present_address ?? existing?.sameAsPresent ?? false;
      const permanent = same
        ? { ...present }
        : {
            country: dto.per_country ?? existing?.permanentCountryId ?? null,
            street:
              compact(dto.per_srteet_address) ??
              existing?.permanentStreet ??
              null,
            city: compact(dto.per_city) ?? existing?.permanentCity ?? null,
            province:
              compact(dto.per_provience) ?? existing?.permanentProvince ?? null,
            postal:
              compact(dto.per_zip) ?? existing?.permanentPostalCode ?? null,
          };
      const hasPermanent = Object.values(permanent).some(Boolean);
      if (!hasPresent && hasPermanent) {
        throw new BadRequestException(
          'Present address is required before permanent address',
        );
      }
      if (hasPermanent && Object.values(permanent).some((value) => !value)) {
        throw new BadRequestException(
          'All permanent address fields are required when providing an address',
        );
      }
      Object.assign(data, {
        presentCountryId: present.country,
        presentStreet: present.street,
        presentCity: present.city,
        presentProvince: present.province,
        presentPostalCode: present.postal,
        sameAsPresent: same,
        permanentCountryId: permanent.country,
        permanentStreet: permanent.street,
        permanentCity: permanent.city,
        permanentProvince: permanent.province,
        permanentPostalCode: permanent.postal,
      });
    }
    return data;
  }

  private adminUserSystemRoles(
    dto: AdminUserMutationDto,
    adminRole: { normalizedName: string } | null,
  ) {
    const roles = new Set(dto.user_types ?? []);
    if (adminRole) {
      roles.add(
        adminRole.normalizedName === 'administrator'
          ? RoleSlug.ADMIN
          : RoleSlug.CMS_MANAGER,
      );
    }
    return [...roles];
  }

  private async ensureUniqueAdminUserEmail(email: string, currentId?: string) {
    const duplicate = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (duplicate && duplicate.id !== currentId) {
      throw new ConflictException('Email address already exists');
    }
  }

  private async adminUserCmsOption(
    id: string,
    type: CmsOptionType,
    label: string,
  ) {
    const item = await this.prisma.cmsOption.findFirst({
      where: { id, type, active: true, deletedAt: null },
    });
    if (!item) throw new BadRequestException(`Active ${label} not found`);
    return item;
  }

  private async adminUserCountry(id: string, label: string) {
    const country = await this.prisma.country.findFirst({
      where: { id, active: true, deletedAt: null },
    });
    if (!country) throw new BadRequestException(`${label} not found`);
    return country;
  }

  private userDto(user: AdminUserRecord) {
    const fullName = [user.firstName, user.middleName, user.lastName]
      .filter(Boolean)
      .join(' ');
    const phone = [user.countryCode, user.phone].filter(Boolean).join(' ');
    return {
      id: user.id,
      name: fullName,
      first_name: user.firstName,
      middle_name: user.middleName,
      last_name: user.lastName,
      email: user.email,
      ccode: user.countryCode,
      mobile: user.phone,
      phone: phone || null,
      photo: user.avatarUrl,
      avatar_url: user.avatarUrl ?? null,
      profession: user.profession ?? null,
      is_verified: Boolean(user.emailVerifiedAt),
      is_verify: Boolean(user.emailVerifiedAt),
      status: user.status === 'ACTIVE' ? 1 : 0,
      user_role: user.adminRole
        ? { id: user.adminRole.id, role_name: user.adminRole.roleName }
        : null,
      user_type: user.roles.map(({ role }) => ({
        slug: role.toLowerCase(),
        name: role.replace('_', ' '),
      })),
      created_at: user.createdAt,
      deleted_at: user.deletedAt,
      user_info: {
        first_name: user.firstName,
        middle_name: user.middleName,
        last_name: user.lastName,
        dob: user.dateOfBirth,
        religion_id: user.religionId,
        gender: user.genderId,
        occupation: user.profession,
        nationality_id: user.nationalityId,
        vulnerability_info: user.vulnerabilityInfo,
        pre_country: user.presentCountryId,
        pre_srteet_address: user.presentStreet,
        pre_city: user.presentCity,
        pre_provience: user.presentProvince,
        pre_zip: user.presentPostalCode,
        same_as_present_address: user.sameAsPresent,
        per_country: user.permanentCountryId,
        per_srteet_address: user.permanentStreet,
        per_city: user.permanentCity,
        per_provience: user.permanentProvince,
        per_zip: user.permanentPostalCode,
        genderInfo: user.gender
          ? { id: user.gender.id, gender_name: user.gender.value }
          : null,
        religionInfo: user.religion
          ? { id: user.religion.id, religion_name: user.religion.value }
          : null,
        nationalityInfo: user.nationality
          ? {
              id: user.nationality.id,
              nationality: user.nationality.nationality,
            }
          : null,
        presentCountryInfo: user.presentCountry
          ? {
              id: user.presentCountry.id,
              en_short_name: user.presentCountry.enShortName,
            }
          : null,
        permanentCountryInfo: user.permanentCountry
          ? {
              id: user.permanentCountry.id,
              en_short_name: user.permanentCountry.enShortName,
            }
          : null,
      },
    };
  }

  private languageDto(language: {
    id: string;
    name: string;
    code: string;
    active: boolean;
  }) {
    return {
      id: language.id,
      language_name: language.name,
      code: language.code,
      status: language.active ? 1 : 0,
    };
  }

  private customerReviewInput(dto: CustomerReviewDto) {
    return {
      planId: dto.plan_id,
      name: this.requiredCmsField(dto.name, 'name'),
      rating: dto.rating,
      review: this.requiredCmsField(dto.review, 'review'),
    };
  }

  private customerReviewDto(item: {
    id: string;
    planId: string;
    name: string;
    rating: number;
    review: string;
    createdAt: Date;
    plan: { id: string; name: string };
  }) {
    return {
      id: item.id,
      plan_id: item.planId,
      name: item.name,
      rating: item.rating,
      review: item.review,
      plan: item.plan,
      created_at: item.createdAt,
    };
  }

  private leadStatusInput(dto: LeadStatusDto) {
    const name = this.requiredCmsField(dto.name, 'name');
    return {
      name,
      normalizedName: this.normalizeCmsValue(name),
      active: dto.status === 1,
    };
  }

  private leadStatusDto(item: {
    id: string;
    name: string;
    active: boolean;
    createdAt: Date;
  }) {
    return {
      id: item.id,
      name: item.name,
      status: item.active ? 1 : 0,
      created_at: item.createdAt,
    };
  }

  private questionGroupInput(dto: QuestionGroupDto) {
    const name = this.requiredCmsField(dto.name, 'name');
    return {
      name,
      normalizedName: this.normalizeCmsValue(name),
      active: dto.is_active,
    };
  }

  private questionGroupDto(item: {
    id: string;
    name: string;
    active: boolean;
    createdAt: Date;
  }) {
    return {
      id: item.id,
      name: item.name,
      is_active: item.active,
      created_at: item.createdAt,
    };
  }

  private featureInput(dto: FeatureDto) {
    const name = this.requiredCmsField(dto.name, 'name');
    return {
      name,
      normalizedName: this.normalizeCmsValue(name),
      description: this.requiredCmsField(dto.description, 'description'),
      icon: dto.icon.trim(),
      color: dto.color.toLowerCase(),
      active: dto.status === 1,
    };
  }

  private featureDto(item: {
    id: string;
    name: string;
    description: string;
    icon: string;
    color: string;
    active: boolean;
  }) {
    return {
      id: item.id,
      name: item.name,
      description: item.description,
      icon: item.icon,
      color: item.color,
      status: item.active ? 1 : 0,
    };
  }

  private socialLinkInput(dto: SocialLinkDto) {
    const socialTitle = this.requiredCmsField(dto.social_title, 'social_title');
    return {
      socialTitle,
      normalizedTitle: this.normalizeCmsValue(socialTitle),
      url: dto.url.trim(),
      hierarchy: dto.hierarchy,
      icon: dto.icon.trim(),
      display: dto.display,
      color: dto.color.toLowerCase(),
      size: dto.size.toLowerCase(),
      active: dto.status === 1,
    };
  }

  private socialLinkDto(item: {
    id: string;
    socialTitle: string;
    url: string;
    hierarchy: number;
    icon: string;
    display: number;
    color: string;
    size: string;
    active: boolean;
  }) {
    return {
      id: item.id,
      social_title: item.socialTitle,
      url: item.url,
      hierarchy: item.hierarchy,
      icon: item.icon,
      display: item.display,
      color: item.color,
      size: item.size,
      status: item.active ? 1 : 0,
    };
  }

  private trustedBrandInput(dto: TrustedBrandDto) {
    return {
      title: this.requiredCmsField(dto.title, 'title'),
      slug: dto.slug.trim().toLowerCase(),
      active: dto.status === 1,
    };
  }

  private trustedBrandDto(item: {
    id: string;
    title: string;
    slug: string;
    photo: string;
    active: boolean;
    createdAt: Date;
  }) {
    return {
      id: item.id,
      title: item.title,
      slug: item.slug,
      photo: item.photo,
      status: item.active ? 1 : 0,
      created_at: item.createdAt,
    };
  }

  private partnerInput(dto: PartnerDto) {
    const name = this.requiredCmsField(dto.name, 'name');
    return {
      name,
      normalizedName: this.normalizeCmsValue(name),
      shortDesc: this.requiredCmsField(dto.short_desc, 'short_desc'),
      active: dto.status === 1,
    };
  }

  private partnerDto(item: {
    id: string;
    name: string;
    shortDesc: string;
    logo: string;
    active: boolean;
    createdAt: Date;
  }) {
    return {
      id: item.id,
      name: item.name,
      short_desc: item.shortDesc,
      logo: item.logo,
      status: item.active ? 1 : 0,
      created_at: item.createdAt,
    };
  }

  private releaseNoteInput(dto: ReleaseNoteDto) {
    return {
      title: this.requiredCmsField(dto.title, 'title'),
      versionName: this.requiredCmsField(dto.version_name, 'version_name'),
      slug: dto.slug.trim().toLowerCase(),
      details: this.requiredCmsField(dto.details, 'details'),
      active: dto.status === 1,
    };
  }

  private releaseNoteDto(item: {
    id: string;
    title: string;
    versionName: string;
    slug: string;
    details: string;
    active: boolean;
    createdAt: Date;
  }) {
    return {
      id: item.id,
      title: item.title,
      version_name: item.versionName,
      slug: item.slug,
      details: item.details,
      status: item.active ? 1 : 0,
      created_at: item.createdAt,
    };
  }

  private emailTemplateInput(dto: EmailTemplateDto) {
    return {
      name: this.requiredCmsField(dto.name, 'name'),
      slug: dto.slug.trim().toLowerCase(),
      emailSubject: this.requiredCmsField(dto.email_subject, 'email_subject'),
      body: this.requiredCmsField(dto.email_body, 'email_body'),
      active: dto.status === 1,
    };
  }

  private smsTemplateInput(dto: SmsTemplateDto) {
    return {
      name: this.requiredCmsField(dto.name, 'name'),
      slug: dto.slug.trim().toLowerCase(),
      emailSubject: null,
      body: this.requiredCmsField(dto.sms_body, 'sms_body'),
      active: dto.status === 1,
    };
  }

  private async createMessageTemplate(
    userId: string,
    type: MessageTemplateType,
    data: {
      name: string;
      slug: string;
      emailSubject: string | null;
      body: string;
      active: boolean;
    },
  ) {
    await this.ensureUniqueMessageTemplateSlug(type, data.slug);
    const item = await this.prisma.messageTemplate.create({
      data: { type, ...data },
    });
    await this.audit(userId, 'create', 'MessageTemplate', item.id, { type });
    return { status: true, data: this.messageTemplateDto(item) };
  }

  private async updateMessageTemplate(
    userId: string,
    type: MessageTemplateType,
    id: string,
    data: {
      name: string;
      slug: string;
      emailSubject: string | null;
      body: string;
      active: boolean;
    },
  ) {
    await this.ensureMessageTemplate(type, id);
    await this.ensureUniqueMessageTemplateSlug(type, data.slug, id);
    const item = await this.prisma.messageTemplate.update({
      where: { id },
      data,
    });
    await this.audit(userId, 'update', 'MessageTemplate', id, { type });
    return { status: true, data: this.messageTemplateDto(item) };
  }

  private messageTemplateDto(item: {
    id: string;
    type: MessageTemplateType;
    name: string;
    slug: string;
    emailSubject: string | null;
    body: string;
    active: boolean;
    createdAt: Date;
  }) {
    return {
      id: item.id,
      name: item.name,
      slug: item.slug,
      ...(item.type === MessageTemplateType.EMAIL
        ? { email_subject: item.emailSubject, email_body: item.body }
        : { sms_body: item.body }),
      status: item.active ? 1 : 0,
      created_at: item.createdAt,
    };
  }

  private messageTemplateLabel(type: MessageTemplateType) {
    return type === MessageTemplateType.EMAIL
      ? 'Email template'
      : 'SMS template';
  }

  private simpleCmsResource(resource: string, professionRoutes?: boolean) {
    if (!Object.prototype.hasOwnProperty.call(simpleCmsResources, resource)) {
      throw new NotFoundException('CMS resource not found');
    }
    const config = simpleCmsResources[resource as SimpleCmsResource];
    if (
      professionRoutes !== undefined &&
      config.professionRoutes !== professionRoutes
    ) {
      throw new NotFoundException('CMS resource route not found');
    }
    return config;
  }

  private simpleCmsValue(
    dto: AdminCmsResourceDto,
    field: (typeof simpleCmsResources)[SimpleCmsResource]['field'],
  ) {
    const value = dto[field]?.trim();
    if (!value) {
      throw new BadRequestException(
        `${field.replaceAll('_', ' ')} is required`,
      );
    }
    return value;
  }

  private countryInput(dto: AdminCmsResourceDto) {
    if (dto.num_code === undefined) {
      throw new BadRequestException('num code is required');
    }
    return {
      numCode: dto.num_code,
      alpha2Code: this.requiredCmsField(
        dto.alpha_2_code,
        'alpha_2_code',
      ).toUpperCase(),
      alpha3Code: this.requiredCmsField(
        dto.alpha_3_code,
        'alpha_3_code',
      ).toUpperCase(),
      enShortName: this.requiredCmsField(dto.en_short_name, 'en_short_name'),
      nationality: this.requiredCmsField(dto.nationality, 'nationality'),
      active: dto.status === 1,
    };
  }

  private currencyInput(dto: AdminCmsResourceDto) {
    if (dto.exchange_rate === undefined) {
      throw new BadRequestException('exchange rate is required');
    }
    return {
      name: this.requiredCmsField(dto.name, 'name'),
      code: this.requiredCmsField(dto.code, 'code').toUpperCase(),
      exchangeRate: dto.exchange_rate,
      active: dto.status === 1,
    };
  }

  private async ensureUniqueCountry(
    data: {
      numCode: number;
      alpha2Code: string;
      alpha3Code: string;
      enShortName: string;
    },
    currentId?: string,
  ) {
    const duplicate = await this.prisma.country.findFirst({
      where: {
        OR: [
          { numCode: data.numCode },
          { alpha2Code: data.alpha2Code },
          { alpha3Code: data.alpha3Code },
          {
            enShortName: {
              equals: data.enShortName,
              mode: 'insensitive',
            },
          },
        ],
      },
      select: { id: true },
    });
    if (duplicate && duplicate.id !== currentId) {
      throw new ConflictException('Country code or name already exists');
    }
  }

  private async ensureUniqueCurrency(code: string, currentId?: string) {
    const duplicate = await this.prisma.currency.findUnique({
      where: { code },
      select: { id: true },
    });
    if (duplicate && duplicate.id !== currentId) {
      throw new ConflictException('Currency code already exists');
    }
  }

  private normalizeCmsValue(value: string) {
    return value.toLocaleLowerCase('en-US').replace(/\s+/g, ' ').trim();
  }

  private simpleCmsOptionDto(
    field: (typeof simpleCmsResources)[SimpleCmsResource]['field'],
    item: { id: string; value: string; active: boolean },
  ) {
    return {
      id: item.id,
      [field]: item.value,
      status: item.active ? 1 : 0,
    };
  }

  private isCmsCategoryResource(
    resource: string,
  ): resource is CmsCategoryResource {
    return Object.prototype.hasOwnProperty.call(cmsCategoryResources, resource);
  }

  private isReferenceDataResource(
    resource: string,
  ): resource is ReferenceDataResource {
    return Object.prototype.hasOwnProperty.call(
      referenceDataResources,
      resource,
    );
  }

  private requiredCmsField(value: string | undefined, field: string) {
    const normalized = value?.trim();
    if (!normalized) {
      throw new BadRequestException(
        `${field.replaceAll('_', ' ')} is required`,
      );
    }
    return normalized;
  }

  private cmsCategoryDto(
    config: CmsCategoryConfig,
    item: {
      id: string;
      title: string;
      slug: string;
      description: string | null;
      parentId: string | null;
      active: boolean;
      parent?: { id: string; title: string } | null;
    },
  ) {
    const data: Record<string, unknown> = {
      id: item.id,
      title: item.title,
      slug: item.slug,
      status: item.active ? 1 : 0,
    };
    if (config.hasDescription) data.description = item.description ?? '';
    if (config.hasParent && config.parentKey) {
      data.parent_id = item.parentId;
      data[config.parentKey] = item.parent
        ? { id: item.parent.id, title: item.parent.title }
        : null;
    }
    return data;
  }

  private countryDto(item: {
    id: string;
    numCode: number;
    alpha2Code: string;
    alpha3Code: string;
    enShortName: string;
    nationality: string;
    active: boolean;
  }) {
    return {
      id: item.id,
      num_code: item.numCode,
      alpha_2_code: item.alpha2Code,
      alpha_3_code: item.alpha3Code,
      en_short_name: item.enShortName,
      nationality: item.nationality,
      status: item.active ? 1 : 0,
    };
  }

  private currencyDto(item: {
    id: string;
    name: string;
    code: string;
    exchangeRate: Prisma.Decimal;
    active: boolean;
  }) {
    return {
      id: item.id,
      name: item.name,
      code: item.code,
      exchange_rate: Number(item.exchangeRate),
      status: item.active ? 1 : 0,
    };
  }

  private faqDto(faq: {
    id: string;
    question: string;
    answer: string;
    type: number;
    embedUrl: string | null;
    attachment: string | null;
    active: boolean;
    category: { id: string; name: string };
  }) {
    return {
      id: faq.id,
      title: faq.question,
      description: faq.answer,
      type: faq.type,
      embed_url: faq.embedUrl,
      attachment: faq.attachment,
      cat_id: faq.category.id,
      category: { id: faq.category.id, title: faq.category.name },
      status: faq.active ? 1 : 0,
    };
  }

  private faqCategoryDto(category: {
    id: string;
    parentId: string | null;
    name: string;
    slug: string;
    active: boolean;
    parent?: { id: string; name: string } | null;
  }) {
    return {
      id: category.id,
      title: category.name,
      slug: category.slug,
      parent_id: category.parentId,
      parent: category.parent
        ? { id: category.parent.id, title: category.parent.name }
        : null,
      status: category.active ? 1 : 0,
    };
  }

  private advertisementDto(
    item: {
      id: string;
      title: string;
      destinationUrl: string;
      imageUrl: string;
      mediaType: number;
      status: AdvertisementStatus;
      startsAt: Date;
      endsAt: Date;
      budget: Prisma.Decimal;
      createdAt: Date;
      advertiser: {
        id: string;
        firstName: string;
        lastName: string;
        email: string;
      };
      placement: { id: string; name: string; width: number; height: number };
      events: { type: string }[];
    },
    rates: { cpc: number; cpm: number },
  ) {
    const totalImpressions = item.events.filter(
      ({ type }) => type === 'impression',
    ).length;
    const totalClicks = item.events.filter(
      ({ type }) => type === 'click',
    ).length;
    const budget = Number(item.budget);
    const { cpc, cpm } = rates;
    const remainingBalance = Math.max(
      0,
      budget - totalClicks * cpc - (totalImpressions / 1000) * cpm,
    );
    const approvedAdminStatus =
      item.status === AdvertisementStatus.REJECTED
        ? 2
        : item.status === AdvertisementStatus.DRAFT ||
            item.status === AdvertisementStatus.PENDING_REVIEW
          ? 0
          : 1;
    return {
      id: item.id,
      title: item.title,
      type: item.mediaType,
      approved_admin_status: approvedAdminStatus,
      image_url: item.imageUrl,
      destination_url: item.destinationUrl,
      starts_at: item.startsAt,
      ends_at: item.endsAt,
      created_at: item.createdAt,
      budget,
      remaining_balance: Number(remainingBalance.toFixed(2)),
      cpc,
      cpm,
      total_impressions: totalImpressions,
      total_clicks: totalClicks,
      advertiser: {
        id: item.advertiser.id,
        name: `${item.advertiser.firstName} ${item.advertiser.lastName}`,
        email: item.advertiser.email,
      },
      placement: item.placement,
    };
  }

  private adPlacementInput(dto: AdPlacementDto) {
    return {
      name: this.requiredCmsField(dto.name, 'name'),
      slug: dto.slug.trim().toLowerCase(),
      active: dto.status === 1,
    };
  }

  private adPlacementDto(item: {
    id: string;
    name: string;
    slug: string;
    active: boolean;
    createdAt: Date;
  }) {
    return {
      id: item.id,
      name: item.name,
      slug: item.slug,
      status: item.active ? 1 : 0,
      created_at: item.createdAt,
    };
  }

  private adRateValues(
    setting: { cpcValue: Prisma.Decimal; cpmValue: Prisma.Decimal } | null,
  ) {
    return {
      cpc: Number(setting?.cpcValue ?? 0.75),
      cpm: Number(setting?.cpmValue ?? 8),
    };
  }

  private async ensureAdPlacement(id: string) {
    const item = await this.prisma.adPlacement.findFirst({
      where: { id, deletedAt: null },
      select: { id: true },
    });
    if (!item) throw new NotFoundException('Ad placement not found');
    return item;
  }

  private async ensureUniqueAdPlacementSlug(slug: string, exceptId?: string) {
    const existing = await this.prisma.adPlacement.findFirst({
      where: { slug, ...(exceptId && { id: { not: exceptId } }) },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException('An ad placement with this slug exists');
    }
  }

  private frontendMenuPositionInput(dto: FrontendMenuPositionDto) {
    return {
      name: this.requiredCmsField(dto.name, 'name'),
      slug: dto.slug.trim().toLowerCase(),
      serials: dto.serials,
      active: dto.status === 1,
    };
  }

  private frontendMenuPositionDto(item: {
    id: string;
    name: string;
    slug: string;
    serials: number;
    active: boolean;
    createdAt: Date;
  }) {
    return {
      id: item.id,
      name: item.name,
      slug: item.slug,
      serials: item.serials,
      status: item.active ? 1 : 0,
      created_at: item.createdAt,
    };
  }

  private async ensureFrontendMenuPosition(id: string) {
    const item = await this.prisma.frontendMenuPosition.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!item) throw new NotFoundException('Frontend menu position not found');
    return item;
  }

  private async ensureUniqueFrontendMenuPositionSlug(
    slug: string,
    currentId?: string,
  ) {
    const duplicate = await this.prisma.frontendMenuPosition.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (duplicate && duplicate.id !== currentId) {
      throw new ConflictException('Frontend menu position slug already exists');
    }
  }

  private profileQuestionInput(dto: ProfileQuestionDto) {
    const answers = dto.answers.map((answer) => answer.trim()).filter(Boolean);
    if (!answers.length) {
      throw new BadRequestException('At least one answer is required');
    }
    return {
      title: this.requiredCmsField(dto.title, 'title'),
      answers,
      active: dto.status === 1,
    };
  }

  private profileQuestionDto(item: {
    id: string;
    title: string;
    active: boolean;
    createdAt: Date;
    answers: {
      id: string;
      answerText: string;
      sortOrder: number;
    }[];
  }) {
    return {
      id: item.id,
      title: item.title,
      status: item.active ? 1 : 0,
      answers: item.answers.map((answer) => ({
        id: answer.id,
        answer_text: answer.answerText,
        sort_order: answer.sortOrder,
      })),
      created_at: item.createdAt,
    };
  }

  private async ensureProfileQuestion(id: string) {
    const item = await this.prisma.profileQuestion.findFirst({
      where: { id, deletedAt: null },
      select: { id: true },
    });
    if (!item) throw new NotFoundException('Panel question not found');
    return item;
  }

  private adminRoleInput(dto: AdminRoleDto) {
    const roleName = dto.role_name.replace(/\s+/g, ' ').trim();
    if (!roleName) throw new BadRequestException('role name is required');
    return {
      roleName,
      normalizedName: roleName.toLocaleLowerCase('en-US'),
      active: dto.status === 1,
    };
  }

  private adminRoleDto(role: AdminRole) {
    return {
      id: role.id,
      role_name: role.roleName,
      status: role.active ? 1 : 0,
      created_at: role.createdAt,
      updated_at: role.updatedAt,
    };
  }

  private adminRolePermissionKeys(node: PermissionNodeDefinition) {
    const prefix = `admin.${node.id}`;
    return {
      view: `${prefix}.view`,
      add: node.add ? `${prefix}.add` : null,
      edit: node.edit ? `${prefix}.edit` : null,
      delete: node.delete ? `${prefix}.delete` : null,
    };
  }

  private adminRolePermissionDto(
    node: PermissionNodeDefinition,
    permission?: AdminRolePermission,
  ) {
    const keys = this.adminRolePermissionKeys(node);
    return {
      id: node.id,
      pid: node.pid,
      node_name: node.nodeName,
      ...keys,
      viewp: permission?.canView ? keys.view : null,
      addp: permission?.canAdd ? keys.add : null,
      editp: permission?.canEdit ? keys.edit : null,
      deletep: permission?.canDelete ? keys.delete : null,
    };
  }

  private async ensureAdminRole(id: string) {
    const role = await this.prisma.adminRole.findFirst({
      where: { id, deletedAt: null },
    });
    if (!role) throw new NotFoundException('Role not found');
    return role;
  }

  private async ensureUniqueAdminRoleName(
    normalizedName: string,
    currentId?: string,
  ) {
    const duplicate = await this.prisma.adminRole.findUnique({
      where: { normalizedName },
      select: { id: true },
    });
    if (duplicate && duplicate.id !== currentId) {
      throw new ConflictException('Role name already exists');
    }
  }

  private videoCategoryInput(dto: VideoCategoryDto) {
    return {
      name: this.requiredCmsField(dto.name, 'name'),
      slug: dto.slug.trim().toLowerCase(),
      description: dto.description?.trim() || null,
      active: dto.is_active === 1,
    };
  }

  private videoCategoryDto(item: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    image: string | null;
    active: boolean;
    createdAt: Date;
  }) {
    return {
      id: item.id,
      name: item.name,
      slug: item.slug,
      description: item.description,
      category_image: item.image,
      is_active: item.active ? 1 : 0,
      created_at: item.createdAt,
    };
  }

  private async ensureVideoCategory(id: string) {
    const item = await this.prisma.videoCategory.findFirst({
      where: { id, deletedAt: null },
      select: { id: true },
    });
    if (!item) throw new NotFoundException('Video category not found');
    return item;
  }

  private async ensureUniqueVideoCategorySlug(
    slug: string,
    currentId?: string,
  ) {
    const duplicate = await this.prisma.videoCategory.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (duplicate && duplicate.id !== currentId) {
      throw new ConflictException('Video category slug already exists');
    }
  }

  private seoMetaInput(
    dto: SeoMetaDto,
    current?: { ogImage: string; twitterImage: string },
  ) {
    return {
      title: this.requiredCmsField(dto.title, 'title'),
      description: this.requiredCmsField(dto.description, 'description'),
      ogTitle: this.requiredCmsField(dto.og_title, 'og_title'),
      ogDescription: this.requiredCmsField(
        dto.og_description,
        'og_description',
      ),
      ogImage: this.requiredCmsField(
        dto.og_image?.trim() || current?.ogImage || '',
        'og_image',
      ),
      ogImageAlt: this.requiredCmsField(dto.og_image_alt, 'og_image_alt'),
      ogUrl: dto.og_url.trim(),
      ogType: this.requiredCmsField(dto.og_type, 'og_type'),
      ogLocale: dto.og_locale.trim(),
      twitterCard: this.requiredCmsField(dto.twitter_card, 'twitter_card'),
      twitterTitle: this.requiredCmsField(dto.twitter_title, 'twitter_title'),
      twitterSite: dto.twitter_site.trim(),
      twitterDescription: this.requiredCmsField(
        dto.twitter_description,
        'twitter_description',
      ),
      twitterImage: this.requiredCmsField(
        dto.twitter_image?.trim() || current?.twitterImage || '',
        'twitter_image',
      ),
      twitterImageAlt: this.requiredCmsField(
        dto.twitter_image_alt,
        'twitter_image_alt',
      ),
      twitterCreator: dto.twitter_creator.trim(),
      keywords: this.requiredCmsField(dto.keywords, 'keywords'),
      robots: this.requiredCmsField(dto.robots, 'robots'),
      author: this.requiredCmsField(dto.author, 'author'),
      publisher: this.requiredCmsField(dto.publisher, 'publisher'),
      canonical: dto.canonical.trim(),
      slug: dto.slug.trim().toLowerCase(),
      active: dto.status === 1,
    };
  }

  private seoMetaDto(item: {
    id: string;
    title: string;
    description: string;
    ogTitle: string;
    ogDescription: string;
    ogImage: string;
    ogImageAlt: string;
    ogUrl: string;
    ogType: string;
    ogLocale: string;
    twitterCard: string;
    twitterTitle: string;
    twitterSite: string;
    twitterDescription: string;
    twitterImage: string;
    twitterImageAlt: string;
    twitterCreator: string;
    keywords: string;
    robots: string;
    author: string;
    publisher: string;
    canonical: string;
    slug: string;
    active: boolean;
    createdAt: Date;
  }) {
    return {
      id: item.id,
      title: item.title,
      description: item.description,
      og_title: item.ogTitle,
      og_description: item.ogDescription,
      og_image: item.ogImage,
      og_image_alt: item.ogImageAlt,
      og_url: item.ogUrl,
      og_type: item.ogType,
      og_locale: item.ogLocale,
      twitter_card: item.twitterCard,
      twitter_title: item.twitterTitle,
      twitter_site: item.twitterSite,
      twitter_description: item.twitterDescription,
      twitter_image: item.twitterImage,
      twitter_image_alt: item.twitterImageAlt,
      twitter_creator: item.twitterCreator,
      keywords: item.keywords,
      robots: item.robots,
      author: item.author,
      publisher: item.publisher,
      canonical: item.canonical,
      slug: item.slug,
      status: item.active ? 1 : 0,
      created_at: item.createdAt,
    };
  }

  private async ensureSeoMeta(id: string) {
    const item = await this.prisma.seoMeta.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, ogImage: true, twitterImage: true },
    });
    if (!item) throw new NotFoundException('Meta not found');
    return item;
  }

  private async ensureUniqueSeoMetaSlug(slug: string, currentId?: string) {
    const duplicate = await this.prisma.seoMeta.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (duplicate && duplicate.id !== currentId) {
      throw new ConflictException('Meta slug already exists');
    }
  }

  private async ensureLanguage(id: string) {
    if (!(await this.prisma.language.findUnique({ where: { id } }))) {
      throw new NotFoundException('Language not found');
    }
  }

  private async ensurePlan(id: string) {
    const plan = await this.prisma.plan.findFirst({
      where: { id, deletedAt: null },
      select: { id: true },
    });
    if (!plan) throw new NotFoundException('Plan not found');
    return plan;
  }

  private async ensureCustomerReview(id: string) {
    const review = await this.prisma.customerReview.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!review) throw new NotFoundException('Customer review not found');
    return review;
  }

  private async ensureLeadStatus(id: string) {
    const item = await this.prisma.leadStatusOption.findFirst({
      where: { id, deletedAt: null },
      select: { id: true },
    });
    if (!item) throw new NotFoundException('Lead status not found');
    return item;
  }

  private async ensureUniqueLeadStatus(
    normalizedName: string,
    currentId?: string,
  ) {
    const duplicate = await this.prisma.leadStatusOption.findUnique({
      where: { normalizedName },
      select: { id: true },
    });
    if (duplicate && duplicate.id !== currentId) {
      throw new ConflictException('Lead status already exists');
    }
  }

  private async ensureQuestionGroup(id: string) {
    const item = await this.prisma.questionGroup.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!item) throw new NotFoundException('Question group not found');
    return item;
  }

  private async ensureUniqueQuestionGroup(
    normalizedName: string,
    currentId?: string,
  ) {
    const duplicate = await this.prisma.questionGroup.findUnique({
      where: { normalizedName },
      select: { id: true },
    });
    if (duplicate && duplicate.id !== currentId) {
      throw new ConflictException('Question group already exists');
    }
  }

  private async ensureFeature(id: string) {
    const item = await this.prisma.siteFeature.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!item) throw new NotFoundException('Feature not found');
    return item;
  }

  private async ensureUniqueFeature(
    normalizedName: string,
    currentId?: string,
  ) {
    const duplicate = await this.prisma.siteFeature.findUnique({
      where: { normalizedName },
      select: { id: true },
    });
    if (duplicate && duplicate.id !== currentId) {
      throw new ConflictException('Feature already exists');
    }
  }

  private async ensureSocialLink(id: string) {
    const item = await this.prisma.socialLink.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!item) throw new NotFoundException('Social link not found');
    return item;
  }

  private async ensureTrustedBrand(id: string) {
    const item = await this.prisma.trustedBrand.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!item) throw new NotFoundException('Trusted brand not found');
    return item;
  }

  private async ensureUniqueTrustedBrandSlug(slug: string, currentId?: string) {
    const duplicate = await this.prisma.trustedBrand.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (duplicate && duplicate.id !== currentId) {
      throw new ConflictException('Trusted brand slug already exists');
    }
  }

  private async ensurePartner(id: string) {
    const item = await this.prisma.partner.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!item) throw new NotFoundException('Partner not found');
    return item;
  }

  private async ensureUniquePartner(
    normalizedName: string,
    currentId?: string,
  ) {
    const duplicate = await this.prisma.partner.findUnique({
      where: { normalizedName },
      select: { id: true },
    });
    if (duplicate && duplicate.id !== currentId) {
      throw new ConflictException('Partner already exists');
    }
  }

  private async ensureReleaseNote(id: string) {
    const item = await this.prisma.releaseNote.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!item) throw new NotFoundException('Release note not found');
    return item;
  }

  private async ensureUniqueReleaseNoteSlug(slug: string, currentId?: string) {
    const duplicate = await this.prisma.releaseNote.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (duplicate && duplicate.id !== currentId) {
      throw new ConflictException('Release note slug already exists');
    }
  }

  private async ensureMessageTemplate(type: MessageTemplateType, id: string) {
    const item = await this.prisma.messageTemplate.findFirst({
      where: { id, type },
      select: { id: true },
    });
    if (!item) {
      throw new NotFoundException(
        `${this.messageTemplateLabel(type)} not found`,
      );
    }
    return item;
  }

  private async ensureUniqueMessageTemplateSlug(
    type: MessageTemplateType,
    slug: string,
    currentId?: string,
  ) {
    const duplicate = await this.prisma.messageTemplate.findUnique({
      where: { type_slug: { type, slug } },
      select: { id: true },
    });
    if (duplicate && duplicate.id !== currentId) {
      throw new ConflictException(
        `${this.messageTemplateLabel(type)} slug already exists`,
      );
    }
  }

  private async ensureCountry(id: string) {
    if (!(await this.prisma.country.findUnique({ where: { id } }))) {
      throw new NotFoundException('Country not found');
    }
  }

  private async ensureCurrency(id: string) {
    if (!(await this.prisma.currency.findUnique({ where: { id } }))) {
      throw new NotFoundException('Currency not found');
    }
  }

  private async ensureSimpleCmsOption(
    id: string,
    type: CmsOptionType,
    label: string,
  ) {
    const item = await this.prisma.cmsOption.findFirst({
      where: { id, type },
    });
    if (!item) throw new NotFoundException(`${label} not found`);
    return item;
  }

  private async ensureCmsCategory(
    id: string,
    type: CmsCategoryType,
    label: string,
  ) {
    const item = await this.prisma.cmsCategory.findFirst({
      where: { id, type },
    });
    if (!item) throw new NotFoundException(`${label} not found`);
    return item;
  }

  private async ensureCmsCategorySlug(
    type: CmsCategoryType,
    slug: string,
    currentId?: string,
  ) {
    const duplicate = await this.prisma.cmsCategory.findUnique({
      where: { type_slug: { type, slug } },
      select: { id: true },
    });
    if (duplicate && duplicate.id !== currentId) {
      throw new ConflictException('Category slug already exists');
    }
  }

  private async ensureNoCmsCategoryCycle(
    id: string,
    parentId: string,
    type: CmsCategoryType,
  ) {
    const visited = new Set<string>();
    let cursor: string | null = parentId;
    while (cursor) {
      if (cursor === id || visited.has(cursor)) {
        throw new BadRequestException('Category parent would create a cycle');
      }
      visited.add(cursor);
      const parent: { parentId: string | null } | null =
        await this.prisma.cmsCategory.findFirst({
          where: { id: cursor, type },
          select: { parentId: true },
        });
      cursor = parent?.parentId ?? null;
    }
  }

  private async ensureFaq(id: string) {
    if (!(await this.prisma.faq.findUnique({ where: { id } }))) {
      throw new NotFoundException('FAQ not found');
    }
  }

  private async ensureFaqCategory(id: string) {
    if (!(await this.prisma.faqCategory.findUnique({ where: { id } }))) {
      throw new NotFoundException('FAQ category not found');
    }
  }

  private audit(
    userId: string,
    action: string,
    entityType: string,
    entityId: string,
    metadata?: Prisma.InputJsonValue,
  ) {
    return this.prisma.auditLog.create({
      data: { userId, action, entityType, entityId, metadata },
    });
  }
}
