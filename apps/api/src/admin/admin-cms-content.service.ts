import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CmsCategoryType,
  CmsContentType,
  CmsOptionType,
  Prisma,
} from '@prisma/client';
import { paginationMeta } from '../common/pagination';
import { PrismaService } from '../prisma/prisma.service';
import type { AdminListDto } from './dto/admin-list.dto';
import type {
  CmsContentMutationDto,
  CmsEventDetailDto,
} from './dto/cms-content.dto';

const cmsContentResources = {
  events: {
    type: CmsContentType.EVENT,
    categoryType: CmsCategoryType.EVENT,
    label: 'Event',
  },
  news: {
    type: CmsContentType.NEWS,
    categoryType: CmsCategoryType.NEWS,
    label: 'News item',
  },
  portfolios: {
    type: CmsContentType.PORTFOLIO,
    categoryType: CmsCategoryType.PORTFOLIO,
    label: 'Portfolio',
  },
  tutorials: {
    type: CmsContentType.TUTORIAL,
    categoryType: CmsCategoryType.TUTORIAL,
    label: 'Tutorial',
  },
} as const;

export type CmsContentResource = keyof typeof cmsContentResources;
type CmsContentConfig = (typeof cmsContentResources)[CmsContentResource];

const cmsContentInclude = {
  category: true,
  eventDetails: {
    include: { year: true },
    orderBy: { startDate: 'asc' as const },
  },
} satisfies Prisma.CmsContentInclude;

type CmsContentRecord = Prisma.CmsContentGetPayload<{
  include: typeof cmsContentInclude;
}>;

const permissions = { add: true, edit: true, delete: true };

const seoFields = [
  'description',
  'og_title',
  'og_description',
  'og_image',
  'og_image_alt',
  'og_url',
  'og_type',
  'og_locale',
  'twitter_card',
  'twitter_title',
  'twitter_site',
  'twitter_description',
  'twitter_image',
  'twitter_image_alt',
  'twitter_creator',
  'keywords',
  'robots',
  'author',
  'publisher',
  'canonical',
] as const;

type SeoField = (typeof seoFields)[number];
type SeoValues = Partial<Record<SeoField, string>>;

@Injectable()
export class AdminCmsContentService {
  constructor(private readonly prisma: PrismaService) {}

  async list(resource: CmsContentResource, query: AdminListDto) {
    const config = cmsContentResources[resource];
    const where: Prisma.CmsContentWhereInput = {
      type: config.type,
      deletedAt: query.trashed === 'only' ? { not: null } : null,
      ...(query.status !== undefined && { active: query.status === 1 }),
      ...(query.search && {
        OR: [
          { title: { contains: query.search, mode: 'insensitive' } },
          { slug: { contains: query.search, mode: 'insensitive' } },
          { description: { contains: query.search, mode: 'insensitive' } },
          { body: { contains: query.search, mode: 'insensitive' } },
          { clientName: { contains: query.search, mode: 'insensitive' } },
          { technologies: { contains: query.search, mode: 'insensitive' } },
          {
            category: {
              title: { contains: query.search, mode: 'insensitive' },
            },
          },
        ],
      }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.cmsContent.findMany({
        where,
        include: cmsContentInclude,
        orderBy: { createdAt: 'desc' },
        skip: query.paginate ? (query.page - 1) * query.length : undefined,
        take: query.paginate ? query.length : undefined,
      }),
      this.prisma.cmsContent.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: items.map((item) => this.toDto(config, item)),
        meta: paginationMeta(
          query.page,
          query.paginate ? query.length : Math.max(total, 1),
          total,
        ),
        permissions,
      },
    };
  }

  async categoryOptions(resource: CmsContentResource) {
    const config = cmsContentResources[resource];
    const categories = await this.prisma.cmsCategory.findMany({
      where: {
        type: config.categoryType,
        active: true,
        deletedAt: null,
      },
      orderBy: { title: 'asc' },
      select: { id: true, title: true, slug: true },
    });
    return { status: true, data: categories };
  }

  async create(
    userId: string,
    resource: CmsContentResource,
    dto: CmsContentMutationDto,
  ) {
    const config = cmsContentResources[resource];
    const references = await this.validateMutation(config, dto);
    await this.ensureUniqueSlug(config.type, dto.slug);
    const item = await this.prisma.$transaction(async (transaction) => {
      const created = await transaction.cmsContent.create({
        data: {
          ...this.mutationData(config, dto, references.categoryId),
          ...(config.type === CmsContentType.EVENT && {
            eventDetails: {
              create: this.eventDetailData(dto.details ?? []),
            },
          }),
        },
      });
      await transaction.auditLog.create({
        data: {
          userId,
          action: 'create',
          entityType: `CmsContent:${resource}`,
          entityId: created.id,
        },
      });
      return transaction.cmsContent.findUniqueOrThrow({
        where: { id: created.id },
        include: cmsContentInclude,
      });
    });
    return { status: true, data: this.toDto(config, item) };
  }

  async update(
    userId: string,
    resource: CmsContentResource,
    id: string,
    dto: CmsContentMutationDto,
  ) {
    const config = cmsContentResources[resource];
    await this.ensureContent(config, id, false);
    const references = await this.validateMutation(config, dto);
    await this.ensureUniqueSlug(config.type, dto.slug, id);
    const item = await this.prisma.$transaction(async (transaction) => {
      await transaction.cmsContent.update({
        where: { id },
        data: this.mutationData(config, dto, references.categoryId),
      });
      if (config.type === CmsContentType.EVENT) {
        await transaction.cmsEventDetail.deleteMany({
          where: { contentId: id },
        });
        const details = this.eventDetailData(dto.details ?? []).map(
          (detail) => ({ ...detail, contentId: id }),
        );
        if (details.length) {
          await transaction.cmsEventDetail.createMany({ data: details });
        }
      }
      await transaction.auditLog.create({
        data: {
          userId,
          action: 'update',
          entityType: `CmsContent:${resource}`,
          entityId: id,
        },
      });
      return transaction.cmsContent.findUniqueOrThrow({
        where: { id },
        include: cmsContentInclude,
      });
    });
    return { status: true, data: this.toDto(config, item) };
  }

  async remove(userId: string, resource: CmsContentResource, id: string) {
    const config = cmsContentResources[resource];
    await this.ensureContent(config, id, false);
    await this.prisma.$transaction([
      this.prisma.cmsContent.update({
        where: { id },
        data: { active: false, deletedAt: new Date() },
      }),
      this.prisma.auditLog.create({
        data: {
          userId,
          action: 'delete',
          entityType: `CmsContent:${resource}`,
          entityId: id,
        },
      }),
    ]);
    return { status: true, message: `${config.label} moved to trash` };
  }

  async restore(userId: string, resource: CmsContentResource, id: string) {
    const config = cmsContentResources[resource];
    await this.ensureContent(config, id, true);
    const item = await this.prisma.$transaction(async (transaction) => {
      const restored = await transaction.cmsContent.update({
        where: { id },
        data: { deletedAt: null },
        include: cmsContentInclude,
      });
      await transaction.auditLog.create({
        data: {
          userId,
          action: 'restore',
          entityType: `CmsContent:${resource}`,
          entityId: id,
        },
      });
      return restored;
    });
    return { status: true, data: this.toDto(config, item) };
  }

  private async validateMutation(
    config: CmsContentConfig,
    dto: CmsContentMutationDto,
  ) {
    const categoryId = (dto.category_id ?? dto.cat_id)?.trim();
    if (!categoryId) {
      throw new BadRequestException('Category is required');
    }
    const category = await this.prisma.cmsCategory.findFirst({
      where: {
        id: categoryId,
        type: config.categoryType,
        active: true,
        deletedAt: null,
      },
      select: { id: true },
    });
    if (!category) {
      throw new BadRequestException(
        `Selected ${config.label} category is invalid`,
      );
    }

    if (config.type === CmsContentType.EVENT) {
      this.required(dto.description, 'description');
      if (!dto.details?.length) {
        throw new BadRequestException('At least one event detail is required');
      }
      const yearIds = [...new Set(dto.details.map((detail) => detail.year_id))];
      const validYearCount = await this.prisma.cmsOption.count({
        where: {
          id: { in: yearIds },
          type: CmsOptionType.YEAR,
          active: true,
          deletedAt: null,
        },
      });
      if (validYearCount !== yearIds.length) {
        throw new BadRequestException(
          'One or more selected event years are invalid',
        );
      }
      for (const detail of dto.details) {
        if (new Date(detail.end_date) <= new Date(detail.start_date)) {
          throw new BadRequestException(
            'Event end date must be later than its start date',
          );
        }
      }
    }

    if (config.type === CmsContentType.NEWS) {
      this.required(dto.news_dtl, 'news details');
      if (dto.is_external === 1 && !dto.external_url?.trim()) {
        throw new BadRequestException(
          'External URL is required for external news',
        );
      }
    }

    if (config.type === CmsContentType.PORTFOLIO) {
      this.required(dto.description, 'description');
      this.required(dto.client_name, 'client name');
      this.required(dto.project_url, 'project URL');
      this.required(dto.completion_date, 'completion date');
      this.required(dto.technologies, 'technologies');
    }

    return { categoryId };
  }

  private mutationData(
    config: CmsContentConfig,
    dto: CmsContentMutationDto,
    categoryId: string,
  ): Prisma.CmsContentUncheckedCreateInput {
    const isNews = config.type === CmsContentType.NEWS;
    const isPortfolio = config.type === CmsContentType.PORTFOLIO;
    const isTutorial = config.type === CmsContentType.TUTORIAL;
    return {
      type: config.type,
      title: dto.title.trim(),
      slug: dto.slug.trim(),
      categoryId,
      photo: dto.photo?.trim() || null,
      thumbnailImage: isNews ? dto.thumbnail_image?.trim() || null : null,
      description: isNews ? null : dto.description?.trim() || null,
      body: isNews ? dto.news_dtl?.trim() || null : null,
      active: dto.status === 1,
      isExternal: isNews && dto.is_external === 1,
      externalUrl: isNews ? dto.external_url?.trim() || null : null,
      onHeadline: isNews && dto.on_headline === 1,
      seoEnabled: isNews && dto.is_seo === 1,
      seo: isNews && dto.is_seo === 1 ? this.seoData(dto) : Prisma.JsonNull,
      clientName: isPortfolio ? dto.client_name?.trim() || null : null,
      projectUrl: isPortfolio ? dto.project_url?.trim() || null : null,
      completionDate:
        isPortfolio && dto.completion_date
          ? new Date(dto.completion_date)
          : null,
      technologies: isPortfolio ? dto.technologies?.trim() || null : null,
      coverPhoto: isTutorial ? dto.cover_photo?.trim() || null : null,
      embedCode: isTutorial ? dto.embed_code?.trim() || null : null,
    };
  }

  private eventDetailData(details: CmsEventDetailDto[]) {
    return details.map((detail) => ({
      yearId: detail.year_id,
      venue: detail.venue.trim(),
      startDate: new Date(detail.start_date),
      endDate: new Date(detail.end_date),
      active: detail.status === 1,
    }));
  }

  private seoData(dto: CmsContentMutationDto): SeoValues {
    return Object.fromEntries(
      seoFields.flatMap((field) => {
        const value = dto[field]?.trim();
        return value ? [[field, value]] : [];
      }),
    );
  }

  private async ensureUniqueSlug(
    type: CmsContentType,
    slug: string,
    excludeId?: string,
  ) {
    const duplicate = await this.prisma.cmsContent.findFirst({
      where: {
        type,
        slug: slug.trim(),
        ...(excludeId && { id: { not: excludeId } }),
      },
      select: { id: true },
    });
    if (duplicate) {
      throw new BadRequestException('Slug is already in use');
    }
  }

  private async ensureContent(
    config: CmsContentConfig,
    id: string,
    deleted: boolean,
  ) {
    const item = await this.prisma.cmsContent.findFirst({
      where: {
        id,
        type: config.type,
        deletedAt: deleted ? { not: null } : null,
      },
      select: { id: true },
    });
    if (!item) throw new NotFoundException(`${config.label} not found`);
  }

  private required(value: string | undefined, label: string) {
    const normalized = value?.trim();
    if (!normalized) throw new BadRequestException(`${label} is required`);
    return normalized;
  }

  private toDto(config: CmsContentConfig, item: CmsContentRecord) {
    const seo = this.toSeoValues(item.seo);
    const common = {
      id: item.id,
      title: item.title,
      slug: item.slug,
      category_id: item.categoryId,
      cat_id: item.categoryId,
      category: {
        id: item.category.id,
        title: item.category.title,
        slug: item.category.slug,
      },
      status: item.active ? 1 : 0,
      created_at: item.createdAt,
      updated_at: item.updatedAt,
      deleted_at: item.deletedAt,
    };

    if (config.type === CmsContentType.EVENT) {
      return {
        ...common,
        photo: item.photo,
        description: item.description,
        details: item.eventDetails.map((detail) => ({
          id: detail.id,
          year_id: detail.yearId,
          venue: detail.venue,
          start_date: detail.startDate,
          end_date: detail.endDate,
          status: detail.active ? 1 : 0,
          year: { id: detail.year.id, year: detail.year.value },
        })),
      };
    }

    if (config.type === CmsContentType.NEWS) {
      return {
        ...common,
        photo: item.photo,
        thumbnail_image: item.thumbnailImage,
        news_dtl: item.body,
        is_external: item.isExternal ? 1 : 0,
        external_url: item.externalUrl,
        on_headline: item.onHeadline ? 1 : 0,
        is_seo: item.seoEnabled ? 1 : 0,
        ...seo,
      };
    }

    if (config.type === CmsContentType.PORTFOLIO) {
      return {
        ...common,
        photo: item.photo,
        description: item.description,
        client_name: item.clientName,
        project_url: item.projectUrl,
        completion_date: item.completionDate,
        technologies: item.technologies,
      };
    }

    return {
      ...common,
      cover_photo: item.coverPhoto,
      embed_code: item.embedCode,
    };
  }

  private toSeoValues(value: Prisma.JsonValue | null): SeoValues {
    if (!value || Array.isArray(value) || typeof value !== 'object') return {};
    return Object.fromEntries(
      seoFields.flatMap((field) => {
        const fieldValue = value[field];
        return typeof fieldValue === 'string' ? [[field, fieldValue]] : [];
      }),
    );
  }
}
