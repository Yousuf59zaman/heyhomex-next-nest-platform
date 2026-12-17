import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface AuthResponse {
  data: { token: string };
}

interface ItemResponse {
  data: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    category_image: string | null;
    is_active: 0 | 1;
  };
}

interface ListResponse {
  data: {
    data: ItemResponse['data'][];
    meta: { current_page: number; per_page: number; total: number };
    permissions: { add: boolean; edit: boolean; delete: boolean };
  };
}

const json = <T>(text: string) => JSON.parse(text) as T;

describe('Admin video-category contracts', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  let adminBearer: { Authorization: string };
  let citizenBearer: { Authorization: string };
  const stamp = `Video category ${Date.now()}`;
  const slugStamp = `video-category-${Date.now()}`;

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
    const admin = await request(server)
      .post('/api/auth/reviewer')
      .send({ role: 'ADMIN' })
      .expect(201);
    const citizen = await request(server)
      .post('/api/auth/reviewer')
      .send({ role: 'KAMAINA' })
      .expect(201);
    adminBearer = {
      Authorization: `Bearer ${json<AuthResponse>(admin.text).data.token}`,
    };
    citizenBearer = {
      Authorization: `Bearer ${json<AuthResponse>(citizen.text).data.token}`,
    };
  });

  afterAll(async () => {
    const items = await prisma.videoCategory.findMany({
      where: { name: { startsWith: stamp } },
      select: { id: true },
    });
    const ids = items.map(({ id }) => id);
    if (ids.length) {
      await prisma.auditLog.deleteMany({ where: { entityId: { in: ids } } });
      await prisma.videoCategory.deleteMany({ where: { id: { in: ids } } });
    }
    await app.close();
  });

  it('persists image-backed CRUD, search, update, and soft deletion', async () => {
    const created = await request(server)
      .post('/api/categories/store')
      .set(adminBearer)
      .send({
        name: `${stamp} market`,
        slug: `${slugStamp}-market`,
        description: 'Reviewer-safe source-compatible video category.',
        category_image: '/images/logo.png',
        is_active: 1,
      })
      .expect(201);
    const item = json<ItemResponse>(created.text).data;
    expect(item).toMatchObject({
      name: `${stamp} market`,
      slug: `${slugStamp}-market`,
      category_image: '/images/logo.png',
      is_active: 1,
    });

    const searched = await request(server)
      .get('/api/categories/drop-down')
      .query({ page: 1, length: 10, name: 'source-compatible' })
      .set(adminBearer)
      .expect(200);
    expect(json<ListResponse>(searched.text).data.data).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: item.id })]),
    );

    const updated = await request(server)
      .post(`/api/categories/${item.id}/update`)
      .set(adminBearer)
      .send({
        name: `${stamp} market updated`,
        slug: `${slugStamp}-market-updated`,
        description: 'Updated searchable category description.',
        is_active: 0,
      })
      .expect(201);
    expect(json<ItemResponse>(updated.text).data).toMatchObject({
      name: `${stamp} market updated`,
      slug: `${slugStamp}-market-updated`,
      description: 'Updated searchable category description.',
      category_image: '/images/logo.png',
      is_active: 0,
    });

    await request(server)
      .delete(`/api/categories/${item.id}/delete`)
      .set(adminBearer)
      .expect(200);
    const hidden = await request(server)
      .get('/api/categories/drop-down')
      .query({ page: 1, length: 10, name: stamp })
      .set(adminBearer)
      .expect(200);
    expect(json<ListResponse>(hidden.text).data.data).toHaveLength(0);
  });

  it('rejects invalid media, malformed slugs, duplicates, and citizen access', async () => {
    await request(server)
      .post('/api/categories/store')
      .set(adminBearer)
      .send({
        name: `${stamp} invalid media`,
        slug: `${slugStamp}-invalid-media`,
        category_image: 'javascript:alert(1)',
        is_active: 1,
      })
      .expect(400);
    await request(server)
      .post('/api/categories/store')
      .set(adminBearer)
      .send({
        name: `${stamp} invalid slug`,
        slug: 'Invalid Slug',
        is_active: 1,
      })
      .expect(400);
    await request(server)
      .post('/api/categories/store')
      .set(adminBearer)
      .send({
        name: `${stamp} duplicate`,
        slug: 'market-guides',
        is_active: 1,
      })
      .expect(409);
    await request(server)
      .get('/api/categories/drop-down')
      .set(citizenBearer)
      .expect(403);
  });
});
