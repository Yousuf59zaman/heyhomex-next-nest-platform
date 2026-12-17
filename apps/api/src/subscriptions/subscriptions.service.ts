import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  BillingInterval,
  Prisma,
  RoleSlug,
  SubscriptionStatus,
} from '@prisma/client';
import { randomUUID } from 'node:crypto';
import type { AdminListDto } from '../admin/dto/admin-list.dto';
import { paginationMeta } from '../common/pagination';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { PrismaService } from '../prisma/prisma.service';
import type {
  AdminPackageDto,
  AdminPackageQueryDto,
  PackageDetailDto,
} from './dto/admin-package.dto';

const permissions = { add: true, edit: true, delete: true };

@Injectable()
export class SubscriptionsService {
  constructor(private readonly prisma: PrismaService) {}

  async plans(selectedRole?: RoleSlug) {
    const plans = await this.prisma.subscriptionPlan.findMany({
      where: {
        active: true,
        deletedAt: null,
        ...(selectedRole && {
          OR: [
            { role: selectedRole },
            { availableRoles: { has: selectedRole } },
          ],
        }),
      },
      orderBy: [{ role: 'asc' }, { price: 'asc' }],
    });
    return {
      status: true,
      data: plans.map((plan) => ({
        id: plan.id,
        name: plan.name,
        slug: plan.slug,
        description: plan.description,
        user_type: plan.role,
        price: Number(plan.price),
        interval: plan.interval,
        trial_days: plan.trialDays,
        features: this.featureLabels(plan.features),
      })),
    };
  }

  async active(user: AuthenticatedUser) {
    const subscription = await this.prisma.subscription.findFirst({
      where: {
        userId: user.id,
        plan: {
          OR: [
            { role: user.currentRole },
            { availableRoles: { has: user.currentRole } },
          ],
        },
        status: {
          in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING],
        },
        currentPeriodEnd: { gt: new Date() },
      },
      include: { plan: true },
      orderBy: { currentPeriodEnd: 'desc' },
    });
    return { status: true, data: subscription ? this.dto(subscription) : null };
  }

  async list(userId: string, page: number, perPage: number) {
    const where = { userId };
    const [subscriptions, total] = await this.prisma.$transaction([
      this.prisma.subscription.findMany({
        where,
        include: { plan: true },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * perPage,
        take: perPage,
      }),
      this.prisma.subscription.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: subscriptions.map((subscription) => this.dto(subscription)),
        meta: paginationMeta(page, perPage, total),
      },
    };
  }

  async payments(userId: string, page: number, perPage: number) {
    const where = { userId };
    const [payments, total] = await this.prisma.$transaction([
      this.prisma.payment.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * perPage,
        take: perPage,
      }),
      this.prisma.payment.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: payments.map((payment) => ({
          id: payment.id,
          amount: Number(payment.amount),
          currency: payment.currency,
          status: payment.status,
          provider: payment.provider,
          paid_at: payment.paidAt,
          created_at: payment.createdAt,
        })),
        meta: paginationMeta(page, perPage, total),
      },
    };
  }

  async subscribe(user: AuthenticatedUser, planId: string) {
    const plan = await this.prisma.subscriptionPlan.findUnique({
      where: { id: planId },
    });
    if (!plan || !plan.active || plan.deletedAt) {
      throw new NotFoundException('Plan not found');
    }
    const allowedRoles = [plan.role, ...plan.availableRoles];
    if (!user.roles.some((role) => allowedRoles.includes(role))) {
      throw new BadRequestException(
        'This plan is not available for the account',
      );
    }
    await this.prisma.subscription.updateMany({
      where: {
        userId: user.id,
        plan: {
          OR: [
            { role: { in: allowedRoles } },
            { availableRoles: { hasSome: allowedRoles } },
          ],
        },
        status: {
          in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING],
        },
      },
      data: { status: SubscriptionStatus.CANCELED },
    });
    const days = plan.durationDays;
    const subscription = await this.prisma.subscription.create({
      data: {
        userId: user.id,
        planId: plan.id,
        status: SubscriptionStatus.ACTIVE,
        provider: 'reviewer-demo',
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + days * 24 * 60 * 60 * 1000),
      },
      include: { plan: true },
    });
    return { status: true, data: this.dto(subscription) };
  }

  async unsubscribe(user: AuthenticatedUser) {
    const subscription = await this.prisma.subscription.findFirst({
      where: {
        userId: user.id,
        plan: {
          OR: [
            { role: user.currentRole },
            { availableRoles: { has: user.currentRole } },
          ],
        },
        status: {
          in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING],
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (!subscription)
      throw new NotFoundException('Active subscription not found');
    await this.prisma.subscription.update({
      where: { id: subscription.id },
      data: { cancelAtPeriodEnd: true },
    });
    return { status: true, data: { cancel_at_period_end: true } };
  }

  async adminPackages(query: AdminPackageQueryDto) {
    const packageRoles = query.package_for
      ? this.rolesForPackage(query.package_for)
      : undefined;
    const where: Prisma.SubscriptionPlanWhereInput = {
      deletedAt: query.trashed === 'only' ? { not: null } : null,
      ...(query.status !== undefined && { active: query.status === 1 }),
      AND: [
        ...(query.search
          ? [
              {
                OR: [
                  {
                    name: {
                      contains: query.search,
                      mode: Prisma.QueryMode.insensitive,
                    },
                  },
                  {
                    description: {
                      contains: query.search,
                      mode: Prisma.QueryMode.insensitive,
                    },
                  },
                ],
              },
            ]
          : []),
        ...(packageRoles
          ? [
              {
                OR: [
                  { role: { in: packageRoles } },
                  { availableRoles: { hasSome: packageRoles } },
                ],
              },
            ]
          : []),
      ],
    };
    const [plans, total] = await this.prisma.$transaction([
      this.prisma.subscriptionPlan.findMany({
        where,
        orderBy: [{ role: 'asc' }, { price: 'asc' }],
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.subscriptionPlan.count({ where }),
    ]);
    return {
      status: 'success',
      data: {
        data: plans.map((plan) => this.adminPackageDto(plan)),
        meta: paginationMeta(query.page, query.length, total),
        permissions,
      },
    };
  }

  async createPackage(userId: string, dto: AdminPackageDto) {
    const slugBase =
      dto.title
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'package';
    const existing = await this.prisma.subscriptionPlan.findUnique({
      where: { slug: slugBase },
    });
    const roles = this.rolesForPackage(dto.package_for);
    const plan = await this.prisma.subscriptionPlan.create({
      data: {
        name: dto.title.trim(),
        slug: existing ? `${slugBase}-${randomUUID().slice(0, 6)}` : slugBase,
        description: this.packageDescription(dto),
        role: roles[0],
        availableRoles: roles,
        price: dto.price,
        interval:
          dto.duration_in_days >= 300
            ? BillingInterval.ANNUAL
            : BillingInterval.MONTHLY,
        productType: dto.stripe_product_type,
        durationDays: dto.duration_in_days,
        features: this.packageDetails(dto.details),
        active: dto.status === 1,
      },
    });
    await this.audit(userId, 'create', plan.id);
    return { status: 'success', data: this.adminPackageDto(plan) };
  }

  async updatePackage(userId: string, id: string, dto: AdminPackageDto) {
    await this.ensurePackage(id);
    const roles = this.rolesForPackage(dto.package_for);
    const plan = await this.prisma.subscriptionPlan.update({
      where: { id },
      data: {
        name: dto.title.trim(),
        description: this.packageDescription(dto),
        role: roles[0],
        availableRoles: roles,
        price: dto.price,
        interval:
          dto.duration_in_days >= 300
            ? BillingInterval.ANNUAL
            : BillingInterval.MONTHLY,
        productType: dto.stripe_product_type,
        durationDays: dto.duration_in_days,
        features: this.packageDetails(dto.details),
        active: dto.status === 1,
      },
    });
    await this.audit(userId, 'update', id);
    return { status: 'success', data: this.adminPackageDto(plan) };
  }

  async deletePackage(userId: string, id: string) {
    await this.ensurePackage(id);
    await this.prisma.subscriptionPlan.update({
      where: { id },
      data: { deletedAt: new Date(), active: false },
    });
    await this.audit(userId, 'delete', id);
    return { status: 'success', message: 'Package moved to trash' };
  }

  async restorePackage(userId: string, id: string) {
    await this.ensurePackage(id);
    const plan = await this.prisma.subscriptionPlan.update({
      where: { id },
      data: { deletedAt: null, active: true },
    });
    await this.audit(userId, 'restore', id);
    return { status: 'success', data: this.adminPackageDto(plan) };
  }

  async adminSubscriptions(query: AdminListDto) {
    const where: Prisma.SubscriptionWhereInput = {
      ...(query.search && {
        OR: [
          {
            user: {
              firstName: { contains: query.search, mode: 'insensitive' },
            },
          },
          {
            user: { lastName: { contains: query.search, mode: 'insensitive' } },
          },
          { user: { email: { contains: query.search, mode: 'insensitive' } } },
          { plan: { name: { contains: query.search, mode: 'insensitive' } } },
        ],
      }),
    };
    const [subscriptions, total] = await this.prisma.$transaction([
      this.prisma.subscription.findMany({
        where,
        include: { user: true, plan: true },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.subscription.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: subscriptions.map((subscription) => ({
          id: subscription.id,
          user: {
            id: subscription.user.id,
            name: `${subscription.user.firstName} ${subscription.user.lastName}`,
            email: subscription.user.email,
          },
          package: this.adminPackageDto(subscription.plan),
          status: subscription.status.toLowerCase(),
          provider: subscription.provider,
          current_period_start: subscription.currentPeriodStart,
          current_period_end: subscription.currentPeriodEnd,
          cancel_at_period_end: subscription.cancelAtPeriodEnd,
          created_at: subscription.createdAt,
        })),
        meta: paginationMeta(query.page, query.length, total),
        permissions: { add: false, edit: false, delete: false },
      },
    };
  }

  private dto(subscription: {
    id: string;
    status: SubscriptionStatus;
    provider: string | null;
    currentPeriodStart: Date;
    currentPeriodEnd: Date;
    cancelAtPeriodEnd: boolean;
    plan: {
      id: string;
      name: string;
      role: string;
      price: { toString(): string };
      interval: string;
      features: unknown;
    };
  }) {
    return {
      id: subscription.id,
      status: subscription.status,
      provider: subscription.provider,
      current_period_start: subscription.currentPeriodStart,
      current_period_end: subscription.currentPeriodEnd,
      cancel_at_period_end: subscription.cancelAtPeriodEnd,
      plan: {
        ...subscription.plan,
        price: Number(subscription.plan.price.toString()),
      },
    };
  }

  private adminPackageDto(plan: {
    id: string;
    name: string;
    slug: string;
    role: RoleSlug;
    availableRoles: RoleSlug[];
    price: Prisma.Decimal;
    interval: BillingInterval;
    productType: string;
    durationDays: number;
    trialDays: number;
    features: Prisma.JsonValue;
    active: boolean;
  }) {
    return {
      id: plan.id,
      title: plan.name,
      slug: plan.slug,
      stripe_product_type: plan.productType,
      duration_in_days: plan.durationDays,
      package_for: this.packageFor(plan.role, plan.availableRoles),
      user_types: [plan.role, ...plan.availableRoles].filter(
        (role, index, roles) => roles.indexOf(role) === index,
      ),
      price: Number(plan.price),
      interval: plan.interval,
      trial_days: plan.trialDays,
      details: this.packageDetailRecords(plan.features),
      status: plan.active ? 1 : 0,
    };
  }

  private packageDescription(dto: AdminPackageDto) {
    return (
      dto.details
        .find((detail) => detail.description?.trim())
        ?.description?.trim() ?? `${dto.title.trim()} subscription package`
    );
  }

  private packageDetails(details: PackageDetailDto[]) {
    return details
      .map((detail, index) => ({
        detail_title: detail.detail_title.trim(),
        description: detail.description?.trim() ?? '',
        order: detail.order ?? index + 1,
      }))
      .sort((left, right) => left.order - right.order);
  }

  private packageDetailRecords(features: Prisma.JsonValue) {
    if (!Array.isArray(features)) return [];
    return features.map((feature, index) => {
      if (typeof feature === 'string') {
        return { detail_title: feature, description: '', order: index + 1 };
      }
      if (feature && typeof feature === 'object' && !Array.isArray(feature)) {
        const record = feature;
        return {
          detail_title:
            typeof record.detail_title === 'string'
              ? record.detail_title
              : `Feature ${index + 1}`,
          description:
            typeof record.description === 'string' ? record.description : '',
          order: typeof record.order === 'number' ? record.order : index + 1,
        };
      }
      return {
        detail_title: `Feature ${index + 1}`,
        description: '',
        order: index + 1,
      };
    });
  }

  private featureLabels(features: Prisma.JsonValue) {
    return this.packageDetailRecords(features).map(
      ({ detail_title }) => detail_title,
    );
  }

  private rolesForPackage(packageFor: number): [RoleSlug, ...RoleSlug[]] {
    if (packageFor === 2) return [RoleSlug.AGENT];
    if (packageFor === 3) return [RoleSlug.ADVERTISER];
    return [RoleSlug.KAMAINA, RoleSlug.MILITARY, RoleSlug.INVESTOR];
  }

  private packageFor(role: RoleSlug, availableRoles: RoleSlug[]) {
    const roles = [role, ...availableRoles];
    if (roles.includes(RoleSlug.AGENT)) return 2;
    if (roles.includes(RoleSlug.ADVERTISER)) return 3;
    return 1;
  }

  private async ensurePackage(id: string) {
    const plan = await this.prisma.subscriptionPlan.findUnique({
      where: { id },
    });
    if (!plan) throw new NotFoundException('Package not found');
    return plan;
  }

  private audit(userId: string, action: string, entityId: string) {
    return this.prisma.auditLog.create({
      data: { userId, action, entityType: 'SubscriptionPlan', entityId },
    });
  }
}
