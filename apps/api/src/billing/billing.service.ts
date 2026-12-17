import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  BillingInterval,
  Prisma,
  RoleSlug,
  type PaymentGateway,
} from '@prisma/client';
import type { AdminListDto } from '../admin/dto/admin-list.dto';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { paginationMeta } from '../common/pagination';
import { PrismaService } from '../prisma/prisma.service';
import type {
  AdminBillingListDto,
  PaymentGatewayDto,
  PlanDto,
} from './dto/billing-admin.dto';

const planInclude = {
  features: { orderBy: { sortOrder: 'asc' as const } },
  prices: { orderBy: { sortOrder: 'asc' as const } },
} satisfies Prisma.PlanInclude;

type PlanWithRelations = Prisma.PlanGetPayload<{
  include: typeof planInclude;
}>;

@Injectable()
export class BillingService {
  constructor(private readonly prisma: PrismaService) {}

  async plans(user: AuthenticatedUser, query: AdminBillingListDto) {
    const where: Prisma.PlanWhereInput = {
      deletedAt: query.trashed === 'only' ? { not: null } : null,
      ...(query.status !== undefined && { active: query.status === 1 }),
      ...(query.search && {
        OR: [
          {
            name: {
              contains: query.search,
              mode: Prisma.QueryMode.insensitive,
            },
          },
          {
            slug: {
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
      }),
    };
    const [plans, total] = await this.prisma.$transaction([
      this.prisma.plan.findMany({
        where,
        include: planInclude,
        orderBy: { updatedAt: 'desc' },
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.plan.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: plans.map((plan) => this.planDto(plan)),
        meta: paginationMeta(query.page, query.length, total),
        permissions: this.permissions(user),
      },
    };
  }

  async createPlan(userId: string, dto: PlanDto) {
    await this.ensureUniquePlanSlug(dto.slug);
    this.validatePlanPrices(dto);
    const plan = await this.prisma.$transaction(async (transaction) => {
      const created = await transaction.plan.create({
        data: {
          slug: dto.slug.trim(),
          name: dto.name.trim(),
          description: dto.description.trim(),
          active: dto.status === 1,
          features: {
            create: dto.features.map((feature, index) => ({
              feature: feature.feature.trim(),
              description: feature.description.trim(),
              isIncluded: feature.is_included === 1,
              sortOrder: index,
            })),
          },
          prices: {
            create: dto.prices.map((price, index) => ({
              billingCycle: this.billingCycle(price.billing_cycle),
              price: price.price,
              discount: price.discount,
              finalPrice: price.final_price,
              sortOrder: index,
            })),
          },
        },
        include: planInclude,
      });
      await this.audit(transaction, userId, 'create', 'Plan', created.id);
      return created;
    });
    return { status: true, data: this.planDto(plan) };
  }

  async updatePlan(userId: string, id: string, dto: PlanDto) {
    await this.ensurePlan(id, false);
    await this.ensureUniquePlanSlug(dto.slug, id);
    this.validatePlanPrices(dto);
    const plan = await this.prisma.$transaction(async (transaction) => {
      await transaction.plan.update({
        where: { id },
        data: {
          slug: dto.slug.trim(),
          name: dto.name.trim(),
          description: dto.description.trim(),
          active: dto.status === 1,
        },
      });
      await transaction.planFeature.deleteMany({ where: { planId: id } });
      await transaction.planPrice.deleteMany({ where: { planId: id } });
      await transaction.planFeature.createMany({
        data: dto.features.map((feature, index) => ({
          planId: id,
          feature: feature.feature.trim(),
          description: feature.description.trim(),
          isIncluded: feature.is_included === 1,
          sortOrder: index,
        })),
      });
      await transaction.planPrice.createMany({
        data: dto.prices.map((price, index) => ({
          planId: id,
          billingCycle: this.billingCycle(price.billing_cycle),
          price: price.price,
          discount: price.discount,
          finalPrice: price.final_price,
          sortOrder: index,
        })),
      });
      await this.audit(transaction, userId, 'update', 'Plan', id);
      return transaction.plan.findUniqueOrThrow({
        where: { id },
        include: planInclude,
      });
    });
    return { status: true, data: this.planDto(plan) };
  }

  async deletePlan(userId: string, id: string) {
    await this.ensurePlan(id, false);
    await this.prisma.$transaction(async (transaction) => {
      await transaction.plan.update({
        where: { id },
        data: { deletedAt: new Date(), active: false },
      });
      await this.audit(transaction, userId, 'delete', 'Plan', id);
    });
    return { status: true, message: 'Plan moved to trash' };
  }

  async restorePlan(userId: string, id: string) {
    await this.ensurePlan(id, true);
    const plan = await this.prisma.$transaction(async (transaction) => {
      const restored = await transaction.plan.update({
        where: { id },
        data: { deletedAt: null, active: true },
        include: planInclude,
      });
      await this.audit(transaction, userId, 'restore', 'Plan', id);
      return restored;
    });
    return { status: 'success', data: this.planDto(plan) };
  }

  async payments(user: AuthenticatedUser, query: AdminListDto) {
    const where: Prisma.PaymentWhereInput = {
      ...(query.search && {
        OR: [
          {
            id: { contains: query.search, mode: Prisma.QueryMode.insensitive },
          },
          {
            userId: {
              contains: query.search,
              mode: Prisma.QueryMode.insensitive,
            },
          },
          {
            invoiceNumber: {
              contains: query.search,
              mode: Prisma.QueryMode.insensitive,
            },
          },
          {
            customerEmail: {
              contains: query.search,
              mode: Prisma.QueryMode.insensitive,
            },
          },
          {
            providerReference: {
              contains: query.search,
              mode: Prisma.QueryMode.insensitive,
            },
          },
          {
            user: {
              firstName: {
                contains: query.search,
                mode: Prisma.QueryMode.insensitive,
              },
            },
          },
          {
            user: {
              lastName: {
                contains: query.search,
                mode: Prisma.QueryMode.insensitive,
              },
            },
          },
          {
            user: {
              email: {
                contains: query.search,
                mode: Prisma.QueryMode.insensitive,
              },
            },
          },
        ],
      }),
    };
    const [payments, total] = await this.prisma.$transaction([
      this.prisma.payment.findMany({
        where,
        include: { user: true },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.payment.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: payments.map((payment) => {
          const hasInvoice = Boolean(
            payment.invoiceNumber ||
            payment.invoicePdfUrl ||
            payment.hostedInvoiceUrl ||
            payment.customerEmail,
          );
          return {
            id: payment.id,
            user_id: payment.userId,
            user: {
              id: payment.user.id,
              name: `${payment.user.firstName} ${payment.user.lastName}`,
              email: payment.user.email,
            },
            amount: Number(payment.amount),
            currency: payment.currency,
            status: payment.status.toLowerCase(),
            stripe_invoice_id: payment.providerReference,
            stripe_invoice_details: hasInvoice
              ? {
                  customer_email: payment.customerEmail ?? payment.user.email,
                  invoice_number: payment.invoiceNumber,
                  invoice_pdf: payment.invoicePdfUrl,
                  hosted_invoice_url: payment.hostedInvoiceUrl,
                  created: payment.providerCreatedAt ?? payment.createdAt,
                }
              : null,
            created_at: payment.createdAt,
          };
        }),
        meta: paginationMeta(query.page, query.length, total),
        permissions: this.readOnlyPermissions(user),
      },
    };
  }

  async paymentGateways(user: AuthenticatedUser, query: AdminBillingListDto) {
    const where: Prisma.PaymentGatewayWhereInput = {
      deletedAt: query.trashed === 'only' ? { not: null } : null,
      ...(query.status !== undefined && { active: query.status === 1 }),
      ...(query.search && {
        name: {
          contains: query.search,
          mode: Prisma.QueryMode.insensitive,
        },
      }),
    };
    const [gateways, total] = await this.prisma.$transaction([
      this.prisma.paymentGateway.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.paymentGateway.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: gateways.map((gateway) => this.paymentGatewayDto(gateway)),
        meta: paginationMeta(query.page, query.length, total),
        permissions: this.permissions(user),
      },
    };
  }

  async availablePaymentGateways() {
    const gateways = await this.prisma.paymentGateway.findMany({
      where: { active: true, deletedAt: null },
      orderBy: { name: 'asc' },
    });
    return {
      status: true,
      data: gateways.map((gateway) => ({
        id: gateway.id,
        name: gateway.name,
        slug: gateway.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        mode: this.gatewayMode(gateway.params),
        currencies: this.gatewayCurrencies(gateway.params),
      })),
    };
  }

  async createPaymentGateway(userId: string, dto: PaymentGatewayDto) {
    const name = dto.name.trim();
    await this.ensureUniqueGatewayName(name);
    const params = this.normalizeGatewayParams(dto.param);
    const gateway = await this.prisma.$transaction(async (transaction) => {
      const created = await transaction.paymentGateway.create({
        data: { name, params, active: dto.status === 1 },
      });
      await this.audit(
        transaction,
        userId,
        'create',
        'PaymentGateway',
        created.id,
      );
      return created;
    });
    return { status: true, data: this.paymentGatewayDto(gateway) };
  }

  async updatePaymentGateway(
    userId: string,
    id: string,
    dto: PaymentGatewayDto,
  ) {
    await this.ensurePaymentGateway(id, false);
    const name = dto.name.trim();
    await this.ensureUniqueGatewayName(name, id);
    const params = this.normalizeGatewayParams(dto.param);
    const gateway = await this.prisma.$transaction(async (transaction) => {
      const updated = await transaction.paymentGateway.update({
        where: { id },
        data: { name, params, active: dto.status === 1 },
      });
      await this.audit(transaction, userId, 'update', 'PaymentGateway', id);
      return updated;
    });
    return { status: true, data: this.paymentGatewayDto(gateway) };
  }

  async deletePaymentGateway(userId: string, id: string) {
    await this.ensurePaymentGateway(id, false);
    await this.prisma.$transaction(async (transaction) => {
      await transaction.paymentGateway.update({
        where: { id },
        data: { deletedAt: new Date(), active: false },
      });
      await this.audit(transaction, userId, 'delete', 'PaymentGateway', id);
    });
    return { status: true, message: 'Payment gateway moved to trash' };
  }

  async restorePaymentGateway(userId: string, id: string) {
    await this.ensurePaymentGateway(id, true);
    const gateway = await this.prisma.$transaction(async (transaction) => {
      const restored = await transaction.paymentGateway.update({
        where: { id },
        data: { deletedAt: null, active: true },
      });
      await this.audit(transaction, userId, 'restore', 'PaymentGateway', id);
      return restored;
    });
    return { status: true, data: this.paymentGatewayDto(gateway) };
  }

  private permissions(user: AuthenticatedUser) {
    const canManage =
      user.currentRole === RoleSlug.ADMIN ||
      user.currentRole === RoleSlug.CMS_MANAGER;
    return { add: canManage, edit: canManage, delete: canManage };
  }

  private readOnlyPermissions(user: AuthenticatedUser) {
    const canRead =
      user.currentRole === RoleSlug.ADMIN ||
      user.currentRole === RoleSlug.CMS_MANAGER;
    return { add: false, edit: false, delete: false, view: canRead };
  }

  private planDto(plan: PlanWithRelations) {
    return {
      id: plan.id,
      slug: plan.slug,
      name: plan.name,
      description: plan.description,
      status: plan.active ? 1 : 0,
      features: plan.features.map((feature) => ({
        id: feature.id,
        feature: feature.feature,
        description: feature.description,
        is_included: feature.isIncluded ? 1 : 0,
      })),
      prices: plan.prices.map((price) => ({
        id: price.id,
        billing_cycle:
          price.billingCycle === BillingInterval.MONTHLY ? 'monthly' : 'yearly',
        price: Number(price.price),
        discount: Number(price.discount),
        final_price: Number(price.finalPrice),
      })),
    };
  }

  private paymentGatewayDto(gateway: PaymentGateway) {
    return {
      id: gateway.id,
      name: gateway.name,
      param: this.gatewayParams(gateway.params),
      status: gateway.active ? 1 : 0,
    };
  }

  private gatewayParams(params: Prisma.JsonValue) {
    if (!params || Array.isArray(params) || typeof params !== 'object') {
      return {};
    }
    return Object.fromEntries(
      Object.entries(params).map(([key, value]) => [
        key,
        typeof value === 'string'
          ? value
          : typeof value === 'number' || typeof value === 'boolean'
            ? `${value}`
            : '',
      ]),
    );
  }

  private gatewayMode(params: Prisma.JsonValue) {
    if (!params || Array.isArray(params) || typeof params !== 'object') {
      return null;
    }
    return typeof params.mode === 'string' ? params.mode : null;
  }

  private gatewayCurrencies(params: Prisma.JsonValue) {
    if (!params || Array.isArray(params) || typeof params !== 'object') {
      return ['USD'];
    }
    const value = params.supported_currencies;
    const currencies = Array.isArray(value)
      ? value.filter(
          (currency): currency is string => typeof currency === 'string',
        )
      : typeof value === 'string'
        ? value.split(',')
        : [];
    const normalized = currencies
      .map((currency) => currency.trim().toUpperCase())
      .filter(Boolean);
    return normalized.length ? [...new Set(normalized)] : ['USD'];
  }

  private normalizeGatewayParams(raw: Record<string, unknown>) {
    const entries = Object.entries(raw);
    if (entries.length > 20) {
      throw new BadRequestException(
        'A payment gateway can contain at most 20 variables',
      );
    }
    const normalized: Record<string, string> = {};
    for (const [rawKey, rawValue] of entries) {
      const key = rawKey.trim();
      const value = typeof rawValue === 'string' ? rawValue.trim() : '';
      if (!key || key.length > 80) {
        throw new BadRequestException(
          'Gateway variable keys must contain 1 to 80 characters',
        );
      }
      if (typeof rawValue !== 'string' || value.length > 500) {
        throw new BadRequestException(
          `Gateway variable ${key} must be a string up to 500 characters`,
        );
      }
      normalized[key] = value;
    }
    return normalized as Prisma.InputJsonObject;
  }

  private billingCycle(cycle: 'monthly' | 'yearly') {
    return cycle === 'monthly'
      ? BillingInterval.MONTHLY
      : BillingInterval.ANNUAL;
  }

  private validatePlanPrices(dto: PlanDto) {
    for (const price of dto.prices) {
      if (price.discount > price.price) {
        throw new BadRequestException(
          `Discount cannot exceed the ${price.billing_cycle} price`,
        );
      }
      if (price.final_price > price.price) {
        throw new BadRequestException(
          `Final price cannot exceed the ${price.billing_cycle} price`,
        );
      }
    }
  }

  private async ensureUniquePlanSlug(slug: string, exceptId?: string) {
    const existing = await this.prisma.plan.findFirst({
      where: {
        slug: slug.trim(),
        ...(exceptId && { NOT: { id: exceptId } }),
      },
    });
    if (existing) throw new ConflictException('Plan slug already exists');
  }

  private async ensureUniqueGatewayName(name: string, exceptId?: string) {
    const existing = await this.prisma.paymentGateway.findFirst({
      where: {
        name: { equals: name, mode: Prisma.QueryMode.insensitive },
        ...(exceptId && { NOT: { id: exceptId } }),
      },
    });
    if (existing) {
      throw new ConflictException('Payment gateway name already exists');
    }
  }

  private async ensurePlan(id: string, mustBeDeleted: boolean) {
    const plan = await this.prisma.plan.findUnique({ where: { id } });
    if (!plan) throw new NotFoundException('Plan not found');
    if (mustBeDeleted && !plan.deletedAt) {
      throw new ConflictException('Plan is not in trash');
    }
    if (!mustBeDeleted && plan.deletedAt) {
      throw new ConflictException('Restore the plan before editing it');
    }
    return plan;
  }

  private async ensurePaymentGateway(id: string, mustBeDeleted: boolean) {
    const gateway = await this.prisma.paymentGateway.findUnique({
      where: { id },
    });
    if (!gateway) throw new NotFoundException('Payment gateway not found');
    if (mustBeDeleted && !gateway.deletedAt) {
      throw new ConflictException('Payment gateway is not in trash');
    }
    if (!mustBeDeleted && gateway.deletedAt) {
      throw new ConflictException(
        'Restore the payment gateway before editing it',
      );
    }
    return gateway;
  }

  private audit(
    transaction: Prisma.TransactionClient,
    userId: string,
    action: string,
    entityType: string,
    entityId: string,
  ) {
    return transaction.auditLog.create({
      data: { userId, action, entityType, entityId },
    });
  }
}
