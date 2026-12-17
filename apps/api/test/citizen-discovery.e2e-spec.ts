import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  CmsOptionType,
  ListingStatus,
  ListingType,
  RoleSlug,
} from '@prisma/client';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface AuthResponse {
  data: { token: string };
}

interface ListResponse<T> {
  data: {
    data: T[];
    meta: { total: number; current_page: number; last_page: number };
  };
}

interface FavoriteItem {
  id: string;
  is_favorite: boolean;
  location: { latitude: number; longitude: number } | null;
}

interface VideoItem extends FavoriteItem {
  tags: Array<{ id: string; name: string }>;
  categories: Array<{ id: string; name: string; slug: string }>;
}

const json = <T>(text: string) => JSON.parse(text) as T;

describe('Citizen property and video discovery contracts', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  let kamainaBearer: { Authorization: string };
  let reviewerId: string;
  let propertyId: string;
  let videoId: string;
  let categoryId: string;
  let tagId: string;
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const propertyName = `QA map residence ${stamp}`;
  const videoTitle = `QA island guide ${stamp}`;
  const categoryName = `QA Discovery ${stamp}`;
  const categorySlug = `qa-discovery-${stamp}`;
  const tagName = `qa-map-${stamp}`;

  beforeAll(async () => {
    const fixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = fixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    await app.init();
    server = app.getHttpServer() as Server;
    prisma = app.get(PrismaService);

    const login = await request(server)
      .post('/api/auth/reviewer')
      .send({ role: RoleSlug.KAMAINA })
      .expect(201);
    kamainaBearer = {
      Authorization: `Bearer ${json<AuthResponse>(login.text).data.token}`,
    };
    const reviewer = await prisma.user.findUniqueOrThrow({
      where: { email: 'citizen.reviewer@heyhomex.local' },
      select: { id: true },
    });
    reviewerId = reviewer.id;

    const category = await prisma.videoCategory.create({
      data: { name: categoryName, slug: categorySlug, active: true },
    });
    categoryId = category.id;
    const tag = await prisma.cmsOption.create({
      data: {
        type: CmsOptionType.TAG,
        value: tagName,
        normalizedValue: tagName.toLowerCase(),
        active: true,
      },
    });
    tagId = tag.id;
    const property = await prisma.property.create({
      data: {
        slug: `qa-map-residence-${stamp}`,
        name: propertyName,
        description: 'Geographic discovery E2E fixture',
        address: '100 QA Aloha Avenue',
        city: 'Honolulu',
        state: 'HI',
        postalCode: '96815',
        price: 875000,
        beds: 3,
        baths: 2,
        squareFeet: 1650,
        category: 'Residential',
        homeType: 'Single Family',
        listingType: ListingType.SALE,
        status: ListingStatus.PUBLISHED,
        latitude: 21.301,
        longitude: -157.851,
        publishedAt: new Date(),
        agentId: reviewerId,
      },
    });
    propertyId = property.id;
    const video = await prisma.video.create({
      data: {
        title: videoTitle,
        description: 'Map, filter, favorite, and playback discovery fixture',
        channelName: 'HeyHomex QA',
        thumbnailUrl: '/images/home/hero-bg.png',
        playbackUrl: 'https://example.com/qa-guide.m3u8',
        duration: '05:12',
        address: 'Waikiki, Honolulu',
        latitude: 21.302,
        longitude: -157.852,
        userTypes: [RoleSlug.KAMAINA],
        published: true,
        tags: { create: { tagId } },
        categories: { create: { categoryId } },
      },
    });
    videoId = video.id;
  });

  afterAll(async () => {
    if (videoId) await prisma.video.deleteMany({ where: { id: videoId } });
    if (propertyId)
      await prisma.property.deleteMany({ where: { id: propertyId } });
    if (tagId) await prisma.cmsOption.deleteMany({ where: { id: tagId } });
    if (categoryId)
      await prisma.videoCategory.deleteMany({ where: { id: categoryId } });
    await app.close();
  });

  it('filters member properties by viewport and keeps favorite state private', async () => {
    const bounds =
      'top_left_lat=21.5&top_left_lng=-158&bottom_right_lat=21.1&bottom_right_lng=-157.7';
    const member = await request(server)
      .get(
        `/api/v1/member-properties?search=${encodeURIComponent(propertyName)}&${bounds}&paginate=false`,
      )
      .set(kamainaBearer)
      .expect(200);
    const first = json<ListResponse<FavoriteItem>>(member.text).data.data[0];
    expect(first).toMatchObject({ id: propertyId, is_favorite: false });
    expect(first.location).toEqual({ latitude: 21.301, longitude: -157.851 });

    await request(server)
      .post(`/api/v1/favorite-properties/${propertyId}/toggle`)
      .set(kamainaBearer)
      .expect(201);
    const favored = await request(server)
      .get(
        `/api/v1/member-properties?search=${encodeURIComponent(propertyName)}`,
      )
      .set(kamainaBearer)
      .expect(200);
    expect(
      json<ListResponse<FavoriteItem>>(favored.text).data.data[0]?.is_favorite,
    ).toBe(true);

    const publicResult = await request(server)
      .get(`/api/v1/property?search=${encodeURIComponent(propertyName)}`)
      .expect(200);
    expect(
      json<ListResponse<FavoriteItem>>(publicResult.text).data.data[0]
        ?.is_favorite,
    ).toBe(false);

    const favorites = await request(server)
      .get(
        `/api/v1/favorite-properties/list?search=${encodeURIComponent(propertyName)}`,
      )
      .set(kamainaBearer)
      .expect(200);
    expect(json<ListResponse<FavoriteItem>>(favorites.text).data.data).toEqual([
      expect.objectContaining({ id: propertyId, is_favorite: true }),
    ]);

    await request(server)
      .get('/api/v1/member-properties?top_left_lat=21.5')
      .set(kamainaBearer)
      .expect(400);
  });

  it('filters role-scoped videos by map, category, and tag with persisted favorites', async () => {
    const query = new URLSearchParams({
      search: videoTitle,
      category: categoryId,
      tag: tagId,
      top_left_lat: '21.5',
      top_left_lng: '-158',
      bottom_right_lat: '21.1',
      bottom_right_lng: '-157.7',
      paginate: 'false',
    });
    const listed = await request(server)
      .get(`/api/v1/member-videos?${query}`)
      .set(kamainaBearer)
      .expect(200);
    const video = json<ListResponse<VideoItem>>(listed.text).data.data[0];
    expect(video).toMatchObject({ id: videoId, is_favorite: false });
    expect(video.tags).toEqual([
      expect.objectContaining({ id: tagId, name: tagName }),
    ]);
    expect(video.categories).toEqual([
      expect.objectContaining({ id: categoryId, slug: categorySlug }),
    ]);

    await request(server)
      .post(`/api/v1/favorite-videos/${videoId}/toggle`)
      .set(kamainaBearer)
      .expect(201);
    const detail = await request(server)
      .get(`/api/v1/member-videos/${videoId}`)
      .set(kamainaBearer)
      .expect(200);
    expect(json<{ data: VideoItem }>(detail.text).data.is_favorite).toBe(true);

    const favorites = await request(server)
      .get(
        `/api/v1/favorite-videos/list?search=${encodeURIComponent(videoTitle)}`,
      )
      .set(kamainaBearer)
      .expect(200);
    expect(json<ListResponse<VideoItem>>(favorites.text).data.data).toEqual([
      expect.objectContaining({ id: videoId, is_favorite: true }),
    ]);

    const filters = await request(server)
      .get('/api/videos/filters')
      .expect(200);
    const filterData = json<{
      data: {
        categories: Array<{ id: string }>;
        tags: Array<{ id: string }>;
      };
    }>(filters.text).data;
    expect(filterData.categories.map(({ id }) => id)).toContain(categoryId);
    expect(filterData.tags.map(({ id }) => id)).toContain(tagId);
  });

  it('excludes videos that do not target the active citizen role', async () => {
    const login = await request(server)
      .post('/api/auth/reviewer')
      .send({ role: RoleSlug.MILITARY })
      .expect(201);
    const militaryBearer = {
      Authorization: `Bearer ${json<AuthResponse>(login.text).data.token}`,
    };
    const result = await request(server)
      .get(`/api/v1/member-videos?search=${encodeURIComponent(videoTitle)}`)
      .set(militaryBearer)
      .expect(200);
    expect(json<ListResponse<VideoItem>>(result.text).data.data).toHaveLength(
      0,
    );
  });
});
