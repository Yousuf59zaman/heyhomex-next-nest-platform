import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { paginationMeta } from '../common/pagination';
import { PrismaService } from '../prisma/prisma.service';
import type { AdminListDto } from './dto/admin-list.dto';
import type {
  ComplianceDetailDto,
  ComplianceMutationDto,
} from './dto/compliance.dto';

const complianceInclude = {
  details: { orderBy: { sortOrder: 'asc' as const } },
} satisfies Prisma.ComplianceInclude;

type ComplianceRecord = Prisma.ComplianceGetPayload<{
  include: typeof complianceInclude;
}>;

const permissions = { add: true, edit: true, delete: true };

@Injectable()
export class AdminCompliancesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: AdminListDto) {
    const where: Prisma.ComplianceWhereInput = {
      deletedAt: query.trashed === 'only' ? { not: null } : null,
      ...(query.status !== undefined && { active: query.status === 1 }),
      ...(query.search && {
        OR: [
          { title: { contains: query.search, mode: 'insensitive' } },
          { slug: { contains: query.search, mode: 'insensitive' } },
          { description: { contains: query.search, mode: 'insensitive' } },
          {
            details: {
              some: {
                OR: [
                  { title: { contains: query.search, mode: 'insensitive' } },
                  { details: { contains: query.search, mode: 'insensitive' } },
                ],
              },
            },
          },
        ],
      }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.compliance.findMany({
        where,
        include: complianceInclude,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.length,
        take: query.length,
      }),
      this.prisma.compliance.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: items.map((item) => this.complianceDto(item)),
        meta: paginationMeta(query.page, query.length, total),
        permissions,
      },
    };
  }

  async create(userId: string, dto: ComplianceMutationDto) {
    const image = dto.images?.trim();
    if (!image) throw new BadRequestException('Image is required');
    const slug = dto.slug.trim().toLowerCase();
    await this.ensureUniqueSlug(slug);
    const item = await this.prisma.$transaction(async (transaction) => {
      const compliance = await transaction.compliance.create({
        data: {
          title: dto.title.trim(),
          slug,
          description: dto.description.trim(),
          images: image,
          icon: dto.icon.trim(),
          color: dto.color.toLowerCase(),
          totalPrice: dto.totalPrice,
          active: dto.status === 1,
          details: { create: this.detailData(dto.details) },
        },
      });
      await transaction.auditLog.create({
        data: {
          userId,
          action: 'create',
          entityType: 'Compliance',
          entityId: compliance.id,
          metadata: { details: dto.details.length },
        },
      });
      return transaction.compliance.findUniqueOrThrow({
        where: { id: compliance.id },
        include: complianceInclude,
      });
    });
    return { status: true, data: this.complianceDto(item) };
  }

  async update(userId: string, id: string, dto: ComplianceMutationDto) {
    const current = await this.ensureCompliance(id, false);
    const slug = dto.slug.trim().toLowerCase();
    await this.ensureUniqueSlug(slug, id);
    const item = await this.prisma.$transaction(async (transaction) => {
      await transaction.compliance.update({
        where: { id },
        data: {
          title: dto.title.trim(),
          slug,
          description: dto.description.trim(),
          images: dto.images?.trim() || current.images,
          icon: dto.icon.trim(),
          color: dto.color.toLowerCase(),
          totalPrice: dto.totalPrice,
          active: dto.status === 1,
        },
      });
      await transaction.complianceDetail.deleteMany({
        where: { complianceId: id },
      });
      if (dto.details.length) {
        await transaction.complianceDetail.createMany({
          data: this.detailData(dto.details).map((detail) => ({
            ...detail,
            complianceId: id,
          })),
        });
      }
      await transaction.auditLog.create({
        data: {
          userId,
          action: 'update',
          entityType: 'Compliance',
          entityId: id,
          metadata: { details: dto.details.length },
        },
      });
      return transaction.compliance.findUniqueOrThrow({
        where: { id },
        include: complianceInclude,
      });
    });
    return { status: true, data: this.complianceDto(item) };
  }

  async remove(userId: string, id: string) {
    await this.ensureCompliance(id, false);
    await this.prisma.$transaction(async (transaction) => {
      await transaction.compliance.update({
        where: { id },
        data: { active: false, deletedAt: new Date() },
      });
      await transaction.auditLog.create({
        data: {
          userId,
          action: 'delete',
          entityType: 'Compliance',
          entityId: id,
        },
      });
    });
    return { status: true, message: 'Compliance moved to trash' };
  }

  async restore(userId: string, id: string) {
    const current = await this.ensureCompliance(id, true);
    await this.ensureUniqueSlug(current.slug, id);
    const item = await this.prisma.$transaction(async (transaction) => {
      const restored = await transaction.compliance.update({
        where: { id },
        data: { deletedAt: null },
        include: complianceInclude,
      });
      await transaction.auditLog.create({
        data: {
          userId,
          action: 'restore',
          entityType: 'Compliance',
          entityId: id,
        },
      });
      return restored;
    });
    return { status: true, data: this.complianceDto(item) };
  }

  private detailData(details: ComplianceDetailDto[]) {
    return details.map((detail, index) => ({
      title: detail.title.trim(),
      details: detail.details?.trim() ?? '',
      price: detail.price ?? 0,
      active: detail.status === 1,
      sortOrder: index,
    }));
  }

  private async ensureCompliance(id: string, deleted: boolean) {
    const item = await this.prisma.compliance.findFirst({
      where: { id, deletedAt: deleted ? { not: null } : null },
      include: complianceInclude,
    });
    if (!item) throw new NotFoundException('Compliance not found');
    return item;
  }

  private async ensureUniqueSlug(slug: string, exceptId?: string) {
    const existing = await this.prisma.compliance.findFirst({
      where: { slug, ...(exceptId && { id: { not: exceptId } }) },
      select: { deletedAt: true },
    });
    if (existing) {
      throw new ConflictException(
        existing.deletedAt
          ? 'Slug belongs to a deleted compliance; restore it instead'
          : 'Slug has already been taken',
      );
    }
  }

  private complianceDto(item: ComplianceRecord) {
    return {
      id: item.id,
      images: item.images,
      description: item.description,
      title: item.title,
      slug: item.slug,
      status: item.active ? 1 : 0,
      icon: item.icon,
      color: item.color,
      totalPrice: Number(item.totalPrice),
      details: item.details.map((detail) => ({
        id: detail.id,
        title: detail.title,
        details: detail.details,
        price: Number(detail.price),
        status: detail.active ? 1 : 0,
      })),
      created_at: item.createdAt,
      updated_at: item.updatedAt,
      deleted_at: item.deletedAt,
    };
  }
}
