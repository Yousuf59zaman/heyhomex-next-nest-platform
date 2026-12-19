import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { ListingStatus, RoleSlug, type Prisma } from '@prisma/client';
import { paginationMeta } from '../common/pagination';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { PrismaService } from '../prisma/prisma.service';
import type { CreatePropertyDto } from './dto/create-property.dto';
import type { ListPropertiesQueryDto } from './dto/list-properties-query.dto';

@Injectable()
export class PropertiesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: ListPropertiesQueryDto, userId?: string) {
    this.validateBounds(query);
    const page = query.page;
    const perPage = query.length ?? query.limit ?? query.per_page;
    const hasBounds = query.top_left_lat !== undefined;
    const where: Prisma.PropertyWhereInput = {
      status: ListingStatus.PUBLISHED,
      ...(query.search && {
        OR: [
          { name: { contains: query.search, mode: 'insensitive' } },
          { address: { contains: query.search, mode: 'insensitive' } },
          { city: { contains: query.search, mode: 'insensitive' } },
          { description: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
      ...(query.category && { category: query.category }),
      ...(query.home_type && { homeType: query.home_type }),
      ...(query.listing_type && { listingType: query.listing_type }),
      ...((query.min_price !== undefined || query.max_price !== undefined) && {
        price: {
          ...(query.min_price !== undefined && { gte: query.min_price }),
          ...(query.max_price !== undefined && { lte: query.max_price }),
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
    const [properties, total] = await this.prisma.$transaction([
      this.prisma.property.findMany({
        where,
        include: {
          images: { orderBy: { sortOrder: 'asc' } },
          agent: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              avatarUrl: true,
            },
          },
          favorites: {
            where: { userId: userId ?? '__anonymous__' },
            select: { id: true },
          },
        },
        orderBy: { [query.sort_by]: query.sort_order },
        skip: query.paginate ? (page - 1) * perPage : 0,
        take: query.paginate ? perPage : 100,
      }),
      this.prisma.property.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: properties.map((property) => this.toPropertyDto(property)),
        meta: paginationMeta(page, perPage, total),
      },
    };
  }

  async detail(idOrSlug: string, userId?: string) {
    const property = await this.prisma.property.findFirst({
      where: {
        AND: [
          { OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
          userId
            ? {
                OR: [{ status: ListingStatus.PUBLISHED }, { agentId: userId }],
              }
            : { status: ListingStatus.PUBLISHED },
        ],
      },
      include: {
        images: { orderBy: { sortOrder: 'asc' } },
        agent: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            avatarUrl: true,
            phone: true,
          },
        },
        favorites: {
          where: { userId: userId ?? '__anonymous__' },
          select: { id: true },
        },
      },
    });
    if (!property) throw new NotFoundException('Property not found');
    return { status: true, data: this.toPropertyDto(property) };
  }

  async listByAgent(
    agentId: string,
    page: number,
    perPage: number,
    viewer?: AuthenticatedUser,
  ) {
    const canSeeUnpublished =
      viewer?.id === agentId ||
      viewer?.currentRole === RoleSlug.ADMIN ||
      viewer?.currentRole === RoleSlug.CMS_MANAGER;
    const where: Prisma.PropertyWhereInput = canSeeUnpublished
      ? { agentId }
      : { agentId, status: ListingStatus.PUBLISHED };
    const [properties, total] = await this.prisma.$transaction([
      this.prisma.property.findMany({
        where,
        include: {
          images: { orderBy: { sortOrder: 'asc' } },
          agent: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              avatarUrl: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * perPage,
        take: perPage,
      }),
      this.prisma.property.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: properties.map((property) => this.toPropertyDto(property)),
        meta: paginationMeta(page, perPage, total),
      },
    };
  }

  async create(user: AuthenticatedUser, dto: CreatePropertyDto) {
    const slugBase = dto.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const property = await this.prisma.property.create({
      data: {
        slug: `${slugBase}-${randomUUID().slice(0, 8)}`,
        name: dto.name,
        description: dto.description,
        address: dto.address,
        city: dto.city,
        state: dto.state,
        postalCode: dto.postal_code,
        price: dto.price,
        beds: dto.beds,
        baths: dto.baths,
        squareFeet: dto.square_feet,
        category: dto.category,
        homeType: dto.home_type,
        listingType: dto.listing_type,
        status: dto.status,
        latitude: dto.latitude,
        longitude: dto.longitude,
        publishedAt: dto.status === ListingStatus.PUBLISHED ? new Date() : null,
        agentId: user.id,
        images: {
          create: dto.images.map((image, index) => ({
            url: image.url,
            altText: image.alt_text,
            sortOrder: index,
          })),
        },
      },
      include: { images: true, agent: true },
    });
    return { status: true, data: this.toPropertyDto(property) };
  }

  async listFavorites(
    userId: string,
    page: number,
    perPage: number,
    search?: string,
  ) {
    const where: Prisma.FavoritePropertyWhereInput = {
      userId,
      property: {
        status: ListingStatus.PUBLISHED,
        ...(search && {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { address: { contains: search, mode: 'insensitive' } },
            { city: { contains: search, mode: 'insensitive' } },
          ],
        }),
      },
    };
    const [favorites, total] = await this.prisma.$transaction([
      this.prisma.favoriteProperty.findMany({
        where,
        include: {
          property: {
            include: {
              images: { orderBy: { sortOrder: 'asc' } },
              agent: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  avatarUrl: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * perPage,
        take: perPage,
      }),
      this.prisma.favoriteProperty.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: favorites.map(({ property }) => ({
          ...this.toPropertyDto(property),
          is_favorite: true,
        })),
        meta: paginationMeta(page, perPage, total),
      },
    };
  }

  async toggleFavorite(userId: string, propertyId: string) {
    const property = await this.prisma.property.findUnique({
      where: { id: propertyId },
    });
    if (!property) throw new NotFoundException('Property not found');
    const existing = await this.prisma.favoriteProperty.findUnique({
      where: { userId_propertyId: { userId, propertyId } },
    });
    if (existing) {
      await this.prisma.favoriteProperty.delete({ where: { id: existing.id } });
      return { status: true, data: { is_favorite: false } };
    }
    await this.prisma.favoriteProperty.create({ data: { userId, propertyId } });
    return { status: true, data: { is_favorite: true } };
  }

  async markFavorite(userId: string, propertyId: string) {
    const property = await this.prisma.property.findUnique({
      where: { id: propertyId },
    });
    if (!property) throw new NotFoundException('Property not found');
    await this.prisma.favoriteProperty.upsert({
      where: { userId_propertyId: { userId, propertyId } },
      update: {},
      create: { userId, propertyId },
    });
    return { status: true, data: { is_favorite: true } };
  }

  async removeFavorite(userId: string, propertyId: string) {
    await this.prisma.favoriteProperty.deleteMany({
      where: { userId, propertyId },
    });
    return { status: true, data: { is_favorite: false } };
  }

  private validateBounds(query: ListPropertiesQueryDto) {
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

  private toPropertyDto(property: {
    id: string;
    slug: string;
    name: string;
    description: string;
    address: string;
    city: string;
    state: string;
    postalCode: string;
    price: { toString(): string };
    beds: number;
    baths: { toString(): string };
    squareFeet: number;
    category: string;
    homeType: string;
    listingType: string;
    status: string;
    latitude: { toString(): string } | null;
    longitude: { toString(): string } | null;
    featured: boolean;
    createdAt: Date;
    images: { url: string; altText: string }[];
    agent: {
      id: string;
      firstName: string;
      lastName: string;
      avatarUrl: string | null;
    };
    favorites?: { id: string }[];
  }) {
    return {
      id: property.id,
      slug: property.slug,
      name: property.name,
      description: property.description,
      address: property.address,
      city: property.city,
      state: property.state,
      postal_code: property.postalCode,
      price: Number(property.price.toString()),
      beds: property.beds,
      baths: Number(property.baths.toString()),
      square_feet: property.squareFeet,
      category: property.category,
      home_type: property.homeType,
      listing_type: property.listingType,
      status: property.status,
      image_url: property.images[0]?.url ?? null,
      other_images: property.images.slice(1).map(({ url }) => url),
      images: property.images,
      location:
        property.latitude && property.longitude
          ? {
              latitude: Number(property.latitude.toString()),
              longitude: Number(property.longitude.toString()),
            }
          : null,
      featured: property.featured,
      is_favorite: Boolean(property.favorites?.length),
      agent: {
        id: property.agent.id,
        name: `${property.agent.firstName} ${property.agent.lastName}`,
        avatar_url: property.agent.avatarUrl,
      },
      created_at: property.createdAt,
    };
  }
}
