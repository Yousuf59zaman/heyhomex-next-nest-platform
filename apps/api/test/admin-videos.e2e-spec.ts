import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface AuthResponse {
  data: { token: string };
}

interface VideoItem {
  id: string;
  title: string;
  duration: string;
  video_url: string;
  description: string;
  video_image: string | null;
  address: string | null;
  location: { latitude: number; longitude: number } | null;
  tags: Array<{ id: string; tag_title: string }>;
  categories: Array<{ id: string; name: string }>;
  user_types: Array<{ id: number; slug: string; name: string }>;
  user_type_ids: number[];
  status_label: 'Published' | 'Draft';
}

const json = <T>(text: string) => JSON.parse(text) as T;

describe('Admin video-management contracts', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  let adminBearer: { Authorization: string };
  let citizenBearer: { Authorization: string };
  let videoId = '';
  let tagId = '';
  let categoryId = '';
  const stamp = Date.now();

  const payload = () => ({
    channel_id: 1,
    title: `Browser island briefing ${stamp}`,
    duration: '12:45',
    video_url: '/video/HomePageVideo.mp4',
    description:
      'A source-shaped managed video used to verify the complete admin workflow.',
    video_image: '/images/dashboard/video/1.png',
    tag_ids: [tagId],
    category_ids: [categoryId],
    user_type_ids: [1, 2],
    latitude: 21.313450928253538,
    longitude: -158.0156479484143,
    address: '92-1291 Palahia Street, Kapolei, HI',
  });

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

    const [adminLogin, citizenLogin] = await Promise.all([
      request(server).post('/api/auth/reviewer').send({ role: 'ADMIN' }),
      request(server).post('/api/auth/reviewer').send({ role: 'KAMAINA' }),
    ]);
    expect(adminLogin.status).toBe(201);
    expect(citizenLogin.status).toBe(201);
    adminBearer = {
      Authorization: `Bearer ${json<AuthResponse>(adminLogin.text).data.token}`,
    };
    citizenBearer = {
      Authorization: `Bearer ${json<AuthResponse>(citizenLogin.text).data.token}`,
    };

    const [tags, categories] = await Promise.all([
      request(server).post('/api/admin/tags/all').set(adminBearer).send({
        paginate: true,
        page: 1,
        length: 100,
        status: 1,
      }),
      request(server)
        .get('/api/categories/drop-down?page=1&length=100')
        .set(adminBearer),
    ]);
    expect(tags.status).toBe(201);
    expect(categories.status).toBe(200);
    tagId = json<{ data: { data: Array<{ id: string }> } }>(tags.text).data
      .data[0].id;
    categoryId = json<{ data: { data: Array<{ id: string }> } }>(
      categories.text,
    ).data.data.find((item) => item.id)!.id;
  });

  afterAll(async () => {
    if (videoId) {
      await prisma.auditLog.deleteMany({
        where: { entityType: 'Video', entityId: videoId },
      });
      await prisma.favoriteVideo.deleteMany({ where: { videoId } });
      await prisma.videoTag.deleteMany({ where: { videoId } });
      await prisma.videoCategoryAssignment.deleteMany({ where: { videoId } });
      await prisma.video.deleteMany({ where: { id: videoId } });
    }
    await app.close();
  });

  it('enforces admin access and complete source-shaped validation', async () => {
    await request(server)
      .get('/api/admin/videos/list')
      .set(citizenBearer)
      .expect(403);

    await request(server)
      .post('/api/admin/videos/store')
      .set(adminBearer)
      .send({ title: 'Missing required fields' })
      .expect(400);

    await request(server)
      .post('/api/admin/videos/store')
      .set(adminBearer)
      .send({ ...payload(), longitude: undefined })
      .expect(400);

    await request(server)
      .post('/api/admin/videos/store')
      .set(adminBearer)
      .send({ ...payload(), tag_ids: ['missing-tag'] })
      .expect(400);
  });

  it('creates a draft with tags, category, audience, thumbnail, and location', async () => {
    const response = await request(server)
      .post('/api/admin/videos/store')
      .set(adminBearer)
      .send(payload())
      .expect(201);
    const item = json<{ status: 'success'; data: VideoItem }>(
      response.text,
    ).data;
    videoId = item.id;
    expect(item.status_label).toBe('Draft');
    expect(item.tags.map(({ id }) => id)).toEqual([tagId]);
    expect(item.categories.map(({ id }) => id)).toEqual([categoryId]);
    expect(item.user_type_ids).toEqual([1, 2]);
    expect(item.location).toEqual({
      latitude: 21.313450928253538,
      longitude: -158.0156479484143,
    });
    expect(item.video_image).toBe('/images/dashboard/video/1.png');

    await request(server).get(`/api/videos/${videoId}/show`).expect(404);
  });

  it('filters the eight-card admin list by search, location, and audience', async () => {
    const response = await request(server)
      .get('/api/admin/videos/list')
      .set(adminBearer)
      .query({
        page: 1,
        limit: 8,
        search: 'Browser island',
        location: 'Kapolei',
        'user_type_ids[]': 2,
      })
      .expect(200);
    const payload = json<{
      status: 'success';
      data: {
        data: VideoItem[];
        meta: { total: number; per_page: number };
        permissions: { add: boolean; edit: boolean; delete: boolean };
      };
    }>(response.text);
    expect(payload.data.data.map(({ id }) => id)).toContain(videoId);
    expect(payload.data.meta.per_page).toBe(8);
    expect(payload.data.permissions).toEqual({
      add: true,
      edit: true,
      delete: true,
    });
  });

  it('updates the managed fields and publishes to the learner-facing API', async () => {
    const updated = await request(server)
      .post(`/api/admin/videos/${videoId}/update`)
      .set(adminBearer)
      .send({
        ...payload(),
        _method: 'PATCH',
        title: `Updated island briefing ${stamp}`,
        duration: 14,
        address: 'Kailua, HI',
        user_type_ids: [3],
      })
      .expect(201);
    const item = json<{ data: VideoItem }>(updated.text).data;
    expect(item.title).toContain('Updated island briefing');
    expect(item.duration).toBe('14');
    expect(item.user_type_ids).toEqual([3]);
    expect(item.address).toBe('Kailua, HI');

    const published = await request(server)
      .post(`/api/admin/videos/${videoId}/publish`)
      .set(adminBearer)
      .expect(201);
    expect(json<{ data: VideoItem }>(published.text).data.status_label).toBe(
      'Published',
    );

    const detail = await request(server)
      .get(`/api/videos/${videoId}/show`)
      .expect(200);
    expect(json<{ data: { title: string } }>(detail.text).data.title).toContain(
      'Updated island briefing',
    );
  });

  it('revokes public access when drafted and permanently hides soft-deleted videos', async () => {
    const drafted = await request(server)
      .post(`/api/admin/videos/${videoId}/unpublish`)
      .set(adminBearer)
      .expect(201);
    expect(json<{ data: VideoItem }>(drafted.text).data.status_label).toBe(
      'Draft',
    );
    await request(server).get(`/api/videos/${videoId}/show`).expect(404);

    await request(server)
      .delete(`/api/admin/videos/${videoId}/delete`)
      .set(adminBearer)
      .expect(200);
    const list = await request(server)
      .get(`/api/admin/videos/list?search=${stamp}`)
      .set(adminBearer)
      .expect(200);
    expect(
      json<{ data: { data: VideoItem[] } }>(list.text).data.data,
    ).toHaveLength(0);
    await request(server).get(`/api/videos/${videoId}/show`).expect(404);
  });
});
