import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CmsOptionType, Prisma, RoleSlug } from '@prisma/client';
import { paginationMeta } from '../common/pagination';
import { PrismaService } from '../prisma/prisma.service';
import type {
  AdminVideoListQueryDto,
  AdminVideoMutationDto,
} from './dto/admin-video.dto';
import type { ListVideosQueryDto } from './dto/list-videos-query.dto';

const adminVideoInclude = {
  tags: { include: { tag: true } },
  categories: { include: { category: true } },
} satisfies Prisma.VideoInclude;

const discoveryVideoInclude = {
  tags: { include: { tag: true } },
  categories: { include: { category: true } },
  favorites: { select: { id: true } },
} satisfies Prisma.VideoInclude;

type AdminVideoRecord = Prisma.VideoGetPayload<{
  include: typeof adminVideoInclude;
}>;

type DiscoveryVideoRecord = Prisma.VideoGetPayload<{
  include: typeof discoveryVideoInclude;
}>;

const permissions = { add: true, edit: true, delete: true };

const sourceUserTypes = [
  { id: 1, slug: RoleSlug.KAMAINA, name: 'Kamaina' },
  { id: 2, slug: RoleSlug.INVESTOR, name: 'Investor' },
  { id: 3, slug: RoleSlug.MILITARY, name: 'Military' },
] as const;

@Injectable()
export class VideosService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: ListVideosQueryDto, userId?: string, role?: RoleSlug) {
    this.validateBounds(query);
    const perPage = query.length ?? query.limit ?? query.per_page;
    const hasBounds = query.top_left_lat !== undefined;
    const where: Prisma.VideoWhereInput = {
      published: true,
      deletedAt: null,
      ...(role && { userTypes: { has: role } }),
      ...(query.search && {
        OR: [
          { title: { contains: query.search, mode: 'insensitive' } },
          {
            description: {
              contains: query.search,
              mode: 'insensitive',
            },
          },
          {
            channelName: {
              contains: query.search,
              mode: 'insensitive',
            },
          },
        ],
      }),
      ...(query.category && {
        categories: {
          some: {
            category: {
              OR: [
                { id: query.category },
                { slug: query.category },
                { name: { equals: query.category, mode: 'insensitive' } },
              ],
              active: true,
              deletedAt: null,
            },
          },
        },
      }),
      ...(query.tag && {
        tags: {
          some: {
            tag: {
              OR: [
                { id: query.tag },
                { value: { equals: query.tag, mode: 'insensitive' } },
              ],
              active: true,
              deletedAt: null,
            },
          },
        },
      }),
      ...(hasBounds && {
        latitude: {
          lte: query.top_left_lat,
          gte: query.bottom_right_lat,
        },
        longitude: {
          gte: query.top_left_lng,
          lte: query.bottom_right_lng,
        },
      }),
    };
    const [videos, total] = await this.prisma.$transaction([
      this.prisma.video.findMany({
        where,
        include: {
          ...discoveryVideoInclude,
          favorites: {
            where: { userId: userId ?? '__anonymous__' },
            select: { id: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: query.paginate ? (query.page - 1) * perPage : 0,
        take: query.paginate ? perPage : 100,
      }),
      this.prisma.video.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: videos.map((video) => this.toVideoDto(video)),
        meta: paginationMeta(query.page, perPage, total),
      },
    };
  }

  async detail(id: string, userId?: string) {
    const video = await this.prisma.video.findFirst({
      where: { id, published: true, deletedAt: null },
      include: {
        ...discoveryVideoInclude,
        favorites: {
          where: { userId: userId ?? '__anonymous__' },
          select: { id: true },
        },
      },
    });
    if (!video) throw new NotFoundException('Video not found');
    return { status: true, data: this.toVideoDto(video) };
  }

  async favorites(
    userId: string,
    page: number,
    perPage: number,
    search?: string,
  ) {
    const where: Prisma.FavoriteVideoWhereInput = {
      userId,
      video: {
        published: true,
        deletedAt: null,
        ...(search && {
          OR: [
            { title: { contains: search, mode: 'insensitive' } },
            { description: { contains: search, mode: 'insensitive' } },
            { channelName: { contains: search, mode: 'insensitive' } },
          ],
        }),
      },
    };
    const [favorites, total] = await this.prisma.$transaction([
      this.prisma.favoriteVideo.findMany({
        where,
        include: {
          video: {
            include: {
              tags: { include: { tag: true } },
              categories: { include: { category: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * perPage,
        take: perPage,
      }),
      this.prisma.favoriteVideo.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: favorites.map(({ id, video }) => ({
          ...this.toVideoDto({ ...video, favorites: [{ id }] }),
          is_favorite: true,
        })),
        meta: paginationMeta(page, perPage, total),
      },
    };
  }

  async toggleFavorite(userId: string, videoId: string) {
    const video = await this.prisma.video.findFirst({
      where: { id: videoId, published: true, deletedAt: null },
      select: { id: true },
    });
    if (!video) throw new NotFoundException('Video not found');
    const existing = await this.prisma.favoriteVideo.findUnique({
      where: { userId_videoId: { userId, videoId } },
    });
    if (existing) {
      await this.prisma.favoriteVideo.delete({ where: { id: existing.id } });
      return { status: true, data: { is_favorite: false } };
    }
    await this.prisma.favoriteVideo.create({ data: { userId, videoId } });
    return { status: true, data: { is_favorite: true } };
  }

  async filterOptions() {
    const [categories, tags] = await this.prisma.$transaction([
      this.prisma.videoCategory.findMany({
        where: { active: true, deletedAt: null },
        orderBy: { name: 'asc' },
        select: { id: true, name: true, slug: true },
      }),
      this.prisma.cmsOption.findMany({
        where: { type: CmsOptionType.TAG, active: true, deletedAt: null },
        orderBy: { value: 'asc' },
        select: { id: true, value: true },
      }),
    ]);
    return { status: true, data: { categories, tags } };
  }

  async adminList(query: AdminVideoListQueryDto) {
    const userTypes = this.rolesFromSourceIds(query['user_type_ids[]']);
    const where: Prisma.VideoWhereInput = {
      deletedAt: null,
      ...(query.search && {
        OR: [
          { title: { contains: query.search, mode: 'insensitive' } },
          { description: { contains: query.search, mode: 'insensitive' } },
          { address: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
      ...(query.location && {
        address: { contains: query.location, mode: 'insensitive' },
      }),
      ...(userTypes.length && { userTypes: { hasSome: userTypes } }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.video.findMany({
        where,
        include: adminVideoInclude,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.video.count({ where }),
    ]);
    return {
      status: 'success',
      data: {
        data: items.map((item) => this.toAdminVideoDto(item)),
        meta: paginationMeta(query.page, query.limit, total),
        permissions,
      },
    };
  }

  async adminCreate(userId: string, dto: AdminVideoMutationDto) {
    const references = await this.validateMutation(dto);
    const item = await this.prisma.$transaction(async (transaction) => {
      const created = await transaction.video.create({
        data: {
          ...this.mutationData(dto),
          published: false,
          tags: {
            create: references.tagIds.map((tagId) => ({ tagId })),
          },
          categories: {
            create: references.categoryIds.map((categoryId) => ({
              categoryId,
            })),
          },
        },
        include: adminVideoInclude,
      });
      await transaction.auditLog.create({
        data: {
          userId,
          action: 'create',
          entityType: 'Video',
          entityId: created.id,
          metadata: { status: 'Draft' },
        },
      });
      return created;
    });
    return { status: 'success', data: this.toAdminVideoDto(item) };
  }

  async adminUpdate(userId: string, id: string, dto: AdminVideoMutationDto) {
    await this.ensureAdminVideo(id);
    const references = await this.validateMutation(dto);
    const item = await this.prisma.$transaction(async (transaction) => {
      await transaction.video.update({
        where: { id },
        data: this.mutationData(dto, true),
      });
      await transaction.videoTag.deleteMany({ where: { videoId: id } });
      await transaction.videoCategoryAssignment.deleteMany({
        where: { videoId: id },
      });
      if (references.tagIds.length) {
        await transaction.videoTag.createMany({
          data: references.tagIds.map((tagId) => ({ videoId: id, tagId })),
        });
      }
      if (references.categoryIds.length) {
        await transaction.videoCategoryAssignment.createMany({
          data: references.categoryIds.map((categoryId) => ({
            videoId: id,
            categoryId,
          })),
        });
      }
      await transaction.auditLog.create({
        data: { userId, action: 'update', entityType: 'Video', entityId: id },
      });
      return transaction.video.findUniqueOrThrow({
        where: { id },
        include: adminVideoInclude,
      });
    });
    return { status: 'success', data: this.toAdminVideoDto(item) };
  }

  async adminSetPublished(userId: string, id: string, published: boolean) {
    await this.ensureAdminVideo(id);
    const item = await this.prisma.$transaction(async (transaction) => {
      const updated = await transaction.video.update({
        where: { id },
        data: { published },
        include: adminVideoInclude,
      });
      await transaction.auditLog.create({
        data: {
          userId,
          action: published ? 'publish' : 'unpublish',
          entityType: 'Video',
          entityId: id,
        },
      });
      return updated;
    });
    return {
      status: 'success',
      message: published ? 'Video published' : 'Video moved to draft',
      data: this.toAdminVideoDto(item),
    };
  }

  async adminDelete(userId: string, id: string) {
    await this.ensureAdminVideo(id);
    await this.prisma.$transaction(async (transaction) => {
      await transaction.favoriteVideo.deleteMany({ where: { videoId: id } });
      await transaction.video.update({
        where: { id },
        data: { published: false, deletedAt: new Date() },
      });
      await transaction.auditLog.create({
        data: { userId, action: 'delete', entityType: 'Video', entityId: id },
      });
    });
    return { status: 'success', message: 'Video deleted' };
  }

  private async validateMutation(dto: AdminVideoMutationDto) {
    const hasLatitude = dto.latitude !== undefined;
    const hasLongitude = dto.longitude !== undefined;
    if (hasLatitude !== hasLongitude) {
      throw new BadRequestException(
        'Latitude and longitude must be provided together',
      );
    }
    const tagIds = dto.tag_ids ?? [];
    const categoryIds = dto.category_ids ?? [];
    const [tagCount, categoryCount] = await Promise.all([
      this.prisma.cmsOption.count({
        where: {
          id: { in: tagIds },
          type: CmsOptionType.TAG,
          active: true,
          deletedAt: null,
        },
      }),
      this.prisma.videoCategory.count({
        where: { id: { in: categoryIds }, active: true, deletedAt: null },
      }),
    ]);
    if (tagCount !== tagIds.length) {
      throw new BadRequestException('One or more selected tags are invalid');
    }
    if (categoryCount !== categoryIds.length) {
      throw new BadRequestException(
        'One or more selected video categories are invalid',
      );
    }
    return { tagIds, categoryIds };
  }

  private mutationData(dto: AdminVideoMutationDto, updating = false) {
    const thumbnail = dto.video_image ?? dto.image;
    return {
      title: dto.title.trim(),
      description: dto.description.trim(),
      channelName: 'HeyHomex Insights',
      playbackUrl: dto.video_url.trim(),
      duration: dto.duration.trim(),
      address: dto.address?.trim() || null,
      latitude: dto.latitude ?? null,
      longitude: dto.longitude ?? null,
      userTypes: this.rolesFromSourceIds(dto.user_type_ids),
      ...(!updating || thumbnail !== undefined
        ? { thumbnailUrl: thumbnail?.trim() || null }
        : {}),
    };
  }

  private rolesFromSourceIds(ids: number[] | undefined): RoleSlug[] {
    return (ids ?? []).map(
      (id) => sourceUserTypes.find((item) => item.id === id)!.slug,
    );
  }

  private async ensureAdminVideo(id: string) {
    const item = await this.prisma.video.findFirst({
      where: { id, deletedAt: null },
      select: { id: true },
    });
    if (!item) throw new NotFoundException('Video not found');
  }

  private toAdminVideoDto(video: AdminVideoRecord) {
    const userTypes = sourceUserTypes.filter((item) =>
      video.userTypes.includes(item.slug),
    );
    return {
      id: video.id,
      channel_id: 1,
      title: video.title,
      duration: video.duration,
      video_url: video.playbackUrl,
      description: video.description,
      video_image: video.thumbnailUrl,
      address: video.address,
      location:
        video.latitude != null && video.longitude != null
          ? { latitude: video.latitude, longitude: video.longitude }
          : null,
      tags: video.tags.map(({ tag }) => ({
        id: tag.id,
        tag_title: tag.value,
      })),
      tag_ids: video.tags.map(({ tagId }) => tagId),
      categories: video.categories.map(({ category }) => ({
        id: category.id,
        name: category.name,
      })),
      category_ids: video.categories.map(({ categoryId }) => categoryId),
      user_types: userTypes,
      user_type_ids: userTypes.map(({ id }) => id),
      status_label: video.published ? 'Published' : 'Draft',
      created_at: video.createdAt,
      updated_at: video.updatedAt,
    };
  }

  private validateBounds(query: ListVideosQueryDto) {
    const values = [
      query.top_left_lat,
      query.top_left_lng,
      query.bottom_right_lat,
      query.bottom_right_lng,
    ];
    const supplied = values.filter((value) => value !== undefined).length;
    if (supplied !== 0 && supplied !== values.length) {
      throw new BadRequestException('Every map boundary must be provided');
    }
    if (
      supplied === values.length &&
      (query.top_left_lat! <= query.bottom_right_lat! ||
        query.top_left_lng! >= query.bottom_right_lng!)
    ) {
      throw new BadRequestException('Map boundaries are invalid');
    }
  }

  private toVideoDto(video: DiscoveryVideoRecord) {
    return {
      id: video.id,
      title: video.title,
      description: video.description,
      channel: { name: video.channelName },
      video_image: video.thumbnailUrl,
      video_url: video.playbackUrl,
      duration: video.duration,
      address: video.address,
      location:
        video.latitude != null && video.longitude != null
          ? { latitude: video.latitude, longitude: video.longitude }
          : null,
      tags: video.tags.map(({ tag }) => ({
        id: tag.id,
        name: tag.value,
      })),
      categories: video.categories.map(({ category }) => ({
        id: category.id,
        name: category.name,
        slug: category.slug,
      })),
      user_types: video.userTypes,
      is_favorite: video.favorites.length > 0,
      created_at: video.createdAt,
    };
  }
}
